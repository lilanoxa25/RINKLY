import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  IceCream,
  ListChecks,
  RotateCcw,
  Snowflake,
  Users,
} from "lucide-react";
import { api, buildQuery } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { humanDay, formatTime, POSITION_LABELS } from "@/lib/format";
import { cn, initials } from "@/lib/utils";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from "@/components/ui";
import { EmptyState } from "@/components/shared/empty-state";
import { Reveal } from "@/components/shared/motion";
import { PageHeader } from "@/components/layout/page-header";
import type {
  AttendanceSummary,
  ListResponse,
  Match,
  PlayerListItem,
  PlayerPosition,
  Team,
} from "@/types";

/**
 * SMART ICE — помощник тренера при формировании состава.
 *
 * Рекомендации строятся по прозрачным правилам на реальных данных:
 *  - доступны игроки со статусом ACTIVE;
 *  - сортировка по результативности сезона (очки → голы);
 *  - учитывается посещаемость тренировок (предупреждение при < 70%);
 *  - подтверждение участия отмечает тренер вручную.
 * Это рабочий инструмент расстановки, а не спортивный прогноз.
 */

const LINE_PLAN = { GOALIE: 2, DEFENSE: 6, FORWARD: 12 } as const;
const LOW_ATTENDANCE = 70;

interface Candidate extends PlayerListItem {
  attendanceRate: number | null;
  confirmed: boolean;
}

export function SmartIcePage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole("ADMIN", "COACH");

  const [teamId, setTeamId] = useState("");
  const [matchId, setMatchId] = useState("");
  const [confirmedIds, setConfirmedIds] = useState<Set<string>>(new Set());
  const [swaps, setSwaps] = useState<Map<string, string>>(new Map()); // slotId -> benchPlayerId

  const { data: teams } = useQuery({
    queryKey: ["teams", "options"],
    queryFn: () => api<ListResponse<Team>>("/teams?pageSize=100"),
  });

  const { data: matches } = useQuery({
    queryKey: ["matches", "upcoming", teamId],
    queryFn: () =>
      api<ListResponse<Match>>(
        `/matches${buildQuery({ teamId, status: "SCHEDULED", pageSize: 20, sort: "startsAt", dir: "asc" })}`,
      ),
    enabled: Boolean(teamId),
  });

  const { data: playersData, isLoading: playersLoading } = useQuery({
    queryKey: ["players", "smart-ice", teamId],
    queryFn: () => api<ListResponse<PlayerListItem>>(`/players${buildQuery({ teamId, pageSize: 100 })}`),
    enabled: Boolean(teamId),
  });

  const { data: attendance } = useQuery({
    queryKey: ["attendance", "summary", teamId],
    queryFn: () => api<AttendanceSummary>(`/attendance/summary${buildQuery({ teamId })}`),
    enabled: Boolean(teamId),
  });

  const candidates: Candidate[] = useMemo(() => {
    const rates = new Map(
      (attendance?.rows ?? []).map((row) => [row.id, row.rate] as const),
    );
    return (playersData?.data ?? [])
      .filter((player) => player.status === "ACTIVE")
      .map((player) => ({
        ...player,
        attendanceRate: rates.get(player.id) ?? null,
        confirmed: confirmedIds.has(player.id),
      }));
  }, [playersData, attendance, confirmedIds]);

  const selectedMatch = (matches?.data ?? []).find((match) => match.id === matchId) ?? null;

  /**
   * Прозрачный алгоритм: берём лучших по очкам из подтверждённых, затем
   * из остальных доступных, заполняя план состава.
   */
  const proposal = useMemo(() => {
    const byPosition = (position: PlayerPosition) =>
      candidates
        .filter((player) => player.position === position)
        .sort((a, b) => {
          const pa = a.stats.points;
          const pb = b.stats.points;
          return pb - pa || b.stats.goals - a.stats.goals;
        });

    const result: Record<PlayerPosition, Candidate[]> = { GOALIE: [], DEFENSE: [], FORWARD: [] };
    for (const position of ["GOALIE", "DEFENSE", "FORWARD"] as PlayerPosition[]) {
      const pool = byPosition(position);
      const confirmed = pool.filter((player) => player.confirmed);
      const rest = pool.filter((player) => !player.confirmed);
      result[position] = [...confirmed, ...rest].slice(0, LINE_PLAN[position]);
    }
    return result;
  }, [candidates]);

  const usedIds = new Set(Object.values(proposal).flat().map((player) => player.id));
  const bench = candidates.filter((player) => !usedIds.has(player.id));

  const warnings = useMemo(() => {
    const list: Array<{ text: string; level: "danger" | "warning" }> = [];
    for (const position of ["GOALIE", "DEFENSE", "FORWARD"] as PlayerPosition[]) {
      const available = candidates.filter((player) => player.position === position).length;
      if (available < LINE_PLAN[position]) {
        list.push({
          text: `Не хватает игроков на позиции ${POSITION_LABELS[position]}: ${available} из ${LINE_PLAN[position]}`,
          level: position === "GOALIE" ? "danger" : "warning",
        });
      }
    }
    const lowAttendance = candidates.filter(
      (player) => player.attendanceRate !== null && player.attendanceRate < LOW_ATTENDANCE,
    );
    if (lowAttendance.length > 0) {
      list.push({
        text: `Низкая посещаемость (< ${LOW_ATTENDANCE}%): ${lowAttendance
          .map((player) => `${player.firstName} ${player.lastName}`)
          .join(", ")}`,
        level: "warning",
      });
    }
    if (selectedMatch && candidates.length === 0) {
      list.push({ text: "В команде нет доступных игроков", level: "danger" });
    }
    return list;
  }, [candidates, selectedMatch]);

  function toggleConfirm(id: string) {
    setConfirmedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function swapPlayer(slotKey: string, benchPlayerId: string) {
    setSwaps((prev) => new Map(prev).set(slotKey, benchPlayerId));
  }

  function resetLineup() {
    setConfirmedIds(new Set());
    setSwaps(new Map());
  }

  if (!canEdit) {
    return (
      <EmptyState
        icon={<Snowflake />}
        title="SMART ICE доступен тренерам и администраторам"
        description="Формирование состава — зона ответственности тренерского штаба."
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Инструмент тренера"
        title="SMART ICE"
        description="Формирование состава на матч по прозрачным правилам: доступность, результативность, посещаемость. Рекомендации всегда можно изменить вручную."
        actions={
          <Button variant="outline" onClick={resetLineup}>
            <RotateCcw /> Сбросить
          </Button>
        }
      />

      <Reveal>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select
            value={teamId || "none"}
            onValueChange={(value) => {
              setTeamId(value === "none" ? "" : value);
              setMatchId("");
              resetLineup();
            }}
          >
            <SelectTrigger className="w-full sm:w-56">
              <SelectValue placeholder="Выберите команду" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Выберите команду</SelectItem>
              {(teams?.data ?? []).map((team) => (
                <SelectItem key={team.id} value={team.id}>
                  {team.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={matchId || "none"}
            onValueChange={(value) => {
              setMatchId(value === "none" ? "" : value);
              resetLineup();
            }}
            disabled={!teamId}
          >
            <SelectTrigger className="w-full sm:w-72">
              <SelectValue placeholder="Матч" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Без привязки к матчу</SelectItem>
              {(matches?.data ?? []).map((match) => (
                <SelectItem key={match.id} value={match.id}>
                  vs {match.opponent} · {humanDay(match.startsAt)} {formatTime(match.startsAt)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Reveal>

      {!teamId ? (
        <EmptyState
          icon={<IceCream />}
          title="Выберите команду"
          description="SMART ICE соберёт доступный состав и предложит расстановку по линиям."
        />
      ) : playersLoading ? (
        <Skeleton className="h-96 rounded-lg" />
      ) : (
        <>
          {selectedMatch ? (
            <Reveal>
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-primary/25 bg-primary/[0.05] px-4 py-3">
                <Snowflake className="size-4 text-primary" />
                <p className="text-[13px]">
                  Состав на матч <span className="font-semibold">vs {selectedMatch.opponent}</span>
                  <span className="ml-2 text-[11.5px] text-ink-dim">
                    {humanDay(selectedMatch.startsAt)} {formatTime(selectedMatch.startsAt)} ·{" "}
                    {selectedMatch.location}
                  </span>
                </p>
              </div>
            </Reveal>
          ) : null}

          {warnings.length > 0 ? (
            <div className="space-y-2">
              {warnings.map((warning, index) => (
                <div
                  key={index}
                  className={cn(
                    "flex items-start gap-2 rounded-md border px-3 py-2 text-[12px]",
                    warning.level === "danger"
                      ? "border-destructive/30 bg-destructive/[0.06] text-destructive"
                      : "border-warning/30 bg-warning/[0.06] text-warning",
                  )}
                >
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                  {warning.text}
                </div>
              ))}
            </div>
          ) : null}

          <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
            {/* Схема состава */}
            <Reveal delay={0.05}>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2">
                    <ListChecks className="size-4 text-primary" />
                    Предложенный состав
                  </CardTitle>
                  <p className="text-[11.5px] text-ink-dim">
                    2 вратаря · 3 пары защиты · 4 звена нападения — по результативности сезона
                  </p>
                </CardHeader>
                <CardContent className="space-y-4 pt-0">
                  <RinkScheme
                    proposal={proposal}
                    bench={bench}
                    swaps={swaps}
                    onSwap={swapPlayer}
                    onToggleConfirm={toggleConfirm}
                  />
                  <p className="rounded-md border border-border bg-surface/30 px-3 py-2 text-[11px] text-ink-dim">
                    Рекомендации построены по понятным правилам на данных клуба и не являются
                    спортивным прогнозом. Тренер может заменить любого игрока вручную.
                  </p>
                </CardContent>
              </Card>
            </Reveal>

            {/* Резерв */}
            <Reveal delay={0.09}>
              <Card className="h-full">
                <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="flex items-center gap-2">
                    <Users className="size-4 text-primary" />
                    Резерв и доступность
                  </CardTitle>
                  <Badge variant="outline">{candidates.length} доступно</Badge>
                </CardHeader>
                <CardContent className="pt-1">
                  {bench.length === 0 ? (
                    <p className="py-4 text-center text-[12px] text-ink-dim">
                      Все доступные игроки в составе
                    </p>
                  ) : (
                    <ul className="space-y-1">
                      {bench.map((player) => (
                        <li
                          key={player.id}
                          className="flex items-center gap-2.5 rounded-md px-2 py-2 transition-colors hover:bg-surface/60"
                        >
                          <Avatar className="size-7">
                            {player.photoUrl ? <AvatarImage src={player.photoUrl} alt="" /> : null}
                            <AvatarFallback className="text-[10px]">
                              {initials(player.firstName, player.lastName)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12.5px] font-medium">
                              {player.jerseyNumber !== null ? `#${player.jerseyNumber} ` : ""}
                              {player.firstName} {player.lastName}
                            </span>
                            <span className="block text-[10.5px] text-ink-dim">
                              {POSITION_LABELS[player.position]} · {player.stats.points} очк.
                            </span>
                          </span>
                          {player.confirmed ? (
                            <CheckCircle2 className="size-3.5 shrink-0 text-success" />
                          ) : (
                            <Button variant="ghost" size="sm" onClick={() => toggleConfirm(player.id)}>
                              Подтвердить
                            </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </Reveal>
          </div>
        </>
      )}
    </div>
  );
}

function RinkScheme({
  proposal,
  bench,
  swaps,
  onSwap,
  onToggleConfirm,
}: {
  proposal: Record<PlayerPosition, Candidate[]>;
  bench: Candidate[];
  swaps: Map<string, string>;
  onSwap: (slotKey: string, benchPlayerId: string) => void;
  onToggleConfirm: (id: string) => void;
}) {
  const goalies = proposal.GOALIE;
  const pairs: Candidate[][] = [];
  for (let index = 0; index < proposal.DEFENSE.length; index += 2) {
    pairs.push(proposal.DEFENSE.slice(index, index + 2));
  }
  const lines: Candidate[][] = [];
  for (let index = 0; index < proposal.FORWARD.length; index += 3) {
    lines.push(proposal.FORWARD.slice(index, index + 3));
  }

  return (
    <div className="rounded-lg border border-border bg-surface/30 p-3">
      <div className="space-y-3">
        {/* Вратари */}
        <div className="flex justify-center gap-2">
          {goalies.map((player, index) => (
            <PlayerSlot
              key={player.id}
              player={player}
              slotKey={`G${index}`}
              bench={bench}
              swaps={swaps}
              onSwap={onSwap}
              onToggleConfirm={onToggleConfirm}
              accent="goalie"
            />
          ))}
          {goalies.length === 0 ? (
            <div className="rounded-md border border-destructive/30 bg-destructive/[0.06] px-4 py-2 text-[11.5px] text-destructive">
              Нет доступных вратарей
            </div>
          ) : null}
        </div>

        {/* Пары защиты */}
        {pairs.map((pair, index) => (
          <div key={index} className="flex items-center justify-center gap-2">
            <span className="tabular w-12 text-right text-[10px] uppercase tracking-wider text-ink-dim">
              Пара {index + 1}
            </span>
            {pair.map((player, slot) => (
              <PlayerSlot
                key={player.id}
                player={player}
                slotKey={`D${index}-${slot}`}
                bench={bench}
                swaps={swaps}
                onSwap={onSwap}
                onToggleConfirm={onToggleConfirm}
                accent="defense"
              />
            ))}
          </div>
        ))}

        {/* Звенья */}
        {lines.map((line, index) => (
          <div key={index} className="flex items-center justify-center gap-2">
            <span className="tabular w-12 text-right text-[10px] uppercase tracking-wider text-ink-dim">
              Звено {index + 1}
            </span>
            {line.map((player, slot) => (
              <PlayerSlot
                key={player.id}
                player={player}
                slotKey={`F${index}-${slot}`}
                bench={bench}
                swaps={swaps}
                onSwap={onSwap}
                onToggleConfirm={onToggleConfirm}
                accent="forward"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function PlayerSlot({
  player,
  slotKey,
  bench,
  swaps,
  onSwap,
  onToggleConfirm,
  accent,
}: {
  player: Candidate;
  slotKey: string;
  bench: Candidate[];
  swaps: Map<string, string>;
  onSwap: (slotKey: string, benchPlayerId: string) => void;
  onToggleConfirm: (id: string) => void;
  accent: "goalie" | "defense" | "forward";
}) {
  const shownId = swaps.get(slotKey);
  const shown = shownId ? bench.find((item) => item.id === shownId) ?? player : player;
  const benchOptions = bench.filter((item) => item.position === shown.position && item.id !== shown.id);

  const accentClass =
    accent === "goalie"
      ? "border-primary/40 bg-primary/[0.07]"
      : accent === "defense"
        ? "border-border bg-card"
        : "border-border bg-card";

  return (
    <div className={cn("w-[150px] rounded-md border p-2", accentClass)}>
      <div className="flex items-center gap-2">
        <Avatar className="size-7">
          {shown.photoUrl ? <AvatarImage src={shown.photoUrl} alt="" /> : null}
          <AvatarFallback className="text-[10px]">
            {initials(shown.firstName, shown.lastName)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11.5px] font-medium leading-tight">
            {shown.firstName[0]}. {shown.lastName}
          </p>
          <p className="tabular text-[9.5px] text-ink-dim">
            {shown.jerseyNumber !== null ? `#${shown.jerseyNumber} · ` : ""}
            {shown.stats.points} очк.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onToggleConfirm(shown.id)}
          title={shown.confirmed ? "Участие подтверждено" : "Отметить подтверждение участия"}
          aria-label={shown.confirmed ? "Участие подтверждено" : "Участие не подтверждено"}
          className={cn(
            "shrink-0",
            shown.confirmed ? "text-success" : "text-ink-dim hover:text-foreground",
          )}
        >
          {shown.confirmed ? (
            <CheckCircle2 className="size-4" />
          ) : (
            <CircleDashed className="size-4" />
          )}
        </button>
      </div>
      {shown.attendanceRate !== null && shown.attendanceRate < LOW_ATTENDANCE ? (
        <p className="mt-1 flex items-center gap-1 text-[9.5px] text-warning">
          <AlertTriangle className="size-2.5" /> посещаемость {shown.attendanceRate}%
        </p>
      ) : null}
      {benchOptions.length > 0 ? (
        <select
          value=""
          onChange={(event) => {
            if (event.target.value) onSwap(slotKey, event.target.value);
          }}
          className="mt-1.5 w-full cursor-pointer rounded border border-border bg-background px-1.5 py-0.5 text-[10px] text-ink-dim outline-none focus:ring-1 focus:ring-ring"
          aria-label="Заменить игрока из резерва"
        >
          <option value="">Заменить…</option>
          {benchOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.firstName[0]}. {option.lastName} · {option.stats.points} очк.
            </option>
          ))}
        </select>
      ) : null}
    </div>
  );
}

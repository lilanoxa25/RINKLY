import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import {
  CalendarCheck2,
  Check,
  CheckCheck,
  ChevronRight,
  CircleSlash2,
  Clock,
  Save,
  Search,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { format, startOfYear, subDays } from "date-fns";
import { api, ApiError, buildQuery } from "@/lib/api";
import { formatDate, formatTime, STATUS_LABELS } from "@/lib/format";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Progress,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { PageHeader } from "@/components/layout/page-header";
import { StatStrip, StatStripItem } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import type {
  AttendanceSession,
  AttendanceStatus,
  AttendanceSummary,
  ListResponse,
  Team,
  Training,
} from "@/types";

type Period = "30" | "90" | "season";

export function AttendancePage() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [teamId, setTeamId] = useState("");
  const [period, setPeriod] = useState<Period>("90");
  const [search, setSearch] = useState("");
  const [markId, setMarkId] = useState<string | null>(params.get("training"));

  const filter = useMemo(() => {
    const now = new Date();
    const start =
      period === "30"
        ? subDays(now, 30)
        : period === "90"
          ? subDays(now, 90)
          : startOfYear(now);
    return {
      teamId,
      from: start.toISOString(),
      to: now.toISOString(),
    };
  }, [period, teamId]);

  const { data: summary, isLoading } = useQuery({
    queryKey: ["attendance", "summary", filter],
    queryFn: () => api<AttendanceSummary>(`/attendance/summary${buildQuery(filter)}`),
  });

  const { data: sessions, isLoading: sessionsLoading } = useQuery({
    queryKey: ["attendance", "sessions", filter],
    queryFn: () => api<AttendanceSession[]>(`/attendance/sessions${buildQuery(filter)}`),
  });

  const { data: teams } = useQuery({
    queryKey: ["teams", "options"],
    queryFn: () => api<ListResponse<Team>>("/teams?pageSize=100"),
  });

  const rows = useMemo(
    () =>
      (summary?.rows ?? []).filter((row) =>
        search.trim() ? row.name.toLowerCase().includes(search.trim().toLowerCase()) : true,
      ),
    [summary, search],
  );

  useEffect(() => {
    if (params.get("training")) {
      setMarkId(params.get("training"));
      params.delete("training");
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Посещаемость"
        description="Отметки по тренировкам, динамика по игрокам и командам. Тренер отмечает состав в один экран."
        actions={
          <Badge variant="primary" dot>
            {summary?.totals.trainings ?? 0} тренировок в периоде
          </Badge>
        }
      />

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={teamId || "all"} onValueChange={(value) => setTeamId(value === "all" ? "" : value)}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Все команды" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все команды</SelectItem>
              {(teams?.data ?? []).map((team) => (
                <SelectItem key={team.id} value={team.id}>
                  {team.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={period} onValueChange={(value) => setPeriod(value as Period)}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="30">30 дней</SelectItem>
              <SelectItem value="90">90 дней</SelectItem>
              <SelectItem value="season">С начала года</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="relative w-full lg:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-dim" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Найти игрока…"
            className="pl-8"
            aria-label="Поиск игрока в посещаемости"
          />
        </div>
      </div>

      {summary ? (
        <StatStrip>
          <StatStripItem label="Средняя посещаемость" value={`${summary.totals.rate}%`} hint="по отметкам" />
          <StatStripItem label="Присутствовали" value={summary.totals.present} hint="отметок" />
          <StatStripItem label="Пропуски" value={summary.totals.absent} hint="без причины" />
          <StatStripItem label="Уважительные" value={summary.totals.excused} hint="причины" />
        </StatStrip>
      ) : null}

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-14 rounded-lg" />
          <Skeleton className="h-96 rounded-lg" />
        </div>
      ) : !summary || summary.rows.length === 0 ? (
        <EmptyState
          icon={<UserCheck />}
          title="Нет данных о посещаемости"
          description="Отметьте состав на тренировке — здесь появятся проценты и динамика по игрокам."
        />
      ) : (
        <Tabs defaultValue="overview" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <TabsList>
              <TabsTrigger value="overview">Обзор по игрокам</TabsTrigger>
              <TabsTrigger value="sessions">Тренировки</TabsTrigger>
            </TabsList>
            <span className="hidden text-[11px] text-ink-dim sm:block">
              Период: {format(new Date(filter.from), "d MMM")} — сегодня
            </span>
          </div>

          <TabsContent value="overview" className="mt-0">
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle>Посещаемость игроков</CardTitle>
                <span className="text-[11px] text-ink-dim">
                  {rows.length} из {summary.rows.length}
                </span>
              </CardHeader>
              <CardContent className="px-0 pb-0">
                <div className="border-t border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Игрок</TableHead>
                        <TableHead className="hidden md:table-cell">Команда</TableHead>
                        <TableHead className="text-right">Был</TableHead>
                        <TableHead className="text-right">Нет</TableHead>
                        <TableHead className="text-right">Уваж.</TableHead>
                        <TableHead className="hidden text-right sm:table-cell">Отметок</TableHead>
                        <TableHead className="w-40">Посещаемость</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Avatar className="size-7">
                                {row.photoUrl ? <AvatarImage src={row.photoUrl} alt="" /> : null}
                                <AvatarFallback className="text-[10px]">
                                  {initials(row.firstName, row.lastName)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <p className="truncate text-[12.5px] font-medium">
                                  {row.lastName} {row.firstName}
                                </p>
                                <p className="text-[10px] text-ink-dim md:hidden">
                                  {row.team?.name ?? "Без команды"}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="hidden text-[12px] text-ink-soft md:table-cell">
                            {row.team?.name ?? "—"}
                          </TableCell>
                          <TableCell className="tabular text-right text-success">{row.present}</TableCell>
                          <TableCell className="tabular text-right text-destructive">{row.absent}</TableCell>
                          <TableCell className="tabular text-right text-warning">{row.excused}</TableCell>
                          <TableCell className="tabular hidden text-right text-ink-soft sm:table-cell">
                            {row.total}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Progress
                                value={row.rate}
                                className="h-1.5"
                                indicatorClassName={cn(
                                  row.rate >= 85
                                    ? "bg-success"
                                    : row.rate >= 65
                                      ? "bg-warning"
                                      : "bg-destructive",
                                )}
                              />
                              <span className="tabular w-9 text-right text-[11.5px] text-ink-soft">
                                {row.rate}%
                              </span>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sessions" className="mt-0">
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle>Тренировки периода</CardTitle>
                <span className="text-[11px] text-ink-dim">{sessions?.length ?? 0} занятий</span>
              </CardHeader>
              <CardContent className="pt-1">
                {sessionsLoading ? (
                  <div className="space-y-2">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Skeleton key={index} className="h-14 rounded-md" />
                    ))}
                  </div>
                ) : !sessions || sessions.length === 0 ? (
                  <EmptyState compact icon={<CalendarCheck2 />} title="Тренировок в периоде нет" />
                ) : (
                  <ul className="divide-y divide-border/70">
                    {sessions.map((session) => (
                      <li key={session.id}>
                        <button
                          type="button"
                          onClick={() => setMarkId(session.id)}
                          className="flex w-full items-center gap-3 py-3 text-left transition-colors hover:bg-surface/40"
                        >
                          <div className="flex w-12 shrink-0 flex-col items-center rounded-md border border-border bg-surface/40 py-1">
                            <span className="text-[9px] uppercase text-ink-dim">
                              {format(new Date(session.startsAt), "MMM")}
                            </span>
                            <span className="tabular text-[14px] font-semibold">
                              {format(new Date(session.startsAt), "dd")}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12.5px] font-medium">{session.title}</p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] text-ink-dim">
                              <span className="inline-flex items-center gap-1">
                                <Users className="size-3" />
                                {session.team.name}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="size-3" />
                                {formatTime(session.startsAt)}
                              </span>
                              <span>
                                {session.present} был · {session.absent} нет
                                {session.excused > 0 ? ` · ${session.excused} уваж.` : ""}
                              </span>
                            </p>
                          </div>
                          <div className="hidden w-24 items-center gap-2 sm:flex">
                            <Progress
                              value={session.rate}
                              indicatorClassName={cn(
                                session.rate >= 85
                                  ? "bg-success"
                                  : session.rate >= 65
                                    ? "bg-warning"
                                    : "bg-destructive",
                              )}
                            />
                            <span className="tabular w-8 text-right text-[11px] text-ink-soft">
                              {session.rate}%
                            </span>
                          </div>
                          {session.total === 0 ? (
                            <Badge variant="warning" className="shrink-0">
                              Не отмечено
                            </Badge>
                          ) : (
                            <Badge variant="success" className="shrink-0">
                              {session.total} отм.
                            </Badge>
                          )}
                          <ChevronRight className="size-4 shrink-0 text-ink-dim" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      <MarkAttendanceDialog
        id={markId}
        onOpenChange={(open) => !open && setMarkId(null)}
        onSaved={async () => {
          await queryClient.invalidateQueries({ queryKey: ["attendance"] });
          await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
          await queryClient.invalidateQueries({ queryKey: ["trainings"] });
        }}
      />
    </div>
  );
}

type DraftStatus = Record<string, { status: AttendanceStatus; note: string }>;

function MarkAttendanceDialog({
  id,
  onOpenChange,
  onSaved,
}: {
  id: string | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void>;
}) {
  const [draft, setDraft] = useState<DraftStatus>({});
  const [saving, setSaving] = useState(false);
  const [onlyUnmarked, setOnlyUnmarked] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["attendance", "sheet", id],
    queryFn: () => api<Training>(`/attendance/${id}`),
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (!data?.roster) {
      setDraft({});
      return;
    }
    const next: DraftStatus = {};
    for (const player of data.roster) {
      next[player.id] = {
        status: (player.attendance?.status as AttendanceStatus | undefined) ?? "PRESENT",
        note: player.attendance?.note ?? "",
      };
    }
    setDraft(next);
  }, [data]);

  const roster = data?.roster ?? [];
  const visibleRoster = onlyUnmarked ? roster.filter((player) => !player.attendance) : roster;
  const markedCount = Object.keys(draft).length;

  function setStatus(playerId: string, status: AttendanceStatus) {
    setDraft((current) => ({
      ...current,
      [playerId]: { status, note: current[playerId]?.note ?? "" },
    }));
  }

  function setNote(playerId: string, note: string) {
    setDraft((current) => ({
      ...current,
      [playerId]: { status: current[playerId]?.status ?? "PRESENT", note },
    }));
  }

  function markAll(status: AttendanceStatus) {
    setDraft((current) => {
      const next = { ...current };
      for (const player of roster) {
        next[player.id] = { status, note: next[player.id]?.note ?? "" };
      }
      return next;
    });
  }

  async function save() {
    if (!id) return;
    const records = roster
      .map((player) => ({ playerId: player.id, ...draft[player.id] }))
      .filter((record) => record.status);
    if (records.length === 0) {
      toast.error("Нет игроков для отметки");
      return;
    }
    setSaving(true);
    try {
      await api(`/attendance/${id}`, {
        method: "PUT",
        body: {
          records: records.map((record) => ({
            playerId: record.playerId,
            status: record.status,
            note: record.note || undefined,
          })),
        },
      });
      toast.success("Посещаемость сохранена");
      await onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось сохранить отметки");
    } finally {
      setSaving(false);
    }
  }

  const present = roster.filter((player) => draft[player.id]?.status === "PRESENT").length;
  const absent = roster.filter((player) => draft[player.id]?.status === "ABSENT").length;
  const excused = roster.filter((player) => draft[player.id]?.status === "EXCUSED").length;

  return (
    <Dialog open={Boolean(id)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{data?.title ?? "Отметка посещаемости"}</DialogTitle>
          <DialogDescription>
            {data
              ? `${data.team.name} · ${formatDate(data.startsAt)} · ${formatTime(data.startsAt)}–${formatTime(data.endsAt)} · ${data.location}`
              : "Загрузка состава…"}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-11 rounded-md" />
            ))}
          </div>
        ) : roster.length === 0 ? (
          <EmptyState
            compact
            icon={<Users />}
            title="В команде нет активных игроков"
            description="Добавьте игроков в состав команды, чтобы отмечать посещаемость."
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface/30 px-3 py-2">
              <div className="flex items-center gap-3 text-[11px]">
                <span className="inline-flex items-center gap-1 text-success">
                  <Check className="size-3" /> {present}
                </span>
                <span className="inline-flex items-center gap-1 text-destructive">
                  <CircleSlash2 className="size-3" /> {absent}
                </span>
                <span className="inline-flex items-center gap-1 text-warning">
                  <CircleSlash2 className="size-3" /> {excused}
                </span>
                <span className="text-ink-dim">из {roster.length}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button variant="ghost" size="sm" onClick={() => setOnlyUnmarked((value) => !value)}>
                  {onlyUnmarked ? "Показать всех" : "Только неотмеченных"}
                </Button>
                <Button variant="outline" size="sm" onClick={() => markAll("PRESENT")}>
                  <CheckCheck /> Все были
                </Button>
              </div>
            </div>

            <div className="max-h-[46vh] space-y-1.5 overflow-y-auto pr-1">
              {visibleRoster.map((player) => {
                const value = draft[player.id];
                return (
                  <div
                    key={player.id}
                    className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-card px-2.5 py-2 sm:flex-nowrap"
                  >
                    <Avatar className="size-8 shrink-0">
                      {player.photoUrl ? <AvatarImage src={player.photoUrl} alt="" /> : null}
                      <AvatarFallback>{initials(player.firstName, player.lastName)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium">
                        {player.lastName} {player.firstName}
                      </p>
                      <p className="text-[10px] text-ink-dim">
                        #{player.jerseyNumber ?? "—"} · {STATUS_LABELS[player.status]}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          ["PRESENT", "Был", "text-success border-success/30 bg-success/10"],
                          ["ABSENT", "Нет", "text-destructive border-destructive/30 bg-destructive/10"],
                          ["EXCUSED", "Уваж.", "text-warning border-warning/30 bg-warning/10"],
                        ] as const
                      ).map(([status, label, activeClass]) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setStatus(player.id, status)}
                          aria-pressed={value?.status === status}
                          className={cn(
                            "rounded border px-2 py-1 text-[10.5px] font-medium transition-colors",
                            value?.status === status
                              ? activeClass
                              : "border-border bg-transparent text-ink-dim hover:text-foreground",
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <Input
                      value={value?.note ?? ""}
                      onChange={(event) => setNote(player.id, event.target.value)}
                      placeholder="Комментарий"
                      className="h-7 w-full text-[11px] sm:w-40"
                      aria-label={`Комментарий для ${player.firstName} ${player.lastName}`}
                    />
                  </div>
                );
              })}
            </div>
          </>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Отмена
          </Button>
          <Button onClick={() => void save()} loading={saving} disabled={roster.length === 0}>
            <Save />
            Сохранить ({markedCount})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

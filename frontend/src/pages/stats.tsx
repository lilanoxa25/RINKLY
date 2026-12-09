import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  BarChart3,
  Crown,
  Download,
  Medal,
  Plus,
  Search,
  Target,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, buildQuery, downloadFile } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { currentSeason, formatNumber, POSITION_LABELS } from "@/lib/format";
import { cn, initials } from "@/lib/utils";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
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
  FormField,
  Input,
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
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { PageHeader } from "@/components/layout/page-header";
import { StatStrip, StatStripItem } from "@/components/shared/stat-card";
import { ChartCard } from "@/components/shared/chart-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Reveal } from "@/components/shared/motion";
import type {
  LeaderboardResponse,
  ListResponse,
  Match,
  PlayerListItem,
  StandingsResponse,
  Team,
} from "@/types";

const statSchema = z.object({
  playerId: z.string().min(1, "Выберите игрока"),
  matchId: z.string().optional(),
  season: z.string().min(4, "Укажите сезон"),
  gamesPlayed: z.string().optional(),
  goals: z.string().optional(),
  assists: z.string().optional(),
  penaltyMinutes: z.string().optional(),
  plusMinus: z.string().optional(),
  iceTimeMinutes: z.string().optional(),
});

type StatForm = z.infer<typeof statSchema>;

type SortKey = "points" | "goals" | "assists" | "penaltyMinutes" | "plusMinus";

const SORT_TABS: Array<{ value: SortKey; label: string }> = [
  { value: "points", label: "Очки" },
  { value: "goals", label: "Голы" },
  { value: "assists", label: "Передачи" },
  { value: "plusMinus", label: "+/−" },
  { value: "penaltyMinutes", label: "Штраф" },
];

const CHART_COLORS = ["#4CC2FF", "#4ADE80", "#FBBF24", "#F87171", "#A78BFA", "#22D3EE"];

export function StatsPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole("ADMIN", "COACH");
  const canExport = hasRole("ADMIN", "COACH");
  const queryClient = useQueryClient();

  const [season, setSeason] = useState(currentSeason());
  const [teamId, setTeamId] = useState("");
  const [sort, setSort] = useState<SortKey>("points");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["stats", { season, teamId }],
    queryFn: () => api<LeaderboardResponse>(`/stats${buildQuery({ season, teamId })}`),
  });

  const { data: standings } = useQuery({
    queryKey: ["standings", season],
    queryFn: () => api<StandingsResponse>(`/stats/standings${buildQuery({ season })}`),
  });

  const { data: teams } = useQuery({
    queryKey: ["teams", "options"],
    queryFn: () => api<ListResponse<Team>>("/teams?pageSize=100"),
  });

  const rows = useMemo(() => {
    const list = (data?.leaderboard ?? []).filter((row) =>
      search.trim()
        ? row.name.toLowerCase().includes(search.trim().toLowerCase())
        : true,
    );
    return [...list].sort((a, b) => b[sort] - a[sort] || b.points - a.points);
  }, [data, search, sort]);

  const top = data?.leaderboard.slice(0, 3) ?? [];

  async function exportCsv() {
    try {
      await downloadFile(`/reports/export${buildQuery({ type: "players", season, teamId })}`);
      toast.success("CSV-отчёт по игрокам скачан");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось скачать отчёт");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={season}
        title="Статистика"
        description="Лидерборд клуба, индивидуальные показатели и вклад команд в результат."
        actions={
          <>
            {canExport ? (
              <Button variant="outline" onClick={() => void exportCsv()}>
                <Download />
                CSV
              </Button>
            ) : null}
            {canEdit ? (
              <Button onClick={() => setFormOpen(true)}>
                <Plus />
                Внести статистику
              </Button>
            ) : null}
          </>
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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
          <Select value={season} onValueChange={setSeason}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(data?.seasons ?? [season]).map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-dim" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Найти игрока…"
            className="pl-8"
            aria-label="Поиск по лидерборду"
          />
        </div>
      </div>

      <Reveal>
        <Card className="card-glow overflow-hidden">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle>Турнирная таблица</CardTitle>
              <p className="mt-0.5 text-[11.5px] text-ink-dim">
                Рассчитывается автоматически из завершённых матчей · победа 2 очка, ничья 1,
                поражение в ОТ 1
              </p>
            </div>
            <Link to="/matches" className="text-[11.5px] text-primary hover:underline">
              Матчи
            </Link>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {!standings || standings.standings.length === 0 ? (
              <div className="border-t border-border px-4 py-6 text-center text-[12.5px] text-ink-dim">
                Нет завершённых матчей в сезоне {standings?.season ?? season}
              </div>
            ) : (
              <div className="overflow-x-auto border-t border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>Команда</TableHead>
                      <TableHead className="text-right">И</TableHead>
                      <TableHead className="text-right">В</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Н</TableHead>
                      <TableHead className="text-right">П</TableHead>
                      <TableHead className="hidden text-right md:table-cell">ПОТ</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Ш</TableHead>
                      <TableHead className="hidden text-right md:table-cell">±</TableHead>
                      <TableHead className="hidden text-right lg:table-cell">Форма</TableHead>
                      <TableHead className="text-right">О</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {standings.standings.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="tabular text-[11.5px] text-ink-dim">{row.rank}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span
                              className="size-2 shrink-0 rounded-full"
                              style={{ backgroundColor: row.color ?? "#4CC2FF" }}
                            />
                            <span className="truncate text-[12.5px] font-medium">{row.name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="tabular text-right">{row.gamesPlayed}</TableCell>
                        <TableCell className="tabular text-right text-success">{row.wins}</TableCell>
                        <TableCell className="tabular hidden text-right sm:table-cell">{row.draws}</TableCell>
                        <TableCell className="tabular text-right text-[#E86A6A]">
                          {row.losses + row.otLosses}
                        </TableCell>
                        <TableCell className="tabular hidden text-right text-[11.5px] text-ink-dim md:table-cell">
                          {row.otLosses}
                        </TableCell>
                        <TableCell className="tabular hidden text-right text-[11.5px] text-ink-soft sm:table-cell">
                          {row.goalsFor}:{row.goalsAgainst}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "tabular hidden text-right sm:table-cell",
                            row.goalDiff > 0 ? "text-success" : row.goalDiff < 0 ? "text-[#E86A6A]" : "text-ink-soft",
                          )}
                        >
                          {row.goalDiff > 0 ? "+" : ""}
                          {row.goalDiff}
                        </TableCell>
                        <TableCell className="hidden text-right lg:table-cell">
                          <span className="inline-flex justify-end gap-1">
                            {row.form.map((item, index) => (
                              <span
                                key={index}
                                className={cn(
                                  "tabular inline-flex size-5 items-center justify-center rounded-sm text-[9px] font-bold",
                                  item === "W" && "bg-success/15 text-success",
                                  item === "L" && "bg-destructive/15 text-destructive",
                                  item === "D" && "bg-secondary text-ink-soft",
                                )}
                                title={item === "W" ? "Победа" : item === "L" ? "Поражение" : "Ничья"}
                              >
                                {item === "W" ? "В" : item === "L" ? "П" : "Н"}
                              </span>
                            ))}
                          </span>
                        </TableCell>
                        <TableCell className="tabular text-right font-semibold text-primary">
                          {row.points}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </Reveal>

      <Reveal delay={0.05}>
        <StatStrip>
          <StatStripItem label="Очки клуба" value={formatNumber(data?.totals.points ?? 0)} hint="гол + пас" />
          <StatStripItem label="Голы" value={formatNumber(data?.totals.goals ?? 0)} />
          <StatStripItem label="Передачи" value={formatNumber(data?.totals.assists ?? 0)} />
          <StatStripItem
            label="Штрафные минуты"
            value={formatNumber(data?.totals.penaltyMinutes ?? 0)}
            hint={`${formatNumber(data?.totals.games ?? 0)} матчей`}
          />
        </StatStrip>
      </Reveal>

      {isLoading ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-32 rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-80 rounded-lg" />
        </div>
      ) : !data || data.leaderboard.length === 0 ? (
        <EmptyState
          icon={<BarChart3 />}
          title="Статистики пока нет"
          description="Внесите статистику матчей — здесь появится лидерборд клуба, а в профилях игроков обновятся показатели."
          action={
            canEdit ? (
              <Button onClick={() => setFormOpen(true)}>
                <Plus /> Внести статистику
              </Button>
            ) : null
          }
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {top.map((row, index) => (
              <div
                key={row.playerId}
                className={cn(
                  "relative overflow-hidden rounded-lg border bg-card p-4",
                  index === 0 ? "sheen border-primary/35" : "border-border",
                )}
              >
                <span
                  className="absolute inset-x-0 top-0 h-0.5"
                  style={{ backgroundColor: index === 0 ? "#4CC2FF" : index === 1 ? "#94A3B8" : "#C08457" }}
                  aria-hidden
                />
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
                    {index === 0 ? <Crown className="size-3.5 text-primary" /> : <Medal className="size-3.5" />}
                    #{index + 1} по очкам
                  </span>
                  <span className="tabular text-[11px] text-ink-dim">{row.points} очк.</span>
                </div>
                <div className="mt-3 flex items-center gap-2.5">
                  <Avatar className="size-10">
                    {row.photoUrl ? <AvatarImage src={row.photoUrl} alt="" /> : null}
                    <AvatarFallback>{initials(row.firstName, row.lastName)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate font-display text-[14px] font-semibold">{row.name}</p>
                    <p className="truncate text-[10.5px] text-ink-dim">
                      {row.team?.name ?? "Без команды"} · {POSITION_LABELS[row.position]}
                    </p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
                  {[
                    { label: "Г", value: row.goals },
                    { label: "П", value: row.assists },
                    { label: "И", value: row.games },
                  ].map((item) => (
                    <div key={item.label} className="rounded border border-border/70 bg-surface/40 py-1">
                      <p className="tabular text-[13px] font-semibold">{item.value}</p>
                      <p className="text-[9px] uppercase tracking-wider text-ink-dim">{item.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.65fr_1fr]">
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Лидерборд</CardTitle>
                  <p className="mt-0.5 text-[11.5px] text-ink-dim">
                    {rows.length} игроков · сезон {data.season}
                  </p>
                </div>
                <Tabs value={sort} onValueChange={(value) => setSort(value as SortKey)}>
                  <TabsList className="hidden h-8 sm:inline-flex">
                    {SORT_TABS.map((item) => (
                      <TabsTrigger key={item.value} value={item.value} className="px-2 text-[11px]">
                        {item.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </CardHeader>
              <CardContent className="px-0 pb-0">
                <div className="border-t border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10">#</TableHead>
                        <TableHead>Игрок</TableHead>
                        <TableHead className="hidden md:table-cell">Команда</TableHead>
                        <TableHead className="text-right">И</TableHead>
                        <TableHead className="text-right">Г</TableHead>
                        <TableHead className="text-right">П</TableHead>
                        <TableHead className="text-right">О</TableHead>
                        <TableHead className="hidden text-right sm:table-cell">+ / −</TableHead>
                        <TableHead className="hidden text-right lg:table-cell">Штр</TableHead>
                        <TableHead className="text-right">О/И</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map((row, index) => (
                        <TableRow key={row.playerId}>
                          <TableCell className="tabular text-[11.5px] text-ink-dim">{index + 1}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Avatar className="size-7">
                                {row.photoUrl ? <AvatarImage src={row.photoUrl} alt="" /> : null}
                                <AvatarFallback className="text-[10px]">
                                  {initials(row.firstName, row.lastName)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <p className="truncate text-[12.5px] font-medium">{row.name}</p>
                                <p className="text-[10px] text-ink-dim md:hidden">
                                  {row.team?.name ?? "Без команды"}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="hidden text-[12px] text-ink-soft md:table-cell">
                            {row.team ? (
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className="size-1.5 rounded-full"
                                  style={{ backgroundColor: row.team.color ?? "#4CC2FF" }}
                                />
                                {row.team.name}
                              </span>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell className="tabular text-right">{row.games}</TableCell>
                          <TableCell className="tabular text-right">{row.goals}</TableCell>
                          <TableCell className="tabular text-right">{row.assists}</TableCell>
                          <TableCell className="tabular text-right font-semibold text-primary">{row.points}</TableCell>
                          <TableCell
                            className={cn(
                              "tabular hidden text-right sm:table-cell",
                              row.plusMinus > 0 ? "text-success" : row.plusMinus < 0 ? "text-destructive" : "text-ink-soft",
                            )}
                          >
                            {row.plusMinus > 0 ? "+" : ""}
                            {row.plusMinus}
                          </TableCell>
                          <TableCell className="tabular hidden text-right text-ink-soft lg:table-cell">
                            {row.penaltyMinutes}
                          </TableCell>
                          <TableCell className="tabular text-right text-[12px] text-ink-soft">
                            {row.pointsPerGame.toFixed(2)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {rows.length === 0 && search ? (
                  <div className="px-4 py-8 text-center text-[12.5px] text-ink-dim">
                    Нет игроков по запросу «{search}»
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <div className="space-y-4">
              <ChartCard title="Очки по командам" description="Сумма голов и передач игроков">
                {data.teamBreakdown.length === 0 ? (
                  <EmptyState compact icon={<Target />} title="Нет данных" />
                ) : (
                  <div className="h-[220px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.teamBreakdown}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid stroke="hsl(212 24% 16%)" strokeDasharray="3 3" horizontal={false} />
                        <XAxis
                          type="number"
                          tick={{ fill: "hsl(212 14% 48%)", fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                          allowDecimals={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={92}
                          tick={{ fill: "hsl(212 18% 71%)", fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "hsl(212 26% 13% / 0.6)" }}
                          contentStyle={{
                            background: "hsl(212 32% 9%)",
                            border: "1px solid hsl(212 24% 16%)",
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                          labelStyle={{ color: "hsl(210 45% 94%)" }}
                        />
                        <Bar dataKey="points" name="Очки" radius={[0, 4, 4, 0]} maxBarSize={18}>
                          {data.teamBreakdown.map((entry, index) => (
                            <Cell
                              key={entry.id}
                              fill={entry.color ?? CHART_COLORS[index % CHART_COLORS.length]}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </ChartCard>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="size-4 text-primary" />
                    Эффективность
                  </CardTitle>
                  <p className="text-[11.5px] text-ink-dim">Лучшие по очкам за игру</p>
                </CardHeader>
                <CardContent className="space-y-2 pt-1">
                  {[...data.leaderboard]
                    .filter((row) => row.games >= 3)
                    .sort((a, b) => b.pointsPerGame - a.pointsPerGame)
                    .slice(0, 5)
                    .map((row) => (
                      <div key={row.playerId} className="flex items-center justify-between gap-2">
                        <span className="truncate text-[12px]">
                          {row.firstName} {row.lastName}
                        </span>
                        <span className="tabular shrink-0 rounded border border-border bg-surface/40 px-1.5 py-0.5 text-[11px]">
                          {row.pointsPerGame.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  {data.leaderboard.filter((row) => row.games >= 3).length === 0 ? (
                    <p className="text-[12px] text-ink-dim">Нужно минимум 3 матча у игрока</p>
                  ) : null}
                  <Button variant="ghost" size="sm" className="mt-1 w-full justify-between" asChild>
                    <Link to="/players">
                      Открыть профили
                      <ArrowUpRight />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}

      <StatFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        season={season}
        onSaved={async () => {
          setFormOpen(false);
          await queryClient.invalidateQueries({ queryKey: ["stats"] });
          await queryClient.invalidateQueries({ queryKey: ["players"] });
          await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
          await queryClient.invalidateQueries({ queryKey: ["teams"] });
        }}
      />
    </div>
  );
}

function StatFormDialog({
  open,
  onOpenChange,
  season,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  season: string;
  onSaved: () => Promise<void>;
}) {
  const [playerSearch, setPlayerSearch] = useState("");
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<StatForm>({
    resolver: zodResolver(statSchema),
    defaultValues: {
      playerId: "",
      matchId: "",
      season,
      gamesPlayed: "1",
      goals: "0",
      assists: "0",
      penaltyMinutes: "0",
      plusMinus: "0",
      iceTimeMinutes: "0",
    },
  });

  const playerId = watch("playerId");
  const matchId = watch("matchId");

  const { data: players } = useQuery({
    queryKey: ["players", "options", playerSearch],
    queryFn: () =>
      api<ListResponse<PlayerListItem>>(
        `/players${buildQuery({ pageSize: 100, search: playerSearch, sort: "lastName" })}`,
      ),
    enabled: open,
  });

  const { data: matches } = useQuery({
    queryKey: ["matches", "completed-options"],
    queryFn: () => api<ListResponse<Match>>("/matches?pageSize=100&status=COMPLETED"),
    enabled: open,
  });

  useEffect(() => {
    if (open) {
      reset({
        playerId: "",
        matchId: "",
        season,
        gamesPlayed: "1",
        goals: "0",
        assists: "0",
        penaltyMinutes: "0",
        plusMinus: "0",
        iceTimeMinutes: "0",
      });
      setPlayerSearch("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, season]);

  async function onSubmit(values: StatForm) {
    try {
      await api("/stats/records", {
        method: "POST",
        body: {
          playerId: values.playerId,
          matchId: values.matchId || null,
          season: values.season,
          gamesPlayed: Number(values.gamesPlayed || 0),
          goals: Number(values.goals || 0),
          assists: Number(values.assists || 0),
          penaltyMinutes: Number(values.penaltyMinutes || 0),
          plusMinus: Number(values.plusMinus || 0),
          iceTimeMinutes: Number(values.iceTimeMinutes || 0),
        },
      });
      toast.success("Статистика сохранена");
      await onSaved();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Не удалось сохранить статистику");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Статистика игрока</DialogTitle>
          <DialogDescription>
            Привяжите показатели к матчу или внесите сводные данные за сезон. Повторное сохранение
            для того же матча обновит запись.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Игрок" error={errors.playerId?.message}>
              <div className="space-y-1.5">
                <Input
                  value={playerSearch}
                  onChange={(event) => setPlayerSearch(event.target.value)}
                  placeholder="Поиск игрока…"
                  className="h-8 text-[12px]"
                />
                <Select value={playerId} onValueChange={(value) => setValue("playerId", value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Выберите игрока" />
                  </SelectTrigger>
                  <SelectContent>
                    {(players?.data ?? []).map((player) => (
                      <SelectItem key={player.id} value={player.id}>
                        {player.lastName} {player.firstName} · #{player.jerseyNumber ?? "—"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </FormField>

            <FormField label="Матч" error={errors.matchId?.message}>
              <Select
                value={matchId || "none"}
                onValueChange={(value) => setValue("matchId", value === "none" ? "" : value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Без привязки" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Без привязки к матчу</SelectItem>
                  {(matches?.data ?? []).map((match) => (
                    <SelectItem key={match.id} value={match.id}>
                      vs {match.opponent} · {match.ourScore ?? 0}:{match.opponentScore ?? 0}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <FormField label="Сезон" htmlFor="stat-season" error={errors.season?.message}>
              <Input id="stat-season" placeholder="2025/26" {...register("season")} />
            </FormField>
            <FormField label="Матчи" htmlFor="stat-games" error={errors.gamesPlayed?.message}>
              <Input id="stat-games" type="number" min={0} {...register("gamesPlayed")} />
            </FormField>
            <FormField label="Голы" htmlFor="stat-goals" error={errors.goals?.message}>
              <Input id="stat-goals" type="number" min={0} {...register("goals")} />
            </FormField>
            <FormField label="Передачи" htmlFor="stat-assists" error={errors.assists?.message}>
              <Input id="stat-assists" type="number" min={0} {...register("assists")} />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label="Штраф, мин" htmlFor="stat-pim" error={errors.penaltyMinutes?.message}>
              <Input id="stat-pim" type="number" min={0} {...register("penaltyMinutes")} />
            </FormField>
            <FormField label="Плюс / минус" htmlFor="stat-pm" error={errors.plusMinus?.message}>
              <Input id="stat-pm" type="number" {...register("plusMinus")} />
            </FormField>
            <FormField label="Время на льду, мин" htmlFor="stat-ice" error={errors.iceTimeMinutes?.message}>
              <Input id="stat-ice" type="number" min={0} {...register("iceTimeMinutes")} />
            </FormField>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Сохранить статистику
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

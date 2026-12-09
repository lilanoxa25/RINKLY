import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  ClipboardList,
  MapPin,
  Trophy,
  UserCheck,
  Users,
  UserRound,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  formatDate,
  formatTime,
  humanDay,
  POSITION_LABELS,
  STATUS_LABELS,
} from "@/lib/format";
import { Badge, Card, CardContent, CardHeader, CardTitle, Progress, statusVariant } from "@/components/ui";
import { PageHeader } from "@/components/layout/page-header";
import { StatStrip, StatStripItem } from "@/components/shared/stat-card";
import { ChartCard } from "@/components/shared/chart-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/chart-card";
import { AnimatedNumber, Reveal } from "@/components/shared/motion";
import { ResultPill } from "@/components/shared/result-pill";
import type { DashboardData } from "@/types";

const CHART = {
  primary: "hsl(199 100% 65%)",
  success: "hsl(155 69% 55%)",
  warning: "hsl(38 90% 61%)",
  grid: "hsl(212 24% 16%)",
  inkDim: "hsl(212 14% 48%)",
};

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 shadow-overlay">
      <p className="mb-1 text-[11px] font-medium text-ink-soft">{label}</p>
      {payload.map((item) => (
        <p key={item.name} className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
          <span className="size-1.5 rounded-full" style={{ backgroundColor: item.color }} />
          {item.name}: <span className="tabular text-foreground">{item.value}</span>
        </p>
      ))}
    </div>
  );
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 6) return "Доброй ночи";
  if (hour < 12) return "Доброе утро";
  if (hour < 18) return "Добрый день";
  return "Добрый вечер";
}

export function DashboardPage() {
  const { me, isStaff } = useAuth();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api<DashboardData>("/dashboard"),
  });

  if (isLoading) return <PageSkeleton />;

  if (isError || !data) {
    return (
      <EmptyState
        icon={<Activity />}
        title="Не удалось загрузить панель"
        description="Проверьте подключение к API и обновите страницу."
        action={
          <Link to="/" onClick={() => window.location.reload()} className="text-sm text-primary">
            Обновить
          </Link>
        }
      />
    );
  }

  // Запись сезона приходит с бэкенда и всегда согласована:
  // played = wins + losses + draws + otLosses.
  const record = data.seasonRecord ?? {
    played: data.completedMatches,
    wins: data.wins,
    losses: 0,
    draws: 0,
    otLosses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDiff: 0,
    winRate: data.completedMatches > 0 ? Math.round((data.wins / data.completedMatches) * 100) : 0,
  };
  const winRate = record.winRate;

  return (
    <div className="space-y-6">
      <Reveal>
        <PageHeader
          eyebrow={`Сезон ${data.season}`}
          title={`${greeting()}, ${me?.user.firstName ?? "тренер"}`}
          description={`Оперативная сводка клуба «${me?.club.name ?? "RINKLY"}»: состав, расписание, результаты и активность.`}
          actions={
            <>
              <Badge variant="primary" dot>
                {data.counts.upcomingTrainings} тренировок впереди
              </Badge>
              <Link
                to="/schedule"
                className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <CalendarDays className="size-4" />
                Расписание
              </Link>
            </>
          }
        />
      </Reveal>

      <Reveal delay={0.06}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Link to="/players" className="group">
            <StatCardLink
              label="Игроки"
              value={data.counts.players}
              hint="в системе"
              icon={<UserRound />}
              accent="primary"
            />
          </Link>
          <Link to="/teams" className="group">
            <StatCardLink
              label="Команды"
              value={data.counts.teams}
              hint="составов"
              icon={<Users />}
              accent="success"
            />
          </Link>
          <Link to="/coaches" className="group">
            <StatCardLink
              label="Тренеры"
              value={data.counts.coaches}
              hint="в штабе"
              icon={<ClipboardList />}
              accent="warning"
            />
          </Link>
          <Link to={isStaff ? "/attendance" : "/stats"} className="group">
            <StatCardLink
              label="Посещаемость"
              value={`${data.attendanceRate}%`}
              hint="средняя"
              icon={<UserCheck />}
              accent="primary"
            />
          </Link>
        </div>
      </Reveal>

      <Reveal delay={0.1}>
        <StatStrip>
          <StatStripItem label="Очки сезона" value={data.clubStats.points} hint="гол + пас" />
          <StatStripItem label="Голы" value={data.clubStats.goals} hint={`${data.clubStats.games} матчей`} />
          <StatStripItem label="Передачи" value={data.clubStats.assists} />
          <StatStripItem
            label="Штрафные минуты"
            value={data.clubStats.penaltyMinutes}
            hint="2 мин × нарушение"
          />
        </StatStrip>
      </Reveal>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <ChartCard
          title="Активность клуба"
          description="Тренировки и матчи за последние 8 недель"
          action={
            <span className="tabular text-[10.5px] uppercase tracking-[0.14em] text-ink-dim">
              8 недель
            </span>
          }
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.activityChart} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="trainingFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART.primary} stopOpacity={0.28} />
                    <stop offset="100%" stopColor={CHART.primary} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="matchFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART.success} stopOpacity={0.22} />
                    <stop offset="100%" stopColor={CHART.success} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: CHART.inkDim, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  dy={6}
                />
                <YAxis
                  tick={{ fill: CHART.inkDim, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                  width={36}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: CHART.grid }} />
                <Area
                  type="monotone"
                  dataKey="trainings"
                  name="Тренировки"
                  stroke={CHART.primary}
                  strokeWidth={2}
                  fill="url(#trainingFill)"
                />
                <Area
                  type="monotone"
                  dataKey="matches"
                  name="Матчи"
                  stroke={CHART.success}
                  strokeWidth={2}
                  fill="url(#matchFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center gap-4 text-[11px] text-ink-dim">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-primary" /> Тренировки
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-success" /> Матчи
            </span>
          </div>
        </ChartCard>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle>Посещаемость</CardTitle>
                <Badge variant={data.attendanceRate >= 85 ? "success" : "warning"}>
                  {data.attendanceRate}%
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-[116px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.attendanceTrend} margin={{ top: 6, right: 6, left: -32, bottom: 0 }}>
                    <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: CHART.inkDim, fontSize: 9 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} hide />
                    <Tooltip content={<ChartTooltip />} cursor={{ stroke: CHART.grid }} />
                    <Line
                      type="monotone"
                      dataKey="rate"
                      name="Посещаемость, %"
                      stroke={CHART.primary}
                      strokeWidth={2}
                      dot={{ r: 2.5, fill: CHART.primary, strokeWidth: 0 }}
                      activeDot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Результаты сезона</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="tabular text-[26px] font-semibold">{winRate}%</span>
                <span className="text-[11px] text-ink-dim">побед · {record.played} матчей</span>
              </div>
              <Progress value={winRate} />
              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="rounded-md border border-border bg-surface/40 py-2">
                  <p className="tabular text-[15px] font-semibold text-success">
                    <AnimatedNumber value={record.wins} />
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-ink-dim">победы</p>
                </div>
                <div className="rounded-md border border-border bg-surface/40 py-2">
                  <p className="tabular text-[15px] font-semibold text-ink-soft">
                    <AnimatedNumber value={record.draws} />
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-ink-dim">ничьи</p>
                </div>
                <div className="rounded-md border border-border bg-surface/40 py-2">
                  <p className="tabular text-[15px] font-semibold text-[#E86A6A]">
                    <AnimatedNumber value={record.losses + record.otLosses} />
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-ink-dim">
                    поражения{record.otLosses > 0 ? ` (+${record.otLosses} ОТ)` : ""}
                  </p>
                </div>
              </div>
              {data.recentMatches.length > 0 ? (
                <ul className="space-y-1 pt-1">
                  {data.recentMatches.slice(0, 3).map((match) => (
                    <li
                      key={match.id}
                      className="flex items-center gap-2 rounded-md px-1.5 py-1.5 text-[12px] transition-colors hover:bg-surface/50"
                    >
                      <ResultPill outcome={match.outcome} overtime={match.overtime} />
                      <span className="min-w-0 flex-1 truncate text-ink-soft">
                        {match.isHome ? "Дома" : "В гостях"} · {match.opponent}
                      </span>
                      <span className="tabular font-semibold">
                        {match.ourScore}:{match.opponentScore}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Ближайшие тренировки</CardTitle>
              <p className="mt-0.5 text-[11.5px] text-ink-dim">Следующие занятия по расписанию</p>
            </div>
            <Link to="/schedule" className="text-[11.5px] text-primary hover:underline">
              Все
            </Link>
          </CardHeader>
          <CardContent className="pt-1">
            {data.upcomingTrainings.length === 0 ? (
              <EmptyState compact icon={<CalendarDays />} title="Тренировок пока нет" />
            ) : (
              <ul className="divide-y divide-border/70">
                {data.upcomingTrainings.map((training) => (
                  <li key={training.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="flex w-11 shrink-0 flex-col items-center rounded-md border border-border bg-surface/40 py-1.5">
                      <span className="text-[9px] uppercase tracking-wider text-ink-dim">
                        {humanDay(training.startsAt)}
                      </span>
                      <span className="tabular text-[13px] font-semibold">{formatTime(training.startsAt)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium">{training.title}</p>
                      <p className="flex items-center gap-1.5 text-[11px] text-ink-dim">
                        <span className="truncate">{training.team.name}</span>
                        <span aria-hidden>·</span>
                        <MapPin className="size-3" />
                        <span className="truncate">{training.location}</span>
                      </p>
                    </div>
                    <Badge variant="outline">{training._count?.attendance ?? 0} отм.</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Предстоящие матчи</CardTitle>
              <p className="mt-0.5 text-[11.5px] text-ink-dim">Готовьте состав заранее</p>
            </div>
            <Link to="/matches" className="text-[11.5px] text-primary hover:underline">
              Все
            </Link>
          </CardHeader>
          <CardContent className="pt-1">
            {data.upcomingMatches.length === 0 ? (
              <EmptyState compact icon={<Trophy />} title="Матчи не запланированы" />
            ) : (
              <ul className="divide-y divide-border/70">
                {data.upcomingMatches.map((match) => (
                  <li key={match.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="flex w-11 shrink-0 flex-col items-center rounded-md border border-border bg-surface/40 py-1.5">
                      <span className="text-[9px] uppercase tracking-wider text-ink-dim">
                        {formatDate(match.startsAt).slice(0, 5)}
                      </span>
                      <span className="tabular text-[12px] font-semibold">{formatTime(match.startsAt)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium">
                        {match.isHome ? "Дома" : "В гостях"} · {match.opponent}
                      </p>
                      <p className="truncate text-[11px] text-ink-dim">
                        {match.team.name} · {match.location}
                      </p>
                    </div>
                    <Badge variant={statusVariant(match.status)}>
                      {match.status === "LIVE" ? <span className="live-dot size-1.5 rounded-full bg-current" aria-hidden /> : null}
                      {STATUS_LABELS[match.status]}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Лидеры по очкам</CardTitle>
            <Link to="/stats" className="text-[11.5px] text-primary hover:underline">
              Статистика
            </Link>
          </CardHeader>
          <CardContent className="space-y-1 pt-1">
            {data.topScorers.length === 0 ? (
              <EmptyState compact icon={<Activity />} title="Статистика ещё не внесена" />
            ) : (
              data.topScorers.map((player, index) => (
                <div
                  key={player.playerId}
                  className="flex items-center gap-3 rounded-md px-1 py-2 transition-colors hover:bg-surface/50"
                >
                  <span className="tabular w-5 text-center text-[12px] text-ink-dim">{index + 1}</span>
                  <span className="flex size-8 items-center justify-center rounded-md border border-border bg-secondary text-[11px] font-semibold">
                    {player.name
                      .split(" ")
                      .map((part) => part[0])
                      .join("")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium">{player.name}</p>
                    <p className="text-[10.5px] uppercase tracking-wider text-ink-dim">
                      {POSITION_LABELS[player.position]}
                    </p>
                  </div>
                  <span className="tabular text-[12px] text-ink-soft">
                    {player.goals}+{player.assists}
                  </span>
                  <span className="tabular w-8 text-right text-[13px] font-semibold text-primary">
                    {player.points}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Последние действия</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {data.recentActivity.length === 0 ? (
              <EmptyState compact icon={<Activity />} title="Журнал пуст" />
            ) : (
              <ol className="relative space-y-3 border-l border-border/70 pl-4">
                {data.recentActivity.map((item) => (
                  <li key={item.id} className="relative">
                    <span className="absolute -left-[21px] top-1.5 size-2 rounded-full border border-background bg-primary/70" />
                    <p className="text-[12px] text-ink-soft">{item.message ?? item.entity}</p>
                    <p className="mt-0.5 text-[10.5px] text-ink-dim">
                      {item.user ? `${item.user.firstName} ${item.user.lastName}` : "Система"}
                      {" · "}
                      {formatDate(item.createdAt)} {formatTime(item.createdAt)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>Команды клуба</CardTitle>
          <Link to="/teams" className="inline-flex items-center gap-1 text-[11.5px] text-primary hover:underline">
            Управлять <ArrowUpRight className="size-3" />
          </Link>
        </CardHeader>
        <CardContent className="grid gap-2 pt-0 sm:grid-cols-2 lg:grid-cols-3">
          {data.teams.length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-3">
              <EmptyState compact icon={<Users />} title="В клубе пока нет команд" />
            </div>
          ) : (
            data.teams.map((team) => (
              <Link
                key={team.id}
                to="/teams"
                className="flex items-center gap-3 rounded-md border border-border bg-surface/30 px-3 py-2.5 transition-colors hover:border-primary/30 hover:bg-surface/60"
              >
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: team.color ?? "#4CC2FF" }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-medium">{team.name}</span>
                  <span className="block text-[10.5px] text-ink-dim">{team.players} игроков</span>
                </span>
                <span className="tabular text-[11px] text-ink-dim">
                  {data.season}
                </span>
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCardLink({
  label,
  value,
  hint,
  icon,
  accent,
}: {
  label: string;
  value: number | string;
  hint: string;
  icon: React.ReactNode;
  accent: "primary" | "success" | "warning";
}) {
  const accentClass =
    accent === "primary"
      ? "text-primary bg-primary/10 border-primary/20"
      : accent === "success"
        ? "text-success bg-success/10 border-success/20"
        : "text-warning bg-warning/10 border-warning/20";

  return (
    <Card className="h-full transition-colors group-hover:border-primary/25">
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div className="space-y-2">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-dim">{label}</p>
          <div className="flex items-end gap-2">
            {typeof value === "number" ? (
              <AnimatedNumber value={value} className="text-[26px] font-semibold leading-none" />
            ) : (
              <span className="tabular text-[26px] font-semibold leading-none">{value}</span>
            )}
            <span className="pb-0.5 text-[11px] text-ink-dim">{hint}</span>
          </div>
        </div>
        <span className={`flex size-8 items-center justify-center rounded-md border [&_svg]:size-4 ${accentClass}`}>
          {icon}
        </span>
      </CardContent>
    </Card>
  );
}

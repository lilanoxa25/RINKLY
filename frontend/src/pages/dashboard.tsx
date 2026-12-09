import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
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

/** Живой обратный отсчёт до ближайшего события. */
function useCountdown(target?: string): string {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!target) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [target]);
  if (!target) return "";
  const diff = new Date(target).getTime() - now;
  if (diff <= 0) return "Начался";
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);
  if (days > 0) return `через ${days} д ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  return `через ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Круговой gauge процента побед с анимированной дугой. */
function WinRateRing({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(100, Math.max(0, value));
  return (
    <div className="relative size-[104px] shrink-0">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="hsl(212 24% 16%)" strokeWidth="7" />
        <motion.circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="url(#ringIce)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference - (circumference * progress) / 100 }}
          transition={{ duration: reduce ? 0 : 1.1, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
        />
        <defs>
          <linearGradient id="ringIce" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="hsl(199 100% 78%)" />
            <stop offset="100%" stopColor="hsl(199 100% 55%)" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tabular text-ice text-[24px] font-bold leading-none">
          <AnimatedNumber value={value} />
          <span className="text-[13px]">%</span>
        </span>
        <span className="mt-0.5 text-[9px] uppercase tracking-[0.14em] text-ink-dim">побед</span>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { me, isStaff } = useAuth();
  const reduce = useReducedMotion();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api<DashboardData>("/dashboard"),
  });

  // Хуки вызываются до любых условных выходов (правила хуков).
  const nextMatch = data?.upcomingMatches[0];
  const countdown = useCountdown(nextMatch?.startsAt);

  if (isLoading) return <PageSkeleton />;  if (isError || !data) {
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
      {/* Hero: приветствие + gauge процента побед + отсчёт до ближайшего матча */}
      <Reveal>
        <section className="sheen card-glow relative overflow-hidden rounded-xl border border-border bg-card/70 p-5 sm:p-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-ink-dim">
                Сезон {data.season}
                <span className="h-px w-8 bg-primary/50" aria-hidden />
                {me?.club.name}
              </p>
              <h1 className="mt-2 font-display text-[30px] font-bold leading-[1.05] tracking-tight sm:text-[38px]">
                <span className="text-foreground">{greeting()}, </span>
                <span className="text-ice">{me?.user.firstName ?? "тренер"}</span>
              </h1>
              <p className="mt-2 max-w-xl text-[12.5px] leading-relaxed text-ink-soft">
                Оперативная сводка клуба «{me?.club.name ?? "RINKLY"}»: состав, расписание,
                результаты и активность.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge variant="primary" dot>
                  {data.counts.upcomingTrainings} тренировок впереди
                </Badge>
                {nextMatch ? (
                  <Badge variant={nextMatch.status === "LIVE" ? "warning" : "outline"} dot>
                    {nextMatch.isHome ? "Дома" : "В гостях"} vs {nextMatch.opponent}
                  </Badge>
                ) : null}
                <Link
                  to="/schedule"
                  className="btn-shine inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-[13px] font-medium text-primary-foreground transition-transform hover:-translate-y-px hover:bg-primary/90"
                >
                  <CalendarDays className="size-4" />
                  Расписание
                </Link>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-5 self-start lg:self-auto">
              <WinRateRing value={winRate} />
              <div className="space-y-1.5">
                <p className="text-[10px] uppercase tracking-[0.14em] text-ink-dim">Ближайший матч</p>
                {nextMatch ? (
                  <>
                    <p className="font-display text-[16px] font-semibold leading-tight">
                      vs {nextMatch.opponent}
                    </p>
                    <p className="tabular text-[13px] text-primary" aria-live="off">
                      {countdown}
                    </p>
                    <p className="text-[10.5px] text-ink-dim">
                      {humanDay(nextMatch.startsAt)} · {formatTime(nextMatch.startsAt)}
                    </p>
                  </>
                ) : (
                  <p className="text-[12px] text-ink-dim">Нет запланированных матчей</p>
                )}
              </div>
            </div>
          </div>
        </section>
      </Reveal>

      <Reveal delay={0.06}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { to: "/players", label: "Игроки", value: data.counts.players, hint: "в системе", icon: <UserRound />, accent: "primary" as const },
            { to: "/teams", label: "Команды", value: data.counts.teams, hint: "составов", icon: <Users />, accent: "success" as const },
            { to: "/coaches", label: "Тренеры", value: data.counts.coaches, hint: "в штабе", icon: <ClipboardList />, accent: "warning" as const },
            { to: isStaff ? "/attendance" : "/stats", label: "Посещаемость", value: `${data.attendanceRate}%`, hint: "средняя", icon: <UserCheck />, accent: "primary" as const },
          ].map((item, index) => (
            <motion.div
              key={item.label}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.06 + index * 0.06, ease: [0.16, 1, 0.3, 1] }}
            >
              <Link to={item.to} className="group block h-full">
                <StatCardLink
                  label={item.label}
                  value={item.value}
                  hint={item.hint}
                  icon={item.icon}
                  accent={item.accent}
                />
              </Link>
            </motion.div>
          ))}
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
    <Card className="card-lift h-full group-hover:border-primary/25">
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div className="space-y-2">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-dim">{label}</p>
          <div className="flex items-end gap-2">
            {typeof value === "number" ? (
              <AnimatedNumber value={value} className="text-ice text-[26px] font-semibold leading-none" />
            ) : (
              <span className="text-ice tabular text-[26px] font-semibold leading-none">{value}</span>
            )}
            <span className="pb-0.5 text-[11px] text-ink-dim">{hint}</span>
          </div>
        </div>
        <span
          className={`flex size-8 items-center justify-center rounded-md border transition-transform duration-200 group-hover:scale-110 [&_svg]:size-4 ${accentClass}`}
        >
          {icon}
        </span>
      </CardContent>
    </Card>
  );
}

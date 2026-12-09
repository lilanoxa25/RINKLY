import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  CalendarDays,
  CalendarPlus,
  CircleX,
  Dumbbell,
  Home,
  Plane,
  Radar,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
  UserCheck,
  UserRound,
  Wallet,
} from "lucide-react";
import { api } from "@/lib/api";
import { formatShortDate, formatTime, formatRelative, humanDay } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui";
import { EmptyState } from "@/components/shared/empty-state";
import { Reveal } from "@/components/shared/motion";
import { ResultPill } from "@/components/shared/result-pill";
import type { PulseEvent, PulseKind, PulseResponse, WeeklySummary } from "@/types";

const KIND_META: Record<PulseKind, { icon: React.ReactNode; tone: string }> = {
  match_result: { icon: <Trophy />, tone: "text-success bg-success/10 border-success/25" },
  match_scheduled: { icon: <CalendarPlus />, tone: "text-primary bg-primary/10 border-primary/25" },
  roster: { icon: <UserRound />, tone: "text-primary bg-primary/10 border-primary/25" },
  training: { icon: <Dumbbell />, tone: "text-primary bg-primary/10 border-primary/25" },
  training_cancelled: { icon: <CircleX />, tone: "text-destructive bg-destructive/10 border-destructive/25" },
  attendance: { icon: <UserCheck />, tone: "text-warning bg-warning/10 border-warning/25" },
  stats: { icon: <TrendingUp />, tone: "text-primary bg-primary/10 border-primary/25" },
  milestone: { icon: <Sparkles />, tone: "text-success bg-success/10 border-success/25" },
  finance: { icon: <Wallet />, tone: "text-ink-soft bg-secondary border-border" },
};

export function PulsePage() {
  const reduce = useReducedMotion();
  const { data: pulse, isLoading } = useQuery({
    queryKey: ["pulse"],
    queryFn: () => api<PulseResponse>("/pulse"),
    refetchInterval: 60_000,
  });

  const { data: weekly } = useQuery({
    queryKey: ["pulse", "weekly"],
    queryFn: () => api<WeeklySummary>("/pulse/weekly"),
  });

  if (isLoading) {
    return (
      <div className="space-y-5">
        <h1 className="font-display text-[30px] font-bold leading-tight tracking-tight">
          <span className="text-foreground">RINKLY </span>
          <span className="text-ice">PULSE</span>
        </h1>
        <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
          <Skeleton className="h-96 rounded-lg" />
          <Skeleton className="h-96 rounded-lg" />
        </div>
      </div>
    );
  }

  const upcomingCount =
    (pulse?.upcoming.matches.length ?? 0) + (pulse?.upcoming.trainings.length ?? 0);

  return (
    <div className="space-y-5">
      <Reveal>
        <div className="flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <p className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-primary/80">
              <Radar className="ping size-3.5 rounded-full" />
              {pulse ? `Обновлено ${formatRelative(pulse.generatedAt)}` : "Центр активности"}
            </p>
            <h1 className="font-display text-[30px] font-bold leading-tight tracking-tight sm:text-[34px]">
              <span className="text-foreground">RINKLY </span>
              <span className="text-ice">PULSE</span>
            </h1>
            <p className="max-w-xl text-[12.5px] leading-relaxed text-ink-soft">
              Живой центр активности клуба: события, результаты и напоминания — собраны из
              реальных данных.
            </p>
          </div>
          <Badge variant="primary" dot className="ping w-fit px-3 py-1">
            {upcomingCount} событий впереди
          </Badge>
        </div>
      </Reveal>

      {weekly ? <WeeklyDigest summary={weekly} /> : null}

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Reveal>
          <Card className="h-full">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Radar className="size-4 text-primary" />
                  Лента событий
                </CardTitle>
                <p className="mt-0.5 text-[11.5px] text-ink-dim">
                  Матчи, состав, тренировки, посещаемость и результативность
                </p>
              </div>
            </CardHeader>
            <CardContent className="pt-1">
              {!pulse || pulse.feed.length === 0 ? (
                <EmptyState
                  icon={<Activity />}
                  title="Событий пока нет"
                  description="Как только в клубе произойдут изменения — матчи, состав, тренировки — они появятся здесь."
                />
              ) : (
                <ul className="space-y-1">
                  {pulse.feed.map((event, index) => (
                    <motion.li
                      key={event.id}
                      initial={reduce ? { opacity: 0 } : { opacity: 0, x: -10 }}
                      animate={reduce ? { opacity: 1 } : { opacity: 1, x: 0 }}
                      transition={{ duration: 0.35, delay: Math.min(index * 0.04, 0.4), ease: [0.16, 1, 0.3, 1] }}
                    >
                      <FeedRow event={event} highlight={index === 0} />
                    </motion.li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </Reveal>

        <div className="space-y-4">
          <Reveal delay={0.05}>
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle>Предстоящее</CardTitle>
                <Link to="/schedule" className="text-[11.5px] text-primary hover:underline">
                  Расписание
                </Link>
              </CardHeader>
              <CardContent className="space-y-2 pt-1">
                {(pulse?.upcoming.matches.length ?? 0) === 0 &&
                (pulse?.upcoming.trainings.length ?? 0) === 0 ? (
                  <p className="py-4 text-center text-[12px] text-ink-dim">
                    Ближайших событий нет
                  </p>
                ) : null}
                {pulse?.upcoming.matches.map((match) => (
                  <Link
                    key={match.id}
                    to="/matches"
                    className={cn(
                      "flex items-center gap-2.5 rounded-md border px-3 py-2.5 transition-colors",
                      match.startsSoon
                        ? "border-warning/40 bg-warning/[0.06]"
                        : "border-border bg-surface/40 hover:bg-surface/70",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-9 shrink-0 flex-col items-center justify-center rounded-md border",
                        match.startsSoon
                          ? "border-warning/40 text-warning"
                          : "border-border bg-card",
                      )}
                    >
                      <span className="tabular text-[12px] font-semibold leading-none">
                        {formatTime(match.startsAt)}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 truncate text-[12.5px] font-medium">
                        {match.isHome ? <Home className="size-3 shrink-0 text-ink-dim" /> : <Plane className="size-3 shrink-0 text-ink-dim" />}
                        vs {match.opponent}
                      </span>
                      <span className="block truncate text-[11px] text-ink-dim">
                        {match.team.name} · {humanDay(match.startsAt)} · {match.location}
                      </span>
                    </span>
                    {match.startsSoon ? <Badge variant="warning">Скоро</Badge> : null}
                  </Link>
                ))}
                {pulse?.upcoming.trainings.map((training) => (
                  <Link
                    key={training.id}
                    to="/schedule"
                    className={cn(
                      "flex items-center gap-2.5 rounded-md border px-3 py-2.5 transition-colors",
                      training.startsSoon
                        ? "border-warning/40 bg-warning/[0.06]"
                        : "border-border bg-surface/40 hover:bg-surface/70",
                    )}
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-card">
                      <CalendarDays className="size-4 text-ink-dim" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-medium">{training.title}</span>
                      <span className="block truncate text-[11px] text-ink-dim">
                        {training.team.name} · {humanDay(training.startsAt)} {formatTime(training.startsAt)}
                      </span>
                    </span>
                    {training.startsSoon ? <Badge variant="warning">Скоро</Badge> : null}
                  </Link>
                ))}
              </CardContent>
            </Card>
          </Reveal>

          <Reveal delay={0.1}>
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle>Последние результаты</CardTitle>
                <Link to="/matches" className="text-[11.5px] text-primary hover:underline">
                  Все матчи
                </Link>
              </CardHeader>
              <CardContent className="pt-1">
                {!pulse || pulse.results.length === 0 ? (
                  <p className="py-4 text-center text-[12px] text-ink-dim">Результатов пока нет</p>
                ) : (
                  <ul className="divide-y divide-border/70">
                    {pulse.results.map((match) => (
                      <li key={match.id} className="flex items-center gap-2.5 py-2.5 first:pt-0 last:pb-0">
                        <ResultPill outcome={match.outcome} overtime={match.overtime} withLabel />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-medium">vs {match.opponent}</span>
                          <span className="block truncate text-[11px] text-ink-dim">
                            {match.team.name} · {formatShortDate(match.startsAt)}
                          </span>
                        </span>
                        <span className="tabular text-[14px] font-semibold">
                          {match.ourScore}
                          <span className="mx-0.5 text-ink-dim">:</span>
                          {match.opponentScore}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </Reveal>
        </div>
      </div>
    </div>
  );
}

function FeedRow({ event, highlight }: { event: PulseEvent; highlight?: boolean }) {
  const meta = KIND_META[event.kind] ?? KIND_META.stats;
  const content = (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-md border transition-transform duration-200 group-hover:-translate-y-0.5 [&_svg]:size-3.5",
        meta.tone,
      )}
    >
      {meta.icon}
    </span>
  );
  const inner = (
    <>
      {content}
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="truncate text-[12.5px] font-medium">{event.title}</span>
          <span className="tabular shrink-0 text-[10px] text-ink-dim">
            {formatRelative(event.createdAt)}
          </span>
        </span>
        <span className="block truncate text-[11.5px] text-ink-soft">{event.message}</span>
      </span>
    </>
  );

  return (
    <div>
      {event.link ? (
        <Link
          to={event.link}
          className={cn(
            "group flex items-center gap-2.5 rounded-md px-2 py-2.5 transition-colors hover:bg-surface/60",
            highlight && "bg-primary/[0.04]",
          )}
        >
          {inner}
        </Link>
      ) : (
        <div className="flex items-center gap-2.5 px-2 py-2.5">{inner}</div>
      )}
    </div>
  );
}

/** Еженедельная сводка клуба — полностью из реальных данных недели. */
function WeeklyDigest({ summary }: { summary: WeeklySummary }) {
  const { record } = summary.matches;
  return (
    <Reveal>
      <Card className="card-glow">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" />
              Сводка недели
            </CardTitle>
            <span className="tabular text-[11px] text-ink-dim">
              {formatShortDate(summary.weekStart)} — {formatShortDate(summary.weekEnd)}
            </span>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 pt-0 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md border border-border bg-surface/40 p-3">
            <p className="text-[10px] uppercase tracking-[0.12em] text-ink-dim">Матчи недели</p>
            <p className="tabular mt-1 text-[18px] font-semibold">
              {record.wins}
              <span className="mx-1 text-[12px] text-ink-dim">В</span>
              {record.draws}
              <span className="mx-1 text-[12px] text-ink-dim">Н</span>
              {record.losses}
              <span className="mx-1 text-[12px] text-ink-dim">П</span>
            </p>
            <p className="mt-0.5 text-[11px] text-ink-dim">
              {record.played > 0 ? `разница шайб ${record.goalsFor}:${record.goalsAgainst}` : "матчей не было"}
            </p>
          </div>
          <div className="rounded-md border border-border bg-surface/40 p-3">
            <p className="text-[10px] uppercase tracking-[0.12em] text-ink-dim">Тренировки</p>
            <p className="tabular mt-1 text-[18px] font-semibold">{summary.trainings.held}</p>
            <p className="mt-0.5 text-[11px] text-ink-dim">
              {summary.trainings.attendanceRate !== null
                ? `посещаемость ${summary.trainings.attendanceRate}%`
                : "отметок нет"}
            </p>
          </div>
          <div className="rounded-md border border-border bg-surface/40 p-3">
            <p className="text-[10px] uppercase tracking-[0.12em] text-ink-dim">Бомбардир недели</p>
            {summary.topScorer ? (
              <>
                <p className="mt-1 truncate text-[13px] font-medium">{summary.topScorer.name}</p>
                <p className="tabular text-[11px] text-ink-dim">
                  {summary.topScorer.goals} + {summary.topScorer.assists} = {summary.topScorer.points} очк.
                </p>
              </>
            ) : (
              <p className="mt-1 text-[13px] text-ink-dim">—</p>
            )}
          </div>
          <div className="rounded-md border border-border bg-surface/40 p-3">
            <p className="text-[10px] uppercase tracking-[0.12em] text-ink-dim">Сезон</p>
            <p className="tabular mt-1 text-[18px] font-semibold">
              {summary.seasonTotals.goals + summary.seasonTotals.assists}
              <span className="ml-1 text-[12px] text-ink-dim">очк.</span>
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-dim">
              <ShieldCheck className="size-3" />
              {summary.seasonTotals.games} матчей в системе
            </p>
          </div>
        </CardContent>
      </Card>
    </Reveal>
  );
}

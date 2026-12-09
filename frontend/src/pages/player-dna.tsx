import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  BarChart3,
  CalendarCheck,
  Dna,
  Shirt,
  Trophy,
  UserCheck,
  UserRound,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import { formatDate, formatShortDate, POSITION_LABELS, STATUS_LABELS } from "@/lib/format";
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
  Progress,
  Skeleton,
  statusVariant,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { EmptyState } from "@/components/shared/empty-state";
import { AnimatedNumber, Reveal } from "@/components/shared/motion";
import { ResultPill } from "@/components/shared/result-pill";
import type { PlayerDetail } from "@/types";

/**
 * PLAYER DNA — расширенный профиль хоккеиста. Вся визуализация строится
 * exclusively из реальных per-match строк PlayerStatistics и отметок
 * посещаемости; показатели, которых нет в базе, не отображаются.
 */

const CHART = {
  primary: "hsl(199 100% 65%)",
  success: "hsl(155 69% 55%)",
  grid: "hsl(212 24% 16%)",
  inkDim: "hsl(212 14% 48%)",
};

interface MatchRow {
  id: string;
  opponent: string;
  startsAt: string;
  goals: number;
  assists: number;
  penaltyMinutes: number;
  plusMinus: number;
  outcome: "WIN" | "LOSS" | "DRAW";
  overtime: boolean;
}

export function PlayerDnaPage() {
  const { id } = useParams<{ id: string }>();
  const { data: player, isLoading, isError } = useQuery({
    queryKey: ["player", id],
    queryFn: () => api<PlayerDetail>(`/players/${id}`),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 rounded-lg" />
        <Skeleton className="h-72 rounded-lg" />
      </div>
    );
  }
  if (isError || !player) {
    return (
      <EmptyState
        icon={<UserRound />}
        title="Игрок не найден"
        action={
          <Button variant="outline" asChild>
            <Link to="/players">
              <ArrowLeft /> К картотеке
            </Link>
          </Button>
        }
      />
    );
  }

  // Реальные матчи игрока: только per-match строки с привязанным завершённым матчем.
  const matchRows: MatchRow[] = player.statistics
    .filter((row) => row.match && row.gamesPlayed > 0)
    .map((row) => {
      const ours = row.match!.isHome ? row.match!.homeScore : row.match!.awayScore;
      const theirs = row.match!.isHome ? row.match!.awayScore : row.match!.homeScore;
      return {
        id: row.id,
        opponent: row.match!.opponent,
        startsAt: row.match!.startsAt,
        goals: row.goals,
        assists: row.assists,
        penaltyMinutes: row.penaltyMinutes,
        plusMinus: row.plusMinus,
        outcome: (ours > theirs ? "WIN" : ours < theirs ? "LOSS" : "DRAW") as MatchRow["outcome"],
        overtime: row.match!.overtime ?? false,
      };
    })
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  // Кумулятивная динамика результативности по матчам сезона.
  let cumGoals = 0;
  let cumAssists = 0;
  const progression = matchRows.map((row, index) => {
    cumGoals += row.goals;
    cumAssists += row.assists;
    return {
      label: formatShortDate(row.startsAt),
      goals: cumGoals,
      assists: cumAssists,
      points: cumGoals + cumAssists,
      matchPoints: row.goals + row.assists,
      opponent: row.opponent,
      index: index + 1,
    };
  });

  // История достижений — вычисляется из накопленных сумм (реальные отметки).
  const achievements: Array<{ icon: React.ReactNode; title: string; detail: string; date: string }> = [];
  if (matchRows.length > 0) {
    const first = matchRows[0];
    achievements.push({
      icon: <Shirt className="size-3.5" />,
      title: "Первый матч в системе",
      detail: `vs ${first.opponent}`,
      date: first.startsAt,
    });
  }
  const goalMarks = [1, 5, 10, 15, 20, 25, 30];
  const pointMarks = [5, 10, 20, 30, 50, 75];
  let seenGoals = 0;
  let seenPoints = 0;
  for (const row of matchRows) {
    const prevGoals = seenGoals;
    const prevPoints = seenPoints;
    seenGoals += row.goals;
    seenPoints += row.goals + row.assists;
    const goalMark = goalMarks.find((mark) => prevGoals < mark && seenGoals >= mark);
    if (goalMark) {
      achievements.push({
        icon: <Trophy className="size-3.5" />,
        title: `${goalMark} голов в сезоне`,
        detail: `Матч с «${row.opponent}»`,
        date: row.startsAt,
      });
    }
    const pointMark = pointMarks.find((mark) => prevPoints < mark && seenPoints >= mark);
    if (pointMark) {
      achievements.push({
        icon: <BarChart3 className="size-3.5" />,
        title: `${pointMark} очков в сезоне`,
        detail: `Матч с «${row.opponent}»`,
        date: row.startsAt,
      });
    }
  }
  achievements.sort((a, b) => b.date.localeCompare(a.date));

  const attendanceTotal = player.attendance.length;
  const attendancePresent = player.attendance.filter((row) => row.status === "PRESENT").length;

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" className="-ml-2" asChild>
        <Link to="/players">
          <ArrowLeft /> Картотека
        </Link>
      </Button>

      {/* Hero */}
      <Reveal>
        <Card className="card-glow overflow-hidden">
          <CardContent className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar className="size-20 border border-border">
                  {player.photoUrl ? <AvatarImage src={player.photoUrl} alt="" /> : null}
                  <AvatarFallback className="text-[20px] font-semibold">
                    {initials(player.firstName, player.lastName)}
                  </AvatarFallback>
                </Avatar>
                {player.jerseyNumber !== null ? (
                  <span className="tabular absolute -bottom-1.5 -right-1.5 flex size-8 items-center justify-center rounded-md border border-primary/40 bg-background text-[13px] font-bold text-primary">
                    {player.jerseyNumber}
                  </span>
                ) : null}
              </div>
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-[10.5px] uppercase tracking-[0.16em] text-ink-dim">
                  <Dna className="size-3.5 text-primary" /> PLAYER DNA
                </p>
                <h1 className="mt-1 truncate font-display text-[24px] font-bold leading-tight">
                  {player.firstName} <span className="text-ice">{player.lastName}</span>
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11.5px] text-ink-soft">
                  <span>{POSITION_LABELS[player.position]}</span>
                  <span aria-hidden>·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="size-1.5 rounded-full"
                      style={{ backgroundColor: player.team?.color ?? "#4CC2FF" }}
                    />
                    {player.team?.name ?? "Без команды"}
                  </span>
                  <span aria-hidden>·</span>
                  <span>{player.age} лет</span>
                  <Badge variant={statusVariant(player.status)}>{STATUS_LABELS[player.status]}</Badge>
                </div>
              </div>
            </div>
            <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4 sm:border-l sm:border-border sm:pl-5">
              {[
                { label: "Матчи", value: player.totals.games, tone: "" },
                { label: "Голы", value: player.totals.goals, tone: "text-primary" },
                { label: "Передачи", value: player.totals.assists, tone: "" },
                { label: "Очки", value: player.totals.points, tone: "text-success" },
              ].map((item) => (
                <div key={item.label} className="rounded-md border border-border bg-surface/40 p-2.5 text-center">
                  <p className={cn("tabular text-[20px] font-semibold leading-none", item.tone)}>
                    <AnimatedNumber value={item.value} />
                  </p>
                  <p className="mt-1 text-[9.5px] uppercase tracking-wider text-ink-dim">{item.label}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </Reveal>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          {/* Динамика результативности */}
          <Reveal delay={0.05}>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Динамика результативности</CardTitle>
                <p className="text-[11.5px] text-ink-dim">
                  Накопленные голы, передачи и очки по матчам сезона
                  {matchRows.length > 0 ? ` · ${matchRows.length} матчей` : ""}
                </p>
              </CardHeader>
              <CardContent>
                {progression.length === 0 ? (
                  <EmptyState compact icon={<BarChart3 />} title="Матчей с статистикой пока нет" />
                ) : (
                  <div className="h-[220px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={progression} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
                        <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="index" tick={{ fill: CHART.inkDim, fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: CHART.inkDim, fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} width={34} />
                        <Tooltip
                          contentStyle={{
                            background: "hsl(212 32% 9%)",
                            border: "1px solid hsl(212 24% 16%)",
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                          labelFormatter={(_, payload) => {
                            const item = payload?.[0]?.payload as (typeof progression)[number] | undefined;
                            return item ? `Матч ${item.index}: vs ${item.opponent}` : "";
                          }}
                          labelStyle={{ color: "hsl(210 45% 94%)" }}
                        />
                        <Line type="monotone" dataKey="points" name="Очки (накоп.)" stroke={CHART.primary} strokeWidth={2} dot={false} />
                        <Line type="monotone" dataKey="goals" name="Голы (накоп.)" stroke={CHART.success} strokeWidth={1.6} dot={false} />
                        <Line type="monotone" dataKey="assists" name="Передачи (накоп.)" stroke="hsl(38 90% 61%)" strokeWidth={1.6} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </Reveal>

          {/* Очки по матчам */}
          <Reveal delay={0.08}>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Результативность по матчам</CardTitle>
              </CardHeader>
              <CardContent>
                {progression.length === 0 ? (
                  <EmptyState compact icon={<BarChart3 />} title="Нет данных" />
                ) : (
                  <div className="h-[180px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={progression} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
                        <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="index" tick={{ fill: CHART.inkDim, fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: CHART.inkDim, fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} width={34} />
                        <Tooltip
                          cursor={{ fill: "hsl(212 26% 13% / 0.6)" }}
                          contentStyle={{
                            background: "hsl(212 32% 9%)",
                            border: "1px solid hsl(212 24% 16%)",
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                          labelFormatter={(_, payload) => {
                            const item = payload?.[0]?.payload as (typeof progression)[number] | undefined;
                            return item ? `Матч ${item.index}: vs ${item.opponent}` : "";
                          }}
                          labelStyle={{ color: "hsl(210 45% 94%)" }}
                        />
                        <Bar dataKey="matchPoints" name="Очки в матче" fill={CHART.primary} radius={[3, 3, 0, 0]} maxBarSize={16} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </Reveal>

          {/* История матчей */}
          <Reveal delay={0.1}>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>История матчей</CardTitle>
              </CardHeader>
              <CardContent className="px-0 pb-0">
                {matchRows.length === 0 ? (
                  <div className="border-t border-border px-4 py-6 text-center text-[12.5px] text-ink-dim">
                    Матчей с внесённой статистикой пока нет
                  </div>
                ) : (
                  <div className="overflow-x-auto border-t border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Дата</TableHead>
                          <TableHead>Соперник</TableHead>
                          <TableHead className="text-right">Г</TableHead>
                          <TableHead className="text-right">П</TableHead>
                          <TableHead className="text-right">Штр</TableHead>
                          <TableHead className="text-right">+/−</TableHead>
                          <TableHead className="text-right">Итог</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {[...matchRows].reverse().map((row) => (
                          <TableRow key={row.id}>
                            <TableCell className="tabular text-[11.5px] text-ink-dim">
                              {formatShortDate(row.startsAt)}
                            </TableCell>
                            <TableCell className="text-[12.5px] font-medium">{row.opponent}</TableCell>
                            <TableCell className="tabular text-right">{row.goals}</TableCell>
                            <TableCell className="tabular text-right">{row.assists}</TableCell>
                            <TableCell className="tabular text-right text-ink-soft">{row.penaltyMinutes}</TableCell>
                            <TableCell
                              className={cn(
                                "tabular text-right",
                                row.plusMinus > 0 ? "text-success" : row.plusMinus < 0 ? "text-destructive" : "text-ink-soft",
                              )}
                            >
                              {row.plusMinus > 0 ? "+" : ""}
                              {row.plusMinus}
                            </TableCell>
                            <TableCell className="text-right">
                              <ResultPill outcome={row.outcome} overtime={row.overtime} />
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
        </div>

        <div className="space-y-4">
          {/* Посещаемость */}
          <Reveal delay={0.06}>
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="flex items-center gap-2">
                  <CalendarCheck className="size-4 text-primary" />
                  Посещаемость
                </CardTitle>
                <Badge variant={attendanceTotal > 0 && attendancePresent / attendanceTotal >= 0.85 ? "success" : "warning"}>
                  {attendanceTotal > 0 ? Math.round((attendancePresent / attendanceTotal) * 100) : 0}%
                </Badge>
              </CardHeader>
              <CardContent className="space-y-2 pt-1">
                <Progress value={attendanceTotal > 0 ? (attendancePresent / attendanceTotal) * 100 : 0} />
                <p className="text-[11px] text-ink-dim">
                  {attendancePresent} из {attendanceTotal} последних тренировок
                </p>
                <ul className="space-y-1 pt-1">
                  {player.attendance.slice(0, 5).map((row) => (
                    <li key={row.id} className="flex items-center justify-between gap-2 text-[11.5px]">
                      <span className="min-w-0 flex-1 truncate text-ink-soft">{row.training.title}</span>
                      <span className="tabular shrink-0 text-[10px] text-ink-dim">
                        {formatShortDate(row.training.startsAt)}
                      </span>
                      <Badge
                        variant={
                          row.status === "PRESENT" ? "success" : row.status === "ABSENT" ? "danger" : "warning"
                        }
                        className="shrink-0"
                      >
                        {row.status === "PRESENT" ? "Был" : row.status === "ABSENT" ? "Нет" : "Уваж."}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </Reveal>

          {/* История достижений */}
          <Reveal delay={0.09}>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2">
                  <UserCheck className="size-4 text-primary" />
                  Достижения сезона
                </CardTitle>
                <p className="text-[11.5px] text-ink-dim">Вычислены из реальной динамики матчей</p>
              </CardHeader>
              <CardContent className="pt-1">
                {achievements.length === 0 ? (
                  <p className="py-3 text-center text-[12px] text-ink-dim">
                    Достижения появятся после первых результативных матчей
                  </p>
                ) : (
                  <ol className="relative space-y-3 border-l border-border/70 pl-4">
                    {achievements.slice(0, 8).map((item, index) => (
                      <li key={index} className="relative">
                        <span className="absolute -left-[21px] top-1.5 size-2 rounded-full border border-background bg-primary/70" />
                        <p className="flex items-center gap-1.5 text-[12.5px] font-medium">
                          {item.icon}
                          {item.title}
                        </p>
                        <p className="text-[10.5px] text-ink-dim">
                          {item.detail} · {formatDate(item.date)}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>
          </Reveal>

          {/* Данные игрока */}
          <Reveal delay={0.12}>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Данные игрока</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 pt-1 text-[12px]">
                {[
                  ["Дата рождения", formatDate(player.birthDate)],
                  ["Возраст", `${player.age} лет`],
                  ["Хват", player.shoots ? (player.shoots === "LEFT" ? "Левый" : "Правый") : "—"],
                  ["Рост / вес", player.heightCm ? `${player.heightCm} см / ${player.weightKg ?? "—"} кг` : "—"],
                  ["Амплуа", POSITION_LABELS[player.position]],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-2 border-b border-border/50 pb-1.5 last:border-0">
                    <span className="text-ink-dim">{label}</span>
                    <span className="text-right text-ink-soft">{value}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </Reveal>
        </div>
      </div>
    </div>
  );
}

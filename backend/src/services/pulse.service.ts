import { prisma } from "../lib/prisma";
import { currentSeason } from "./dashboard.service";

/**
 * RINKLY PULSE — интеллектуальный центр активности клуба.
 *
 * ВАЖНО: все события собираются исключительно из реальных записей базы данных
 * (журнал действий, матчи, тренировки, посещаемость, per-match статистика,
 * изменения состава). Ни одно событие не генерируется и не выдумывается.
 */

type PulseKind =
  | "match_result"
  | "match_scheduled"
  | "roster"
  | "training"
  | "training_cancelled"
  | "attendance"
  | "stats"
  | "milestone"
  | "finance";

interface PulseEvent {
  id: string;
  kind: PulseKind;
  title: string;
  message: string;
  createdAt: Date;
  link: string;
  actor: string | null;
  teamId?: string | null;
}

function weekStart(date: Date): Date {
  const result = new Date(date);
  const day = result.getDay() === 0 ? 6 : result.getDay() - 1;
  result.setHours(0, 0, 0, 0);
  result.setDate(result.getDate() - day);
  return result;
}

/** Преобразуем журнал действий в типизированные события ленты. */
function mapActivity(row: {
  id: string;
  action: string;
  entity: string;
  message: string | null;
  createdAt: Date;
  user: { firstName: string; lastName: string } | null;
}): PulseEvent | null {
  const message = row.message ?? "";
  const actor = row.user ? `${row.user.firstName} ${row.user.lastName}` : null;
  const entity = row.entity;
  const action = row.action;

  if (entity === "Match") {
    if (action === "DELETE") return null;
    const scorePublished = /счёт матча/i.test(message);
    return {
      id: `act-${row.id}`,
      kind: scorePublished ? "match_result" : "match_scheduled",
      title: scorePublished ? "Результат матча" : "Матч",
      message: message || "Изменение в календаре матчей",
      createdAt: row.createdAt,
      link: "/matches",
      actor,
    };
  }
  if (entity === "Player") {
    return {
      id: `act-${row.id}`,
      kind: "roster",
      title: action === "CREATE" ? "Новый игрок" : action === "DELETE" ? "Игрок выбыл" : "Изменение состава",
      message: message || "Изменение состава",
      createdAt: row.createdAt,
      link: "/players",
      actor,
    };
  }
  if (entity === "Training") {
    if (action === "DELETE") return null;
    const cancelled = /отмен/i.test(message);
    return {
      id: `act-${row.id}`,
      kind: cancelled ? "training_cancelled" : "training",
      title: cancelled ? "Тренировка отменена" : "Тренировка",
      message: message || "Изменение в расписании",
      createdAt: row.createdAt,
      link: "/schedule",
      actor,
    };
  }
  if (entity === "Attendance") {
    return {
      id: `act-${row.id}`,
      kind: "attendance",
      title: "Посещаемость",
      message: message || "Отмечена посещаемость",
      createdAt: row.createdAt,
      link: "/attendance",
      actor,
    };
  }
  if (entity === "PlayerStatistics") {
    return {
      id: `act-${row.id}`,
      kind: "stats",
      title: "Статистика",
      message: message || "Обновлена статистика игрока",
      createdAt: row.createdAt,
      link: "/stats",
      actor,
    };
  }
  if (entity === "FinancialTransaction") {
    return {
      id: `act-${row.id}`,
      kind: "finance",
      title: "Финансы",
      message: message || "Операция в журнале финансов",
      createdAt: row.createdAt,
      link: "/finance",
      actor,
    };
  }
  return null;
}

export async function getPulse(clubId: string, context: { role: string; userId: string }) {
  const now = new Date();
  const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

  const [activity, upcomingMatches, upcomingTrainings, recentResults, recentStats, attendanceMisses] =
    await Promise.all([
      prisma.activityLog.findMany({
        where: { clubId, createdAt: { gte: twoWeeksAgo } },
        orderBy: { createdAt: "desc" },
        take: 40,
        include: { user: { select: { firstName: true, lastName: true } } },
      }),
      prisma.match.findMany({
        where: { clubId, status: { in: ["SCHEDULED", "LIVE"] }, startsAt: { gte: now } },
        orderBy: { startsAt: "asc" },
        take: 5,
        include: { team: { select: { id: true, name: true, color: true } } },
      }),
      prisma.training.findMany({
        where: { clubId, startsAt: { gte: now } },
        orderBy: { startsAt: "asc" },
        take: 5,
        include: { team: { select: { id: true, name: true, color: true } } },
      }),
      prisma.match.findMany({
        where: { clubId, status: "COMPLETED" },
        orderBy: { startsAt: "desc" },
        take: 5,
        include: { team: { select: { id: true, name: true, color: true } } },
      }),
      prisma.playerStatistics.findMany({
        where: {
          clubId,
          matchId: { not: null },
          match: { status: "COMPLETED", startsAt: { gte: twoWeeksAgo } },
          OR: [{ goals: { gt: 0 } }, { assists: { gt: 0 } }],
        },
        orderBy: { updatedAt: "desc" },
        take: 6,
        include: {
          player: { select: { id: true, firstName: true, lastName: true, photoUrl: true, teamId: true } },
          match: { select: { id: true, opponent: true, startsAt: true } },
        },
      }),
      prisma.attendance.findMany({
        where: {
          training: { clubId, startsAt: { gte: twoWeeksAgo, lt: now } },
          status: "ABSENT",
        },
        orderBy: { updatedAt: "desc" },
        take: 6,
        include: {
          player: { select: { id: true, firstName: true, lastName: true, photoUrl: true, teamId: true } },
          training: { select: { id: true, title: true, startsAt: true, teamId: true } },
        },
      }),
    ]);

  // Персонализация: игрок видит события своего контекста (его команда + его события).
  let playerFilterTeamId: string | null | undefined;
  if (context.role === "PLAYER") {
    const ownProfile = await prisma.player.findFirst({
      where: { clubId, userId: context.userId },
      select: { teamId: true },
    });
    playerFilterTeamId = ownProfile?.teamId ?? "__none__";
  }

  const matchesTeamFilter = <T extends { teamId?: string | null }>(item: T) =>
    playerFilterTeamId === undefined ||
    playerFilterTeamId === null ||
    item.teamId === playerFilterTeamId;

  const feed: PulseEvent[] = [];
  for (const row of activity) {
    const event = mapActivity(row);
    if (!event) continue;
    feed.push(event);
  }

  const statEvents: PulseEvent[] = recentStats
    .filter((row) => matchesTeamFilter({ teamId: row.player.teamId }))
    .map((row) => ({
      id: `stat-${row.id}`,
      kind: "milestone" as const,
      title: "Результативность",
      message: `${row.player.firstName} ${row.player.lastName}: ${row.goals} гол(а) + ${row.assists} передач — матч с «${row.match?.opponent ?? "?"}»`,
      createdAt: row.updatedAt,
      link: "/stats",
      actor: null,
      teamId: row.player.teamId,
    }));

  const attendanceEvents: PulseEvent[] = attendanceMisses
    .filter((row) => matchesTeamFilter({ teamId: row.player.teamId }))
    .map((row) => ({
      id: `att-${row.id}`,
      kind: "attendance" as const,
      title: "Пропуск тренировки",
      message: `${row.player.firstName} ${row.player.lastName} — «${row.training.title}»`,
      createdAt: row.updatedAt,
      link: "/attendance",
      actor: null,
      teamId: row.player.teamId,
    }));

  const events = [...feed, ...statEvents, ...attendanceEvents]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 30);

  const soon = (date: Date) => date.getTime() - now.getTime() < 24 * 60 * 60 * 1000;

  return {
    generatedAt: now,
    feed: events,
    upcoming: {
      matches: upcomingMatches
        .filter(matchesTeamFilter)
        .map((match) => ({
          id: match.id,
          team: match.team,
          opponent: match.opponent,
          location: match.location,
          isHome: match.isHome,
          startsAt: match.startsAt,
          status: match.status,
          startsSoon: soon(match.startsAt),
          link: "/matches",
        })),
      trainings: upcomingTrainings
        .filter(matchesTeamFilter)
        .map((training) => ({
          id: training.id,
          team: training.team,
          title: training.title,
          location: training.location,
          startsAt: training.startsAt,
          startsSoon: soon(training.startsAt),
          link: "/schedule",
        })),
    },
    results: recentResults
      .filter(matchesTeamFilter)
      .map((match) => {
        const ours = match.isHome ? match.homeScore : match.awayScore;
        const theirs = match.isHome ? match.awayScore : match.homeScore;
        return {
          id: match.id,
          team: match.team,
          opponent: match.opponent,
          startsAt: match.startsAt,
          ourScore: ours,
          opponentScore: theirs,
          outcome: ours > theirs ? "WIN" : ours < theirs ? "LOSS" : "DRAW",
          overtime: match.overtime,
          link: "/matches",
        };
      }),
  };
}

/** Еженедельная сводка клуба — целиком из реальных данных. */
export async function getWeeklySummary(clubId: string, context: { role: string; userId: string }) {
  const now = new Date();
  const start = weekStart(now);
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  const season = currentSeason(now);

  const [weekMatches, weekTrainings, weekAttendance, weekStatRows, newPlayers, seasonAgg] =
    await Promise.all([
      prisma.match.findMany({
        where: { clubId, startsAt: { gte: start, lt: end } },
        orderBy: { startsAt: "asc" },
        include: { team: { select: { id: true, name: true, color: true } } },
      }),
      prisma.training.findMany({
        where: { clubId, startsAt: { gte: start, lt: end } },
        orderBy: { startsAt: "asc" },
        select: { id: true, title: true, startsAt: true, teamId: true, _count: { select: { attendance: true } } },
      }),
      prisma.attendance.findMany({
        where: { training: { clubId, startsAt: { gte: start, lt: end } } },
        select: { status: true, training: { select: { teamId: true } } },
      }),
      prisma.playerStatistics.findMany({
        where: {
          clubId,
          matchId: { not: null },
          match: { status: "COMPLETED", startsAt: { gte: start, lt: end } },
        },
        select: {
          playerId: true,
          goals: true,
          assists: true,
          match: { select: { startsAt: true, teamId: true } },
          player: { select: { teamId: true } },
        },
      }),
      prisma.player.count({
        where: { clubId, createdAt: { gte: start, lt: end } },
      }),
      prisma.playerStatistics.aggregate({
        where: { clubId, season, matchId: null },
        _sum: { goals: true, assists: true, gamesPlayed: true },
      }),
    ]);

  // Персонализация для игрока — его команда.
  let teamId: string | null | undefined;
  if (context.role === "PLAYER") {
    const ownProfile = await prisma.player.findFirst({
      where: { clubId, userId: context.userId },
      select: { teamId: true },
    });
    teamId = ownProfile?.teamId ?? "__none__";
  }
  const inScope = (id?: string | null) => teamId === undefined || teamId === null || id === teamId;

  const completed = weekMatches.filter((match) => match.status === "COMPLETED" && inScope(match.teamId));
  const scheduled = weekMatches.filter((match) => match.status !== "COMPLETED" && inScope(match.teamId));

  const record = completed.reduce(
    (acc, match) => {
      const ours = match.isHome ? match.homeScore : match.awayScore;
      const theirs = match.isHome ? match.awayScore : match.homeScore;
      acc.goalsFor += ours;
      acc.goalsAgainst += theirs;
      if (ours > theirs) acc.wins += 1;
      else if (ours < theirs) acc.losses += 1;
      else acc.draws += 1;
      return acc;
    },
    { played: 0, wins: 0, losses: 0, draws: 0, goalsFor: 0, goalsAgainst: 0 },
  );
  record.played = completed.length;

  const inScopeAttendance = weekAttendance.filter((row) => inScope(row.training.teamId));
  const present = inScopeAttendance.filter((row) => row.status === "PRESENT").length;
  const attendanceTotal = inScopeAttendance.length;

  // Лучший бомбардир недели — только реальные per-match строки этой недели.
  const byPlayer = new Map<string, { playerId: string; goals: number; assists: number }>();
  for (const row of weekStatRows) {
    if (!inScope(row.match?.teamId ?? row.player.teamId)) continue;
    const current = byPlayer.get(row.playerId) ?? { playerId: row.playerId, goals: 0, assists: 0 };
    current.goals += row.goals;
    current.assists += row.assists;
    byPlayer.set(row.playerId, current);
  }
  const topScorerEntry = Array.from(byPlayer.values())
    .sort((a, b) => b.goals + b.assists - (a.goals + a.assists))
    .find((entry) => entry.goals + entry.assists > 0);
  let topScorer: { playerId: string; name: string; goals: number; assists: number; points: number } | null =
    null;
  if (topScorerEntry) {
    const player = await prisma.player.findUnique({
      where: { id: topScorerEntry.playerId },
      select: { firstName: true, lastName: true },
    });
    if (player) {
      topScorer = {
        playerId: topScorerEntry.playerId,
        name: `${player.firstName} ${player.lastName}`,
        goals: topScorerEntry.goals,
        assists: topScorerEntry.assists,
        points: topScorerEntry.goals + topScorerEntry.assists,
      };
    }
  }

  const trainingsHeld = weekTrainings.filter((training) => training.startsAt < now && inScope(training.teamId));
  const trainingsUpcoming = weekTrainings.filter((training) => training.startsAt >= now && inScope(training.teamId));

  return {
    weekStart: start,
    weekEnd: end,
    season,
    matches: {
      played: [...completed, ...scheduled].map((match) => ({
        id: match.id,
        team: match.team,
        opponent: match.opponent,
        startsAt: match.startsAt,
        status: match.status,
        isHome: match.isHome,
        ourScore: match.isHome ? match.homeScore : match.awayScore,
        opponentScore: match.isHome ? match.awayScore : match.homeScore,
        overtime: match.overtime,
      })),
      record,
    },
    trainings: {
      held: trainingsHeld.length,
      upcoming: trainingsUpcoming.length,
      attendanceRate:
        attendanceTotal > 0 ? Math.round((present / attendanceTotal) * 100) : null,
    },
    roster: { newPlayers },
    topScorer,
    seasonTotals: {
      games: seasonAgg._sum.gamesPlayed ?? 0,
      goals: seasonAgg._sum.goals ?? 0,
      assists: seasonAgg._sum.assists ?? 0,
    },
  };
}

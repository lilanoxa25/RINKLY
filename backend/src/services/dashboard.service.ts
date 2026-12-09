import { prisma } from "../lib/prisma";

export function currentSeason(date = new Date()): string {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const start = month >= 7 ? year : year - 1;
  return `${start}/${String(start + 1).slice(2)}`;
}

/** Начало сезона (1 июля) по метке вида "2025/26". */
export function seasonStart(season: string): Date {
  const year = Number.parseInt(season.slice(0, 4), 10);
  return new Date(Number.isNaN(year) ? 2000 : year, 6, 1);
}

function weekStart(date: Date): Date {
  const result = new Date(date);
  const day = result.getDay() === 0 ? 6 : result.getDay() - 1;
  result.setHours(0, 0, 0, 0);
  result.setDate(result.getDate() - day);
  return result;
}

function isoWeekLabel(date: Date): string {
  return date.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" });
}

export async function getDashboard(clubId: string) {
  const now = new Date();
  const season = currentSeason(now);
  const eightWeeksAgo = weekStart(new Date(now.getTime() - 7 * 7 * 24 * 60 * 60 * 1000));
  const sixWeeksAgo = weekStart(new Date(now.getTime() - 5 * 7 * 24 * 60 * 60 * 1000));

  const [
    players,
    teams,
    coaches,
    upcomingTrainingsCount,
    upcomingTrainings,
    upcomingMatches,
    recentMatches,
    clubStats,
    attendanceGroups,
    recentActivity,
    trainingsForChart,
    matchesForChart,
    attendanceForTrend,
    topScorers,
  ] = await Promise.all([
    prisma.player.count({ where: { clubId } }),
    prisma.team.count({ where: { clubId } }),
    prisma.coach.count({ where: { clubId } }),
    prisma.training.count({ where: { clubId, startsAt: { gte: now } } }),
    prisma.training.findMany({
      where: { clubId, startsAt: { gte: now } },
      orderBy: { startsAt: "asc" },
      take: 5,
      include: {
        team: { select: { id: true, name: true, color: true } },
        coach: { select: { id: true, firstName: true, lastName: true } },
        _count: { select: { attendance: true } },
      },
    }),
    prisma.match.findMany({
      where: { clubId, status: { in: ["SCHEDULED", "LIVE"] }, startsAt: { gte: now } },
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
    prisma.playerStatistics.aggregate({
      where: { clubId, season, matchId: null },
      _sum: { goals: true, assists: true, gamesPlayed: true, penaltyMinutes: true },
    }),
    prisma.attendance.groupBy({
      by: ["status"],
      where: { training: { clubId } },
      _count: { _all: true },
    }),
    prisma.activityLog.findMany({
      where: { clubId },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        user: { select: { firstName: true, lastName: true, avatarUrl: true } },
      },
    }),
    prisma.training.findMany({
      where: { clubId, startsAt: { gte: eightWeeksAgo } },
      select: { startsAt: true },
    }),
    prisma.match.findMany({
      where: { clubId, startsAt: { gte: eightWeeksAgo } },
      select: { startsAt: true, status: true },
    }),
    prisma.attendance.findMany({
      where: { training: { clubId, startsAt: { gte: sixWeeksAgo } } },
      select: { status: true, training: { select: { startsAt: true } } },
    }),
    prisma.playerStatistics.groupBy({
      by: ["playerId"],
      where: { clubId, season, matchId: null },
      _sum: { goals: true, assists: true, gamesPlayed: true },
      orderBy: { _sum: { goals: "desc" } },
      take: 5,
    }),
  ]);

  const attendanceTotal = attendanceGroups.reduce((sum, group) => sum + group._count._all, 0);
  const present = attendanceGroups.find((g) => g.status === "PRESENT")?._count._all ?? 0;
  const attendanceRate = attendanceTotal > 0 ? Math.round((present / attendanceTotal) * 100) : 0;

  const teamStats = await prisma.team.findMany({
    where: { clubId },
    select: { id: true, name: true, color: true, _count: { select: { players: true } } },
  });

  const wins = recentMatches.filter((match) => {
    const ours = match.isHome ? match.homeScore : match.awayScore;
    const theirs = match.isHome ? match.awayScore : match.homeScore;
    return ours > theirs;
  }).length;

  // Полная запись сезона по всем завершённым матчам клуба (а не только
  // последние 5): победы/поражения/ничьи считаются на бэкенде и всегда
  // согласованы — gamesPlayed = wins + losses + draws.
  const seasonMatches = await prisma.match.findMany({
    where: { clubId, status: "COMPLETED", startsAt: { gte: seasonStart(season) } },
    select: { isHome: true, homeScore: true, awayScore: true, overtime: true },
  });
  const seasonRecord = seasonMatches.reduce(
    (acc, match) => {
      const ours = match.isHome ? match.homeScore : match.awayScore;
      const theirs = match.isHome ? match.awayScore : match.homeScore;
      acc.played += 1;
      acc.goalsFor += ours;
      acc.goalsAgainst += theirs;
      if (ours > theirs) {
        acc.wins += 1;
      } else if (ours < theirs) {
        if (match.overtime) {
          acc.otLosses += 1;
        } else {
          acc.losses += 1;
        }
      } else {
        acc.draws += 1;
      }
      return acc;
    },
    { played: 0, wins: 0, losses: 0, draws: 0, otLosses: 0, goalsFor: 0, goalsAgainst: 0 },
  );
  const seasonWinRate =
    seasonRecord.played > 0 ? Math.round((seasonRecord.wins / seasonRecord.played) * 100) : 0;

  // Собираем недельные корзины для графика активности.
  const weeks: { key: string; label: string; trainings: number; matches: number }[] = [];
  for (let index = 7; index >= 0; index -= 1) {
    const start = weekStart(new Date(now.getTime() - index * 7 * 24 * 60 * 60 * 1000));
    weeks.push({ key: start.toISOString(), label: isoWeekLabel(start), trainings: 0, matches: 0 });
  }
  for (const training of trainingsForChart) {
    const key = weekStart(training.startsAt).toISOString();
    const bucket = weeks.find((week) => week.key === key);
    if (bucket) bucket.trainings += 1;
  }
  for (const match of matchesForChart) {
    const key = weekStart(match.startsAt).toISOString();
    const bucket = weeks.find((week) => week.key === key);
    if (bucket) bucket.matches += 1;
  }

  // Посещаемость по неделям.
  const trendWeeks: { key: string; label: string; present: number; total: number }[] = [];
  for (let index = 5; index >= 0; index -= 1) {
    const start = weekStart(new Date(now.getTime() - index * 7 * 24 * 60 * 60 * 1000));
    trendWeeks.push({ key: start.toISOString(), label: isoWeekLabel(start), present: 0, total: 0 });
  }
  for (const record of attendanceForTrend) {
    const key = weekStart(record.training.startsAt).toISOString();
    const bucket = trendWeeks.find((week) => week.key === key);
    if (!bucket) continue;
    bucket.total += 1;
    if (record.status === "PRESENT") bucket.present += 1;
  }

  const scorerIds = topScorers.map((row) => row.playerId);
  const scorerProfiles = await prisma.player.findMany({
    where: { id: { in: scorerIds } },
    select: { id: true, firstName: true, lastName: true, photoUrl: true, position: true },
  });

  return {
    season,
    counts: { players, teams, coaches, upcomingTrainings: upcomingTrainingsCount },
    attendanceRate,
    clubStats: {
      goals: clubStats._sum.goals ?? 0,
      assists: clubStats._sum.assists ?? 0,
      games: clubStats._sum.gamesPlayed ?? 0,
      penaltyMinutes: clubStats._sum.penaltyMinutes ?? 0,
      points: (clubStats._sum.goals ?? 0) + (clubStats._sum.assists ?? 0),
    },
    completedMatches: recentMatches.length,
    wins,
    seasonRecord: {
      ...seasonRecord,
      goalDiff: seasonRecord.goalsFor - seasonRecord.goalsAgainst,
      winRate: seasonWinRate,
    },
    upcomingTrainings,
    upcomingMatches,
    recentMatches: recentMatches.map((match) => ({
      ...match,
      ourScore: match.isHome ? match.homeScore : match.awayScore,
      opponentScore: match.isHome ? match.awayScore : match.homeScore,
      outcome:
        match.isHome
          ? match.homeScore > match.awayScore
            ? "WIN"
            : match.homeScore < match.awayScore
              ? "LOSS"
              : "DRAW"
          : match.awayScore > match.homeScore
            ? "WIN"
            : match.awayScore < match.homeScore
              ? "LOSS"
              : "DRAW",
    })),
    activityChart: weeks.map(({ label, trainings, matches }) => ({ label, trainings, matches })),
    attendanceTrend: trendWeeks.map((week) => ({
      label: week.label,
      rate: week.total > 0 ? Math.round((week.present / week.total) * 100) : 0,
    })),
    topScorers: topScorers.map((row) => {
      const profile = scorerProfiles.find((player) => player.id === row.playerId);
      return {
        playerId: row.playerId,
        name: profile ? `${profile.firstName} ${profile.lastName}` : "Игрок",
        photoUrl: profile?.photoUrl ?? null,
        position: profile?.position ?? "FORWARD",
        goals: row._sum.goals ?? 0,
        assists: row._sum.assists ?? 0,
        points: (row._sum.goals ?? 0) + (row._sum.assists ?? 0),
        games: row._sum.gamesPlayed ?? 0,
      };
    }),
    teams: teamStats.map((team) => ({
      id: team.id,
      name: team.name,
      color: team.color,
      players: team._count.players,
    })),
    recentActivity: recentActivity.map((item) => ({
      id: item.id,
      action: item.action,
      entity: item.entity,
      message: item.message,
      createdAt: item.createdAt,
      user: item.user
        ? { firstName: item.user.firstName, lastName: item.user.lastName, avatarUrl: item.user.avatarUrl }
        : null,
    })),
  };
}

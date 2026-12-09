import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// 1. Сумма голов per-match строк каждого матча = счёт команды в этом матче.
const matches = await prisma.match.findMany({ where: { status: "COMPLETED" } });
let matchGoalErrors = 0;
let gamesErrors = 0;
for (const match of matches) {
  const rows = await prisma.playerStatistics.findMany({ where: { matchId: match.id } });
  const goalsSum = rows.reduce((sum, row) => sum + row.goals, 0);
  const ourScore = match.isHome ? match.homeScore : match.awayScore;
  if (goalsSum !== ourScore) {
    matchGoalErrors += 1;
    console.log(`MISMATCH match ${match.id}: goals ${goalsSum} != our ${ourScore}`);
  }
}

// 2. Сезонный агрегат игрока = сумма его per-match строк (по завершённым матчам).
const players = await prisma.player.findMany();
const aggregates = await prisma.playerStatistics.findMany({ where: { matchId: null } });
const perMatch = await prisma.playerStatistics.findMany({
  where: { matchId: { not: null }, match: { status: "COMPLETED" } },
});
for (const player of players) {
  const rows = perMatch.filter((row) => row.playerId === player.id);
  const agg = aggregates.filter((row) => row.playerId === player.id);
  const sum = {
    games: rows.reduce((s, r) => s + r.gamesPlayed, 0),
    goals: rows.reduce((s, r) => s + r.goals, 0),
    assists: rows.reduce((s, r) => s + r.assists, 0),
  };
  const aggSum = {
    games: agg.reduce((s, r) => s + r.gamesPlayed, 0),
    goals: agg.reduce((s, r) => s + r.goals, 0),
    assists: agg.reduce((s, r) => s + r.assists, 0),
  };
  if (
    sum.games !== aggSum.games || sum.goals !== aggSum.goals || sum.assists !== aggSum.assists
  ) {
    gamesErrors += 1;
    if (gamesErrors <= 5) {
      console.log(`PLAYER MISMATCH ${player.id}:`, sum, "vs agg", aggSum);
    }
  }
}

// 3. Турнирная таблица: played = wins + losses + draws + otLosses.
const completed = matches;
const byTeam = new Map<string, { played: number; w: number; l: number; d: number; ot: number }>();
for (const match of completed) {
  const cur = byTeam.get(match.teamId) ?? { played: 0, w: 0, l: 0, d: 0, ot: 0 };
  cur.played += 1;
  const ours = match.isHome ? match.homeScore : match.awayScore;
  const theirs = match.isHome ? match.awayScore : match.homeScore;
  if (ours > theirs) cur.w += 1;
  else if (ours < theirs) match.overtime ? (cur.ot += 1) : (cur.l += 1);
  else cur.d += 1;
  byTeam.set(match.teamId, cur);
}
let standingsErrors = 0;
for (const [teamId, rec] of byTeam) {
  if (rec.played !== rec.w + rec.l + rec.d + rec.ot) standingsErrors += 1;
}
const teams = await prisma.team.findMany();
console.log("teams record:", Object.fromEntries(
  await Promise.all(teams.map(async (t) => [t.name, byTeam.get(t.id)])),
));
console.log({
  completedMatches: matches.length,
  matchGoalErrors,
  playerAggErrors: gamesErrors,
  standingsErrors,
});
await prisma.$disconnect();

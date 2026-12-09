import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { HttpError } from "../lib/http-error";
import { logActivity } from "../lib/activity";
import { currentSeason } from "./dashboard.service";
import { reconcilePlayerAggregates } from "./match-stats.service";
import type { createStatRecordSchema } from "../validators/ops.validators";
import type { z } from "zod";

type CreateStatInput = z.infer<typeof createStatRecordSchema>;

interface StatsFilter {
  teamId?: string;
  season?: string;
  from?: Date;
  to?: Date;
}

export async function getLeaderboard(clubId: string, filter: StatsFilter) {
  const season = filter.season || currentSeason();
  // Читаем только сезонные агрегированные строки (matchId = null). Per-match
  // строки — это поток событий одного матча; их сумма уже свёрнута в агрегат
  // сервисом match-stats, поэтому смешивать их нельзя (двойной счёт).
  const where: Prisma.PlayerStatisticsWhereInput = {
    clubId,
    season,
    matchId: null,
    ...(filter.teamId ? { player: { teamId: filter.teamId } } : {}),
    ...(filter.from || filter.to
      ? {
          createdAt: {
            ...(filter.from ? { gte: filter.from } : {}),
            ...(filter.to ? { lte: filter.to } : {}),
          },
        }
      : {}),
  };

  const [rows, seasonsRaw] = await Promise.all([
    prisma.playerStatistics.groupBy({
      by: ["playerId"],
      where,
      _sum: {
        goals: true,
        assists: true,
        gamesPlayed: true,
        penaltyMinutes: true,
        plusMinus: true,
        iceTimeMinutes: true,
      },
    }),
    prisma.playerStatistics.findMany({
      where: { clubId },
      distinct: ["season"],
      select: { season: true },
      orderBy: { season: "desc" },
    }),
  ]);

  const players = await prisma.player.findMany({
    where: { clubId, id: { in: rows.map((row) => row.playerId) } },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      photoUrl: true,
      position: true,
      jerseyNumber: true,
      team: { select: { id: true, name: true, color: true } },
    },
  });

  const leaderboard = rows
    .map((row) => {
      const player = players.find((item) => item.id === row.playerId);
      if (!player) return null;
      const goals = row._sum.goals ?? 0;
      const assists = row._sum.assists ?? 0;
      const games = row._sum.gamesPlayed ?? 0;
      return {
        playerId: player.id,
        name: `${player.firstName} ${player.lastName}`,
        firstName: player.firstName,
        lastName: player.lastName,
        photoUrl: player.photoUrl,
        position: player.position,
        jerseyNumber: player.jerseyNumber,
        team: player.team,
        goals,
        assists,
        points: goals + assists,
        games,
        penaltyMinutes: row._sum.penaltyMinutes ?? 0,
        plusMinus: row._sum.plusMinus ?? 0,
        pointsPerGame: games > 0 ? Number(((goals + assists) / games).toFixed(2)) : 0,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => b.points - a.points || b.goals - a.goals);

  const seasons = Array.from(
    new Set([currentSeason(), ...seasonsRaw.map((row) => row.season)]),
  );

  const totals = leaderboard.reduce(
    (acc, row) => ({
      goals: acc.goals + row.goals,
      assists: acc.assists + row.assists,
      games: acc.games + row.games,
      penaltyMinutes: acc.penaltyMinutes + row.penaltyMinutes,
    }),
    { goals: 0, assists: 0, games: 0, penaltyMinutes: 0 },
  );

  const teamTotals = await prisma.playerStatistics.groupBy({
    by: ["playerId"],
    where,
    _sum: { goals: true, assists: true },
  });
  const teamPlayers = await prisma.player.findMany({
    where: { clubId, id: { in: teamTotals.map((row) => row.playerId) } },
    select: { id: true, team: { select: { id: true, name: true, color: true } } },
  });

  const byTeam = new Map<string, { id: string; name: string; color: string | null; points: number }>();
  for (const row of teamTotals) {
    const player = teamPlayers.find((item) => item.id === row.playerId);
    if (!player?.team) continue;
    const current = byTeam.get(player.team.id) ?? {
      id: player.team.id,
      name: player.team.name,
      color: player.team.color,
      points: 0,
    };
    current.points += (row._sum.goals ?? 0) + (row._sum.assists ?? 0);
    byTeam.set(player.team.id, current);
  }

  return {
    season,
    seasons,
    leaderboard,
    totals: { ...totals, points: totals.goals + totals.assists },
    teamBreakdown: Array.from(byTeam.values()).sort((a, b) => b.points - a.points),
  };
}

export async function saveStatRecord(
  clubId: string,
  userId: string,
  input: CreateStatInput,
) {
  const player = await prisma.player.findFirst({ where: { id: input.playerId, clubId } });
  if (!player) throw HttpError.badRequest("Игрок не найден в этом клубе");

  if (input.matchId) {
    const match = await prisma.match.findFirst({ where: { id: input.matchId, clubId } });
    if (!match) throw HttpError.badRequest("Матч не найден в этом клубе");
    if (match.status !== "COMPLETED") {
      throw HttpError.badRequest("Статистика вносится только по завершённым матчам");
    }
  }

  const existingRecord = await prisma.playerStatistics.findFirst({
    where: { playerId: input.playerId, matchId: input.matchId || null },
    select: { id: true },
  });

  const data = {
    season: input.season,
    gamesPlayed: input.gamesPlayed,
    goals: input.goals,
    assists: input.assists,
    penaltyMinutes: input.penaltyMinutes,
    plusMinus: input.plusMinus,
    iceTimeMinutes: input.iceTimeMinutes,
  };

  const record = existingRecord
    ? await prisma.playerStatistics.update({
        where: { id: existingRecord.id },
        data,
      })
    : await prisma.playerStatistics.create({
        data: {
          clubId,
          playerId: input.playerId,
          matchId: input.matchId || null,
          ...data,
        },
      });

  // Per-match строка — поток событий: сворачиваем её в сезонный агрегат.
  // Агрегат пересчитывается, а не инкрементируется — повторное сохранение
  // или правка одного матча не задваивает очки.
  if (input.matchId) {
    await reconcilePlayerAggregates(clubId, [input.playerId]);
  }

  await logActivity({
    clubId,
    userId,
    action: "UPDATE",
    entity: "PlayerStatistics",
    entityId: record.id,
    message: `Статистика ${player.firstName} ${player.lastName}: ${input.goals}+${input.assists}`,
  });

  return record;
}

export async function getPlayerStatHistory(clubId: string, playerId: string) {
  const player = await prisma.player.findFirst({ where: { id: playerId, clubId } });
  if (!player) throw HttpError.notFound("Игрок не найден");

  const stats = await prisma.playerStatistics.findMany({
    where: { clubId, playerId },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { match: { select: { id: true, opponent: true, startsAt: true } } },
  });

  return { playerId, stats };
}

/**
 * Турнирная таблица команд клуба за сезон. Рассчитывается автоматически из
 * завершённых матчей (производные данные, а не накопитель — редактирование
 * результата автоматически корректирует таблицу, задвоение невозможно).
 *
 * Регламент: победа — 2 очка, ничья — 1, поражение в основное время — 0,
 * поражение в овертайме/по буллитам — 1 (флаг overtime).
 */
export async function getStandings(clubId: string, seasonInput?: string) {
  const season = seasonInput || currentSeason();

  const teams = await prisma.team.findMany({
    where: { clubId },
    select: { id: true, name: true, color: true, category: true },
    orderBy: { createdAt: "asc" },
  });
  if (teams.length === 0) return { season, standings: [] };

  const matches = await prisma.match.findMany({
    where: { clubId, status: "COMPLETED", teamId: { in: teams.map((team) => team.id) } },
    select: {
      teamId: true,
      isHome: true,
      homeScore: true,
      awayScore: true,
      overtime: true,
      startsAt: true,
    },
  });

  interface Row {
    id: string;
    name: string;
    color: string | null;
    category: string;
    gamesPlayed: number;
    wins: number;
    losses: number;
    draws: number;
    otLosses: number;
    goalsFor: number;
    goalsAgainst: number;
    points: number;
    form: ("W" | "L" | "D")[];
  }

  const table = new Map<string, Row>();
  for (const team of teams) {
    table.set(team.id, {
      id: team.id,
      name: team.name,
      color: team.color,
      category: team.category,
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      otLosses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      points: 0,
      form: [],
    });
  }

  for (const match of matches) {
    const row = table.get(match.teamId);
    if (!row) continue;
    const ours = match.isHome ? match.homeScore : match.awayScore;
    const theirs = match.isHome ? match.awayScore : match.homeScore;
    row.gamesPlayed += 1;
    row.goalsFor += ours;
    row.goalsAgainst += theirs;
    if (ours > theirs) {
      row.wins += 1;
      row.points += 2;
      row.form.push("W");
    } else if (ours < theirs) {
      if (match.overtime) {
        row.otLosses += 1;
        row.points += 1;
      } else {
        row.losses += 1;
      }
      row.form.push("L");
    } else {
      row.draws += 1;
      row.points += 1;
      row.form.push("D");
    }
  }

  const standings = Array.from(table.values())
    .map((row) => ({
      ...row,
      goalDiff: row.goalsFor - row.goalsAgainst,
      form: row.form.slice(-5),
    }))
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.goalDiff - a.goalDiff ||
        b.goalsFor - a.goalsFor ||
        a.name.localeCompare(b.name, "ru"),
    )
    .map((row, index) => ({ ...row, rank: index + 1 }));

  return { season, standings };
}

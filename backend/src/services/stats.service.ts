import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { HttpError } from "../lib/http-error";
import { logActivity } from "../lib/activity";
import { currentSeason } from "./dashboard.service";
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
  const where: Prisma.PlayerStatisticsWhereInput = {
    clubId,
    season,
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

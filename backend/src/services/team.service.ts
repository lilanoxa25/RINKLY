import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { HttpError } from "../lib/http-error";
import { logActivity } from "../lib/activity";
import { buildPagination, skip } from "../utils/format";
import type { PageQuery } from "../validators/query.validators";
import type { z } from "zod";
import type {
  createTeamSchema,
  updateTeamSchema,
} from "../validators/core.validators";
import { currentSeason } from "./dashboard.service";

type CreateTeamInput = z.infer<typeof createTeamSchema>;
type UpdateTeamInput = z.infer<typeof updateTeamSchema>;

async function assertCoach(clubId: string, coachId?: string | null) {
  if (!coachId) return;
  const coach = await prisma.coach.findFirst({ where: { id: coachId, clubId } });
  if (!coach) throw HttpError.badRequest("Тренер не найден в этом клубе");
}

export async function listTeams(clubId: string, query: PageQuery) {
  const season = currentSeason();
  const where: Prisma.TeamWhereInput = {
    clubId,
    ...(query.search
      ? { name: { contains: query.search, mode: "insensitive" as const } }
      : {}),
  };

  const [total, teams] = await Promise.all([
    prisma.team.count({ where }),
    prisma.team.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: skip(query.page, query.pageSize),
      take: query.pageSize,
      include: {
        coach: { select: { id: true, firstName: true, lastName: true, photoUrl: true } },
        _count: { select: { players: true, trainings: true, matches: true } },
      },
    }),
  ]);

  const stats = await prisma.playerStatistics.groupBy({
    by: ["playerId"],
    // Только сезонные агрегаты (matchId = null) — см. match-stats.service.
    where: { clubId, season, matchId: null },
    _sum: { goals: true, assists: true, gamesPlayed: true },
  });

  const players = await prisma.player.findMany({
    where: { clubId, teamId: { in: teams.map((team) => team.id) } },
    select: { id: true, teamId: true },
  });

  const data = teams.map((team) => {
    const playerIds = new Set(
      players.filter((player) => player.teamId === team.id).map((player) => player.id),
    );
    const teamStats = stats
      .filter((row) => playerIds.has(row.playerId))
      .reduce(
        (acc, row) => ({
          goals: acc.goals + (row._sum.goals ?? 0),
          assists: acc.assists + (row._sum.assists ?? 0),
          games: acc.games + (row._sum.gamesPlayed ?? 0),
        }),
        { goals: 0, assists: 0, games: 0 },
      );

    return {
      ...team,
      stats: { ...teamStats, points: teamStats.goals + teamStats.assists },
    };
  });

  return { data, meta: buildPagination(total, query.page, query.pageSize) };
}

export async function getTeam(clubId: string, teamId: string) {
  const season = currentSeason();
  const team = await prisma.team.findFirst({
    where: { id: teamId, clubId },
    include: {
      coach: true,
      players: { orderBy: { jerseyNumber: "asc" } },
      trainings: {
        where: { startsAt: { gte: new Date() } },
        orderBy: { startsAt: "asc" },
        take: 5,
        include: { coach: { select: { firstName: true, lastName: true } } },
      },
      matches: { orderBy: { startsAt: "desc" }, take: 6 },
    },
  });

  if (!team) throw HttpError.notFound("Команда не найдена");

  const stats = await prisma.playerStatistics.groupBy({
    by: ["playerId"],
    // Только сезонные агрегаты (matchId = null) — см. match-stats.service.
    where: { clubId, season, matchId: null, player: { teamId } },
    _sum: { goals: true, assists: true, gamesPlayed: true, penaltyMinutes: true },
  });

  const byPlayer = new Map(
    stats.map((row) => [
      row.playerId,
      {
        goals: row._sum.goals ?? 0,
        assists: row._sum.assists ?? 0,
        games: row._sum.gamesPlayed ?? 0,
        penaltyMinutes: row._sum.penaltyMinutes ?? 0,
      },
    ]),
  );

  return {
    ...team,
    players: team.players.map((player) => ({
      ...player,
      stats:
        byPlayer.get(player.id) ??
        { goals: 0, assists: 0, games: 0, penaltyMinutes: 0 },
    })),
    totals: {
      goals: stats.reduce((sum, row) => sum + (row._sum.goals ?? 0), 0),
      assists: stats.reduce((sum, row) => sum + (row._sum.assists ?? 0), 0),
      games: stats.reduce((sum, row) => sum + (row._sum.gamesPlayed ?? 0), 0),
    },
  };
}

export async function createTeam(clubId: string, userId: string, input: CreateTeamInput) {
  await assertCoach(clubId, input.coachId);

  const team = await prisma.team.create({
    data: {
      clubId,
      name: input.name,
      category: input.category,
      ageGroup: input.ageGroup || null,
      season: input.season,
      color: input.color || null,
      logoUrl: input.logoUrl || null,
      coachId: input.coachId || null,
    },
    include: { coach: true, _count: { select: { players: true } } },
  });

  await logActivity({
    clubId,
    userId,
    action: "CREATE",
    entity: "Team",
    entityId: team.id,
    message: `Создана команда «${team.name}»`,
  });

  return { ...team, stats: { goals: 0, assists: 0, games: 0, points: 0 } };
}

export async function updateTeam(
  clubId: string,
  userId: string,
  teamId: string,
  input: UpdateTeamInput,
) {
  const existing = await prisma.team.findFirst({ where: { id: teamId, clubId } });
  if (!existing) throw HttpError.notFound("Команда не найдена");
  await assertCoach(clubId, input.coachId);

  const team = await prisma.team.update({
    where: { id: teamId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.ageGroup !== undefined ? { ageGroup: input.ageGroup || null } : {}),
      ...(input.season !== undefined ? { season: input.season } : {}),
      ...(input.color !== undefined ? { color: input.color || null } : {}),
      ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl || null } : {}),
      ...(input.coachId !== undefined ? { coachId: input.coachId || null } : {}),
    },
    include: { coach: true, _count: { select: { players: true } } },
  });

  await logActivity({
    clubId,
    userId,
    action: "UPDATE",
    entity: "Team",
    entityId: team.id,
    message: `Обновлена команда «${team.name}»`,
  });

  return team;
}

export async function deleteTeam(clubId: string, userId: string, teamId: string) {
  const team = await prisma.team.findFirst({ where: { id: teamId, clubId } });
  if (!team) throw HttpError.notFound("Команда не найдена");

  await prisma.team.delete({ where: { id: teamId } });
  await logActivity({
    clubId,
    userId,
    action: "DELETE",
    entity: "Team",
    entityId: teamId,
    message: `Удалена команда «${team.name}»`,
  });

  return { ok: true };
}

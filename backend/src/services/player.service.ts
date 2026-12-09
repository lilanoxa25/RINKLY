import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { HttpError } from "../lib/http-error";
import { logActivity } from "../lib/activity";
import { buildPagination, skip } from "../utils/format";
import type { PageQuery } from "../validators/query.validators";
import type { createPlayerSchema, updatePlayerSchema } from "../validators/core.validators";
import { currentSeason } from "./dashboard.service";

type CreatePlayerInput = z.infer<typeof createPlayerSchema>;
type UpdatePlayerInput = z.infer<typeof updatePlayerSchema>;

const SORTS: Record<string, Prisma.PlayerOrderByWithRelationInput> = {
  lastName: { lastName: "asc" },
  jersey: { jerseyNumber: "asc" },
  birthDate: { birthDate: "desc" },
  createdAt: { createdAt: "desc" },
};

export function ageFrom(birthDate: Date | string): number {
  const date = new Date(birthDate);
  const diff = Date.now() - date.getTime();
  return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
}

async function assertTeam(clubId: string, teamId?: string | null) {
  if (!teamId) return;
  const team = await prisma.team.findFirst({ where: { id: teamId, clubId } });
  if (!team) throw HttpError.badRequest("Команда не найдена в этом клубе");
}

async function assertJersey(teamId: string | null | undefined, jersey: number | null | undefined, excludeId?: string) {
  if (!teamId || !jersey) return;
  const existing = await prisma.player.findFirst({
    where: {
      teamId,
      jerseyNumber: jersey,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { firstName: true, lastName: true },
  });
  if (existing) {
    throw HttpError.conflict(
      `Игровой номер ${jersey} уже занят игроком ${existing.firstName} ${existing.lastName}`,
    );
  }
}

export async function listPlayers(clubId: string, query: PageQuery, selfUserId?: string) {
  const season = query.season || currentSeason();
  const orderBy = query.sort && SORTS[query.sort] ? SORTS[query.sort] : SORTS.lastName;
  const where: Prisma.PlayerWhereInput = {
    clubId,
    ...(selfUserId ? { userId: selfUserId } : {}),
    ...(query.teamId ? { teamId: query.teamId } : {}),
    ...(query.status ? { status: query.status as Prisma.PlayerWhereInput["status"] } : {}),
    ...(query.search
      ? {
          OR: [
            { firstName: { contains: query.search, mode: "insensitive" } },
            { lastName: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, players] = await Promise.all([
    prisma.player.count({ where }),
    prisma.player.findMany({
      where,
      orderBy: query.dir ? { [orderByKey(orderBy)]: query.dir } : orderBy,
      skip: skip(query.page, query.pageSize),
      take: query.pageSize,
      include: {
        team: { select: { id: true, name: true, color: true } },
      },
    }),
  ]);

  const stats = await prisma.playerStatistics.groupBy({
    by: ["playerId"],
    // Только сезонные агрегаты (matchId = null): per-match строки уже свёрнуты
    // в агрегаты сервисом match-stats — смешивание даёт двойной счёт.
    where: { clubId, season, matchId: null, playerId: { in: players.map((player) => player.id) } },
    _sum: { goals: true, assists: true, gamesPlayed: true, penaltyMinutes: true },
  });

  const data = players.map((player) => {
    const row = stats.find((item) => item.playerId === player.id);
    const goals = row?._sum.goals ?? 0;
    const assists = row?._sum.assists ?? 0;
    const games = row?._sum.gamesPlayed ?? 0;
    return {
      ...player,
      age: ageFrom(player.birthDate),
      stats: {
        goals,
        assists,
        points: goals + assists,
        games,
        penaltyMinutes: row?._sum.penaltyMinutes ?? 0,
        pointsPerGame: games > 0 ? Number(((goals + assists) / games).toFixed(2)) : 0,
      },
    };
  });

  return { data, meta: buildPagination(total, query.page, query.pageSize), season };
}

function orderByKey(orderBy: Prisma.PlayerOrderByWithRelationInput): string {
  return Object.keys(orderBy)[0] ?? "lastName";
}

export async function getPlayer(clubId: string, playerId: string) {
  const player = await prisma.player.findFirst({
    where: { id: playerId, clubId },
    include: {
      team: { select: { id: true, name: true, color: true } },
      statistics: { orderBy: { createdAt: "desc" }, include: { match: true } },
      attendance: {
        orderBy: { training: { startsAt: "desc" } },
        take: 15,
        include: {
          training: {
            select: { id: true, title: true, startsAt: true, teamId: true },
          },
        },
      },
    },
  });

  if (!player) throw HttpError.notFound("Игрок не найден");

  // Тоталы: сезонные агрегированные строки (matchId = null). Если агрегатов нет,
  // но есть per-match строки (legacy-данные до свёртки), считаем по ним.
  const aggregateRows = player.statistics.filter((row) => row.matchId === null);
  const sourceRows =
    aggregateRows.length > 0
      ? aggregateRows
      : player.statistics.filter((row) => row.matchId !== null);
  const totals = sourceRows.reduce(
    (acc, row) => ({
      goals: acc.goals + row.goals,
      assists: acc.assists + row.assists,
      games: acc.games + row.gamesPlayed,
      penaltyMinutes: acc.penaltyMinutes + row.penaltyMinutes,
      plusMinus: acc.plusMinus + row.plusMinus,
    }),
    { goals: 0, assists: 0, games: 0, penaltyMinutes: 0, plusMinus: 0 },
  );

  const present = player.attendance.filter((item) => item.status === "PRESENT").length;
  const attendanceRate =
    player.attendance.length > 0
      ? Math.round((present / player.attendance.length) * 100)
      : 0;

  return {
    ...player,
    age: ageFrom(player.birthDate),
    totals: { ...totals, points: totals.goals + totals.assists },
    attendanceRate,
  };
}

export async function createPlayer(clubId: string, userId: string, input: CreatePlayerInput) {
  await assertTeam(clubId, input.teamId);
  await assertJersey(input.teamId, input.jerseyNumber);

  const player = await prisma.player.create({
    data: {
      clubId,
      teamId: input.teamId || null,
      firstName: input.firstName,
      lastName: input.lastName,
      birthDate: input.birthDate,
      jerseyNumber: input.jerseyNumber ?? null,
      position: input.position,
      status: input.status,
      heightCm: input.heightCm ?? null,
      weightKg: input.weightKg ?? null,
      shoots: input.shoots ?? null,
      nationality: input.nationality || null,
      bio: input.bio || null,
      photoUrl: input.photoUrl || null,
      userId: input.userId || null,
    },
    include: { team: { select: { id: true, name: true, color: true } } },
  });

  await logActivity({
    clubId,
    userId,
    action: "CREATE",
    entity: "Player",
    entityId: player.id,
    message: `Добавлен игрок ${player.firstName} ${player.lastName}`,
  });

  return player;
}

export async function updatePlayer(
  clubId: string,
  userId: string,
  playerId: string,
  input: UpdatePlayerInput,
) {
  const existing = await prisma.player.findFirst({ where: { id: playerId, clubId } });
  if (!existing) throw HttpError.notFound("Игрок не найден");

  if (input.teamId !== undefined) await assertTeam(clubId, input.teamId);
  const teamId = input.teamId !== undefined ? input.teamId : existing.teamId;
  const jersey = input.jerseyNumber !== undefined ? input.jerseyNumber : existing.jerseyNumber;
  await assertJersey(teamId, jersey, playerId);

  const player = await prisma.player.update({
    where: { id: playerId },
    data: {
      ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
      ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
      ...(input.birthDate !== undefined ? { birthDate: input.birthDate } : {}),
      ...(input.jerseyNumber !== undefined ? { jerseyNumber: input.jerseyNumber ?? null } : {}),
      ...(input.position !== undefined ? { position: input.position } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.teamId !== undefined ? { teamId: input.teamId || null } : {}),
      ...(input.heightCm !== undefined ? { heightCm: input.heightCm ?? null } : {}),
      ...(input.weightKg !== undefined ? { weightKg: input.weightKg ?? null } : {}),
      ...(input.shoots !== undefined ? { shoots: input.shoots ?? null } : {}),
      ...(input.nationality !== undefined ? { nationality: input.nationality || null } : {}),
      ...(input.bio !== undefined ? { bio: input.bio || null } : {}),
      ...(input.photoUrl !== undefined ? { photoUrl: input.photoUrl || null } : {}),
    },
    include: { team: { select: { id: true, name: true, color: true } } },
  });

  await logActivity({
    clubId,
    userId,
    action: "UPDATE",
    entity: "Player",
    entityId: player.id,
    message: `Обновлён профиль ${player.firstName} ${player.lastName}`,
  });

  return player;
}

export async function deletePlayer(clubId: string, userId: string, playerId: string) {
  const player = await prisma.player.findFirst({ where: { id: playerId, clubId } });
  if (!player) throw HttpError.notFound("Игрок не найден");

  await prisma.player.delete({ where: { id: playerId } });
  await logActivity({
    clubId,
    userId,
    action: "DELETE",
    entity: "Player",
    entityId: playerId,
    message: `Удалён игрок ${player.firstName} ${player.lastName}`,
  });

  return { ok: true };
}

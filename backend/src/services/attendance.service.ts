import { z } from "zod";
import { prisma } from "../lib/prisma";
import { HttpError } from "../lib/http-error";
import { logActivity, notifyUsers } from "../lib/activity";
import { getTraining } from "./training.service";
import type { markAttendanceSchema } from "../validators/ops.validators";

type MarkAttendanceInput = z.infer<typeof markAttendanceSchema>;

interface AttendanceFilter {
  teamId?: string;
  from?: Date;
  to?: Date;
}

export async function getAttendanceSheet(clubId: string, trainingId: string) {
  return getTraining(clubId, trainingId);
}

export async function markAttendance(
  clubId: string,
  userId: string,
  trainingId: string,
  input: MarkAttendanceInput,
) {
  const training = await prisma.training.findFirst({
    where: { id: trainingId, clubId },
    include: { team: { select: { name: true } } },
  });
  if (!training) throw HttpError.notFound("Тренировка не найдена");

  const playerIds = input.records.map((record) => record.playerId);
  const players = await prisma.player.findMany({
    where: { clubId, id: { in: playerIds } },
    select: { id: true },
  });
  if (players.length !== new Set(playerIds).size) {
    throw HttpError.badRequest("Некоторые игроки не найдены в клубе");
  }

  await prisma.$transaction(
    input.records.map((record) =>
      prisma.attendance.upsert({
        where: {
          trainingId_playerId: { trainingId, playerId: record.playerId },
        },
        create: {
          trainingId,
          playerId: record.playerId,
          status: record.status,
          note: record.note || null,
          markedById: userId,
        },
        update: {
          status: record.status,
          note: record.note || null,
          markedById: userId,
        },
      }),
    ),
  );

  // Персональное уведомление игроку об отсутствии (только реальные отметки).
  const absents = input.records.filter((record) => record.status === "ABSENT");
  if (absents.length > 0) {
    const absentPlayers = await prisma.player.findMany({
      where: { clubId, id: { in: absents.map((record) => record.playerId) }, userId: { not: null } },
      select: { userId: true },
    });
    await notifyUsers(
      clubId,
      absentPlayers
        .map((player) => player.userId)
        .filter((id): id is string => Boolean(id)),
      {
        title: "Пропуск тренировки",
        message: `Отмечено отсутствие на тренировке «${training.title}» (${training.team.name})`,
        type: "warning",
        link: "/schedule",
      },
    );
  }

  await logActivity({
    clubId,
    userId,
    action: "UPDATE",
    entity: "Attendance",
    entityId: trainingId,
    message: `Отмечена посещаемость тренировки «${training.title}» (${input.records.length} игроков)`,
  });

  return getAttendanceSheet(clubId, trainingId);
}

export async function getAttendanceSummary(clubId: string, filter: AttendanceFilter) {
  const where = {
    training: {
      clubId,
      ...(filter.teamId ? { teamId: filter.teamId } : {}),
      ...(filter.from || filter.to
        ? {
            startsAt: {
              ...(filter.from ? { gte: filter.from } : {}),
              ...(filter.to ? { lte: filter.to } : {}),
            },
          }
        : {}),
    },
  };

  const [records, players, trainings] = await Promise.all([
    prisma.attendance.findMany({
      where,
      select: { playerId: true, status: true, trainingId: true },
    }),
    prisma.player.findMany({
      where: { clubId, ...(filter.teamId ? { teamId: filter.teamId } : {}) },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        photoUrl: true,
        jerseyNumber: true,
        position: true,
        team: { select: { id: true, name: true, color: true } },
      },
      orderBy: { lastName: "asc" },
    }),
    prisma.training.count({
      where: {
        clubId,
        startsAt: { lt: new Date() },
        ...(filter.teamId ? { teamId: filter.teamId } : {}),
        ...(filter.from || filter.to
          ? {
              startsAt: {
                lt: new Date(),
                ...(filter.from ? { gte: filter.from } : {}),
                ...(filter.to ? { lte: filter.to } : {}),
              },
            }
          : {}),
      },
    }),
  ]);

  const rows = players.map((player) => {
    const own = records.filter((record) => record.playerId === player.id);
    const present = own.filter((record) => record.status === "PRESENT").length;
    const absent = own.filter((record) => record.status === "ABSENT").length;
    const excused = own.filter((record) => record.status === "EXCUSED").length;
    const total = own.length;
    return {
      ...player,
      name: `${player.firstName} ${player.lastName}`,
      present,
      absent,
      excused,
      total,
      rate: total > 0 ? Math.round((present / total) * 100) : 0,
    };
  });

  const present = records.filter((record) => record.status === "PRESENT").length;
  const absent = records.filter((record) => record.status === "ABSENT").length;
  const excused = records.filter((record) => record.status === "EXCUSED").length;

  return {
    rows,
    totals: {
      present,
      absent,
      excused,
      total: records.length,
      rate: records.length > 0 ? Math.round((present / records.length) * 100) : 0,
      trainings,
    },
  };
}

export async function getAttendanceSessions(clubId: string, filter: AttendanceFilter) {
  const startsAt = {
    lte: filter.to ?? new Date(),
    ...(filter.from ? { gte: filter.from } : {}),
  };

  const trainings = await prisma.training.findMany({
    where: {
      clubId,
      startsAt,
      ...(filter.teamId ? { teamId: filter.teamId } : {}),
    },
    orderBy: { startsAt: "desc" },
    take: 30,
    include: {
      team: { select: { id: true, name: true, color: true } },
      attendance: { select: { status: true } },
    },
  });

  return trainings.map((training) => {
    const present = training.attendance.filter((item) => item.status === "PRESENT").length;
    const total = training.attendance.length;
    return {
      id: training.id,
      title: training.title,
      startsAt: training.startsAt,
      team: training.team,
      present,
      absent: training.attendance.filter((item) => item.status === "ABSENT").length,
      excused: training.attendance.filter((item) => item.status === "EXCUSED").length,
      total,
      rate: total > 0 ? Math.round((present / total) * 100) : 0,
    };
  });
}

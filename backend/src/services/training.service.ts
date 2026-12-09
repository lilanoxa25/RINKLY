import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { HttpError } from "../lib/http-error";
import { logActivity, notifyUsers } from "../lib/activity";
import { buildPagination, skip } from "../utils/format";
import type { PageQuery } from "../validators/query.validators";
import type { createTrainingSchema, updateTrainingSchema } from "../validators/ops.validators";

type CreateTrainingInput = z.infer<typeof createTrainingSchema>;
type UpdateTrainingInput = z.infer<typeof updateTrainingSchema>;

async function assertTeam(clubId: string, teamId: string) {
  const team = await prisma.team.findFirst({ where: { id: teamId, clubId } });
  if (!team) throw HttpError.badRequest("Команда не найдена в этом клубе");
  return team;
}

async function assertCoach(clubId: string, coachId?: string | null) {
  if (!coachId) return;
  const coach = await prisma.coach.findFirst({ where: { id: coachId, clubId } });
  if (!coach) throw HttpError.badRequest("Тренер не найден в этом клубе");
}

export async function listTrainings(clubId: string, query: PageQuery) {
  const where: Prisma.TrainingWhereInput = {
    clubId,
    ...(query.teamId ? { teamId: query.teamId } : {}),
    ...(query.from || query.to
      ? {
          startsAt: {
            ...(query.from ? { gte: query.from } : {}),
            ...(query.to ? { lte: query.to } : {}),
          },
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: "insensitive" } },
            { location: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.training.count({ where }),
    prisma.training.findMany({
      where,
      orderBy: { startsAt: "asc" },
      skip: skip(query.page, query.pageSize),
      take: query.pageSize,
      include: {
        team: { select: { id: true, name: true, color: true } },
        coach: { select: { id: true, firstName: true, lastName: true, photoUrl: true } },
        _count: { select: { attendance: true } },
      },
    }),
  ]);

  return { data, meta: buildPagination(total, query.page, query.pageSize) };
}

export async function getTraining(clubId: string, trainingId: string) {
  const training = await prisma.training.findFirst({
    where: { id: trainingId, clubId },
    include: {
      team: { select: { id: true, name: true, color: true } },
      coach: true,
      attendance: { include: { player: true } },
    },
  });

  if (!training) throw HttpError.notFound("Тренировка не найдена");

  const roster = await prisma.player.findMany({
    where: { clubId, teamId: training.teamId, status: { not: "INACTIVE" } },
    orderBy: { lastName: "asc" },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      jerseyNumber: true,
      position: true,
      photoUrl: true,
      status: true,
    },
  });

  const marked = new Map(training.attendance.map((item) => [item.playerId, item]));

  return {
    ...training,
    roster: roster.map((player) => ({
      ...player,
      attendance: marked.get(player.id)
        ? {
            id: marked.get(player.id)!.id,
            status: marked.get(player.id)!.status,
            note: marked.get(player.id)!.note,
          }
        : null,
    })),
  };
}

export async function createTraining(
  clubId: string,
  userId: string,
  input: CreateTrainingInput,
) {
  const team = await assertTeam(clubId, input.teamId);
  await assertCoach(clubId, input.coachId);

  const training = await prisma.training.create({
    data: {
      clubId,
      teamId: input.teamId,
      coachId: input.coachId || team.coachId || null,
      title: input.title,
      description: input.description || null,
      focus: input.focus || null,
      location: input.location,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
    },
    include: { team: { select: { id: true, name: true, color: true } }, coach: true },
  });

  await logActivity({
    clubId,
    userId,
    action: "CREATE",
    entity: "Training",
    entityId: training.id,
    message: `Запланирована тренировка «${training.title}» (${team.name})`,
  });

  // Автоматическое уведомление игрокам команды о новой тренировке.
  const teamPlayers = await prisma.player.findMany({
    where: { clubId, teamId: input.teamId, userId: { not: null } },
    select: { userId: true },
  });
  await notifyUsers(
    clubId,
    teamPlayers.map((player) => player.userId).filter((id): id is string => Boolean(id)),
    {
      title: "Новая тренировка",
      message: `«${training.title}» — ${training.startsAt.toLocaleString("ru-RU", {
        day: "numeric",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
      })}, ${training.location}`,
      type: "info",
      link: "/schedule",
    },
  );

  return training;
}

export async function updateTraining(
  clubId: string,
  userId: string,
  trainingId: string,
  input: UpdateTrainingInput,
) {
  const existing = await prisma.training.findFirst({ where: { id: trainingId, clubId } });
  if (!existing) throw HttpError.notFound("Тренировка не найдена");
  if (input.teamId) await assertTeam(clubId, input.teamId);
  if (input.coachId !== undefined) await assertCoach(clubId, input.coachId);

  const training = await prisma.training.update({
    where: { id: trainingId },
    data: {
      ...(input.teamId !== undefined ? { teamId: input.teamId } : {}),
      ...(input.coachId !== undefined ? { coachId: input.coachId || null } : {}),
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
      ...(input.focus !== undefined ? { focus: input.focus || null } : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
      ...(input.endsAt !== undefined ? { endsAt: input.endsAt } : {}),
    },
    include: { team: { select: { id: true, name: true, color: true } }, coach: true },
  });

  await logActivity({
    clubId,
    userId,
    action: "UPDATE",
    entity: "Training",
    entityId: training.id,
    message: `Обновлена тренировка «${training.title}»`,
  });

  return training;
}

export async function deleteTraining(clubId: string, userId: string, trainingId: string) {
  const training = await prisma.training.findFirst({ where: { id: trainingId, clubId } });
  if (!training) throw HttpError.notFound("Тренировка не найдена");

  await prisma.training.delete({ where: { id: trainingId } });
  await logActivity({
    clubId,
    userId,
    action: "DELETE",
    entity: "Training",
    entityId: trainingId,
    message: `Удалена тренировка «${training.title}»`,
  });

  return { ok: true };
}

export async function cancelTraining(clubId: string, userId: string, trainingId: string) {
  const training = await prisma.training.findFirst({
    where: { id: trainingId, clubId },
    include: { team: { include: { players: { select: { userId: true } } } } },
  });
  if (!training) throw HttpError.notFound("Тренировка не найдена");

  const userIds = training.team.players
    .map((player) => player.userId)
    .filter((id): id is string => Boolean(id));

  await notifyUsers(clubId, userIds, {
    title: "Тренировка отменена",
    message: `Тренировка «${training.title}» отменена.`,
    type: "warning",
    link: "/schedule",
  });

  await logActivity({
    clubId,
    userId,
    action: "UPDATE",
    entity: "Training",
    entityId: trainingId,
    message: `Отменена тренировка «${training.title}»`,
  });

  return { ok: true };
}

import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { HttpError } from "../lib/http-error";
import { logActivity } from "../lib/activity";
import { buildPagination, skip } from "../utils/format";
import type { PageQuery } from "../validators/query.validators";
import type { createCoachSchema, updateCoachSchema } from "../validators/core.validators";

type CreateCoachInput = z.infer<typeof createCoachSchema>;
type UpdateCoachInput = z.infer<typeof updateCoachSchema>;

export async function listCoaches(clubId: string, query: PageQuery) {
  const where: Prisma.CoachWhereInput = {
    clubId,
    ...(query.search
      ? {
          OR: [
            { firstName: { contains: query.search, mode: "insensitive" } },
            { lastName: { contains: query.search, mode: "insensitive" } },
            { email: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, coaches] = await Promise.all([
    prisma.coach.count({ where }),
    prisma.coach.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: skip(query.page, query.pageSize),
      take: query.pageSize,
      include: {
        teams: { select: { id: true, name: true, color: true, category: true } },
        _count: { select: { trainings: true } },
      },
    }),
  ]);

  return { data: coaches, meta: buildPagination(total, query.page, query.pageSize) };
}

export async function getCoach(clubId: string, coachId: string) {
  const coach = await prisma.coach.findFirst({
    where: { id: coachId, clubId },
    include: {
      teams: { include: { _count: { select: { players: true } } } },
      trainings: {
        where: { startsAt: { gte: new Date() } },
        orderBy: { startsAt: "asc" },
        take: 5,
        include: { team: { select: { name: true, color: true } } },
      },
    },
  });

  if (!coach) throw HttpError.notFound("Тренер не найден");
  return coach;
}

export async function createCoach(clubId: string, userId: string, input: CreateCoachInput) {
  const coach = await prisma.coach.create({
    data: {
      clubId,
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email || null,
      phone: input.phone || null,
      specialization: input.specialization || null,
      licenseLevel: input.licenseLevel || null,
      experienceYears: input.experienceYears ?? null,
      bio: input.bio || null,
      photoUrl: input.photoUrl || null,
      userId: input.userId || null,
    },
    include: { teams: true },
  });

  await logActivity({
    clubId,
    userId,
    action: "CREATE",
    entity: "Coach",
    entityId: coach.id,
    message: `Добавлен тренер ${coach.firstName} ${coach.lastName}`,
  });

  return coach;
}

export async function updateCoach(
  clubId: string,
  userId: string,
  coachId: string,
  input: UpdateCoachInput,
) {
  const existing = await prisma.coach.findFirst({ where: { id: coachId, clubId } });
  if (!existing) throw HttpError.notFound("Тренер не найден");

  const coach = await prisma.coach.update({
    where: { id: coachId },
    data: {
      ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
      ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
      ...(input.email !== undefined ? { email: input.email || null } : {}),
      ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
      ...(input.specialization !== undefined ? { specialization: input.specialization || null } : {}),
      ...(input.licenseLevel !== undefined ? { licenseLevel: input.licenseLevel || null } : {}),
      ...(input.experienceYears !== undefined ? { experienceYears: input.experienceYears ?? null } : {}),
      ...(input.bio !== undefined ? { bio: input.bio || null } : {}),
      ...(input.photoUrl !== undefined ? { photoUrl: input.photoUrl || null } : {}),
    },
    include: { teams: true },
  });

  await logActivity({
    clubId,
    userId,
    action: "UPDATE",
    entity: "Coach",
    entityId: coach.id,
    message: `Обновлён профиль тренера ${coach.firstName} ${coach.lastName}`,
  });

  return coach;
}

export async function deleteCoach(clubId: string, userId: string, coachId: string) {
  const coach = await prisma.coach.findFirst({ where: { id: coachId, clubId } });
  if (!coach) throw HttpError.notFound("Тренер не найден");

  await prisma.coach.delete({ where: { id: coachId } });
  await logActivity({
    clubId,
    userId,
    action: "DELETE",
    entity: "Coach",
    entityId: coachId,
    message: `Удалён тренер ${coach.firstName} ${coach.lastName}`,
  });

  return { ok: true };
}

export async function assignCoachTeams(
  clubId: string,
  userId: string,
  coachId: string,
  teamIds: string[],
) {
  const coach = await prisma.coach.findFirst({ where: { id: coachId, clubId } });
  if (!coach) throw HttpError.notFound("Тренер не найден");

  const teams = await prisma.team.findMany({
    where: { id: { in: teamIds }, clubId },
    select: { id: true },
  });
  if (teams.length !== teamIds.length) {
    throw HttpError.badRequest("Одна или несколько команд не найдены в клубе");
  }

  await prisma.$transaction([
    prisma.team.updateMany({
      where: { clubId, coachId, id: { notIn: teamIds } },
      data: { coachId: null },
    }),
    prisma.team.updateMany({
      where: { id: { in: teamIds } },
      data: { coachId },
    }),
  ]);

  await logActivity({
    clubId,
    userId,
    action: "UPDATE",
    entity: "Coach",
    entityId: coachId,
    message: `Обновлено назначение команд тренера ${coach.firstName} ${coach.lastName}`,
  });

  return getCoach(clubId, coachId);
}

import { z } from "zod";
import { prisma } from "../lib/prisma";
import { HttpError } from "../lib/http-error";
import { logActivity } from "../lib/activity";
import type { updateClubSchema } from "../validators/query.validators";

type UpdateClubInput = z.infer<typeof updateClubSchema>;

export async function getClub(clubId: string, membershipId: string) {
  const [club, membership, counts] = await Promise.all([
    prisma.club.findUnique({ where: { id: clubId } }),
    prisma.membership.findUnique({
      where: { id: membershipId },
      include: { user: true },
    }),
    Promise.all([
      prisma.team.count({ where: { clubId } }),
      prisma.player.count({ where: { clubId } }),
      prisma.coach.count({ where: { clubId } }),
      prisma.membership.count({ where: { clubId, status: "ACTIVE" } }),
    ]),
  ]);

  if (!club) throw HttpError.notFound("Клуб не найден");

  return {
    club,
    membership: membership
      ? { id: membership.id, role: membership.role, joinedAt: membership.createdAt }
      : null,
    counts: {
      teams: counts[0],
      players: counts[1],
      coaches: counts[2],
      members: counts[3],
    },
  };
}

export async function updateClub(clubId: string, userId: string, input: UpdateClubInput) {
  const club = await prisma.club.update({
    where: { id: clubId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.city !== undefined ? { city: input.city || null } : {}),
      ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl || null } : {}),
      ...(input.foundedYear !== undefined ? { foundedYear: input.foundedYear ?? null } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
      ...(input.primaryColor !== undefined ? { primaryColor: input.primaryColor } : {}),
    },
  });

  await logActivity({
    clubId,
    userId,
    action: "UPDATE",
    entity: "Club",
    entityId: clubId,
    message: "Обновлены настройки клуба",
  });

  return club;
}

export async function listMembers(clubId: string) {
  const members = await prisma.membership.findMany({
    where: { clubId },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          avatarUrl: true,
          lastLoginAt: true,
        },
      },
    },
  });

  return members.map((member) => ({
    id: member.id,
    role: member.role,
    status: member.status,
    createdAt: member.createdAt,
    user: member.user,
  }));
}

export async function updateMemberRole(
  clubId: string,
  actorUserId: string,
  membershipId: string,
  role: "OWNER" | "ADMIN" | "COACH" | "PLAYER",
) {
  const membership = await prisma.membership.findFirst({
    where: { id: membershipId, clubId },
    include: { user: { select: { firstName: true, lastName: true } } },
  });
  if (!membership) throw HttpError.notFound("Участник не найден");
  if (membership.userId === actorUserId) {
    throw HttpError.badRequest("Нельзя изменить собственную роль");
  }
  if (membership.role === "OWNER" && role !== "OWNER") {
    const owners = await prisma.membership.count({
      where: { clubId, role: "OWNER", status: "ACTIVE" },
    });
    if (owners <= 1) {
      throw HttpError.badRequest("В клубе должен остаться хотя бы один владелец");
    }
  }

  const updated = await prisma.membership.update({
    where: { id: membershipId },
    data: { role },
  });

  await logActivity({
    clubId,
    userId: actorUserId,
    action: "UPDATE",
    entity: "Membership",
    entityId: membershipId,
    message: `Роль ${membership.user.firstName} ${membership.user.lastName} изменена на ${role}`,
  });

  return { id: updated.id, role: updated.role };
}

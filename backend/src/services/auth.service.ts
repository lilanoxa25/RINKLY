import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import type { Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { HttpError } from "../lib/http-error";
import { signSessionToken } from "../lib/jwt";
import { logActivity } from "../lib/activity";
import { slugify } from "../utils/format";
import type { LoginInput, RegisterInput } from "../validators/auth.validators";

const SALT_ROUNDS = 12;

interface SessionResult {
  token: string;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
    phone: string | null;
  };
  membership: { id: string; clubId: string; role: Role };
}

async function uniqueSlug(base: string): Promise<string> {
  const root = slugify(base) || "club";
  let candidate = root;
  let counter = 1;
  while (await prisma.club.findUnique({ where: { slug: candidate } })) {
    counter += 1;
    candidate = `${root}-${counter}`;
  }
  return candidate;
}

export async function register(input: RegisterInput): Promise<SessionResult> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw HttpError.conflict("Пользователь с таким email уже зарегистрирован");
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
  const slug = await uniqueSlug(input.clubName);

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: input.email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
      },
    });

    const club = await tx.club.create({
      data: {
        name: input.clubName,
        slug,
        city: input.city || null,
      },
    });

    const membership = await tx.membership.create({
      data: {
        userId: user.id,
        clubId: club.id,
        role: "OWNER",
      },
    });

    await tx.notification.create({
      data: {
        clubId: club.id,
        userId: user.id,
        title: "Добро пожаловать в RINKLY",
        message: `Клуб «${club.name}» создан. Начните с добавления команд и игроков.`,
        type: "success",
        link: "/teams",
      },
    });

    await tx.activityLog.create({
      data: {
        clubId: club.id,
        userId: user.id,
        action: "CREATE",
        entity: "Club",
        entityId: club.id,
        message: `Создан клуб «${club.name}»`,
      },
    });

    return { user, club, membership };
  });

  return {
    token: signSessionToken({
      sub: result.user.id,
      clubId: result.club.id,
      role: result.membership.role,
      membershipId: result.membership.id,
    }),
    user: {
      id: result.user.id,
      email: result.user.email,
      firstName: result.user.firstName,
      lastName: result.user.lastName,
      avatarUrl: result.user.avatarUrl,
      phone: result.user.phone,
    },
    membership: {
      id: result.membership.id,
      clubId: result.club.id,
      role: result.membership.role,
    },
  };
}

export async function login(input: LoginInput): Promise<SessionResult> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: {
      memberships: {
        where: { status: "ACTIVE" },
        orderBy: [{ role: "asc" }, { createdAt: "asc" }],
        take: 1,
      },
    },
  });

  if (!user) {
    throw HttpError.unauthorized("Неверный email или пароль");
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw HttpError.unauthorized("Неверный email или пароль");
  }

  const membership = user.memberships[0];
  if (!membership) {
    throw HttpError.forbidden("У аккаунта нет активного клуба. Обратитесь к владельцу.");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  return {
    token: signSessionToken({
      sub: user.id,
      clubId: membership.clubId,
      role: membership.role,
      membershipId: membership.id,
    }),
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      avatarUrl: user.avatarUrl,
      phone: user.phone,
    },
    membership: {
      id: membership.id,
      clubId: membership.clubId,
      role: membership.role,
    },
  };
}

export async function getMe(userId: string, clubId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      avatarUrl: true,
      phone: true,
      createdAt: true,
      lastLoginAt: true,
      playerProfile: {
        select: { id: true, teamId: true, position: true, jerseyNumber: true },
      },
      coachProfile: { select: { id: true } },
    },
  });

  if (!user) throw HttpError.notFound("Пользователь не найден");

  const membership = await prisma.membership.findFirst({
    where: { userId, clubId, status: "ACTIVE" },
    select: { id: true, role: true, clubId: true, createdAt: true },
  });

  if (!membership) throw HttpError.forbidden("Нет доступа к клубу");

  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: {
      id: true,
      name: true,
      slug: true,
      city: true,
      logoUrl: true,
      primaryColor: true,
      foundedYear: true,
    },
  });

  return { user, membership, club };
}

export async function updateProfile(
  userId: string,
  data: { firstName: string; lastName: string; phone?: string; avatarUrl?: string },
) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone || null,
      avatarUrl: data.avatarUrl || null,
    },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      avatarUrl: true,
    },
  });
  return user;
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw HttpError.notFound("Пользователь не найден");

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) throw HttpError.badRequest("Текущий пароль указан неверно");

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });

  await logActivity({
    clubId: (await prisma.membership.findFirst({ where: { userId } }))?.clubId ?? "",
    userId,
    action: "UPDATE",
    entity: "User",
    entityId: userId,
    message: "Пароль изменён",
  });
}

/**
 * Демо-режим без SMTP: токен возвращается клиенту, чтобы сброс можно было
 * пройти локально. В production токен уходит письмом и не возвращается.
 */
export async function requestPasswordReset(email: string, exposeToken: boolean) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    // Не раскрываем существование аккаунта.
    return { sent: true as const, token: undefined };
  }

  const token = crypto.randomBytes(32).toString("hex");
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordResetToken: token,
      passwordResetExpires: new Date(Date.now() + 60 * 60 * 1000),
    },
  });

  return { sent: true as const, token: exposeToken ? token : undefined };
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const user = await prisma.user.findFirst({
    where: { passwordResetToken: token },
  });

  if (!user || !user.passwordResetExpires || user.passwordResetExpires < new Date()) {
    throw HttpError.badRequest("Ссылка восстановления недействительна или истекла");
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, passwordResetToken: null, passwordResetExpires: null },
  });
}

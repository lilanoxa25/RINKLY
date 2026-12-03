import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { AUTH_COOKIE, verifySessionToken } from "../lib/jwt";
import { HttpError } from "../lib/http-error";

/** Обёртка для async-контроллеров, чтобы ошибки попадали в error middleware. */
export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    handler(req, res, next).catch(next);
  };
}

/**
 * Проверяет HttpOnly-cookie с JWT и подтягивает актуальное членство в клубе.
 * Права всегда читаются из БД, а не из токена — роль могла измениться.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  try {
    const token = req.cookies?.[AUTH_COOKIE] as string | undefined;
    if (!token) {
      throw HttpError.unauthorized();
    }

    let payload;
    try {
      payload = verifySessionToken(token);
    } catch {
      throw HttpError.unauthorized("Сессия истекла. Войдите снова.");
    }

    const membership = await prisma.membership.findUnique({
      where: { id: payload.membershipId },
      select: {
        id: true,
        role: true,
        status: true,
        clubId: true,
        userId: true,
      },
    });

    if (!membership || membership.status !== "ACTIVE" || membership.userId !== payload.sub) {
      throw HttpError.unauthorized("Сессия недействительна. Войдите снова.");
    }

    req.auth = {
      userId: membership.userId,
      clubId: membership.clubId,
      role: membership.role,
      membershipId: membership.id,
    };
    next();
  } catch (error) {
    next(error);
  }
};

/** Проверка роли на backend. OWNER имеет полный доступ. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      return next(HttpError.unauthorized());
    }
    const allowed = roles.includes(req.auth.role) || req.auth.role === "OWNER";
    if (!allowed) {
      return next(HttpError.forbidden("Недостаточно прав для этого действия."));
    }
    next();
  };
}

/** Только для чтения — доступно всем ролям клуба (включая игрока). */
export const requireMember = requireAuth;

import type { RequestHandler } from "express";
import { HttpError } from "../lib/http-error";
import { isTrustedOrigin } from "../lib/origin";

/**
 * CSRF-защита для cookie-based авторизации:
 * мутирующие запросы должны приходить с доверенного Origin.
 * SameSite=Lax уже отсекает большинство cross-site запросов,
 * это второй слой.
 */
export const originGuard: RequestHandler = (req, _res, next) => {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return next();
  }

  const origin = req.get("origin");
  if (!origin) {
    return next();
  }

  if (isTrustedOrigin(req, origin)) {
    return next();
  }

  next(HttpError.forbidden("Запрос с недоверенного источника отклонён."));
};

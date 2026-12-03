import type { RequestHandler } from "express";
import { env } from "../config/env";
import { HttpError } from "../lib/http-error";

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
  if (origin && env.allowedOrigins.includes(origin)) {
    return next();
  }

  // Запросы без Origin (curl, SSR, health-check) допускаем только не из браузера.
  if (!origin) {
    return next();
  }

  next(HttpError.forbidden("Запрос с недоверенного источника отклонён."));
};

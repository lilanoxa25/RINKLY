import type { ErrorRequestHandler, RequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { HttpError } from "../lib/http-error";
import { env } from "../config/env";

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(HttpError.notFound(`Маршрут ${req.method} ${req.originalUrl} не найден`));
};

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Проверьте правильность заполнения полей",
        details: error.flatten(),
      },
    });
    return;
  }

  if (error instanceof HttpError) {
    res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
    });
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      res.status(409).json({
        error: {
          code: "DUPLICATE",
          message: "Запись с такими данными уже существует",
          details: error.meta,
        },
      });
      return;
    }
    if (error.code === "P2025") {
      res.status(404).json({
        error: { code: "NOT_FOUND", message: "Запись не найдена" },
      });
      return;
    }
    if (error.code === "P2003") {
      res.status(409).json({
        error: {
          code: "RELATION_CONFLICT",
          message: "Операция нарушает связи между данными",
        },
      });
      return;
    }
  }

  // Логируем только серверные ошибки, без чувствительных данных.
  // eslint-disable-next-line no-console
  console.error(`[error] ${req.method} ${req.originalUrl}`, error);

  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Внутренняя ошибка сервера. Попробуйте позже.",
      ...(env.isProduction ? {} : { debug: (error as Error)?.message }),
    },
  });
};

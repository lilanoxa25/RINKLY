import rateLimit from "express-rate-limit";
import { env } from "../config/env";

const skip = () => env.isTest;

/** Общий лимит на API. */
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip,
  message: {
    error: {
      code: "RATE_LIMITED",
      message: "Слишком много запросов. Подождите минуту.",
    },
  },
});

/** Жёсткий лимит на попытки входа и регистрации. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip,
  message: {
    error: {
      code: "RATE_LIMITED",
      message: "Слишком много попыток. Попробуйте через 15 минут.",
    },
  },
});

/** Лимит на восстановление пароля / письма. */
export const recoveryLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip,
  message: {
    error: {
      code: "RATE_LIMITED",
      message: "Слишком много запросов на восстановление. Попробуйте позже.",
    },
  },
});

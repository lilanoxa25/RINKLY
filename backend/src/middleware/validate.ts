import type { RequestHandler } from "express";
import type { ZodTypeAny } from "zod";
import { HttpError } from "../lib/http-error";

interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

/**
 * Валидирует body/query/params через Zod и заменяет значения
 * на распарсенные (coerced) — контроллеры получают предсказуемые типы.
 */
export function validate(schemas: ValidationSchemas): RequestHandler {
  return (req, _res, next) => {
    try {
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      if (schemas.query) {
        // В Express 4 req.query — getter, поэтому сохраняем результат в свойство.
        Object.defineProperty(req, "query", {
          value: schemas.query.parse(req.query),
          writable: true,
          configurable: true,
          enumerable: true,
        });
      }
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, message: string, code = "ERROR", details?: unknown) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message: string, details?: unknown) {
    return new HttpError(400, message, "BAD_REQUEST", details);
  }

  static unauthorized(message = "Требуется авторизация") {
    return new HttpError(401, message, "UNAUTHORIZED");
  }

  static forbidden(message = "Недостаточно прав") {
    return new HttpError(403, message, "FORBIDDEN");
  }

  static notFound(message = "Ресурс не найден") {
    return new HttpError(404, message, "NOT_FOUND");
  }

  static conflict(message: string, details?: unknown) {
    return new HttpError(409, message, "CONFLICT", details);
  }

  static tooMany(message = "Слишком много запросов. Попробуйте позже.") {
    return new HttpError(429, message, "TOO_MANY_REQUESTS");
  }
}

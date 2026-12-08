import type { Request } from "express";
import { env } from "../config/env";

/** origin текущего запроса с учётом reverse proxy (Render, nginx). */
export function requestOrigin(req: Request): string | null {
  const forwarded = req.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const protocol = forwarded || req.protocol;
  const host = req.get("host");
  return host ? `${protocol}://${host}` : null;
}

/**
 * Доверенный origin: либо явно указан в FRONTEND_URL,
 * либо совпадает с текущим хостом (same-origin).
 */
export function isTrustedOrigin(req: Request, origin: string | undefined): boolean {
  if (!origin) return true;
  if (env.allowedOrigins.includes(origin)) return true;
  return origin === requestOrigin(req);
}

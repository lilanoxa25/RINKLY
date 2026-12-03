import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env";
import type { Role } from "@prisma/client";

export interface TokenPayload {
  sub: string;
  clubId: string;
  role: Role;
  membershipId: string;
}

export const AUTH_COOKIE = "rinkly_session";

export function signSessionToken(payload: TokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
    issuer: "rinkly",
    audience: "rinkly-web",
  });
}

export function verifySessionToken(token: string): TokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET, {
    issuer: "rinkly",
    audience: "rinkly-web",
  });

  if (typeof decoded === "string") {
    throw new Error("Некорректный токен");
  }

  const payload = decoded as unknown as TokenPayload;
  if (!payload.sub || !payload.clubId || !payload.role) {
    throw new Error("Некорректный токен");
  }
  return payload;
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: env.isProduction,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 1000 * 60 * 60 * 24 * 7,
};

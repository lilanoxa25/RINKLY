import type { Request, Response } from "express";
import { AUTH_COOKIE, sessionCookieOptions } from "../lib/jwt";
import { env } from "../config/env";
import * as authService from "../services/auth.service";

export async function register(req: Request, res: Response) {
  const result = await authService.register(req.body);
  res.cookie(AUTH_COOKIE, result.token, sessionCookieOptions);
  res.status(201).json({ user: result.user, membership: result.membership });
}

export async function login(req: Request, res: Response) {
  const result = await authService.login(req.body);
  res.cookie(AUTH_COOKIE, result.token, sessionCookieOptions);
  res.json({ user: result.user, membership: result.membership });
}

export async function logout(_req: Request, res: Response) {
  res.clearCookie(AUTH_COOKIE, { ...sessionCookieOptions, maxAge: undefined });
  res.json({ ok: true });
}

export async function me(req: Request, res: Response) {
  const data = await authService.getMe(req.auth!.userId, req.auth!.clubId);
  res.json(data);
}

export async function updateProfile(req: Request, res: Response) {
  const user = await authService.updateProfile(req.auth!.userId, req.body);
  res.json({ user });
}

export async function changePassword(req: Request, res: Response) {
  await authService.changePassword(
    req.auth!.userId,
    req.body.currentPassword,
    req.body.newPassword,
  );
  res.json({ ok: true });
}

export async function forgotPassword(req: Request, res: Response) {
  const result = await authService.requestPasswordReset(req.body.email, !env.isProduction);
  res.json(result);
}

export async function resetPassword(req: Request, res: Response) {
  await authService.resetPassword(req.body.token, req.body.password);
  res.json({ ok: true });
}

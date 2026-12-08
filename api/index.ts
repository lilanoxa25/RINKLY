/**
 * Vercel serverless-функция для RINKLY API.
 *
 * Фронтенд (frontend/dist) раздаётся статикой Vercel, а все запросы
 * /api/* переписываются в эту функцию. Фронтенд и API живут на одном
 * домене, поэтому cookie с сессией остаётся same-origin и CORS не мешает.
 */
import type { Request, Response } from "express";
import { createApp } from "../backend/src/app";

const app = createApp();

export default async function handler(req: Request, res: Response): Promise<void> {
  // Rewrites Vercel могут подменить req.url — возвращаем оригинальный путь,
  // чтобы роутер Express всегда видел настоящий адрес запроса.
  const originalUrl = (req as unknown as { originalUrl?: string }).originalUrl;
  if (originalUrl && req.url !== originalUrl) {
    req.url = originalUrl;
  }
  await app(req, res);
}

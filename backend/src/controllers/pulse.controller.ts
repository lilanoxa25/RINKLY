import type { Request, Response } from "express";
import * as pulseService from "../services/pulse.service";

export async function pulse(req: Request, res: Response) {
  res.json(
    await pulseService.getPulse(req.auth!.clubId, {
      role: req.auth!.role,
      userId: req.auth!.userId,
    }),
  );
}

export async function weekly(req: Request, res: Response) {
  res.json(
    await pulseService.getWeeklySummary(req.auth!.clubId, {
      role: req.auth!.role,
      userId: req.auth!.userId,
    }),
  );
}

import type { Request, Response } from "express";
import * as statsService from "../services/stats.service";

export async function leaderboard(req: Request, res: Response) {
  const query = req.query as unknown as {
    teamId?: string;
    season?: string;
    from?: Date;
    to?: Date;
  };
  res.json(await statsService.getLeaderboard(req.auth!.clubId, query));
}

export async function standings(req: Request, res: Response) {
  const season = typeof req.query.season === "string" ? req.query.season : undefined;
  res.json(await statsService.getStandings(req.auth!.clubId, season));
}

export async function saveRecord(req: Request, res: Response) {
  res
    .status(201)
    .json(await statsService.saveStatRecord(req.auth!.clubId, req.auth!.userId, req.body));
}

export async function playerHistory(req: Request, res: Response) {
  res.json(await statsService.getPlayerStatHistory(req.auth!.clubId, req.params.id));
}

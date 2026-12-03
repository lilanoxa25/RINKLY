import type { Request, Response } from "express";
import * as matchService from "../services/match.service";
import type { PageQuery } from "../validators/query.validators";

export async function list(req: Request, res: Response) {
  const data = await matchService.listMatches(req.auth!.clubId, req.query as unknown as PageQuery);
  res.json(data);
}

export async function detail(req: Request, res: Response) {
  res.json(await matchService.getMatch(req.auth!.clubId, req.params.id));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(
    await matchService.createMatch(req.auth!.clubId, req.auth!.userId, req.body),
  );
}

export async function update(req: Request, res: Response) {
  res.json(
    await matchService.updateMatch(req.auth!.clubId, req.auth!.userId, req.params.id, req.body),
  );
}

export async function remove(req: Request, res: Response) {
  res.json(await matchService.deleteMatch(req.auth!.clubId, req.auth!.userId, req.params.id));
}

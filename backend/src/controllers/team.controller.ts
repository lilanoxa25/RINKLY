import type { Request, Response } from "express";
import * as teamService from "../services/team.service";
import type { PageQuery } from "../validators/query.validators";

export async function list(req: Request, res: Response) {
  const data = await teamService.listTeams(req.auth!.clubId, req.query as unknown as PageQuery);
  res.json(data);
}

export async function detail(req: Request, res: Response) {
  const data = await teamService.getTeam(req.auth!.clubId, req.params.id);
  res.json(data);
}

export async function create(req: Request, res: Response) {
  const data = await teamService.createTeam(req.auth!.clubId, req.auth!.userId, req.body);
  res.status(201).json(data);
}

export async function update(req: Request, res: Response) {
  const data = await teamService.updateTeam(
    req.auth!.clubId,
    req.auth!.userId,
    req.params.id,
    req.body,
  );
  res.json(data);
}

export async function remove(req: Request, res: Response) {
  const data = await teamService.deleteTeam(req.auth!.clubId, req.auth!.userId, req.params.id);
  res.json(data);
}

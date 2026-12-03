import type { Request, Response } from "express";
import * as coachService from "../services/coach.service";
import type { PageQuery } from "../validators/query.validators";

export async function list(req: Request, res: Response) {
  const data = await coachService.listCoaches(req.auth!.clubId, req.query as unknown as PageQuery);
  res.json(data);
}

export async function detail(req: Request, res: Response) {
  res.json(await coachService.getCoach(req.auth!.clubId, req.params.id));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await coachService.createCoach(req.auth!.clubId, req.auth!.userId, req.body));
}

export async function update(req: Request, res: Response) {
  res.json(
    await coachService.updateCoach(req.auth!.clubId, req.auth!.userId, req.params.id, req.body),
  );
}

export async function remove(req: Request, res: Response) {
  res.json(await coachService.deleteCoach(req.auth!.clubId, req.auth!.userId, req.params.id));
}

export async function assignTeams(req: Request, res: Response) {
  res.json(
    await coachService.assignCoachTeams(
      req.auth!.clubId,
      req.auth!.userId,
      req.params.id,
      req.body.teamIds,
    ),
  );
}

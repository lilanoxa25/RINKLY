import type { Request, Response } from "express";
import * as trainingService from "../services/training.service";
import type { PageQuery } from "../validators/query.validators";

export async function list(req: Request, res: Response) {
  const data = await trainingService.listTrainings(
    req.auth!.clubId,
    req.query as unknown as PageQuery,
  );
  res.json(data);
}

export async function detail(req: Request, res: Response) {
  res.json(await trainingService.getTraining(req.auth!.clubId, req.params.id));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(
    await trainingService.createTraining(req.auth!.clubId, req.auth!.userId, req.body),
  );
}

export async function update(req: Request, res: Response) {
  res.json(
    await trainingService.updateTraining(
      req.auth!.clubId,
      req.auth!.userId,
      req.params.id,
      req.body,
    ),
  );
}

export async function remove(req: Request, res: Response) {
  res.json(await trainingService.deleteTraining(req.auth!.clubId, req.auth!.userId, req.params.id));
}

export async function cancel(req: Request, res: Response) {
  res.json(await trainingService.cancelTraining(req.auth!.clubId, req.auth!.userId, req.params.id));
}

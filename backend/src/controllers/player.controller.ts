import type { Request, Response } from "express";
import { HttpError } from "../lib/http-error";
import * as playerService from "../services/player.service";
import type { PageQuery } from "../validators/query.validators";

export async function list(req: Request, res: Response) {
  const selfUserId = req.auth!.role === "PLAYER" ? req.auth!.userId : undefined;
  const data = await playerService.listPlayers(
    req.auth!.clubId,
    req.query as unknown as PageQuery,
    selfUserId,
  );
  res.json(data);
}

export async function detail(req: Request, res: Response) {
  const data = await playerService.getPlayer(req.auth!.clubId, req.params.id);
  if (req.auth!.role === "PLAYER" && data.userId !== req.auth!.userId) {
    throw HttpError.forbidden("Игрок может просматривать только собственный профиль");
  }
  res.json(data);
}

export async function create(req: Request, res: Response) {
  const data = await playerService.createPlayer(req.auth!.clubId, req.auth!.userId, req.body);
  res.status(201).json(data);
}

export async function update(req: Request, res: Response) {
  const data = await playerService.updatePlayer(
    req.auth!.clubId,
    req.auth!.userId,
    req.params.id,
    req.body,
  );
  res.json(data);
}

export async function remove(req: Request, res: Response) {
  const data = await playerService.deletePlayer(req.auth!.clubId, req.auth!.userId, req.params.id);
  res.json(data);
}

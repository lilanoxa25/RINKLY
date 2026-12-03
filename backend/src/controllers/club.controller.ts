import type { Request, Response } from "express";
import * as clubService from "../services/club.service";

export async function get(req: Request, res: Response) {
  res.json(await clubService.getClub(req.auth!.clubId, req.auth!.membershipId));
}

export async function update(req: Request, res: Response) {
  res.json(await clubService.updateClub(req.auth!.clubId, req.auth!.userId, req.body));
}

export async function members(req: Request, res: Response) {
  res.json({ data: await clubService.listMembers(req.auth!.clubId) });
}

export async function updateMemberRole(req: Request, res: Response) {
  res.json(
    await clubService.updateMemberRole(
      req.auth!.clubId,
      req.auth!.userId,
      req.params.id,
      req.body.role,
    ),
  );
}

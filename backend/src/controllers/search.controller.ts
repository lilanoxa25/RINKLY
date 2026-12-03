import type { Request, Response } from "express";
import { globalSearch } from "../services/search.service";

export async function search(req: Request, res: Response) {
  const term = typeof req.query.q === "string" ? req.query.q : "";
  res.json(await globalSearch(req.auth!.clubId, term));
}

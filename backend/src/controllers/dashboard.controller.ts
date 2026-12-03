import type { Request, Response } from "express";
import { getDashboard } from "../services/dashboard.service";

export async function dashboard(req: Request, res: Response) {
  const data = await getDashboard(req.auth!.clubId);
  res.json(data);
}

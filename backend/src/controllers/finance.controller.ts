import type { Request, Response } from "express";
import * as financeService from "../services/finance.service";
import type { financeQuerySchema, PageQuery } from "../validators/query.validators";
import type { z } from "zod";

export async function list(req: Request, res: Response) {
  const data = await financeService.listTransactions(
    req.auth!.clubId,
    req.query as unknown as z.infer<typeof financeQuerySchema>,
    req.query as unknown as PageQuery,
  );
  res.json(data);
}

export async function overview(req: Request, res: Response) {
  res.json(await financeService.getFinanceOverview(req.auth!.clubId));
}

export async function create(req: Request, res: Response) {
  res
    .status(201)
    .json(await financeService.createTransaction(req.auth!.clubId, req.auth!.userId, req.body));
}

export async function update(req: Request, res: Response) {
  res.json(
    await financeService.updateTransaction(
      req.auth!.clubId,
      req.auth!.userId,
      req.params.id,
      req.body,
    ),
  );
}

export async function remove(req: Request, res: Response) {
  res.json(
    await financeService.deleteTransaction(req.auth!.clubId, req.auth!.userId, req.params.id),
  );
}

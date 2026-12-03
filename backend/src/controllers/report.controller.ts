import type { Request, Response } from "express";
import { HttpError } from "../lib/http-error";
import * as reportService from "../services/report.service";
import type { reportQuerySchema } from "../validators/query.validators";
import type { z } from "zod";

export async function download(req: Request, res: Response) {
  const filter = req.query as unknown as z.infer<typeof reportQuerySchema>;

  if (req.auth!.role === "PLAYER") {
    throw HttpError.forbidden("Отчёты доступны только сотрудникам клуба");
  }
  if (filter.type === "finance" && req.auth!.role !== "OWNER" && req.auth!.role !== "ADMIN") {
    throw HttpError.forbidden("Финансовые отчёты доступны владельцу и администратору");
  }

  const report = await reportService.buildReport(req.auth!.clubId, filter);

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${report.filename}"`,
  );
  res.setHeader("X-Report-Rows", String(report.rows));
  res.send(report.csv);
}

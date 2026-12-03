import type { Request, Response } from "express";
import * as attendanceService from "../services/attendance.service";

interface Filter {
  teamId?: string;
  from?: Date;
  to?: Date;
}

export async function sheet(req: Request, res: Response) {
  res.json(await attendanceService.getAttendanceSheet(req.auth!.clubId, req.params.id));
}

export async function mark(req: Request, res: Response) {
  res.json(
    await attendanceService.markAttendance(
      req.auth!.clubId,
      req.auth!.userId,
      req.params.id,
      req.body,
    ),
  );
}

export async function summary(req: Request, res: Response) {
  res.json(
    await attendanceService.getAttendanceSummary(
      req.auth!.clubId,
      req.query as unknown as Filter,
    ),
  );
}

export async function sessions(req: Request, res: Response) {
  res.json(
    await attendanceService.getAttendanceSessions(
      req.auth!.clubId,
      req.query as unknown as Filter,
    ),
  );
}

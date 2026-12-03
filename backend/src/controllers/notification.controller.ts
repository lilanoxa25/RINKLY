import type { Request, Response } from "express";
import * as notificationService from "../services/notification.service";

export async function list(req: Request, res: Response) {
  res.json(
    await notificationService.listNotifications(req.auth!.userId, req.auth!.clubId),
  );
}

export async function markRead(req: Request, res: Response) {
  res.json(
    await notificationService.markNotificationRead(
      req.auth!.userId,
      req.auth!.clubId,
      req.params.id,
    ),
  );
}

export async function markAllRead(req: Request, res: Response) {
  res.json(
    await notificationService.markAllNotificationsRead(req.auth!.userId, req.auth!.clubId),
  );
}

export async function remove(req: Request, res: Response) {
  res.json(
    await notificationService.deleteNotification(
      req.auth!.userId,
      req.auth!.clubId,
      req.params.id,
    ),
  );
}

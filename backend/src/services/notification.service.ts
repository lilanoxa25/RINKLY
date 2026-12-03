import { prisma } from "../lib/prisma";
import { HttpError } from "../lib/http-error";

export async function listNotifications(userId: string, clubId: string) {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId, clubId },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.notification.count({ where: { userId, clubId, read: false } }),
  ]);

  return { data: items, unread };
}

export async function markNotificationRead(userId: string, clubId: string, id: string) {
  const notification = await prisma.notification.findFirst({
    where: { id, userId, clubId },
  });
  if (!notification) throw HttpError.notFound("Уведомление не найдено");

  await prisma.notification.update({ where: { id }, data: { read: true } });
  return { ok: true };
}

export async function markAllNotificationsRead(userId: string, clubId: string) {
  const result = await prisma.notification.updateMany({
    where: { userId, clubId, read: false },
    data: { read: true },
  });
  return { updated: result.count };
}

export async function deleteNotification(userId: string, clubId: string, id: string) {
  const notification = await prisma.notification.findFirst({
    where: { id, userId, clubId },
  });
  if (!notification) throw HttpError.notFound("Уведомление не найдено");

  await prisma.notification.delete({ where: { id } });
  return { ok: true };
}

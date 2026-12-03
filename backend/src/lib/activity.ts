import { prisma } from "./prisma";

interface ActivityInput {
  clubId: string;
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  message?: string;
}

/**
 * Пишем действие в журнал. Ошибка логирования не должна ломать
 * основную операцию, поэтому проглатываем её и пишем в stderr.
 */
export async function logActivity(input: ActivityInput): Promise<void> {
  try {
    await prisma.activityLog.create({
      data: {
        clubId: input.clubId,
        userId: input.userId ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        message: input.message ?? null,
      },
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("[activity] не удалось записать действие", error);
  }
}

export async function notifyUsers(
  clubId: string,
  userIds: string[],
  payload: { title: string; message: string; type?: string; link?: string },
): Promise<void> {
  if (userIds.length === 0) return;
  try {
    await prisma.notification.createMany({
      data: userIds.map((userId) => ({
        clubId,
        userId,
        title: payload.title,
        message: payload.message,
        type: payload.type ?? "info",
        link: payload.link,
      })),
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("[notification] не удалось создать уведомление", error);
  }
}

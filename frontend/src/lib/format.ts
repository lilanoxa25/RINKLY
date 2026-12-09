import { format, formatDistanceToNow, isToday, isTomorrow, parseISO } from "date-fns";
import { ru } from "date-fns/locale";

export function toDate(value: string | Date): Date {
  return typeof value === "string" ? parseISO(value) : value;
}

export function formatDate(value?: string | Date | null): string {
  if (!value) return "—";
  return format(toDate(value), "d MMM yyyy", { locale: ru });
}

export function formatShortDate(value?: string | Date | null): string {
  if (!value) return "—";
  return format(toDate(value), "dd.MM.yy", { locale: ru });
}

export function formatTime(value?: string | Date | null): string {
  if (!value) return "—";
  return format(toDate(value), "HH:mm");
}

export function formatDateTime(value?: string | Date | null): string {
  if (!value) return "—";
  return format(toDate(value), "d MMM, HH:mm", { locale: ru });
}

export function formatWeekday(value?: string | Date | null): string {
  if (!value) return "";
  return format(toDate(value), "EEEE", { locale: ru });
}

export function formatRelative(value?: string | Date | null): string {
  if (!value) return "—";
  return formatDistanceToNow(toDate(value), { addSuffix: true, locale: ru });
}

export function humanDay(value?: string | Date | null): string {
  if (!value) return "—";
  const date = toDate(value);
  if (isToday(date)) return "Сегодня";
  if (isTomorrow(date)) return "Завтра";
  return format(date, "d MMMM", { locale: ru });
}

export function formatMoney(value: number, withSign = false): string {
  const formatted = new Intl.NumberFormat("ru-RU", {
    maximumFractionDigits: 0,
  }).format(Math.abs(value));
  const sign = withSign ? (value > 0 ? "+" : value < 0 ? "−" : "") : value < 0 ? "−" : "";
  return `${sign}${formatted} ₽`;
}

export function formatCompact(value: number): string {
  return new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 1 }).format(
    value,
  );
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("ru-RU").format(value);
}

/** Hockey season label, e.g. "2026/27" (the season starts in July). */
export function currentSeason(date = new Date()): string {
  const start = date.getMonth() + 1 >= 7 ? date.getFullYear() : date.getFullYear() - 1;
  return `${start}/${String(start + 1).slice(2)}`;
}

export const POSITION_LABELS: Record<string, string> = {
  GOALIE: "Вратарь",
  DEFENSE: "Защитник",
  FORWARD: "Нападающий",
};

export const STATUS_LABELS: Record<string, string> = {
  ACTIVE: "В строю",
  INJURED: "Травма",
  INACTIVE: "Не активен",
  SCHEDULED: "Запланирован",
  LIVE: "Идёт",
  COMPLETED: "Завершён",
  CANCELLED: "Отменён",
  PRESENT: "Присутствовал",
  ABSENT: "Отсутствовал",
  EXCUSED: "Уважительная причина",
};

export const ROLE_LABELS: Record<string, string> = {
  OWNER: "Владелец",
  ADMIN: "Администратор",
  COACH: "Тренер",
  PLAYER: "Игрок",
};

/** Результат матча для нашей команды — единые формулировки во всём приложении. */
export const OUTCOME_LABELS: Record<string, string> = {
  WIN: "Победа",
  LOSS: "Поражение",
  DRAW: "Ничья",
};

export const OUTCOME_SHORT: Record<string, string> = {
  WIN: "В",
  LOSS: "П",
  DRAW: "Н",
};

export const CATEGORY_LABELS: Record<string, string> = {
  ADULT: "Взрослая",
  U18: "U18",
  U16: "U16",
  U14: "U14",
  U12: "U12",
  U10: "U10",
  YOUTH: "Юношеская",
};

export const DOCUMENT_TYPES: Record<string, string> = {
  players: "Игроки",
  matches: "Матчи",
  attendance: "Посещаемость",
  finance: "Финансы",
};

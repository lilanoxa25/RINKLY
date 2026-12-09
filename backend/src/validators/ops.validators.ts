import { z } from "zod";

const optionalText = (max: number) =>
  z.string().trim().max(max).nullable().optional().or(z.literal(""));

const baseEvent = {
  teamId: z.string().min(1, "Выберите команду"),
  location: z.string().trim().min(2, "Укажите место").max(120),
  startsAt: z.coerce.date({ errorMap: () => ({ message: "Укажите дату и время" }) }),
};

export const createTrainingSchema = z
  .object({
    ...baseEvent,
    coachId: z.string().min(1).nullable().optional(),
    title: z.string().trim().min(2, "Укажите название").max(80),
    description: optionalText(1000),
    focus: optionalText(80),
    endsAt: z.coerce.date({ errorMap: () => ({ message: "Укажите время окончания" }) }),
  })
  .refine((data) => data.endsAt > data.startsAt, {
    message: "Время окончания должно быть позже начала",
    path: ["endsAt"],
  });

export const updateTrainingSchema = z
  .object({
    teamId: z.string().min(1).optional(),
    coachId: z.string().min(1).nullable().optional(),
    title: z.string().trim().min(2).max(80).optional(),
    description: optionalText(1000),
    focus: optionalText(80),
    location: z.string().trim().min(2).max(120).optional(),
    startsAt: z.coerce.date().optional(),
    endsAt: z.coerce.date().optional(),
  })
  .refine(
    (data) => !data.startsAt || !data.endsAt || data.endsAt > data.startsAt,
    { message: "Время окончания должно быть позже начала", path: ["endsAt"] },
  );

export const matchStatusEnum = z.enum(["SCHEDULED", "LIVE", "COMPLETED", "CANCELLED"]);

export const createMatchSchema = z.object({
  ...baseEvent,
  opponent: z.string().trim().min(2, "Укажите соперника").max(80),
  status: matchStatusEnum.default("SCHEDULED"),
  isHome: z.boolean().default(true),
  homeScore: z.coerce.number().int().min(0).max(99).default(0),
  awayScore: z.coerce.number().int().min(0).max(99).default(0),
  overtime: z.boolean().optional(),
  notes: optionalText(1000),
});

export const updateMatchSchema = createMatchSchema.partial();

export const attendanceStatusEnum = z.enum(["PRESENT", "ABSENT", "EXCUSED"]);

export const markAttendanceSchema = z.object({
  records: z
    .array(
      z.object({
        playerId: z.string().min(1),
        status: attendanceStatusEnum,
        note: optionalText(200),
      }),
    )
    .min(1, "Нет записей для сохранения")
    .max(60),
});

export const transactionTypeEnum = z.enum(["INCOME", "EXPENSE"]);

export const createTransactionSchema = z.object({
  type: transactionTypeEnum,
  category: z.string().trim().min(2, "Укажите категорию").max(60),
  amount: z.coerce.number().positive("Сумма должна быть больше нуля").max(100_000_000),
  description: optionalText(500),
  occurredAt: z.coerce.date().default(() => new Date()),
});

export const updateTransactionSchema = createTransactionSchema.partial();

export const createStatRecordSchema = z.object({
  playerId: z.string().min(1, "Выберите игрока"),
  matchId: z.string().min(1).nullable().optional(),
  season: z.string().trim().min(4).max(20),
  gamesPlayed: z.coerce.number().int().min(0).max(200).default(1),
  goals: z.coerce.number().int().min(0).max(50).default(0),
  assists: z.coerce.number().int().min(0).max(50).default(0),
  penaltyMinutes: z.coerce.number().int().min(0).max(200).default(0),
  plusMinus: z.coerce.number().int().min(-100).max(100).default(0),
  iceTimeMinutes: z.coerce.number().int().min(0).max(600).default(0),
});

export const updateStatRecordSchema = createStatRecordSchema.partial().omit({ playerId: true });


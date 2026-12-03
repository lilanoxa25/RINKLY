import { z } from "zod";

export const idParamSchema = z.object({
  id: z.string().min(1, "Некорректный идентификатор"),
});

const optionalUrl = z
  .string()
  .trim()
  .url("Введите корректный URL")
  .max(500)
  .nullable()
  .optional()
  .or(z.literal(""));

const optionalText = (max: number) =>
  z.string().trim().max(max).nullable().optional().or(z.literal(""));

/** null/""/undefined → null, иначе приводим к целому числу в диапазоне. */
const nullableInt = (min: number, max: number) =>
  z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : value),
    z.coerce.number().int().min(min).max(max).nullable(),
  );

export const teamCategoryEnum = z.enum([
  "ADULT",
  "U18",
  "U16",
  "U14",
  "U12",
  "U10",
  "YOUTH",
]);

export const createTeamSchema = z.object({
  name: z.string().trim().min(2, "Минимум 2 символа").max(80),
  category: teamCategoryEnum.default("ADULT"),
  ageGroup: optionalText(40),
  season: z.string().trim().min(4, "Укажите сезон").max(20),
  color: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{6})$/, "Цвет должен быть в формате #RRGGBB")
    .nullable()
    .optional()
    .or(z.literal("")),
  logoUrl: optionalUrl,
  coachId: z.string().min(1).nullable().optional(),
});

export const updateTeamSchema = createTeamSchema.partial();

export const playerPositionEnum = z.enum(["GOALIE", "DEFENSE", "FORWARD"]);
export const playerStatusEnum = z.enum(["ACTIVE", "INJURED", "INACTIVE"]);
export const handednessEnum = z.enum(["LEFT", "RIGHT"]);

export const createPlayerSchema = z.object({
  firstName: z.string().trim().min(2, "Минимум 2 символа").max(50),
  lastName: z.string().trim().min(2, "Минимум 2 символа").max(50),
  birthDate: z.coerce.date({ errorMap: () => ({ message: "Укажите дату рождения" }) }),
  jerseyNumber: nullableInt(1, 99).optional(),
  position: playerPositionEnum,
  status: playerStatusEnum.default("ACTIVE"),
  teamId: z.string().min(1).nullable().optional(),
  heightCm: nullableInt(100, 250).optional(),
  weightKg: nullableInt(30, 200).optional(),
  shoots: handednessEnum.nullable().optional(),
  nationality: optionalText(60),
  bio: optionalText(1000),
  photoUrl: optionalUrl,
  userId: z.string().min(1).nullable().optional(),
});

export const updatePlayerSchema = createPlayerSchema.partial();

export const createCoachSchema = z.object({
  firstName: z.string().trim().min(2, "Минимум 2 символа").max(50),
  lastName: z.string().trim().min(2, "Минимум 2 символа").max(50),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Некорректный email")
    .max(254)
    .nullable()
    .optional()
    .or(z.literal("")),
  phone: optionalText(30),
  specialization: optionalText(80),
  licenseLevel: optionalText(40),
  experienceYears: nullableInt(0, 70).optional(),
  bio: optionalText(1000),
  photoUrl: optionalUrl,
  userId: z.string().min(1).nullable().optional(),
});

export const updateCoachSchema = createCoachSchema.partial();

export const coachTeamsSchema = z.object({
  teamIds: z.array(z.string().min(1)).max(20),
});

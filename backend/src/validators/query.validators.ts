import { z } from "zod";

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional().or(z.literal("")),
  teamId: z.string().min(1).optional().or(z.literal("")),
  season: z.string().trim().max(20).optional().or(z.literal("")),
  status: z.string().trim().max(30).optional().or(z.literal("")),
  sort: z.string().trim().max(40).optional().or(z.literal("")),
  dir: z.enum(["asc", "desc"]).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export type PageQuery = z.infer<typeof pageQuerySchema>;

export const scheduleQuerySchema = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
  teamId: z.string().min(1).optional().or(z.literal("")),
});

export const statsQuerySchema = z.object({
  teamId: z.string().min(1).optional().or(z.literal("")),
  season: z.string().trim().max(20).optional().or(z.literal("")),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export const financeQuerySchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]).optional().or(z.literal("")),
  category: z.string().trim().max(60).optional().or(z.literal("")),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional().or(z.literal("")),
});

export const reportQuerySchema = z.object({
  type: z.enum(["players", "matches", "attendance", "finance"]).default("players"),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  teamId: z.string().min(1).optional().or(z.literal("")),
  season: z.string().trim().max(20).optional().or(z.literal("")),
});

export const updateClubSchema = z.object({
  name: z.string().trim().min(2, "Минимум 2 символа").max(80).optional(),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  logoUrl: z.string().trim().url("Некорректный URL").max(500).optional().or(z.literal("")),
  foundedYear: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : value),
    z.coerce.number().int().min(1900).max(2100).nullable(),
  ).optional(),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  primaryColor: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{6})$/, "Цвет в формате #RRGGBB")
    .optional(),
});

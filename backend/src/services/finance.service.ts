import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { HttpError } from "../lib/http-error";
import { logActivity } from "../lib/activity";
import { buildPagination, skip } from "../utils/format";
import type { financeQuerySchema, PageQuery } from "../validators/query.validators";
import type {
  createTransactionSchema,
  updateTransactionSchema,
} from "../validators/ops.validators";

type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
type FinanceFilter = z.infer<typeof financeQuerySchema>;

export async function listTransactions(
  clubId: string,
  filter: FinanceFilter,
  page: PageQuery,
) {
  const where: Prisma.FinancialTransactionWhereInput = {
    clubId,
    ...(filter.type ? { type: filter.type } : {}),
    ...(filter.category ? { category: filter.category } : {}),
    ...(filter.from || filter.to
      ? {
          occurredAt: {
            ...(filter.from ? { gte: filter.from } : {}),
            ...(filter.to ? { lte: filter.to } : {}),
          },
        }
      : {}),
    ...(page.search
      ? {
          OR: [
            { description: { contains: page.search, mode: "insensitive" } },
            { category: { contains: page.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, transactions, grouped] = await Promise.all([
    prisma.financialTransaction.count({ where }),
    prisma.financialTransaction.findMany({
      where,
      orderBy: { occurredAt: "desc" },
      skip: skip(page.page, page.pageSize),
      take: page.pageSize,
    }),
    prisma.financialTransaction.groupBy({
      by: ["type"],
      where,
      _sum: { amount: true },
      _count: { _all: true },
    }),
  ]);

  const income = Number(grouped.find((row) => row.type === "INCOME")?._sum.amount ?? 0);
  const expense = Number(grouped.find((row) => row.type === "EXPENSE")?._sum.amount ?? 0);

  return {
    data: transactions.map((transaction) => ({
      ...transaction,
      amount: Number(transaction.amount),
    })),
    meta: buildPagination(total, page.page, page.pageSize),
    summary: { income, expense, balance: income - expense },
  };
}

export async function getFinanceOverview(clubId: string) {
  const now = new Date();
  const months: { key: string; label: string; start: Date; end: Date }[] = [];
  for (let index = 5; index >= 0; index -= 1) {
    const start = new Date(now.getFullYear(), now.getMonth() - index, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - index + 1, 1);
    months.push({
      key: `${start.getFullYear()}-${start.getMonth() + 1}`,
      label: start.toLocaleDateString("ru-RU", { month: "short" }),
      start,
      end,
    });
  }

  const [all, byCategory, recent] = await Promise.all([
    prisma.financialTransaction.findMany({
      where: { clubId, occurredAt: { gte: months[0].start } },
      select: { type: true, amount: true, occurredAt: true, category: true },
    }),
    prisma.financialTransaction.groupBy({
      by: ["category", "type"],
      where: { clubId },
      _sum: { amount: true },
    }),
    prisma.financialTransaction.findMany({
      where: { clubId },
      orderBy: { occurredAt: "desc" },
      take: 6,
    }),
  ]);

  const monthly = months.map((month) => {
    const rows = all.filter(
      (row) => row.occurredAt >= month.start && row.occurredAt < month.end,
    );
    const income = rows
      .filter((row) => row.type === "INCOME")
      .reduce((sum, row) => sum + Number(row.amount), 0);
    const expense = rows
      .filter((row) => row.type === "EXPENSE")
      .reduce((sum, row) => sum + Number(row.amount), 0);
    return { label: month.label, income, expense, balance: income - expense };
  });

  const totals = await prisma.financialTransaction.groupBy({
    by: ["type"],
    where: { clubId },
    _sum: { amount: true },
  });
  const income = Number(totals.find((row) => row.type === "INCOME")?._sum.amount ?? 0);
  const expense = Number(totals.find((row) => row.type === "EXPENSE")?._sum.amount ?? 0);

  return {
    monthly,
    balance: income - expense,
    income,
    expense,
    categories: byCategory.map((row) => ({
      category: row.category,
      type: row.type,
      amount: Number(row._sum.amount ?? 0),
    })),
    recent: recent.map((transaction) => ({
      ...transaction,
      amount: Number(transaction.amount),
    })),
  };
}

export async function createTransaction(
  clubId: string,
  userId: string,
  input: CreateTransactionInput,
) {
  const transaction = await prisma.financialTransaction.create({
    data: {
      clubId,
      type: input.type,
      category: input.category,
      amount: input.amount,
      description: input.description || null,
      occurredAt: input.occurredAt,
      createdById: userId,
    },
  });

  await logActivity({
    clubId,
    userId,
    action: "CREATE",
    entity: "FinancialTransaction",
    entityId: transaction.id,
    message: `${input.type === "INCOME" ? "Поступление" : "Расход"} ${input.amount.toLocaleString("ru-RU")} ₽ — ${input.category}`,
  });

  return { ...transaction, amount: Number(transaction.amount) };
}

export async function updateTransaction(
  clubId: string,
  userId: string,
  transactionId: string,
  input: UpdateTransactionInput,
) {
  const existing = await prisma.financialTransaction.findFirst({
    where: { id: transactionId, clubId },
  });
  if (!existing) throw HttpError.notFound("Операция не найдена");

  const transaction = await prisma.financialTransaction.update({
    where: { id: transactionId },
    data: {
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.amount !== undefined ? { amount: input.amount } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
      ...(input.occurredAt !== undefined ? { occurredAt: input.occurredAt } : {}),
    },
  });

  await logActivity({
    clubId,
    userId,
    action: "UPDATE",
    entity: "FinancialTransaction",
    entityId: transactionId,
    message: `Обновлена финансовая операция «${transaction.category}»`,
  });

  return { ...transaction, amount: Number(transaction.amount) };
}

export async function deleteTransaction(
  clubId: string,
  userId: string,
  transactionId: string,
) {
  const transaction = await prisma.financialTransaction.findFirst({
    where: { id: transactionId, clubId },
  });
  if (!transaction) throw HttpError.notFound("Операция не найдена");

  await prisma.financialTransaction.delete({ where: { id: transactionId } });
  await logActivity({
    clubId,
    userId,
    action: "DELETE",
    entity: "FinancialTransaction",
    entityId: transactionId,
    message: `Удалена операция «${transaction.category}»`,
  });

  return { ok: true };
}

import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { HttpError } from "../lib/http-error";
import { logActivity, notifyUsers } from "../lib/activity";
import { reconcilePlayerAggregates, syncMatchStats } from "./match-stats.service";
import { buildPagination, skip } from "../utils/format";
import type { PageQuery } from "../validators/query.validators";
import type { createMatchSchema, updateMatchSchema } from "../validators/ops.validators";

type CreateMatchInput = z.infer<typeof createMatchSchema>;
type UpdateMatchInput = z.infer<typeof updateMatchSchema>;

async function assertTeam(clubId: string, teamId: string) {
  const team = await prisma.team.findFirst({ where: { id: teamId, clubId } });
  if (!team) throw HttpError.badRequest("Команда не найдена в этом клубе");
  return team;
}

function outcome(match: {
  isHome: boolean;
  homeScore: number;
  awayScore: number;
  status: string;
}): "WIN" | "LOSS" | "DRAW" | null {
  if (match.status !== "COMPLETED") return null;
  const ours = match.isHome ? match.homeScore : match.awayScore;
  const theirs = match.isHome ? match.awayScore : match.homeScore;
  if (ours > theirs) return "WIN";
  if (ours < theirs) return "LOSS";
  return "DRAW";
}

/** Русская формулировка результата матча — единая для уведомлений и ленты. */
function outcomeLabel(result: "WIN" | "LOSS" | "DRAW"): string {
  if (result === "WIN") return "Победа";
  if (result === "LOSS") return "Поражение";
  return "Ничья";
}

/** Уведомляем игроков команды (с привязанным аккаунтом) о результате матча. */
async function notifyMatchResult(clubId: string, match: {
  teamId: string;
  opponent: string;
  isHome: boolean;
  homeScore: number;
  awayScore: number;
  overtime: boolean;
}, result: "WIN" | "LOSS" | "DRAW") {
  const team = await prisma.team.findUnique({
    where: { id: match.teamId },
    select: { name: true },
  });
  const players = await prisma.player.findMany({
    where: { clubId, teamId: match.teamId, userId: { not: null } },
    select: { userId: true },
  });
  const suffix = match.overtime && result === "LOSS" ? " (ОТ)" : "";
  await notifyUsers(
    clubId,
    players.map((player) => player.userId).filter((id): id is string => Boolean(id)),
    {
    title: "Опубликован результат матча",
    message: `${team?.name ?? "Команда"} ${match.homeScore}:${match.awayScore} «${match.opponent}» — ${outcomeLabel(result)}${suffix}`,
    type: result === "WIN" ? "success" : result === "LOSS" ? "danger" : "info",
    link: "/matches",
  });
}

export async function listMatches(clubId: string, query: PageQuery) {
  const where: Prisma.MatchWhereInput = {
    clubId,
    ...(query.teamId ? { teamId: query.teamId } : {}),
    ...(query.status ? { status: query.status as Prisma.MatchWhereInput["status"] } : {}),
    ...(query.from || query.to
      ? {
          startsAt: {
            ...(query.from ? { gte: query.from } : {}),
            ...(query.to ? { lte: query.to } : {}),
          },
        }
      : {}),
    ...(query.search
      ? { opponent: { contains: query.search, mode: "insensitive" as const } }
      : {}),
  };

  const orderBy: Prisma.MatchOrderByWithRelationInput =
    query.sort === "startsAt"
      ? { startsAt: query.dir ?? "desc" }
      : { startsAt: "desc" };

  const [total, matches, allCompleted] = await Promise.all([
    prisma.match.count({ where }),
    prisma.match.findMany({
      where,
      orderBy,
      skip: skip(query.page, query.pageSize),
      take: query.pageSize,
      include: { team: { select: { id: true, name: true, color: true } } },
    }),
    prisma.match.findMany({
      where: { ...where, status: "COMPLETED" },
      select: { isHome: true, homeScore: true, awayScore: true, status: true },
    }),
  ]);

  const summary = allCompleted.reduce(
    (acc, match) => {
      const result = outcome(match);
      const ours = match.isHome ? match.homeScore : match.awayScore;
      const theirs = match.isHome ? match.awayScore : match.homeScore;
      if (result === "WIN") acc.wins += 1;
      if (result === "LOSS") acc.losses += 1;
      if (result === "DRAW") acc.draws += 1;
      acc.goalsFor += ours;
      acc.goalsAgainst += theirs;
      return acc;
    },
    { wins: 0, losses: 0, draws: 0, goalsFor: 0, goalsAgainst: 0 },
  );

  return {
    data: matches.map((match) => ({
      ...match,
      ourScore: match.isHome ? match.homeScore : match.awayScore,
      opponentScore: match.isHome ? match.awayScore : match.homeScore,
      outcome: outcome(match),
    })),
    meta: buildPagination(total, query.page, query.pageSize),
    summary: {
      ...summary,
      played: allCompleted.length,
      winRate:
        allCompleted.length > 0
          ? Math.round((summary.wins / allCompleted.length) * 100)
          : 0,
    },
  };
}

export async function getMatch(clubId: string, matchId: string) {
  const match = await prisma.match.findFirst({
    where: { id: matchId, clubId },
    include: {
      team: { select: { id: true, name: true, color: true } },
      statistics: {
        include: {
          player: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              jerseyNumber: true,
              position: true,
            },
          },
        },
      },
    },
  });

  if (!match) throw HttpError.notFound("Матч не найден");
  return {
    ...match,
    ourScore: match.isHome ? match.homeScore : match.awayScore,
    opponentScore: match.isHome ? match.awayScore : match.homeScore,
    outcome: outcome(match),
  };
}

export async function createMatch(clubId: string, userId: string, input: CreateMatchInput) {
  const team = await assertTeam(clubId, input.teamId);
  const match = await prisma.match.create({
    data: {
      clubId,
      teamId: input.teamId,
      opponent: input.opponent,
      location: input.location,
      startsAt: input.startsAt,
      status: input.status,
      isHome: input.isHome,
      homeScore: input.homeScore,
      awayScore: input.awayScore,
      overtime: input.overtime ?? false,
      notes: input.notes || null,
    },
    include: { team: { select: { id: true, name: true, color: true } } },
  });

  // Матч создан сразу с результатом — начисляем статистику и уведомляем команду.
  if (match.status === "COMPLETED") {
    const result = outcome(match);
    if (result) {
      await syncMatchStats(match);
      await notifyMatchResult(clubId, match, result);
    }
  }

  await logActivity({
    clubId,
    userId,
    action: "CREATE",
    entity: "Match",
    entityId: match.id,
    message: `Добавлен матч ${team.name} — ${match.opponent}`,
  });

  return match;
}

export async function updateMatch(
  clubId: string,
  userId: string,
  matchId: string,
  input: UpdateMatchInput,
) {
  const existing = await prisma.match.findFirst({ where: { id: matchId, clubId } });
  if (!existing) throw HttpError.notFound("Матч не найден");
  if (input.teamId) await assertTeam(clubId, input.teamId);

  const match = await prisma.match.update({
    where: { id: matchId },
    data: {
      ...(input.teamId !== undefined ? { teamId: input.teamId } : {}),
      ...(input.opponent !== undefined ? { opponent: input.opponent } : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.isHome !== undefined ? { isHome: input.isHome } : {}),
      ...(input.homeScore !== undefined ? { homeScore: input.homeScore } : {}),
      ...(input.awayScore !== undefined ? { awayScore: input.awayScore } : {}),
      ...(input.overtime !== undefined ? { overtime: input.overtime } : {}),
      ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
    },
    include: { team: { select: { id: true, name: true, color: true } } },
  });

  const wasCompleted = existing.status === "COMPLETED";
  const isCompleted = match.status === "COMPLETED";
  const scoreChanged =
    input.homeScore !== undefined ||
    input.awayScore !== undefined ||
    input.status !== undefined ||
    input.overtime !== undefined;

  if (isCompleted && scoreChanged) {
    // Автоматическое начисление статистики. Per-match строки уникальны по
    // (playerId, matchId), агрегаты пересчитываются — повторное сохранение
    // результата не задваивает очки.
    await syncMatchStats(match);

    const result = outcome(match);
    const scoreEdited =
      (input.homeScore !== undefined && input.homeScore !== existing.homeScore) ||
      (input.awayScore !== undefined && input.awayScore !== existing.awayScore);
    if (result && (!wasCompleted || scoreEdited)) {
      await notifyMatchResult(clubId, match, result);
    }
  }

  await logActivity({
    clubId,
    userId,
    action: "UPDATE",
    entity: "Match",
    entityId: match.id,
    message: scoreChanged
      ? `Обновлён счёт матча с «${match.opponent}»: ${match.homeScore}:${match.awayScore}`
      : `Обновлён матч с «${match.opponent}»`,
  });

  return match;
}

export async function deleteMatch(clubId: string, userId: string, matchId: string) {
  const match = await prisma.match.findFirst({ where: { id: matchId, clubId } });
  if (!match) throw HttpError.notFound("Матч не найден");

  // Собираем игроков, чья per-match статистика привязана к матчу, чтобы
  // пересчитать сезонные агрегаты после удаления.
  const affected = await prisma.playerStatistics.findMany({
    where: { clubId, matchId },
    select: { playerId: true },
    distinct: ["playerId"],
  });

  await prisma.match.delete({ where: { id: matchId } });
  await reconcilePlayerAggregates(
    clubId,
    affected.map((row) => row.playerId),
    { force: true },
  );
  await logActivity({
    clubId,
    userId,
    action: "DELETE",
    entity: "Match",
    entityId: matchId,
    message: `Удалён матч с «${match.opponent}»`,
  });

  return { ok: true };
}

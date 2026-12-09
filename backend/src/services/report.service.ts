import { z } from "zod";
import { prisma } from "../lib/prisma";
import { formatDateRu, toCsv } from "../utils/format";
import { currentSeason } from "./dashboard.service";
import type { reportQuerySchema } from "../validators/query.validators";

type ReportFilter = z.infer<typeof reportQuerySchema>;

interface ReportResult {
  filename: string;
  csv: string;
  rows: number;
}

export async function buildReport(clubId: string, filter: ReportFilter): Promise<ReportResult> {
  const season = filter.season || currentSeason();
  const dateWhere =
    filter.from || filter.to
      ? {
          ...(filter.from ? { gte: filter.from } : {}),
          ...(filter.to ? { lte: filter.to } : {}),
        }
      : undefined;

  if (filter.type === "players") {
    const players = await prisma.player.findMany({
      where: { clubId, ...(filter.teamId ? { teamId: filter.teamId } : {}) },
      orderBy: { lastName: "asc" },
      include: {
        team: { select: { name: true } },
        // Только сезонные агрегаты (matchId = null) — per-match строки уже
        // свёрнуты в них сервисом match-stats.
        statistics: { where: { clubId, season, matchId: null } },
      },
    });

    const headers = [
      "Фамилия", "Имя", "Команда", "Амплуа", "Номер", "Дата рождения",
      "Матчи", "Голы", "Передачи", "Очки", "Штраф (мин)",
    ];
    const rows = players.map((player) => {
      const goals = player.statistics.reduce((sum, row) => sum + row.goals, 0);
      const assists = player.statistics.reduce((sum, row) => sum + row.assists, 0);
      const games = player.statistics.reduce((sum, row) => sum + row.gamesPlayed, 0);
      const penalties = player.statistics.reduce((sum, row) => sum + row.penaltyMinutes, 0);
      return [
        player.lastName,
        player.firstName,
        player.team?.name ?? "—",
        positionRu(player.position),
        player.jerseyNumber ?? "—",
        formatDateRu(player.birthDate),
        games,
        goals,
        assists,
        goals + assists,
        penalties,
      ];
    });

    return {
      filename: `rinkly-players-${season.replace("/", "-")}.csv`,
      csv: toCsv(headers, rows),
      rows: rows.length,
    };
  }

  if (filter.type === "matches") {
    const matches = await prisma.match.findMany({
      where: {
        clubId,
        ...(filter.teamId ? { teamId: filter.teamId } : {}),
        ...(dateWhere ? { startsAt: dateWhere } : {}),
      },
      orderBy: { startsAt: "desc" },
      include: { team: { select: { name: true } } },
    });

    const headers = [
      "Дата", "Команда", "Соперник", "Место", "Наш счёт", "Счёт соперника",
      "Результат", "Статус",
    ];
    const rows = matches.map((match) => {
      const ours = match.isHome ? match.homeScore : match.awayScore;
      const theirs = match.isHome ? match.awayScore : match.homeScore;
      const result =
        match.status !== "COMPLETED" ? "—" : ours > theirs ? "Победа" : ours < theirs ? "Поражение" : "Ничья";
      return [
        formatDateRu(match.startsAt),
        match.team.name,
        match.opponent,
        match.location,
        ours,
        theirs,
        result,
        matchStatusRu(match.status),
      ];
    });

    return {
      filename: `rinkly-matches-${season.replace("/", "-")}.csv`,
      csv: toCsv(headers, rows),
      rows: rows.length,
    };
  }

  if (filter.type === "attendance") {
    const records = await prisma.attendance.findMany({
      where: {
        training: {
          clubId,
          ...(filter.teamId ? { teamId: filter.teamId } : {}),
          ...(dateWhere ? { startsAt: dateWhere } : {}),
        },
      },
      include: {
        player: { select: { firstName: true, lastName: true, team: { select: { name: true } } } },
        training: { select: { title: true, startsAt: true } },
      },
      orderBy: { training: { startsAt: "desc" } },
    });

    const headers = ["Дата", "Тренировка", "Игрок", "Команда", "Статус", "Комментарий"];
    const rows = records.map((record) => [
      formatDateRu(record.training.startsAt),
      record.training.title,
      `${record.player.lastName} ${record.player.firstName}`,
      record.player.team?.name ?? "—",
      record.status === "PRESENT" ? "Присутствовал" : record.status === "ABSENT" ? "Отсутствовал" : "Уважительная причина",
      record.note ?? "",
    ]);

    return {
      filename: `rinkly-attendance-${season.replace("/", "-")}.csv`,
      csv: toCsv(headers, rows),
      rows: rows.length,
    };
  }

  const transactions = await prisma.financialTransaction.findMany({
    where: {
      clubId,
      ...(dateWhere ? { occurredAt: dateWhere } : {}),
    },
    orderBy: { occurredAt: "desc" },
  });

  const headers = ["Дата", "Тип", "Категория", "Сумма", "Описание"];
  const rows = transactions.map((transaction) => [
    formatDateRu(transaction.occurredAt),
    transaction.type === "INCOME" ? "Поступление" : "Расход",
    transaction.category,
    Number(transaction.amount),
    transaction.description ?? "",
  ]);

  return {
    filename: `rinkly-finance-${season.replace("/", "-")}.csv`,
    csv: toCsv(headers, rows),
    rows: rows.length,
  };
}

function positionRu(position: string): string {
  if (position === "GOALIE") return "Вратарь";
  if (position === "DEFENSE") return "Защитник";
  return "Нападающий";
}

function matchStatusRu(status: string): string {
  const map: Record<string, string> = {
    SCHEDULED: "Запланирован",
    LIVE: "Идёт",
    COMPLETED: "Завершён",
    CANCELLED: "Отменён",
  };
  return map[status] ?? status;
}

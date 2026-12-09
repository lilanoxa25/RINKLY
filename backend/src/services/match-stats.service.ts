import { prisma } from "../lib/prisma";
import { currentSeason } from "./dashboard.service";
import { notifyUsers } from "../lib/activity";

/**
 * Автоматическое начисление статистики по матчу.
 *
 * Модель данных:
 *  - Per-match строки PlayerStatistics (matchId != null) — события одного матча,
 *    уникальны по (playerId, matchId).
 *  - Сезонная агрегированная строка (matchId === null) — производный кэш: пока у
 *    игрока есть per-match строки завершённых матчей, она всегда пересчитывается
 *    как их сумма (за соответствующий сезон). Если per-match строк нет, сезонная
 *    строка остаётся ручной (поддержка данных, введённых до этой модели).
 *
 * Защита от повторного начисления: per-match строки upsert-ятся (не создаются
 * повторно), а агрегат именно пересчитывается, а не инкрементируется. Сколько бы
 * раз ни сохраняли/редактировали результат матча, итоговые цифры корректны.
 */

interface Metrics {
  gamesPlayed: number;
  goals: number;
  assists: number;
  penaltyMinutes: number;
  plusMinus: number;
  iceTimeMinutes: number;
}

const ZERO_METRICS: Metrics = {
  gamesPlayed: 0,
  goals: 0,
  assists: 0,
  penaltyMinutes: 0,
  plusMinus: 0,
  iceTimeMinutes: 0,
};

/** Отметки результативности, о которых сообщаем игроку. */
const GOAL_MILESTONES = [5, 10, 15, 20, 25, 30, 40, 50];
const POINT_MILESTONES = [10, 20, 30, 50, 75, 100];

/** Сезонная строка (matchId = null): схлопываем дубли и upsert-им агрегат. */
async function upsertAggregate(clubId: string, playerId: string, season: string, totals: Metrics) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.playerStatistics.findMany({
      where: { clubId, playerId, matchId: null, season },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    if (existing.length > 1) {
      await tx.playerStatistics.deleteMany({
        where: { id: { in: existing.slice(1).map((row) => row.id) } },
      });
    }
    const data = {
      season,
      gamesPlayed: totals.gamesPlayed,
      goals: totals.goals,
      assists: totals.assists,
      penaltyMinutes: totals.penaltyMinutes,
      plusMinus: totals.plusMinus,
      iceTimeMinutes: totals.iceTimeMinutes,
    };
    if (existing.length > 0) {
      await tx.playerStatistics.update({ where: { id: existing[0].id }, data });
    } else {
      await tx.playerStatistics.create({
        data: { clubId, playerId, matchId: null, ...data },
      });
    }
  });
}

/**
 * Upsert per-match строк (gamesPlayed = 1) для заявленного состава команды и
 * пересчёт сезонных агрегатов. Вызывается, когда матч становится COMPLETED или
 * при редактировании завершённого матча (идемпотентно).
 */
export async function syncMatchStats(match: {
  id: string;
  clubId: string;
  teamId: string;
  startsAt: Date;
}): Promise<void> {
  const season = currentSeason(match.startsAt);

  const roster = await prisma.player.findMany({
    where: { clubId: match.clubId, teamId: match.teamId, status: "ACTIVE" },
    select: { id: true },
  });
  if (roster.length === 0) return;

  await prisma.$transaction(
    roster.map((player) =>
      prisma.playerStatistics.upsert({
        where: { playerId_matchId: { playerId: player.id, matchId: match.id } },
        create: {
          clubId: match.clubId,
          playerId: player.id,
          matchId: match.id,
          season,
          gamesPlayed: 1,
          goals: 0,
          assists: 0,
          penaltyMinutes: 0,
          plusMinus: 0,
          iceTimeMinutes: 0,
        },
        update: { season },
      }),
    ),
  );

  await reconcilePlayerAggregates(
    match.clubId,
    roster.map((player) => player.id),
  );
}

/**
 * Пересчёт сезонных агрегированных строк (matchId = null) как суммы per-match
 * строк игрока. Учитываются только строки завершённых матчей — снятие статуса
 * COMPLETED автоматически исключает матч из сезонной статистики.
 *
 * По умолчанию игроки, у которых нет per-match строк, не затрагиваются (их
 * сезонная статистика остаётся введённой вручную). С опцией force агрегат
 * пересчитывается даже в ноль — используется после удаления матча, у которого
 * были per-match строки.
 */
export async function reconcilePlayerAggregates(
  clubId: string,
  playerIds: string[],
  options: { force?: boolean } = {},
): Promise<void> {
  if (playerIds.length === 0) return;

  const [perMatch, previousAggregates] = await Promise.all([
    prisma.playerStatistics.findMany({
      where: {
        clubId,
        playerId: { in: playerIds },
        matchId: { not: null },
        match: { status: "COMPLETED" },
      },
      select: {
        playerId: true,
        season: true,
        gamesPlayed: true,
        goals: true,
        assists: true,
        penaltyMinutes: true,
        plusMinus: true,
        iceTimeMinutes: true,
      },
    }),
    prisma.playerStatistics.findMany({
      where: { clubId, playerId: { in: playerIds }, matchId: null },
      select: { playerId: true, season: true, goals: true, assists: true },
    }),
  ]);

  // player -> season -> сумма per-match строк
  const sums = new Map<string, Map<string, Metrics>>();
  for (const row of perMatch) {
    const bySeason = sums.get(row.playerId) ?? new Map<string, Metrics>();
    const current = bySeason.get(row.season) ?? { ...ZERO_METRICS };
    current.gamesPlayed += row.gamesPlayed;
    current.goals += row.goals;
    current.assists += row.assists;
    current.penaltyMinutes += row.penaltyMinutes;
    current.plusMinus += row.plusMinus;
    current.iceTimeMinutes += row.iceTimeMinutes;
    bySeason.set(row.season, current);
    sums.set(row.playerId, bySeason);
  }

  for (const [playerId, bySeason] of sums) {
    for (const [season, totals] of bySeason) {
      await upsertAggregate(clubId, playerId, season, totals);
    }
  }

  // force: у игрока не осталось per-match строк — обнуляем сезонные строки
  // (используется после удаления матча, у которого были per-match строки).
  if (options.force) {
    for (const playerId of playerIds) {
      if (sums.has(playerId)) continue;
      const aggregates = await prisma.playerStatistics.findMany({
        where: { clubId, playerId, matchId: null },
        select: { season: true },
      });
      for (const aggregate of aggregates) {
        await upsertAggregate(clubId, playerId, aggregate.season, { ...ZERO_METRICS });
      }
    }
  }

  // Уведомления о достижении результативных отметок (только реальные данные).
  for (const [playerId, bySeason] of sums) {
    for (const [season, totals] of bySeason) {
      const previous = previousAggregates.find(
        (row) => row.playerId === playerId && row.season === season,
      );
      const beforeGoals = previous?.goals ?? 0;
      const beforePoints = beforeGoals + (previous?.assists ?? 0);
      const afterGoals = totals.goals;
      const afterPoints = totals.goals + totals.assists;

      if (afterGoals > beforeGoals) {
        const goalMilestone = GOAL_MILESTONES.find(
          (mark) => beforeGoals < mark && afterGoals >= mark,
        );
        if (goalMilestone) {
          await notifyPlayerMilestone(clubId, playerId, `${goalMilestone} голов в сезоне ${season}`);
        }
      }
      if (afterPoints > beforePoints) {
        const pointMilestone = POINT_MILESTONES.find(
          (mark) => beforePoints < mark && afterPoints >= mark,
        );
        if (pointMilestone) {
          await notifyPlayerMilestone(clubId, playerId, `${pointMilestone} очков в сезоне ${season}`);
        }
      }
    }
  }
}

async function notifyPlayerMilestone(clubId: string, playerId: string, achievement: string) {
  const player = await prisma.player.findFirst({
    where: { id: playerId, clubId },
    select: { userId: true, firstName: true, lastName: true },
  });
  if (!player?.userId) return;
  await notifyUsers(clubId, [player.userId], {
    title: "Новая результативная отметка",
    message: `${player.firstName} ${player.lastName}: ${achievement}`,
    type: "success",
    link: "/stats",
  });
}

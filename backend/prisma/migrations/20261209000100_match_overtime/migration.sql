-- Поражение в овертайме/серии бросков даёт 1 очко в турнирной таблице.
-- Флаг необязательный: для исторических матчей считается, что победа/поражение
-- были достигнуты в основное время.
ALTER TABLE "Match" ADD COLUMN "overtime" BOOLEAN NOT NULL DEFAULT false;

-- Per-match статистика (matchId != NULL) привязана к матчу: при удалении матча
-- её строки удаляются вместе с ним, а сезонные агрегаты пересчитываются
-- сервисом match-stats. Раньше ON DELETE SET NULL превращал per-match строки
-- в «сезонные» и искажал статистику.
ALTER TABLE "PlayerStatistics" DROP CONSTRAINT "PlayerStatistics_matchId_fkey";
ALTER TABLE "PlayerStatistics" ADD CONSTRAINT "PlayerStatistics_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

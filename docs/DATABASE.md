# База данных

PostgreSQL 16 + Prisma 6. Источник истины — [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma). Миграции лежат в `backend/prisma/migrations`.

## 1. ER-диаграмма

```mermaid
erDiagram
  User ||--o{ Membership : "состоит в"
  Club ||--o{ Membership : "имеет участников"
  Club ||--o{ Team : "имеет"
  Club ||--o{ Player : "имеет"
  Club ||--o{ Coach : "имеет"
  Club ||--o{ Training : "имеет"
  Club ||--o{ Match : "имеет"
  Club ||--o{ PlayerStatistics : "имеет"
  Club ||--o{ FinancialTransaction : "имеет"
  Club ||--o{ Notification : "имеет"
  Club ||--o{ ActivityLog : "имеет"

  Coach ||--o{ Team : "тренирует"
  Coach ||--o{ Training : "ведёт"
  Team ||--o{ Player : "состав"
  Team ||--o{ Training : "расписание"
  Team ||--o{ Match : "игры"
  Training ||--o{ Attendance : "отметки"
  Player ||--o{ Attendance : "посещает"
  Player ||--o{ PlayerStatistics : "показатели"
  Match ||--o{ PlayerStatistics : "статистика матча"
  User ||--o| Player : "игровой профиль"
  User ||--o| Coach : "профиль тренера"
  User ||--o{ Notification : "получает"
  User ||--o{ ActivityLog : "действия"
```

## 2. Модели

### User

Аккаунт для входа. Email уникален, пароль хранится только как bcrypt-хэш.

| Поле | Тип | Примечание |
| --- | --- | --- |
| `id` | `String` (cuid) | PK |
| `email` | `String` | unique |
| `passwordHash` | `String` | bcrypt, 12 раундов |
| `firstName`, `lastName` | `String` | отображаются в интерфейсе |
| `avatarUrl`, `phone` | `String?` | необязательные |
| `emailVerified` | `Boolean` | задел под подтверждение почты |
| `passwordResetToken` | `String?` unique | SHA-256 хэш одноразового токена |
| `passwordResetExpires` | `DateTime?` | TTL 60 минут |
| `lastLoginAt` | `DateTime?` | обновляется при входе |
| `createdAt`, `updatedAt` | `DateTime` | |

Индексы: `email`.

### Club

Клуб-тенант. Все доменные данные ссылаются на клуб.

| Поле | Тип | Примечание |
| --- | --- | --- |
| `id` | `String` | PK |
| `name` | `String` | название |
| `slug` | `String` unique | генерируется при регистрации |
| `city`, `logoUrl`, `description` | `String?` | профиль клуба |
| `foundedYear` | `Int?` | 1900–2100 (валидация) |
| `primaryColor` | `String` | `#RRGGBB`, по умолчанию `#4CC2FF` |

### Membership

Связь пользователя и клуба с ролью. Один пользователь — один membership на клуб.

| Поле | Тип | Примечание |
| --- | --- | --- |
| `userId`, `clubId` | `String` | FK, каскадное удаление |
| `role` | `Role` | `OWNER`, `ADMIN`, `COACH`, `PLAYER` |
| `status` | `MembershipStatus` | `ACTIVE`, `INVITED`, `SUSPENDED` |

Ограничения: `@@unique([userId, clubId])`. Индекс: `(clubId, role)`.

### Team

| Поле | Тип | Примечание |
| --- | --- | --- |
| `clubId` | `String` | FK |
| `name` | `String` | название состава |
| `category` | `TeamCategory` | `ADULT`, `U18`, `U16`, `U14`, `U12`, `U10`, `YOUTH` |
| `ageGroup` | `String?` | например «2010–2011» |
| `season` | `String` | например `2026/27` |
| `color`, `logoUrl` | `String?` | оформление |
| `coachId` | `String?` | главный тренер, `onDelete: SetNull` |

Индексы: `clubId`, `coachId`.

### Player

| Поле | Тип | Примечание |
| --- | --- | --- |
| `clubId` | `String` | FK |
| `teamId` | `String?` | `onDelete: SetNull` |
| `userId` | `String?` unique | связь с аккаунтом игрока |
| `firstName`, `lastName` | `String` | |
| `birthDate` | `DateTime` | |
| `jerseyNumber` | `Int?` | уникален в команде |
| `position` | `PlayerPosition` | `GOALIE`, `DEFENSE`, `FORWARD` |
| `status` | `PlayerStatus` | `ACTIVE`, `INJURED`, `INACTIVE` |
| `heightCm`, `weightKg`, `shoots`, `nationality`, `bio` | | антропометрия и профиль |

Ограничения: `@@unique([teamId, jerseyNumber])`, `userId unique`. Индексы: `clubId`, `teamId`, `(clubId, position)`.

### Coach

| Поле | Тип | Примечание |
| --- | --- | --- |
| `clubId` | `String` | FK |
| `userId` | `String?` unique | аккаунт тренера |
| `firstName`, `lastName` | `String` | |
| `email`, `phone`, `photoUrl` | `String?` | контакты |
| `specialization`, `licenseLevel`, `bio` | `String?` | специализация и лицензия |
| `experienceYears` | `Int?` | стаж |

### Training

| Поле | Тип | Примечание |
| --- | --- | --- |
| `clubId` | `String` | FK |
| `teamId` | `String` | команда, `onDelete: Cascade` |
| `coachId` | `String?` | `onDelete: SetNull` |
| `title`, `description`, `location`, `focus` | | содержание занятия |
| `startsAt`, `endsAt` | `DateTime` | интервал |

Индексы: `(clubId, startsAt)`, `(teamId, startsAt)`.

### Attendance

| Поле | Тип | Примечание |
| --- | --- | --- |
| `trainingId` | `String` | FK, каскад |
| `playerId` | `String` | FK, каскад |
| `status` | `AttendanceStatus` | `PRESENT`, `ABSENT`, `EXCUSED` |
| `note` | `String?` | комментарий тренера |
| `markedById` | `String?` | кто отметил |

Ограничение: `@@unique([trainingId, playerId])` — повторная отметка обновляет запись (`upsert`). Индексы: `playerId`, `trainingId`.

### Match

| Поле | Тип | Примечание |
| --- | --- | --- |
| `clubId` | `String` | FK |
| `teamId` | `String` | FK, каскад |
| `opponent` | `String` | соперник |
| `location` | `String` | площадка |
| `startsAt` | `DateTime` | начало |
| `status` | `MatchStatus` | `SCHEDULED`, `LIVE`, `COMPLETED`, `CANCELLED` |
| `isHome` | `Boolean` | домашний матч |
| `homeScore`, `awayScore` | `Int` | счёт хозяев/гостей |
| `notes` | `String?` | |

«Наш» счёт = `isHome ? homeScore : awayScore`; результат (`WIN/LOSS/DRAW`) вычисляется только для `COMPLETED`. Индексы: `(clubId, startsAt)`, `(teamId, status)`.

### PlayerStatistics

| Поле | Тип | Примечание |
| --- | --- | --- |
| `clubId` | `String` | FK |
| `playerId` | `String` | FK, каскад |
| `matchId` | `String?` | FK, `onDelete: SetNull` |
| `season` | `String` | например `2026/27` |
| `gamesPlayed`, `goals`, `assists`, `penaltyMinutes`, `plusMinus`, `iceTimeMinutes` | `Int` | показатели |

Ограничение: `@@unique([playerId, matchId])`. Для записей без матча (`matchId IS NULL`) PostgreSQL считает NULL-ы различными, поэтому сервис ищет последнюю сезонную запись и обновляет её, а не полагается только на constraint. Индексы: `(clubId, season)`, `playerId`.

### FinancialTransaction

| Поле | Тип | Примечание |
| --- | --- | --- |
| `clubId` | `String` | FK |
| `type` | `TransactionType` | `INCOME`, `EXPENSE` |
| `category` | `String` | свободная категория (аренда, взносы…) |
| `amount` | `Decimal(12,2)` | всегда положительная сумма |
| `description` | `String?` | назначение платежа |
| `occurredAt` | `DateTime` | дата операции |
| `createdById` | `String?` | автор |

Индексы: `(clubId, occurredAt)`, `(clubId, type)`.

### Notification

| Поле | Тип | Примечание |
| --- | --- | --- |
| `clubId`, `userId` | `String` | получатель |
| `title`, `message` | `String` | текст |
| `type` | `String` | `info`, `success`, `warning`, `danger` |
| `link` | `String?` | переход в раздел |
| `read` | `Boolean` | прочитано |

Индексы: `(userId, read)`, `(clubId, createdAt)`.

### ActivityLog

Аудит действий: `action`, `entity`, `entityId`, `message`, автор и время. Индекс `(clubId, createdAt)`. Пользователь при удалении становится `NULL` (`SetNull`), запись сохраняется.

## 3. Каскады и целостность

- Удаление `Club` каскадно удаляет все доменные данные (membership, команды, игроков, тренировки, матчи, статистику, финансы, уведомления, журнал).
- Удаление `Team` каскадно удаляет тренировки и матчи; игроки остаются без команды (`teamId = NULL`).
- Удаление `Player` удаляет его статистику и отметки посещаемости.
- Удаление `Match` обнуляет `matchId` в статистике (`SetNull`), сами показатели сохраняются.
- Удаление `Coach` обнуляет ссылки в командах и тренировках.
- Удаление `User` каскадно удаляет membership, уведомления; профили игрока/тренера остаются с `userId = NULL`.

## 4. Миграции

```bash
# разработка: создать миграцию по изменениям схемы
cd backend
npx prisma migrate dev --name add_something

# production: применить существующие миграции
npx prisma migrate deploy

# проверить схему без подключения к БД
npx prisma validate

# сгенерировать клиент
npx prisma generate
```

В Docker миграции применяются автоматически при старте backend (`CMD` в `backend/Dockerfile`). Seed запускается вручную и **удаляет все данные** перед заполнением — не запускайте его на production с реальными данными.

Первая миграция: `backend/prisma/migrations/20261203000100_init/migration.sql`.

## 5. Seed-данные

`backend/prisma/seed.ts` создаёт:

- клуб «Северные Волки» (Москва, 2014);
- 4 аккаунта: владелец, администратор, тренер, игрок (пароль `demo1234`);
- 3 команды (взрослая, U18, U16);
- 3 тренера и 48 игроков;
- статистику за сезон, 56 тренировок с отметками, 18 матчей;
- 42 финансовые операции, уведомления и журнал действий.

Генератор детерминированный (`seedState = 42`), поэтому демо-данные воспроизводимы.

## 6. Бэкапы

```bash
# дамп
docker compose exec -T postgres pg_dump -U rinkly -d rinkly -Fc > rinkly_$(date +%F).dump

# восстановление
docker compose exec -T postgres pg_restore -U rinkly -d rinkly --clean --if-exists < rinkly_2026-12-03.dump
```

Для production храните дампы вне сервера (S3/backblaze) и проверяйте восстановление на тестовой БД.

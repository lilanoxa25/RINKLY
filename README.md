# RINKLY

**Платформа управления хоккейным клубом.** Единое рабочее место для владельца, администратора, тренерского штаба и игроков: команды и заявки, расписание льда, матчи, статистика, посещаемость и финансы.

Интерфейс — на русском языке, тёмная «sports tech» тема, адаптивная вёрстка. Данные хранятся в PostgreSQL, доступ разграничен по ролям и изолирован по клубам.

```
React + TypeScript + Vite + Tailwind + Radix   →   Express + TypeScript + Prisma   →   PostgreSQL
                         nginx (reverse proxy + SPA)
```

## Возможности

| Модуль | Что делает |
| --- | --- |
| Dashboard | Сводка клуба: состав, расписание, результаты сезона (В/Н/П + ОТ), посещаемость, лидеры, лента действий |
| RINKLY PULSE | Живой центр активности: лента событий из реальных данных, сводка недели, предстоящие события, последние результаты |
| Команды | CRUD команд, сезон, категория, тренер, состав, цвета |
| Игроки | Картотека с фильтрами, профиль, статистика, команда, амплуа, игровой номер |
| PLAYER DNA | Расширенный профиль игрока: динамика результативности по матчам, история матчей, достижения, посещаемость |
| Тренеры | CRUD, лицензии, стаж, закрепление за командами |
| Расписание | Месяц / неделя / список, создание и редактирование тренировок, фильтр по команде |
| Матчи | Календарь игр, счёт, статусы (включая овертайм), итоги сезона, авто-начисление статистики при сохранении результата |
| SMART ICE | Помощник тренера: состав на матч по прозрачным правилам, схема льда, предупреждения, ручные замены |
| Статистика | Турнирная таблица (2/1/0 + 1 за поражение в ОТ), лидерборд, фильтры по сезону и команде, графики |
| Посещаемость | Отметка состава в один экран, причины, сводка по игрокам и тренировкам |
| Финансы | Доходы/расходы, баланс, структура по категориям, журнал операций (только OWNER/ADMIN) |
| Отчёты | CSV-выгрузки: игроки, матчи, посещаемость, финансы (UTF-8 BOM, `;`) |
| Настройки | Профиль клуба, фирменный цвет, участники и роли, системная информация |
| Профиль | Личные данные, смена пароля, игровой профиль |

Дополнительно: глобальный поиск (`Ctrl/⌘ + K`), уведомления об автоматических событиях (результат матча, новая/отменённая тренировка, пропуск тренировки, результативные отметки), журнал действий, skeleton-состояния, анимации с поддержкой `prefers-reduced-motion`, пустые состояния, тосты, подтверждения удаления.

### Автоматизация статистики

Статистика матча и сезона начисляется автоматически и защищена от задвоения:

- При сохранении результата матча (статус `COMPLETED`) создаётся per-match строка
  `PlayerStatistics` для каждого игрока состава; повторное сохранение не задваивает очки.
- Сезонный агрегат игрока (строка без `matchId`) — производный кэш: пересчитывается как
  сумма per-match строк завершённых матчей. Игроки без per-match строк сохраняют
  ручной ввод.
- Турнирная таблица всегда вычисляется из матчей: `И = В + Н + П + ПОТ`,
  очки = `2×В + Н + ПОТ` (поражение в овертайме — 1 очко, флаг `overtime`).
- Удаление матча откатывает статистику игроков автоматически.

## Быстрый старт в Docker

Нужен Docker с Docker Compose v2.

```bash
cp .env.example .env
# откройте .env и замените JWT_SECRET и POSTGRES_PASSWORD

docker compose up -d --build
docker compose exec backend npm run seed
```

Приложение: **http://localhost** (`HTTP_PORT` можно изменить в `.env`).

Демо-доступ после seed:

| Роль | Email | Пароль |
| --- | --- | --- |
| Владелец | `demo@rinkly.app` | `demo1234` |
| Администратор | `admin@rinkly.app` | `demo1234` |
| Тренер | `coach@rinkly.app` | `demo1234` |
| Игрок | `player@rinkly.app` | `demo1234` |

Полезные команды:

```bash
docker compose logs -f backend       # логи API и миграций
docker compose exec backend npm run seed
docker compose down                  # остановить
docker compose down -v               # остановить и удалить БД
```

## Локальная разработка

Требования: Node.js 20+, PostgreSQL 15/16, npm.

```bash
# 1. База данных
createdb rinkly   # или поднимите PostgreSQL в Docker

# 2. Backend
cd backend
cp ../.env.example .env
# DATABASE_URL="postgresql://rinkly:rinkly@localhost:5432/rinkly?schema=public"
npm ci
npx prisma migrate dev
npm run seed
npm run dev            # http://localhost:4000

# 3. Frontend (второй терминал)
cd frontend
npm ci
npm run dev            # http://localhost:5173, /api проксируется на :4000
```

Скрипты:

| Где | Команда | Назначение |
| --- | --- | --- |
| backend | `npm run dev` | API с hot reload |
| backend | `npm run build` / `npm start` | production-сборка и запуск |
| backend | `npm run typecheck` | проверка TypeScript |
| backend | `npm run prisma:migrate` | новая миграция в разработке |
| backend | `npm run prisma:deploy` | применить миграции в production |
| backend | `npm run seed` | демо-данные (перезаписывает БД) |
| frontend | `npm run dev` | Vite dev server |
| frontend | `npm run build` | typecheck + production-сборка |
| frontend | `npm run typecheck` | проверка TypeScript |
| root | `node scripts/smoke-test.mjs` | 29 проверок API и ролей на seed-данных |
| root | `node scripts/test-stage1.mjs` | жизненный цикл статистики матча (создание → завершение → правка → удаление) |

## Роли и доступ

| Роль | Доступ |
| --- | --- |
| `OWNER` | Всё: клуб, роли, финансы, отчёты, настройки, все модули |
| `ADMIN` | Команды, игроки, тренеры, матчи, статистика, посещаемость, финансы, отчёты, настройки |
| `COACH` | Команды, игроки, тренеры, расписание, матчи, статистика, посещаемость, отчёты |
| `PLAYER` | Свой профиль, расписание, матчи, статистика; список игроков ограничен своим профилем |

Авторизация: bcrypt (12 раундов), JWT в HttpOnly cookie `rinkly_session`, `SameSite=Lax`, проверка Origin, rate limit на auth-эндпоинтах. Каждый запрос к данным фильтруется по `clubId` из membership — межклубный доступ невозможен на уровне сервисов.

## Структура репозитория

```
RINKLY/
├─ backend/                 Express + Prisma API
│  ├─ prisma/               схема, миграции, seed
│  └─ src/
│     ├─ config/            env, prisma client
│     ├─ controllers/       тонкие HTTP-контроллеры
│     ├─ middleware/        auth, validate, errors, rate limit, origin guard
│     ├─ routes/            маршруты /api/*
│     ├─ services/          бизнес-логика и доступ к данным
│     ├─ validators/        Zod-схемы
│     └─ utils/             форматтеры, CSV, пагинация
├─ frontend/                React SPA
│  └─ src/
│     ├─ components/        ui-примитивы, layout, shared
│     ├─ lib/               api-клиент, auth, форматтеры
│     ├─ pages/             страницы модулей
│     └─ types/             типы ответов API
├─ infrastructure/nginx/    конфигурация edge-nginx
├─ scripts/smoke-test.mjs   smoke-тест API
├─ docs/                    архитектура, БД, разработка, деплой
├─ docker-compose.yml
└─ .env.example
```

## Переменные окружения

| Переменная | По умолчанию | Назначение |
| --- | --- | --- |
| `DATABASE_URL` | — | строка подключения PostgreSQL |
| `JWT_SECRET` | — | секрет подписи JWT, минимум 16 символов |
| `JWT_EXPIRES_IN` | `7d` | срок жизни сессии |
| `NODE_ENV` | `development` | `development` / `production` / `test` |
| `PORT` | `4000` | порт API |
| `FRONTEND_URL` | `http://localhost:5173` | разрешённый Origin (можно список через запятую) |
| `TRUST_PROXY` | `0` | `1` за nginx |
| `POSTGRES_USER/PASSWORD/DB` | `rinkly` | параметры контейнера PostgreSQL |
| `HTTP_PORT` | `80` | внешний порт nginx |

Секреты не коммитятся: `.env` и `.env.*` исключены, в репозитории только `.env.example`.

## Production

- **Vercel + Vercel Postgres/Neon** (сайт + API на одном домене, работает с любого устройства): **[docs/DEPLOYMENT-VERCEL.md](docs/DEPLOYMENT-VERCEL.md)**
- **Render Blueprint** (один Docker-контейнер + managed PostgreSQL): `render.yaml` в корне репозитория
- **Ubuntu + Docker Compose**: пошаговая инструкция — **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**

Коротко для Ubuntu:

```bash
git clone <repo> /opt/rinkly && cd /opt/rinkly
cp .env.example .env && nano .env      # пароли, JWT_SECRET, FRONTEND_URL=https://club.example
docker compose up -d --build
docker compose exec backend npm run seed   # только для демо/первого запуска
```

Перед публикацией обязательно замените `JWT_SECRET`, пароль PostgreSQL и отключите демо-доступ (пересоздайте БД без seed или смените пароли).

## Документация

- [Архитектура](docs/ARCHITECTURE.md) — слои, поток запроса, auth, изоляция клубов
- [База данных](docs/DATABASE.md) — модели, связи, индексы, миграции
- [Разработка](docs/DEVELOPMENT.md) — окружение, соглашения, отладка, troubleshooting
- [Деплой](docs/DEPLOYMENT.md) — Ubuntu, nginx, TLS, бэкапы, обновления

## Статус

Проект собран как полнофункциональный MVP: все разделы работают на реальных данных PostgreSQL, без моков и заглушек. Проверено: `tsc`, production-сборка frontend, миграции Prisma, seed, 29 API-проверок и ролевая изоляция.

---

RINKLY © 2026 · Hockey Club Operating System

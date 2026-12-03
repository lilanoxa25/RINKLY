# Разработка

## 1. Требования

| Инструмент | Версия |
| --- | --- |
| Node.js | 20.x (рекомендуется LTS) |
| npm | 10+ |
| PostgreSQL | 15 или 16 |
| Docker + Compose | опционально, для быстрого старта и production-проверок |

Windows: используйте PowerShell и `npm.cmd` / `npx.cmd`, если политика выполнения блокирует `.ps1`-обёртки.

## 2. Первый запуск

```bash
git clone <repo> RINKLY
cd RINKLY

# --- база ---
# вариант A: Docker только для PostgreSQL
docker run -d --name rinkly-pg -p 5432:5432 \
  -e POSTGRES_USER=rinkly -e POSTGRES_PASSWORD=rinkly -e POSTGRES_DB=rinkly \
  postgres:16-alpine

# вариант B: локальный PostgreSQL
createdb rinkly

# --- backend ---
cd backend
cp ../.env.example .env
npm ci
npx prisma migrate dev
npm run seed
npm run dev

# --- frontend --- (новый терминал)
cd frontend
npm ci
npm run dev
```

- UI: http://localhost:5173
- API: http://localhost:4000/api/health
- Vite проксирует `/api` на `http://localhost:4000` (можно переопределить `VITE_PROXY_TARGET`).

## 3. Переменные окружения

Backend читает `.env` через `dotenv`; frontend использует только `VITE_*` (сейчас не требуется — API относительный).

Минимум для backend:

```env
DATABASE_URL="postgresql://rinkly:rinkly@localhost:5432/rinkly?schema=public"
JWT_SECRET="local-development-secret-32-chars-minimum"
JWT_EXPIRES_IN="7d"
NODE_ENV="development"
PORT=4000
FRONTEND_URL="http://localhost:5173"
TRUST_PROXY=0
```

Если PostgreSQL запущен в WSL2, укажите IP WSL (`hostname -I`) вместо `localhost`:

```env
DATABASE_URL="postgresql://rinkly:rinkly@172.23.33.241:5432/rinkly?schema=public"
```

IP может меняться после перезапуска WSL — проверьте `hostname -I` и обновите строку. В WSL должен быть разрешён приём подключений:

```conf
# /etc/postgresql/16/main/postgresql.conf
listen_addresses = '*'

# /etc/postgresql/16/main/pg_hba.conf
host all all 0.0.0.0/0 scram-sha-256
```

Хелпер для локальной WSL-базы: `infrastructure/dev/setup-wsl-postgres.sh` (только development).

## 4. Скрипты

| Команда | Где | Что делает |
| --- | --- | --- |
| `npm run dev` | backend | `tsx watch src/index.ts` |
| `npm run build` | backend | `tsc` → `dist/` |
| `npm start` | backend | запуск `dist/index.js` |
| `npm run typecheck` | оба | `tsc --noEmit` |
| `npm run prisma:migrate` | backend | новая dev-миграция |
| `npm run prisma:deploy` | backend | применить миграции |
| `npm run prisma:push` | backend | синхронизация схемы без миграции (прототипы) |
| `npm run seed` | backend | пересоздать демо-данные |
| `npm run dev` | frontend | Vite на 5173 |
| `npm run build` | frontend | typecheck + production bundle |
| `node scripts/smoke-test.mjs` | root | 29 API-проверок на seed-данных |

Smoke-тест требует запущенного backend и seed-базы:

```bash
node scripts/smoke-test.mjs
# API_URL=http://localhost:4000 node scripts/smoke-test.mjs
```

Он проверяет health, все read-эндпоинты, CSV, изоляцию ролей (COACH/PLAYER) и 401 без сессии.

## 5. Соглашения backend

### Новый модуль

1. Модель в `prisma/schema.prisma` + `npx prisma migrate dev --name ...`.
2. Zod-схемы в `src/validators/` (`create…Schema`, `update…Schema`).
3. Сервис в `src/services/`: все запросы с `clubId`, проверки владения, `HttpError`.
4. Контроллер в `src/controllers/`: только `req/res` и вызов сервиса.
5. Маршруты в `src/routes/`: `requireAuth`, `requireRole`, `validate`, `asyncHandler`.
6. Подключить роутер в `src/routes/index.ts`.
7. Тип ответа — в `frontend/src/types/index.ts`.

### Ошибки

```ts
throw HttpError.badRequest("Сообщение для пользователя");
throw HttpError.forbidden();
throw HttpError.notFound("Игрок не найден");
```

`asyncHandler` ловит rejected promise, `errorHandler` формирует единый JSON. Не отдавайте наружу текст Prisma-ошибок.

### Безопасность

- Никогда не доверяйте `clubId` из body/query — только `req.auth.clubId`.
- Для вложенных сущностей проверяйте клуб обеих сторон связи.
- Не логируйте пароли, токены, cookie.
- Новые чувствительные маршруты — за `requireRole`.
- Rate limit: `authLimiter` для login/register/reset, `apiLimiter` для всего API.

### Активность и уведомления

После значимых мутаций вызывайте `logActivity(...)`; при необходимости создавайте `Notification`. Это используется в dashboard.

## 6. Соглашения frontend

- Один файл — одна страница модуля в `src/pages/`.
- API-вызовы только через `api<T>()`; ошибки — `ApiError`.
- Формы: `useForm` + `zodResolver`; поля — `FormField` (label + error + hint).
- Серверные данные — `useQuery`; после мутаций — `queryClient.invalidateQueries`.
- Ключи запросов: `["players", filters]`, `["teams", "options"]`, `["stats", { season, teamId }]` и т.п.
- Не создавайте объекты с `new Date()` прямо в query-key: значение будет меняться каждый рендер и вызовет бесконечный refetch. Фиксируйте диапазон в `useMemo`/state.
- UI-примитивы — только из `@/components/ui`; не подключайте сторонние UI-киты.
- Иконки — Lucide, размеры через класс (`size-4`), у иконочных кнопок обязателен `aria-label`.
- Числа — класс `tabular`; деньги — `formatMoney`; даты — `formatDate`/`formatTime`/`formatRelative`.
- Все новые тексты — на русском, без англицизмов в интерфейсе (кроме бренда и Dashboard в навигации).
- Адаптив: проверяйте 360, 768, 1024, 1440 px. Таблицы скрывают второстепенные колонки на мобильных.

### Дизайн-токены

Определены в `src/index.css` / `tailwind.config.ts`:

- `background`, `card`, `surface`, `surface-hi`, `border`
- `primary` (`#4CC2FF`), `primary-foreground`
- `success`, `warning`, `destructive`
- `ink-soft`, `ink-dim`
- утилиты: `tabular`, `rink-pattern`, `ice-line`, `shadow-overlay`, `animate-fade-in`

Не добавляйте новые акцентные цвета: статусы используют семантические токены. Градиенты и «стеклянные» карточки не используются — только границы, слои поверхностей и один лёд-акцент.

## 7. Отладка

| Симптом | Причина / решение |
| --- | --- |
| `P1001 Can't reach database server` | PostgreSQL не запущен, неверный хост/порт, WSL IP изменился, firewall |
| `Environment variable not found: DATABASE_URL` | нет `.env` в `backend/` или запуск не из каталога backend |
| `401` на всех запросах | нет cookie, истёк JWT, `FRONTEND_URL` не совпадает с Origin |
| `403` у OWNER | роль в membership не `OWNER`/`ADMIN`; проверьте `/api/auth/me` |
| CORS/Origin error | добавьте точный origin в `FRONTEND_URL` (список через запятую) |
| Пустые списки | не выполнен seed или выбран фильтр, исключающий данные |
| Бесконечные запросы в Network | нестабильный query-key (новый объект/дата каждый рендер) |
| `prisma migrate dev` просит reset | схема разошлась с миграциями; для демо допустим `npm run db:reset` |
| Порт занят | `PORT` для API, `--port` для Vite, `HTTP_PORT` для compose |

Логи backend в dev выводятся morgan-ом в консоль. В production — `combined` в stdout контейнера (`docker compose logs -f backend`).

## 8. Проверки перед коммитом

```bash
cd backend  && npm run typecheck && npm run build
cd frontend && npm run typecheck && npm run build
node scripts/smoke-test.mjs        # при запущенном API и БД
```

Дополнительно вручную: вход всеми четырьмя ролями, создание/редактирование/удаление сущности в каждом модуле, скачивание каждого CSV, мобильная навигация, пустые состояния (например, фильтр без результатов).

## 9. Git

- Ветка по умолчанию — `main`.
- Коммиты в императиве: `feat: add attendance marking`, `fix: correct away match score mapping`.
- Не коммитьте `.env`, `node_modules`, `dist`, дампы БД, скриншоты и локальные файлы IDE.
- Перед push: `git status`, `git diff --check`.
- Секреты, случайно попавшие в историю, считаются скомпрометированными — меняйте их, а не только удаляйте файл.

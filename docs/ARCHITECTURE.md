# Архитектура RINKLY

## 1. Общая схема

```
┌──────────────────────────────────────────────────────────────────┐
│                        Браузер (React SPA)                       │
│  Router · TanStack Query · RHF + Zod · Tailwind · Radix          │
└───────────────────────────────┬──────────────────────────────────┘
                                │ HTTPS, HttpOnly cookie
┌───────────────────────────────▼──────────────────────────────────┐
│                         nginx (edge)                             │
│  /            → frontend:80 (статика + history fallback)         │
│  /api/*       → backend:4000                                     │
└───────────────┬──────────────────────────────┬───────────────────┘
                │                              │
┌───────────────▼──────────────┐  ┌────────────▼───────────────────┐
│  frontend (nginx + dist)     │  │  backend (Express + Prisma)    │
│  статические файлы Vite      │  │  REST /api · JWT · Zod         │
└──────────────────────────────┘  └────────────┬───────────────────┘
                                               │ SQL
                                    ┌──────────▼──────────┐
                                    │  PostgreSQL 16      │
                                    │  volume rinkly_pgdata│
                                    └─────────────────────┘
```

Контейнеры описаны в `docker-compose.yml`: `postgres`, `backend`, `frontend`, `nginx`. Edge-nginx терминирует HTTP (в production перед ним ставится TLS-прокси или Certbot), проксирует API и статику, добавляет security-заголовки и gzip. Frontend-контейнер — отдельный nginx с SPA-fallback и кэшем хэшированных ассетов.

## 2. Backend

### Слои

```
routes → middleware → controllers → services → Prisma → PostgreSQL
```

| Слой | Ответственность |
| --- | --- |
| `routes/*.routes.ts` | маршруты, роли, подключение валидаторов |
| `middleware/auth.ts` | проверка JWT-cookie, загрузка membership, `requireRole`, `asyncHandler` |
| `middleware/validate.ts` | валидация `body`, `query`, `params` через Zod |
| `controllers/*` | разбор `req`, вызов сервиса, отправка JSON/CSV |
| `services/*` | бизнес-правила, проверки владения, транзакции, Prisma-запросы |
| `validators/*` | схемы входных данных и query-параметров |
| `lib/*` | Prisma client, HttpError, activity log, JWT, cookies |

Контроллеры намеренно тонкие: вся логика и проверки находятся в сервисах, поэтому правила доступа нельзя обойти, вызвав другой контроллер.

### Поток запроса

1. `helmet`, CORS (allow-list из `FRONTEND_URL`), JSON body limit 1 МБ.
2. `originGuard` — для небезопасных методов проверяет Origin/Referer.
3. Rate limit: общий `/api` и отдельный строгий на `/auth/login|register|forgot-password`.
4. `requireAuth` читает cookie `rinkly_session`, верифицирует JWT, загружает membership и пользователя, кладёт `req.auth = { userId, clubId, membershipId, role }`.
5. `requireRole(...)` проверяет роль.
6. `validate` парсит и нормализует входные данные; ошибки → 400 с полями.
7. Сервис обращается к Prisma **всегда с `clubId`** из `req.auth`.
8. Ответ JSON `{ data, meta }` или CSV с `Content-Disposition`.
9. Ошибки приводит `errorHandler` к виду:

```json
{ "error": { "code": "FORBIDDEN", "message": "Недостаточно прав" } }
```

В development добавляется `debug`; в production — нет.

### Авторизация

- Регистрация создаёт `User` + `Club` + `Membership(OWNER)` в одной транзакции.
- Пароль: bcrypt, 12 раундов.
- JWT: HS256, срок `JWT_EXPIRES_IN` (7 дней), payload `{ sub, membershipId, clubId, role }`.
- Cookie: `rinkly_session`, `HttpOnly`, `SameSite=Lax`, `Secure` в production, `Path=/`.
- Logout очищает cookie.
- Сброс пароля: одноразовый токен (SHA-256 хэш в БД, срок 60 минут). В production токен отправляется почтой; в development возвращается/логируется для отладки.
- Смена пароля требует текущий пароль.

### Изоляция клубов

Каждая доменная таблица содержит `clubId`. Все выборки/обновления/удаления в сервисах начинаются с `where: { id, clubId }` или `findFirst({ where: { id, clubId } })`. Для связанных сущностей (например, игрок команды) проверяется, что и команда, и игрок принадлежат клубу. Это защищает от подмены ID в запросе.

### Ключевые бизнес-правила

- В клубе всегда остаётся минимум один `OWNER`; нельзя понизить последнего владельца или изменить собственную роль.
- Игрок с ролью `PLAYER` видит в списке только свой профиль.
- Финансы доступны только `OWNER`/`ADMIN`; отчёт по финансам — тоже.
- Посещаемость доступна `OWNER`/`ADMIN`/`COACH`; отметка идемпотентна (`upsert` по `trainingId + playerId`).
- Статистика: запись уникальна по `playerId + matchId` (или `playerId + season` без матча) — повторное сохранение обновляет её.
- Матч хранит `homeScore`/`awayScore` и `isHome`; «наш» счёт вычисляется сервисом. Форма вводит нейтральные «наш/соперник» и конвертирует их перед отправкой.
- CSV: UTF-8 с BOM, разделитель `;`, экранирование кавычек — корректно открывается в Excel/Google Sheets.

### Производительность

- Индексы по `clubId`, внешним ключам, датам и статусам (см. `docs/DATABASE.md`).
- Пагинация на списках (20 по умолчанию, максимум 100).
- Агрегаты лидерборда и финансов считаются SQL-агрегациями Prisma (`groupBy`/`aggregate`), а не в JS, где это возможно.
- Dashboard делает параллельные запросы через `Promise.all`.
- TanStack Query кэширует ответы на 30 секунд и инвалидирует связанные ключи после мутаций.

## 3. Frontend

### Стек

React 18, TypeScript, Vite 5, React Router 6, TanStack Query 5, React Hook Form + Zod, Tailwind CSS 3, Radix UI (без shadcn CLI — компоненты написаны вручную в стиле shadcn), Recharts, Lucide, Framer Motion, Sonner.

### Структура

```
src/
├─ components/
│  ├─ ui/          Button, Input, Card, Dialog, Select, Table, Tabs, …
│  ├─ layout/      AppShell, Sidebar, Topbar, PageHeader
│  ├─ brand/       логотип
│  └─ shared/      StatCard, EmptyState, Pagination, ChartCard, ConfirmDialog
├─ lib/
│  ├─ api.ts       fetch-обёртка, ApiError, downloadFile, buildQuery
│  ├─ auth.tsx     AuthProvider, useAuth, login/logout/refresh
│  └─ format.ts    русские даты, деньги, лейблы ролей/статусов
├─ pages/          по одной странице на модуль
├─ types/          контракты ответов API
├─ App.tsx         маршруты + ProtectedRoute
└─ index.css       дизайн-токены, базовые стили, утилиты
```

### Данные и состояние

- Серверное состояние — только TanStack Query; локальное UI-состояние — `useState`.
- `AuthProvider` загружает `/auth/me` при старте, хранит `user`, `membership`, `club`.
- `ProtectedRoute` ждёт загрузку сессии, затем редиректит на `/login` или показывает страницу.
- После мутаций инвалидируются ключи `players`, `teams`, `matches`, `stats`, `attendance`, `finance`, `dashboard`, `notifications`.
- Ошибки API показываются тостами; поля форм — через `FormField` + Zod.

### Дизайн-система

- Тёмные поверхности: `background`, `card`, `surface`, `border`; один акцент — лёд `#4CC2FF`.
- Статусы: зелёный (успех/победа), красный (поражение/расход), янтарный (внимание/ничья).
- Типографика: IBM Plex Sans (UI), IBM Plex Sans Condensed (заголовки), JetBrains Mono (числа, `tabular`).
- Радиусы 10 px у контейнеров, меньше у контролов; границы вместо тяжёлых теней.
- Один сдержанный «хоккейный» мотив: линии/центральный круг в логотипе и фоновых акцентах.
- Обязательные состояния: skeleton при загрузке, empty state с действием, disabled/loading кнопок, focus-visible, `aria-label` у иконочных кнопок, адаптив от 360 px.

## 4. Инфраструктура

| Компонент | Решение |
| --- | --- |
| PostgreSQL | `postgres:16-alpine`, volume `rinkly_pgdata`, healthcheck `pg_isready` |
| Backend | multi-stage Debian slim, Prisma generate, `prisma migrate deploy` перед стартом |
| Frontend | multi-stage Node build → nginx:alpine, SPA fallback, immutable cache для `/assets` |
| Edge nginx | reverse proxy, gzip, security headers, `no-store` для API |
| Секреты | только через `.env` / environment, не в образе и не в git |

## 5. Осознанные ограничения MVP

- Нет загрузки файлов: аватары и логотипы задаются URL. Это сознательно — не требуется S3/volume и упрощает деплой.
- Нет email-провайдера: reset-токен в development возвращается в ответе; для production нужно подключить SMTP.
- Уведомления создаются событиями (новая тренировка, матч, отметка) и доставляются внутри приложения; push/email не подключены.
- Один клуб на пользователя в текущей модели membership (схема допускает несколько, UI — нет).
- Нет real-time: обновление данных по запросу/инвалидации, уведомления — polling раз в 60 секунд.
- CSV формируется синхронно; при миллионах строк понадобится потоковая выгрузка.

## 6. Направления развития

1. SMTP + нормальный password reset и приглашения участников.
2. Загрузка изображений в S3-совместимое хранилище.
3. WebSocket/SSE для live-матчей и уведомлений.
4. Аудит с более детальными diff-ами и экспортом журнала.
5. Мультиклубность в UI и переключатель клубов.
6. E2E-тесты (Playwright) и CI (typecheck + build + smoke на эфемерной БД).

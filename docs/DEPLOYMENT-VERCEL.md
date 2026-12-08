# Деплой RINKLY на Vercel (+ Vercel Postgres / Neon)

В этой конфигурации сайт и API работают **на одном домене Vercel**:
статический React-фронтенд раздаёт CDN Vercel, а все запросы `/api/*`
обрабывает serverless-функция (`api/index.ts`), которая поднимает тот же
Express-сервер, что и в Docker. Подходит для демо и продакшена,
работает с любого устройства.

## 1. База данных

Используется облачный PostgreSQL (Vercel Postgres / Neon — это один и тот же
сервис под капотом):

1. Vercel → проект → **Storage** → **Create Database → Postgres** (или отдельно Neon.com → новый проект).
2. Скопируйте строку подключения вида:
   ```
   postgresql://user:password@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require
   ```
   Для Vercel-деплоя берите **pooled**-строку (хост содержит `-pooler`).
3. Она уже доступна в проекте как переменная `DATABASE_URL` (Vercel добавляет её автоматически
   при создании Vercel Postgres). Если база в отдельном Neon — добавьте переменную вручную (шаг 3).

## 2. Проект на Vercel

1. Vercel → **Add New → Project** → импортируйте репозиторий RINKLY.
2. **Root Directory** оставьте пустым (корень репозитория) — в корне лежит `vercel.json`.
3. Framework Preset: **Other** (Vercel возьмёт команды из `vercel.json`).
4. Deploy. При сборке Vercel сам:
   - ставит зависимости backend и frontend (`scripts/vercel-install.mjs`);
   - применяет миграции Prisma к облачной БД (`prisma migrate deploy`);
   - собирает React SPA (`frontend/dist`);
   - подключает serverless-функцию `api/index.ts` к маршруту `/api/*`.

## 3. Переменные окружения проекта (Settings → Environment Variables)

| Переменная | Значение | Обязательно |
| --- | --- | --- |
| `DATABASE_URL` | строка подключения к Neon/Vercel Postgres (pooled, с `?sslmode=require`) | да |
| `JWT_SECRET` | случайная строка 32+ символа | да |
| `JWT_EXPIRES_IN` | `7d` | нет |
| `NODE_ENV` | `production` | да |
| `TRUST_PROXY` | `1` | да |
| `FRONTEND_URL` | `https://<ваш-домен>.vercel.app` | нет (same-origin работает и без неё) |
| `SEED_ON_START` | `true` — только для первого деплоя, чтобы наполнить базу демо-данными | нет |
| `SEED_ONLY_IF_EMPTY` | `true` — seed пропустится, если база уже не пустая | да, вместе с SEED_ON_START |

Сгенерировать `JWT_SECRET` локально:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 4. Демо-аккаунты

После первого деплоя с `SEED_ON_START=true` и `SEED_ONLY_IF_EMPTY=true` в базе появятся:

| Роль | Email | Пароль |
| --- | --- | --- |
| Владелец (максимальные права) | `demo@rinkly.app` | `demo1234` |
| Администратор | `admin@rinkly.app` | `demo1234` |
| Тренер | `coach@rinkly.app` | `demo1234` |
| Игрок | `player@rinkly.app` | `demo1234` |

Если `SEED_ON_START` не включался, засейте базу один раз со своего компьютера:

```bash
cd backend
# временно подставьте строку подключения облачной БД
$env:DATABASE_URL = "postgresql://…neon.tech/neondb?sslmode=require"
npx prisma migrate deploy
SEED_ONLY_IF_EMPTY=true npx tsx prisma/seed.ts   # Windows: set SEED_ONLY_IF_EMPTY=true
```

⚠️ После демонстрации смените пароли демо-аккаунтов (Профиль → Смена пароля)
или пересоздайте базу без seed.

## 5. Проверка после деплоя

```bash
curl https://<домен>.vercel.app/api/health        # {"status":"ok",...}
```

Затем откройте сайт и войдите: `demo@rinkly.app` / `demo1234`.

Если вход не проходит — проверьте в Vercel **Deployments → Runtime Logs**:
- `Origin не разрешён` → задайте `FRONTEND_URL` равным адресу сайта;
- ошибка подключения к БД → проверьте `DATABASE_URL` (хост должен быть `-pooler`, `sslmode=require`);
- `JWT_SECRET должен быть не короче 16 символов` → переменная не задана.

## 6. Частые вопросы

**Почему нельзя просто указать локальную базу (например, `172.23.x.x`)?**
Serverless-функция Vercel работает в облаке и не видит адреса частных сетей.
Нужен облачный Postgres с публичным TLS-доступом (Neon/Vercel Postgres, Supabase, Render).

**Почему фронтенд и API на одном домене?**
Сессия хранится в HttpOnly cookie с `SameSite=Lax`: она отправляется только на
тот же домен. Same-origin схема на Vercel избавляет от кросс-доменных cookie
и CORS-проблем.

**Холодный старт.** Первый запрос к `/api/*` после простоя может занять 2–5 секунд
(serverless) — это нормально для free-плана.

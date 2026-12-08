// Сборка RINKLY для Vercel: схема БД + SPA.
//
// Порядок:
//   1. prisma generate        — клиент Prisma для serverless-функции;
//   2. prisma migrate deploy  — применяет миграции к облачной БД (идемпотентно);
//   3. seed (опционально)     — если SEED_ON_START=true. SEED_ONLY_IF_EMPTY=true
//                               защищает данные при повторных деплоях;
//   4. npm run build          — production-сборка React SPA в frontend/dist.
//
// Все шаги используют DATABASE_URL из переменных окружения проекта Vercel.
import { execSync } from "node:child_process";

function run(command, cwd) {
  console.log(`\n→ ${command} (cwd: ${cwd})`);
  execSync(command, { cwd, stdio: "inherit", env: process.env });
}

run("npx prisma generate", "backend");
run("npx prisma migrate deploy", "backend");

if (process.env.SEED_ON_START === "true") {
  run("npx tsx prisma/seed.ts", "backend");
}

run("npm run build", "frontend");

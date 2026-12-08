// Установка зависимостей монорепозитория для сборки на Vercel.
import { execSync } from "node:child_process";

function run(command, cwd) {
  console.log(`\n→ ${command} (cwd: ${cwd})`);
  execSync(command, { cwd, stdio: "inherit", env: process.env });
}

// Зависимости нужны дважды:
//  - backend: Express/Prisma для serverless-функции api/index.ts
//             и prisma CLI для generate/migrate/seed;
//  - frontend: Vite + React для production-сборки SPA.
// --include=dev обязателен: в окружении Vercel NODE_ENV=production, и без
// этого флага npm пропустил бы devDependencies (typescript, vite, prisma CLI).
run("npm ci --include=dev", "backend");
run("npm ci --include=dev", "frontend");

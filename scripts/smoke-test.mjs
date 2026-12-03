#!/usr/bin/env node
/**
 * RINKLY API smoke test.
 *
 * Starts from the seeded database and validates the main read paths plus
 * role isolation. Run with the backend on http://localhost:4000:
 *
 *   node scripts/smoke-test.mjs
 *
 * Optional: API_URL=http://localhost:4000 node scripts/smoke-test.mjs
 */

const API = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");
const PASSWORD = "demo1234";

let passed = 0;
const failures = [];

function ok(name, detail = "") {
  passed += 1;
  console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ""}`);
}

function fail(name, error) {
  failures.push(`${name}: ${error instanceof Error ? error.message : error}`);
  console.error(`  ✗ ${name} — ${error instanceof Error ? error.message : error}`);
}

async function request(path, { cookie, ...options } = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      // The API has an origin guard; a non-browser client must send an allowed origin.
      Origin: "http://localhost:5173",
      ...options.headers,
    },
  });
  return response;
}

async function login(email) {
  const response = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  if (!response.ok) {
    throw new Error(`login ${email} → ${response.status} ${await response.text()}`);
  }
  const setCookie = response.headers.get("set-cookie");
  if (!setCookie) throw new Error("login did not return a session cookie");
  return setCookie.split(";")[0];
}

async function expectJson(name, path, cookie, validate) {
  try {
    const response = await request(path, { cookie });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.json();
    if (validate) validate(body);
    ok(name);
    return body;
  } catch (error) {
    fail(name, error);
    return null;
  }
}

async function expectStatus(name, path, cookie, status) {
  try {
    const response = await request(path, { cookie });
    if (response.status !== status) throw new Error(`expected ${status}, got ${response.status}`);
    ok(name, `HTTP ${status}`);
  } catch (error) {
    fail(name, error);
  }
}

async function main() {
  console.log(`RINKLY smoke test → ${API}\n`);

  console.log("OWNER");
  const owner = await login("demo@rinkly.app");

  await expectJson("health", "/api/health", owner, (body) => {
    if (body.status !== "ok") throw new Error("unhealthy");
  });
  await expectJson("auth/me", "/api/auth/me", owner, (body) => {
    if (body.membership?.role !== "OWNER") throw new Error("unexpected role");
    if (!body.club?.name) throw new Error("club missing");
  });
  await expectJson("dashboard", "/api/dashboard", owner);
  await expectJson("search", "/api/search?q=волк", owner);
  await expectJson("teams", "/api/teams", owner, (body) => {
    if (!Array.isArray(body.data) || body.data.length === 0) throw new Error("no teams");
  });
  await expectJson("players", "/api/players", owner, (body) => {
    if (!Array.isArray(body.data) || body.data.length === 0) throw new Error("no players");
  });
  await expectJson("coaches", "/api/coaches", owner);
  await expectJson("trainings", "/api/trainings", owner);
  await expectJson("matches", "/api/matches", owner);
  await expectJson("stats", "/api/stats", owner, (body) => {
    if (!Array.isArray(body.leaderboard)) throw new Error("leaderboard missing");
  });
  await expectJson("attendance summary", "/api/attendance/summary", owner);
  await expectJson("attendance sessions", "/api/attendance/sessions", owner);
  await expectJson("finance overview", "/api/finance/overview", owner, (body) => {
    if (typeof body.balance !== "number") throw new Error("balance missing");
  });
  await expectJson("finance list", "/api/finance", owner);
  await expectJson("club", "/api/club", owner);
  await expectJson("club members", "/api/club/members", owner);
  await expectJson("notifications", "/api/notifications", owner);

  try {
    const response = await request("/api/reports/export?type=players", { cookie: owner });
    const text = await response.text();
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    if (!text.includes(";")) throw new Error("response is not CSV");
    ok("reports/export players", `${text.split("\n").length - 1} rows`);
  } catch (error) {
    fail("reports/export players", error);
  }

  console.log("\nCOACH");
  const coach = await login("coach@rinkly.app");
  await expectJson("coach attendance summary", "/api/attendance/summary", coach);
  await expectJson("coach trainings", "/api/trainings", coach);
  await expectStatus("coach finance forbidden", "/api/finance/overview", coach, 403);
  await expectStatus("coach club members forbidden", "/api/club/members", coach, 403);

  console.log("\nPLAYER");
  const player = await login("player@rinkly.app");
  await expectJson("player stats", "/api/stats", player);
  await expectJson("player matches", "/api/matches", player);
  const ownProfile = await expectJson("player list is self-filtered", "/api/players", player);
  if (ownProfile && ownProfile.meta?.total !== 1) {
    fail("player list is self-filtered", `expected 1 player, got ${ownProfile.meta?.total}`);
  }
  await expectStatus("player attendance forbidden", "/api/attendance/summary", player, 403);
  await expectStatus("player finance forbidden", "/api/finance/overview", player, 403);
  await expectStatus("player reports forbidden", "/api/reports/export?type=players", player, 403);

  console.log("\nUNAUTHENTICATED");
  await expectStatus("dashboard requires auth", "/api/dashboard", undefined, 401);

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length > 0) {
    console.error(failures.map((item) => `  - ${item}`).join("\n"));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

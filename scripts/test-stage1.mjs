/**
 * Функциональный тест Этапа 1: авто-начисление статистики матча, standings, Pulse.
 * Запускать при работающем backend на :4000 (node scripts/test-stage1.mjs).
 */
const API = "http://localhost:4000";
const PASSWORD = "demo1234";
let failures = 0;
function ok(name, detail = "") { console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ""}`); }
function fail(name, error) { failures += 1; console.error(`  ✗ ${name} — ${error}`); }

async function request(path, { cookie, ...options } = {}) {
  return fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      Origin: "http://localhost:5173",
    },
  });
}

const loginRes = await request("/api/auth/login", {
  method: "POST",
  body: JSON.stringify({ email: "demo@rinkly.app", password: PASSWORD }),
});
const cookie = loginRes.headers.get("set-cookie").split(";")[0];

// --- Pulse ---
try {
  const res = await request("/api/pulse", { cookie });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  if (!Array.isArray(body.feed) || !body.upcoming || !Array.isArray(body.results)) {
    throw new Error("pulse shape");
  }
  ok("pulse feed", `events: ${body.feed.length}, results: ${body.results.length}`);
} catch (error) { fail("pulse", error); }

try {
  const res = await request("/api/pulse/weekly", { cookie });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  if (!body.matches || !body.trainings) throw new Error("weekly shape");
  ok("pulse weekly", `played: ${body.matches.played}, trainings held: ${body.trainings.held}`);
} catch (error) { fail("pulse weekly", error); }

// --- Standings ---
try {
  const res = await request("/api/stats/standings", { cookie });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  const row = body.standings[0];
  const sum = row.wins + row.losses + row.draws + row.otLosses;
  if (sum !== row.gamesPlayed) throw new Error(`played ${row.gamesPlayed} != W+L+D+OT ${sum}`);
  const points = row.wins * 2 + row.draws + row.otLosses;
  if (points !== row.points) throw new Error(`points ${row.points} != 2W+D+OTL ${points}`);
  ok("standings math", `${row.name}: ${row.gamesPlayed} games, ${row.points} pts`);
} catch (error) { fail("standings", error); }

// --- Авто-начисление статистики по матчу ---
function todayAt(hour) {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}
try {
  // 1. Создаём матч (запланирован).
  const teams = (await (await request("/api/teams", { cookie })).json()).data;
  const team = teams[0];
  const playersAll = (await (await request("/api/players?pageSize=100", { cookie })).json()).data
    .filter((p) => p.teamId === team.id);
  const before = {};
  for (const p of playersAll) {
    const detail = await (await request(`/api/players/${p.id}`, { cookie })).json();
    before[p.id] = { games: detail.totals?.games ?? 0, goals: detail.totals?.goals ?? 0 };
  }

  const created = await request("/api/matches", {
    method: "POST",
    cookie,
    body: JSON.stringify({
      teamId: team.id, opponent: "Тест-Динамо", location: "Тест-Арена",
      startsAt: todayAt(10), status: "SCHEDULED", isHome: true, homeScore: 0, awayScore: 0,
    }),
  });
  if (!created.ok) throw new Error(`create HTTP ${created.status}`);
  const match = await created.json();
  ok("create match", match.id);

  // 2. Завершаем со счётом 3:1.
  const completed = await request(`/api/matches/${match.id}`, {
    method: "PATCH", cookie,
    body: JSON.stringify({ status: "COMPLETED", homeScore: 3, awayScore: 1 }),
  });
  if (!completed.ok) throw new Error(`complete HTTP ${completed.status} ${await completed.text()}`);
  const detail = await (await request(`/api/matches/${match.id}`, { cookie })).json();
  if (detail.outcome !== "WIN") throw new Error(`outcome ${detail.outcome}`);
  ok("complete match", "outcome WIN");

  // 3. Ростер получил по 1 сыгранному матчу.
  let rosterCount = 0;
  let gamesErrors = 0;
  for (const p of playersAll) {
    const pd = await (await request(`/api/players/${p.id}`, { cookie })).json();
    if (pd.totals?.games > 0) rosterCount += 1;
    if ((pd.totals?.games ?? 0) < before[p.id].games) gamesErrors += 1;
  }
  if (rosterCount === 0) throw new Error("roster got no games");
  ok("auto roster stats", `${rosterCount} players with games`);

  // 4. Пересохраняем счёт — агрегаты не должны задвоиться.
  await request(`/api/matches/${match.id}`, {
    method: "PATCH", cookie,
    body: JSON.stringify({ homeScore: 5, awayScore: 2 }),
  });
  let doubleCount = false;
  for (const p of playersAll) {
    const pd = await (await request(`/api/players/${p.id}`, { cookie })).json();
    if ((pd.totals?.games ?? 0) > before[p.id].games + 1) doubleCount = true;
  }
  if (doubleCount) throw new Error("double counting after re-save");
  ok("re-save no double counting");

  // 5. Удаляем матч — статистика откатывается.
  await request(`/api/matches/${match.id}`, { method: "DELETE", cookie });
  let rollback = true;
  for (const p of playersAll) {
    const pd = await (await request(`/api/players/${p.id}`, { cookie })).json();
    if ((pd.totals?.games ?? 0) !== before[p.id].games) rollback = false;
  }
  if (!rollback) throw new Error("rollback failed after delete");
  ok("delete match rollback");
} catch (error) { fail("match stats lifecycle", error); }

// --- Защита прав: игрок не может создавать матчи ---
try {
  const pLogin = await request("/api/auth/login", {
    method: "POST", body: JSON.stringify({ email: "player@rinkly.app", password: PASSWORD }),
  });
  const pCookie = pLogin.headers.get("set-cookie").split(";")[0];
  const res = await request("/api/matches", {
    method: "POST", cookie: pCookie,
    body: JSON.stringify({ teamId: "x", opponent: "y", location: "z", startsAt: new Date().toISOString() }),
  });
  if (res.status !== 403) throw new Error(`expected 403, got ${res.status}`);
  ok("player cannot create match", "HTTP 403");
} catch (error) { fail("role guard", error); }

console.log(failures === 0 ? "\nAll stage-1 checks passed" : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);

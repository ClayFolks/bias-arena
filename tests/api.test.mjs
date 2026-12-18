import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createApp, loadData } from "../api/server.js";

const db = loadData();
const server = await new Promise((resolve) => {
  const s = createApp({ data: db }).listen(0, "127.0.0.1", () => resolve(s));
});
const base = "http://127.0.0.1:" + server.address().port;
const get = async (p) => {
  const res = await fetch(base + p);
  return { status: res.status, body: await res.json() };
};
const post = async (p, body) => {
  const res = await fetch(base + p, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};

after(() => server.close());

test("GET /api/health returns service summary", async () => {
  const { status, body } = await get("/api/health");
  assert.equal(status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.service, "bias-arena");
  assert.equal(body.scenarios, db.scenarios.length);
  assert.equal(body.biases, db.biases.length);
});

test("GET /api/scenarios filters by category, bias, and family and hides answers by default", async () => {
  const all = await get("/api/scenarios");
  assert.equal(all.body.count, db.scenarios.length);
  assert.ok(all.body.scenarios.every((s) => s.reveal === undefined && s.options.every((o) => o.biased === undefined)));
  const shop = await get("/api/scenarios?category=" + encodeURIComponent("Shopping & Deals"));
  assert.ok(shop.body.count >= 5 && shop.body.scenarios.every((s) => s.category === "Shopping & Deals"));
  const sunk = await get("/api/scenarios?bias=sunk-cost");
  assert.ok(sunk.body.count >= 3);
  const anchorFam = await get("/api/scenarios?family=Anchoring");
  assert.ok(anchorFam.body.count >= 2);
  const revealed = await get("/api/scenarios?reveal=1");
  assert.ok(revealed.body.scenarios.every((s) => s.reveal && s.reveal.rule));
});

test("GET /api/scenarios/:id returns scenario or 404", async () => {
  const ok = await get("/api/scenarios/coin-flip");
  assert.equal(ok.status, 200);
  assert.equal(ok.body.title, "Heads you win, tails you lose");
  const miss = await get("/api/scenarios/nope");
  assert.equal(miss.status, 404);
  assert.equal(miss.body.error, "not_found");
});

test("GET /api/biases supports search and family filters; /:id lists scenarios", async () => {
  const all = await get("/api/biases");
  assert.equal(all.body.count, db.biases.length);
  const q = await get("/api/biases?q=surviv");
  assert.ok(q.body.biases.some((b) => b.id === "survivorship"));
  const fam = await get("/api/biases?family=Framing");
  assert.ok(fam.body.count >= 1 && fam.body.biases.every((b) => b.family === "Framing"));
  const one = await get("/api/biases/sunk-cost");
  assert.equal(one.status, 200);
  assert.ok(one.body.scenarios.includes("concert-ticket"));
  assert.equal((await get("/api/biases/nope")).status, 404);
});

test("GET /api/checklists returns the three modes", async () => {
  const { status, body } = await get("/api/checklists");
  assert.equal(status, 200);
  assert.equal(body.modes.length, 3);
});

test("POST /api/evaluate grades a single answer", async () => {
  const bad = await post("/api/evaluate", { scenarioId: "jacket-anchor", optionId: "a" });
  assert.equal(bad.status, 200);
  assert.equal(bad.body.biased, true);
  assert.equal(bad.body.biasName, "Anchoring");
  assert.ok(bad.body.reveal.rule);
  const good = await post("/api/evaluate", { scenarioId: "jacket-anchor", optionId: "b" });
  assert.equal(good.body.resisted, true);
});

test("POST /api/evaluate builds a profile and scores a checklist; GET works too", async () => {
  const prof = await post("/api/evaluate", { answers: { "coin-flip": "b", "concert-ticket": "a" } });
  assert.equal(prof.status, 200);
  assert.equal(prof.body.completed, 2);
  assert.equal(prof.body.resisted, 1);
  const viaGet = await get("/api/evaluate?answers=" + encodeURIComponent(JSON.stringify({ "coin-flip": "b" })));
  assert.equal(viaGet.body.completed, 1);
  const cl = await post("/api/evaluate", { checklist: { mode: "invest", checked: [] } });
  assert.equal(cl.body.score, 0);
  const missingMode = await post("/api/evaluate", { checklist: { mode: "zzz", checked: [] } });
  assert.equal(missingMode.status, 404);
});

test("/api/evaluate validates bad input", async () => {
  assert.equal((await post("/api/evaluate", { scenarioId: "nope", optionId: "a" })).status, 404);
  assert.equal((await post("/api/evaluate", { scenarioId: "coin-flip", optionId: "zzz" })).status, 400);
  assert.equal((await post("/api/evaluate", { scenarioId: "coin-flip" })).status, 400);
  assert.equal((await post("/api/evaluate", {})).status, 400);
  assert.equal((await get("/api/evaluate?answers=notjson")).status, 400);
  assert.equal((await get("/api/unknown")).status, 404);
});

test("static web app is served", async () => {
  const res = await fetch(base + "/");
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Bias Arena/);
  const js = await fetch(base + "/js/score.js");
  assert.equal(js.status, 200);
});

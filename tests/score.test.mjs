import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  FAMILIES,
  buildProfile,
  evaluateChoice,
  filterBiases,
  nextScenario,
  profileLevel,
  radarPoints,
  computeStreakStats,
  scoreChecklist,
  summaryText,
} from "../web/js/score.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(readFileSync(path.join(root, p), "utf8"));
const scenarios = read("data/scenarios.json");
const biases = read("data/biases.json");
const checklists = read("data/checklists.json");
const byId = (id) => scenarios.find((s) => s.id === id);
const biasedOption = (s) => s.options.find((o) => o.biased).id;
const goodOption = (s) => s.options.find((o) => !o.biased).id;
const familyOfScenario = (s) => biases.find((b) => b.id === s.biasId).family;

test("evaluateChoice marks biased and resistant picks and attaches bias family", () => {
  const s = byId("rare-condition");
  const bad = evaluateChoice(s, "a", biases);
  assert.equal(bad.biased, true);
  assert.equal(bad.biasName, "Base-Rate Neglect");
  assert.equal(bad.family, "Base-Rate Neglect");
  const good = evaluateChoice(s, "c", biases);
  assert.equal(good.resisted, true);
  assert.equal(evaluateChoice(s, "zzz", biases), null);
});

test("empty profile reports zero progress and 'Not started'", () => {
  const p = buildProfile({}, scenarios, biases);
  assert.equal(p.completed, 0);
  assert.equal(p.accuracy, 0);
  assert.equal(p.level, "Not started");
  assert.equal(p.families.length, 8);
  assert.ok(p.families.every((f) => f.resistance === null));
  assert.equal(p.strongest, null);
  assert.match(summaryText(p), /Play a few rounds/);
});

test("profile computes per-family resistance, susceptibility, strongest and weakest", () => {
  const answers = {};
  for (const s of scenarios) answers[s.id] = goodOption(s);
  const anchoring = scenarios.filter((s) => familyOfScenario(s) === "Anchoring");
  for (const s of anchoring) answers[s.id] = biasedOption(s);
  const p = buildProfile(answers, scenarios, biases);
  assert.equal(p.completed, scenarios.length);
  assert.equal(p.biased, anchoring.length);
  assert.equal(p.resisted, scenarios.length - anchoring.length);
  const fam = p.families.find((f) => f.family === "Anchoring");
  assert.equal(fam.resistance, 0);
  assert.equal(fam.susceptibility, 100);
  assert.equal(p.weakest.family, "Anchoring");
  assert.equal(p.strongest.resistance, 100);
  assert.equal(p.accuracy, Math.round(((scenarios.length - anchoring.length) / scenarios.length) * 100));
  assert.equal(p.history.length, scenarios.length);
  const text = summaryText(p);
  assert.match(text, /My Bias Arena profile/);
  assert.match(text, /Watch out for: Anchoring/);
});

test("profile ignores unknown scenarios and invalid option ids", () => {
  const p = buildProfile({ "no-such": "a", "coin-flip": "zzz" }, scenarios, biases);
  assert.equal(p.completed, 0);
});

test("profile levels scale with completion and accuracy", () => {
  assert.equal(profileLevel(0, 0), "Not started");
  assert.equal(profileLevel(2, 100), "Warming up");
  assert.equal(profileLevel(10, 90), "Bias Spotter");
  assert.equal(profileLevel(10, 70), "Clear Thinker");
  assert.equal(profileLevel(10, 50), "Getting Sharper");
  assert.equal(profileLevel(10, 20), "Easily Nudged");
});

test("radarPoints places the first axis at the top and scales by value", () => {
  const pts = radarPoints([100, 0, 50, 100, 100, 100, 100, 100], 200, 200, 100);
  assert.equal(pts.length, 8);
  assert.deepEqual(pts[0], [200, 100]);
  assert.deepEqual(pts[1], [200, 200]);
  assert.ok(Math.abs(pts[2][0] - 250) < 0.01 && Math.abs(pts[2][1] - 200) < 0.01);
});

test("checklist scoring is weighted and maps to readiness thresholds", () => {
  const mode = checklists.modes.find((m) => m.id === "buy");
  const none = scoreChecklist(mode, [], checklists.thresholds);
  assert.equal(none.score, 0);
  assert.equal(none.tone, "bad");
  const all = scoreChecklist(mode, mode.items.map((i) => i.id), checklists.thresholds);
  assert.equal(all.score, 100);
  assert.equal(all.tone, "good");
  assert.equal(all.remaining.length, 0);
  const key = mode.items.filter((i) => i.weight >= 2);
  const partial = scoreChecklist(mode, new Set(key.map((i) => i.id)), checklists.thresholds);
  const totalW = mode.items.reduce((a, i) => a + i.weight, 0);
  const keyW = key.reduce((a, i) => a + i.weight, 0);
  assert.equal(partial.score, Math.round((keyW / totalW) * 100));
  assert.equal(partial.checkedCount, key.length);
});

test("field guide search and family filter", () => {
  assert.equal(filterBiases(biases, "", "ALL").length, biases.length);
  assert.ok(filterBiases(biases, "anchor", "ALL").some((b) => b.id === "anchoring"));
  const surv = filterBiases(biases, "", "Survivorship");
  assert.ok(surv.length >= 1 && surv.every((b) => b.family === "Survivorship"));
  assert.equal(filterBiases(biases, "qqqzz", "ALL").length, 0);
});

test("nextScenario prefers unanswered scenarios in the chosen category", () => {
  const first = scenarios.find((s) => s.category === "Work & Career");
  const n = nextScenario(scenarios, {}, "Work & Career", null);
  assert.equal(n.id, first.id);
  const answers = { [first.id]: goodOption(first) };
  const n2 = nextScenario(scenarios, answers, "Work & Career", first.id);
  assert.equal(n2.category, "Work & Career");
  assert.notEqual(n2.id, first.id);
});

test("mobile shares the identical scoring engine", () => {
  assert.equal(
    readFileSync(path.join(root, "mobile/src/score.js"), "utf8"),
    readFileSync(path.join(root, "web/js/score.js"), "utf8")
  );
  assert.equal(FAMILIES.length, 8);
});

test("computeStreakStats tracks current and best resistance streaks", () => {
  const answers = {};
  for (const s of scenarios.slice(0, 3)) {
    const resistOpt = s.options.find((o) => !o.biased) || s.options[0];
    answers[s.id] = resistOpt.id;
  }
  const st = computeStreakStats(answers, scenarios, biases);
  assert.equal(st.answered, 3);
  assert.ok(st.bestStreak >= 1);
  assert.ok(st.accuracy >= 0 && st.accuracy <= 100);
});

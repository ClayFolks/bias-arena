import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FAMILIES, CATEGORIES } from "../web/js/score.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(readFileSync(path.join(root, p), "utf8"));
const scenarios = read("data/scenarios.json");
const biases = read("data/biases.json");
const checklists = read("data/checklists.json");

test("scenarios.json has 20+ valid scenarios across all five categories", () => {
  assert.ok(scenarios.length >= 20, "expected 20+ scenarios");
  const ids = new Set();
  const biasIds = new Set(biases.map((b) => b.id));
  for (const s of scenarios) {
    assert.ok(!ids.has(s.id), "duplicate scenario id " + s.id);
    ids.add(s.id);
    assert.ok(CATEGORIES.includes(s.category), s.id + " bad category");
    assert.ok(biasIds.has(s.biasId), s.id + " unknown bias " + s.biasId);
    assert.ok(s.title && s.prompt.length > 30, s.id + " missing text");
    assert.ok(Array.isArray(s.options) && s.options.length >= 2 && s.options.length <= 4, s.id + " options");
    assert.equal(new Set(s.options.map((o) => o.id)).size, s.options.length, s.id + " duplicate option ids");
    assert.ok(s.options.some((o) => o.biased) && s.options.some((o) => !o.biased), s.id + " needs biased and resistant options");
    for (const k of ["why", "logic", "rule"]) assert.ok(s.reveal && s.reveal[k] && s.reveal[k].length > 15, s.id + " reveal." + k);
  }
  for (const c of CATEGORIES) assert.ok(scenarios.some((s) => s.category === c), "no scenarios for " + c);
});

test("biases.json has 16+ biases covering all 8 profile families", () => {
  assert.ok(biases.length >= 16);
  const ids = new Set();
  for (const b of biases) {
    assert.ok(!ids.has(b.id), "duplicate bias " + b.id);
    ids.add(b.id);
    assert.ok(FAMILIES.includes(b.family), b.id + " bad family " + b.family);
    for (const k of ["name", "tagline", "definition"]) assert.ok(b[k] && b[k].length > 5, b.id + " " + k);
    for (const k of ["examples", "spotIt", "counterQuestions"]) assert.ok(Array.isArray(b[k]) && b[k].length >= 3, b.id + " " + k);
  }
  for (const f of FAMILIES) {
    assert.ok(biases.some((b) => b.family === f), "family missing " + f);
    const famBiasIds = new Set(biases.filter((b) => b.family === f).map((b) => b.id));
    assert.ok(scenarios.filter((s) => famBiasIds.has(s.biasId)).length >= 2, "family needs 2+ scenarios: " + f);
  }
});

test("checklists.json has buy/sign/invest modes with weighted items and thresholds", () => {
  assert.deepEqual(checklists.modes.map((m) => m.id), ["buy", "sign", "invest"]);
  for (const m of checklists.modes) {
    assert.ok(m.items.length >= 6, m.id + " needs 6+ items");
    const ids = new Set();
    for (const it of m.items) {
      assert.ok(!ids.has(it.id), "duplicate item " + it.id);
      ids.add(it.id);
      assert.ok(it.text.length > 10 && it.guards && it.weight >= 1);
    }
  }
  assert.ok(checklists.thresholds.some((t) => t.min === 0));
});

test("web/data and mobile/data stay synced with canonical data/", () => {
  for (const name of ["scenarios.json", "biases.json", "checklists.json"]) {
    const canon = readFileSync(path.join(root, "data", name), "utf8");
    assert.equal(readFileSync(path.join(root, "web/data", name), "utf8"), canon, "web/data/" + name + " out of sync");
    assert.equal(readFileSync(path.join(root, "mobile/data", name), "utf8"), canon, "mobile/data/" + name + " out of sync");
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { BIASES, CHECKLIST, FREE_BIAS_COUNT } from "../web/js/library.js";
import { CASES, SAMPLE_MEMO } from "../web/js/cases.js";
import { splitSentences, detectSignals, suggestChecklist, scoreChecklist, riskLevel, biasExposure, scoreCase, buildProfile, radarPoints, auditReportMarkdown, auditReportJSON, downloadName } from "../web/js/audit-core.js";

test("library has 20+ complete bias profiles with protocols", () => {
  assert.ok(BIASES.length >= 20);
  const ids = new Set();
  for (const b of BIASES) {
    assert.ok(!ids.has(b.id), "duplicate " + b.id); ids.add(b.id);
    for (const k of ["name", "category", "summary"]) assert.ok(b[k] && b[k].length > 2, b.id + " " + k);
    assert.ok(b.diagnostics.length >= 3 && b.protocol.length >= 3 && b.signals.length >= 3, b.id);
  }
  assert.ok(FREE_BIAS_COUNT < BIASES.length);
  const known = new Set(BIASES.map((b) => b.id));
  for (const c of CHECKLIST) for (const b of c.biases) assert.ok(known.has(b), c.id + " -> " + b);
});

test("case studies are well formed and reference known biases", () => {
  const known = new Set(BIASES.map((b) => b.id));
  assert.ok(CASES.length >= 6);
  const domains = new Set(CASES.map((c) => c.domain));
  for (const d of ["Executive", "Investing", "Hiring"]) assert.ok(domains.has(d), d);
  for (const c of CASES) {
    assert.ok(c.memo.length > 200 && c.debrief.length > 100, c.id);
    assert.ok(c.questions.length >= 4, c.id);
    for (const b of c.biases) assert.ok(known.has(b), c.id + " " + b);
    for (const q of c.questions) { assert.equal(q.options.length, 3); assert.ok(q.answer >= 0 && q.answer < 3); assert.ok(q.why.length > 20); }
  }
});

test("sentence splitting and signal detection flag sample memo biases", () => {
  assert.equal(splitSentences("One thing. Another thing! Third?").length, 3);
  const sig = detectSignals(SAMPLE_MEMO.text);
  const ids = sig.map((s) => s.biasId);
  for (const b of ["anchoring", "sunk-cost", "groupthink", "bandwagon", "planning-fallacy", "overconfidence"]) assert.ok(ids.includes(b), b + " not detected: " + ids.join(","));
  const anchor = sig.find((s) => s.biasId === "anchoring");
  assert.ok(anchor.hits[0].sentence.length > 10);
  assert.deepEqual(detectSignals("The quarterly figures were filed."), []);
});

test("signal matching respects word boundaries", () => {
  const sig = detectSignals("We recently reviewed the plan.");
  const av = sig.find((s) => s.biasId === "availability");
  assert.ok(!av || !av.hits.some((h) => h.phrase === "recent"), "'recent' should not match inside 'recently' unless listed");
});

test("checklist scoring is weighted and maps to risk levels", () => {
  const r = {};
  CHECKLIST.forEach((c, i) => { r[c.id] = i < 5 ? "addressed" : i < 7 ? "partial" : i < 13 ? "missing" : "missing"; });
  const s = scoreChecklist(r);
  assert.equal(s.applicable, 14);
  assert.equal(s.score, Math.round(((5 + 1) / 14) * 100));
  assert.equal(s.counts.missing, 7);
  assert.equal(riskLevel(s.score), "High");
  assert.equal(riskLevel(90), "Low");
  assert.equal(riskLevel(60), "Moderate");
  assert.equal(scoreChecklist({}).score, null);
  assert.equal(riskLevel(null), "Not rated");
});

test("suggestions and exposure combine signals and checklist gaps", () => {
  const sig = detectSignals(SAMPLE_MEMO.text);
  const sug = suggestChecklist(sig);
  assert.equal(sug.sunk, "review");
  const ratings = { sunk: "missing", anchor: "partial" };
  const ex = biasExposure(sig, ratings);
  const sunk = ex.find((e) => e.biasId === "sunk-cost");
  assert.ok(sunk.signals >= 1 && sunk.gaps === 1);
  assert.equal(sunk.exposure, Math.round((sunk.signals + 1.5) * 10) / 10);
  for (let i = 1; i < ex.length; i++) assert.ok(ex[i - 1].exposure >= ex[i].exposure);
});

test("case scoring and profile analytics", () => {
  const c = CASES[0];
  const perfect = c.questions.map((q) => q.answer);
  assert.equal(scoreCase(c, perfect).correct, c.questions.length);
  const wrong = c.questions.map((q) => (q.answer + 1) % 3);
  assert.equal(scoreCase(c, wrong).correct, 0);
  const p = buildProfile([{ caseId: c.id, answers: wrong }, { caseId: CASES[1].id, answers: CASES[1].questions.map((q) => q.answer) }], CASES, [{ exposure: [{ biasId: "anchoring", exposure: 2 }] }]);
  assert.equal(p.answered, 8);
  assert.equal(p.correct, 4);
  assert.equal(p.accuracy, 50);
  assert.equal(p.domains.length, 2);
  assert.ok(p.rows.find((r) => r.biasId === "anchoring").auditFlags === 2);
  assert.ok(p.rows.some((r) => r.missed > 0));
  const pts = radarPoints([100, 100, 100, 100], 50, 50, 40);
  assert.deepEqual(pts[0], [50, 10]);
  assert.deepEqual(pts[1], [90, 50]);
});

test("report exports produce Markdown and JSON", () => {
  const sig = detectSignals(SAMPLE_MEMO.text);
  const audit = { title: SAMPLE_MEMO.title, context: SAMPLE_MEMO.context, text: SAMPLE_MEMO.text, signals: sig, ratings: { sunk: "missing" }, exposure: biasExposure(sig, { sunk: "missing" }), score: 40, notes: "Follow up" };
  const md = auditReportMarkdown(audit);
  assert.match(md, /^# Decision Audit Report: Expanding into the Denver market/);
  assert.match(md, /\| Check \| Status \| Linked biases \|/);
  assert.match(md, /Sunk cost fallacy/);
  assert.match(md, /Copyright \(c\) 2026 ClayFolks/);
  assert.ok(!md.includes("Far" + "bod"));
  const j = JSON.parse(auditReportJSON(audit));
  assert.equal(j.audit.title, SAMPLE_MEMO.title);
  assert.equal(downloadName("Renew vendor: 3 years!", "md"), "renew-vendor-3-years.md");
});

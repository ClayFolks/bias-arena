// Made by Farbod Yekta.
// Bias Arena - decision memo analysis, case scoring, profile analytics and report export (pure logic, no DOM).
import { BIASES, CHECKLIST } from "./library.js";

export const STATUS_WEIGHT = { addressed: 1, partial: 0.5, missing: 0, na: null };

export function splitSentences(text) {
  return String(text || "")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function escapeRe(s) { return s.replace(/[.*+?^$~{}()|[\]\\]/g, "\\$&"); }

/** Find signal phrases for each bias in the memo. Returns [{ biasId, hits: [{phrase, sentence}] }]. */
export function detectSignals(text, biases = BIASES) {
  const sentences = splitSentences(text);
  const out = [];
  for (const b of biases) {
    const hits = [];
    for (const phrase of b.signals || []) {
      const re = new RegExp("(^|[^a-z])" + escapeRe(phrase.toLowerCase()) + "(?=$|[^a-z])", "i");
      for (const s of sentences) if (re.test(s) && !hits.some((h) => h.sentence === s && h.phrase === phrase)) hits.push({ phrase, sentence: s });
    }
    if (hits.length) out.push({ biasId: b.id, hits });
  }
  return out.sort((a, b) => b.hits.length - a.hits.length);
}

/** Suggest checklist items to review from detected signals. */
export function suggestChecklist(signals, checklist = CHECKLIST) {
  const flagged = new Set(signals.map((s) => s.biasId));
  const res = {};
  for (const c of checklist) res[c.id] = c.biases.some((b) => flagged.has(b)) ? "review" : "unrated";
  return res;
}

/** Score a checklist. ratings: { checkId: 'addressed'|'partial'|'missing'|'na' }. */
export function scoreChecklist(ratings, checklist = CHECKLIST) {
  const counts = { addressed: 0, partial: 0, missing: 0, na: 0, unrated: 0 };
  let sum = 0, n = 0;
  const gaps = [];
  for (const c of checklist) {
    const r = ratings && ratings[c.id];
    if (!r || !(r in STATUS_WEIGHT)) { counts.unrated++; continue; }
    counts[r]++;
    const w = STATUS_WEIGHT[r];
    if (w === null) continue;
    sum += w; n++;
    if (w < 1) gaps.push(c);
  }
  return { score: n ? Math.round((sum / n) * 100) : null, rated: checklist.length - counts.unrated, applicable: n, total: checklist.length, counts, gaps };
}

export function riskLevel(score) {
  if (score === null || score === undefined) return "Not rated";
  if (score >= 80) return "Low";
  if (score >= 55) return "Moderate";
  return "High";
}

/** Risk exposure by bias: combines text signals and checklist gaps. */
export function biasExposure(signals, ratings, biases = BIASES, checklist = CHECKLIST) {
  const sig = new Map(signals.map((s) => [s.biasId, s.hits.length]));
  return biases.map((b) => {
    const linked = checklist.filter((c) => c.biases.includes(b.id));
    let gaps = 0;
    for (const c of linked) { const r = ratings && ratings[c.id]; if (r === "missing") gaps += 1; else if (r === "partial") gaps += 0.5; }
    const signals = sig.get(b.id) || 0;
    return { biasId: b.id, name: b.name, signals, gaps, exposure: Math.round((signals + gaps * 1.5) * 10) / 10 };
  }).filter((x) => x.exposure > 0).sort((a, b) => b.exposure - a.exposure || a.name.localeCompare(b.name));
}

/** Score case answers: answers is an array of selected option indexes (or null). */
export function scoreCase(caseStudy, answers) {
  let correct = 0;
  const detail = caseStudy.questions.map((q, i) => {
    const sel = answers ? answers[i] : null;
    const ok = sel === q.answer;
    if (ok) correct++;
    return { index: i, selected: sel === undefined ? null : sel, correct: ok, answer: q.answer, why: q.why };
  });
  const total = caseStudy.questions.length;
  return { correct, total, percent: total ? Math.round((correct / total) * 100) : 0, detail };
}

function keyOf(name) { return name.toLowerCase().replace(/ (effect|bias|fallacy|heuristic)$/g, "").replace(/-/g, " "); }

/** Personal bias profile from case results and memo audits. */
export function buildProfile(caseResults, cases, audits = [], biases = BIASES) {
  const byId = new Map(cases.map((c) => [c.id, c]));
  const stats = new Map(biases.map((b) => [b.id, { biasId: b.id, name: b.name, category: b.category, seen: 0, missed: 0, auditFlags: 0 }]));
  const domains = {};
  let answered = 0, correct = 0;
  for (const r of caseResults || []) {
    const c = byId.get(r.caseId);
    if (!c) continue;
    const s = scoreCase(c, r.answers);
    const d = (domains[c.domain] ||= { domain: c.domain, answered: 0, correct: 0 });
    s.detail.forEach((q, i) => {
      if (q.selected === null || q.selected === undefined) return;
      answered++; d.answered++;
      const question = c.questions[i];
      if (q.correct) { correct++; d.correct++; }
      else {
        const why = (question.why + " " + question.options[question.answer]).toLowerCase().replace(/-/g, " ");
        let targets = c.biases.filter((b) => { const bb = biases.find((x) => x.id === b); return bb && why.includes(keyOf(bb.name)); });
        if (!targets.length) targets = c.biases;
        for (const b of targets) { const st = stats.get(b); if (st) st.missed += 1 / targets.length; }
      }
      for (const b of c.biases) { const st = stats.get(b); if (st) st.seen += 1 / c.biases.length; }
    });
  }
  for (const a of audits || []) for (const e of a.exposure || []) { const st = stats.get(e.biasId); if (st) st.auditFlags += e.exposure; }
  const rows = [...stats.values()].map((s) => ({
    ...s,
    missed: Math.round(s.missed * 10) / 10,
    seen: Math.round(s.seen * 10) / 10,
    auditFlags: Math.round(s.auditFlags * 10) / 10,
    susceptibility: s.seen ? Math.round(Math.min(1, s.missed / s.seen) * 100) : null
  }));
  const domainRows = Object.values(domains).map((d) => ({ ...d, accuracy: d.answered ? Math.round((d.correct / d.answered) * 100) : null }));
  return { rows, domains: domainRows, answered, correct, accuracy: answered ? Math.round((correct / answered) * 100) : null, audits: (audits || []).length };
}

/** Points for a radar chart. values: numbers 0..100. */
export function radarPoints(values, cx, cy, radius) {
  const n = values.length;
  return values.map((v, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const r = (Math.max(0, Math.min(100, v || 0)) / 100) * radius;
    return [Math.round((cx + r * Math.cos(a)) * 100) / 100, Math.round((cy + r * Math.sin(a)) * 100) / 100];
  });
}

function mdEscape(s) { return String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " "); }

export function auditReportMarkdown(audit, biases = BIASES, checklist = CHECKLIST) {
  const bmap = new Map(biases.map((b) => [b.id, b]));
  const L = [];
  L.push("# Decision Audit Report: " + (audit.title || "Untitled decision"));
  L.push("");
  L.push("- Prepared: " + (audit.updatedAt || audit.createdAt || new Date().toISOString()).slice(0, 10));
  if (audit.context) L.push("- Context: " + audit.context);
  if (audit.recommendation) L.push("- Recommendation under review: " + audit.recommendation);
  L.push("- Checklist score: " + (audit.score === null || audit.score === undefined ? "Not rated" : audit.score + " / 100") + " (" + riskLevel(audit.score) + " bias risk)");
  L.push("");
  L.push("## Decision memo");
  L.push("");
  L.push(audit.text || "");
  L.push("");
  L.push("## Bias signals detected in the memo");
  L.push("");
  if (!(audit.signals || []).length) L.push("No signal phrases detected.");
  for (const s of audit.signals || []) {
    const b = bmap.get(s.biasId);
    L.push("### " + (b ? b.name : s.biasId));
    for (const h of s.hits) L.push('- "' + h.phrase + '" in: ' + h.sentence);
    if (b) L.push("- Protocol: " + b.protocol[0]);
    L.push("");
  }
  L.push("## Structured bias checklist");
  L.push("");
  L.push("| Check | Status | Linked biases |");
  L.push("| --- | --- | --- |");
  for (const c of checklist) {
    const r = (audit.ratings && audit.ratings[c.id]) || "unrated";
    L.push("| " + mdEscape(c.text) + " | " + r + " | " + c.biases.map((b) => (bmap.get(b) || { name: b }).name).join(", ") + " |");
  }
  L.push("");
  L.push("## Bias exposure");
  L.push("");
  if (!(audit.exposure || []).length) L.push("No exposure recorded.");
  else {
    L.push("| Bias | Text signals | Checklist gaps | Exposure |");
    L.push("| --- | --- | --- | --- |");
    for (const e of audit.exposure) L.push("| " + e.name + " | " + e.signals + " | " + e.gaps + " | " + e.exposure + " |");
  }
  L.push("");
  if (audit.notes) { L.push("## Reviewer notes"); L.push(""); L.push(audit.notes); L.push(""); }
  L.push("## Recommended debiasing actions");
  L.push("");
  const top = (audit.exposure || []).slice(0, 5);
  if (!top.length) L.push("- Complete the checklist to generate targeted actions.");
  for (const e of top) { const b = bmap.get(e.biasId); if (b) for (const p of b.protocol) L.push("- " + b.name + ": " + p); }
  L.push("");
  L.push("---");
  L.push("Generated with Bias Arena. Copyright (c) 2026 ClayFolks. Decision support only.");
  return L.join("\n");
}

export function auditReportJSON(audit) {
  return JSON.stringify({ type: "bias-arena-decision-audit", version: 2, exportedAt: new Date().toISOString(), audit }, null, 2);
}

export function downloadName(title, ext) {
  const base = String(title || "decision-audit").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "decision-audit";
  return base + "." + ext;
}

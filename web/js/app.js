// Made by Farbod Yekta.
// Bias Arena - Cognitive Bias & Decision Audit Workbench UI.
import { BIASES, CHECKLIST, CATEGORIES, FREE_BIAS_COUNT, FREE_CHECK_COUNT } from "./library.js";
import { CASES, FREE_CASE_COUNT, SAMPLE_MEMO } from "./cases.js";
import { detectSignals, suggestChecklist, scoreChecklist, riskLevel, biasExposure, scoreCase, buildProfile, radarPoints, auditReportMarkdown, auditReportJSON, downloadName } from "./audit-core.js";

const STORE = "bias-arena.workbench.v2";
const FREE_SAVED_AUDITS = 2;
const VIEWS = ["audit", "library", "cases", "profile", "reports"];
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const biasById = new Map(BIASES.map((b) => [b.id, b]));

let pro = null;
const isPro = () => !!(pro && pro.isUnlocked());
function needPro(feature) { if (isPro()) return false; if (pro) pro.requirePro(feature); return true; }

function load() {
  try { const v = JSON.parse(localStorage.getItem(STORE) || "null"); if (v && typeof v === "object") return { audits: v.audits || [], cases: v.cases || [], currentId: v.currentId || null }; } catch {}
  return { audits: [], cases: [], currentId: null };
}
function persist() { try { localStorage.setItem(STORE, JSON.stringify(db)); } catch { toast("Browser storage is unavailable; changes will not be saved."); } }
const db = load();

function uid() { return "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function blankAudit() {
  const now = new Date().toISOString();
  return { id: uid(), title: "", context: "", recommendation: "", text: "", notes: "", ratings: {}, signals: [], exposure: [], score: null, analyzed: false, createdAt: now, updatedAt: now, saved: false };
}
let current = db.audits.find((a) => a.id === db.currentId) || db.audits[0] || blankAudit();

let toastTimer;
function toast(msg) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600); }
function status(msg) { $("statusText").textContent = msg; }

/* ---------- navigation ---------- */
let view = "audit";
function showView(v) {
  if (!VIEWS.includes(v)) v = "audit";
  view = v;
  for (const x of VIEWS) $("view-" + x).hidden = x !== v;
  document.querySelectorAll(".views [data-view]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === v)));
  if (v === "profile") renderProfile();
  if (v === "reports") renderReport();
  if (location.hash.slice(1) !== v) history.replaceState(null, "", "#" + v);
}
document.querySelectorAll(".views [data-view]").forEach((b) => b.addEventListener("click", () => showView(b.dataset.view)));

/* ---------- theme ---------- */
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  $("themeBtn").textContent = t === "dark" ? "Light" : "Dark";
  try { localStorage.setItem("bias-arena.theme", t); } catch {}
}
applyTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
$("themeBtn").onclick = () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");

/* ---------- audit form ---------- */
function fillForm() {
  $("auditTitle").value = current.title;
  $("auditContext").value = current.context;
  $("auditRec").value = current.recommendation;
  $("auditText").value = current.text;
  $("auditNotes").value = current.notes || "";
  renderPicker();
  renderAuditResults();
}
function readForm() {
  current.title = $("auditTitle").value.trim();
  current.context = $("auditContext").value.trim();
  current.recommendation = $("auditRec").value.trim();
  current.text = $("auditText").value;
  current.notes = $("auditNotes").value;
}
function renderPicker() {
  const sel = $("auditPicker");
  const opts = ['<option value="">' + (current.saved ? "Select a saved audit" : "Unsaved audit") + "</option>"];
  for (const a of db.audits) opts.push('<option value="' + a.id + '"' + (a.id === current.id ? " selected" : "") + ">" + esc(a.title || "Untitled decision") + " · " + esc((a.updatedAt || "").slice(0, 10)) + "</option>");
  sel.innerHTML = opts.join("");
  if (current.saved) sel.value = current.id;
}
$("auditPicker").onchange = (e) => {
  const a = db.audits.find((x) => x.id === e.target.value);
  if (!a) return;
  current = a; db.currentId = a.id; persist(); fillForm(); status("Opened audit: " + (a.title || "Untitled decision"));
};

function analyze() {
  readForm();
  if (!current.text.trim()) { toast("Enter or paste a decision memo first."); $("auditText").focus(); return; }
  current.signals = detectSignals(current.text);
  const sug = suggestChecklist(current.signals);
  current.suggested = sug;
  recompute();
  current.analyzed = true;
  renderAuditResults();
  status("Analyzed memo: " + current.signals.length + " biases flagged by signal phrases");
}
function recompute() {
  const checks = activeChecks();
  const s = scoreChecklist(current.ratings, checks);
  current.score = s.score;
  current.exposure = biasExposure(current.signals || [], current.ratings);
}
function activeChecks() { return isPro() ? CHECKLIST : CHECKLIST.slice(0, FREE_CHECK_COUNT); }

function renderAuditResults() {
  const text = current.text || "";
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  $("memoStats").textContent = words + " words";
  const signals = current.analyzed ? current.signals || [] : [];
  $("signalCount").textContent = current.analyzed ? signals.reduce((n, s) => n + s.hits.length, 0) + " phrases" : "";
  if (!current.analyzed) $("signalList").innerHTML = '<div class="empty">Analyze a memo to see signal phrases and the sentences they appear in.</div>';
  else if (!signals.length) $("signalList").innerHTML = '<div class="empty">No bias signal phrases detected. Still complete the checklist: absence of signal phrases does not rule out bias.</div>';
  else {
    $("signalList").innerHTML = '<div class="table-wrap"><table class="grid"><thead><tr><th>Bias</th><th>Signal</th><th>Sentence</th></tr></thead><tbody>' +
      signals.map((s) => s.hits.map((h, i) => '<tr><td>' + (i === 0 ? '<button type="button" class="link" data-bias="' + s.biasId + '">' + esc(biasById.get(s.biasId).name) + "</button>" : "") + '</td><td><span class="badge warn">' + esc(h.phrase) + "</span></td><td>" + esc(h.sentence) + "</td></tr>").join("")).join("") +
      "</tbody></table></div>";
  }
  renderChecklist();
  renderExposure();
  const checks = activeChecks();
  const sc = scoreChecklist(current.ratings, checks);
  $("kpiScore").textContent = sc.score === null ? "—" : sc.score + "";
  $("kpiScoreSub").textContent = sc.rated + " of " + checks.length + " checks rated";
  const risk = riskLevel(sc.score);
  $("kpiRisk").textContent = risk;
  $("kpiRisk").className = "v " + (risk === "High" ? "err" : risk === "Moderate" ? "warn" : risk === "Low" ? "ok" : "");
  const phraseCount = signals.reduce((n, s) => n + s.hits.length, 0);
  $("kpiSignals").textContent = String(phraseCount);
  $("kpiSignalsSub").textContent = "Across " + signals.length + " biases";
  $("kpiGaps").textContent = String(sc.counts.missing + sc.counts.partial);
}

const STATUS_OPTS = [["", "Unrated"], ["addressed", "Addressed"], ["partial", "Partial"], ["missing", "Missing"], ["na", "N/A"]];
function renderChecklist() {
  const checks = activeChecks();
  $("checkScope").textContent = isPro() ? CHECKLIST.length + " checks" : FREE_CHECK_COUNT + " of " + CHECKLIST.length + " checks (Free)";
  let html = '<thead><tr><th>#</th><th>Check</th><th>Status</th></tr></thead><tbody>';
  checks.forEach((c, i) => {
    const r = current.ratings[c.id] || "";
    const review = current.analyzed && current.suggested && current.suggested[c.id] === "review" && !r;
    html += '<tr><td class="muted num">' + (i + 1) + '</td><td>' + esc(c.text) + (review ? ' <span class="badge warn">Review: signal found</span>' : "") + '<div class="muted small-text">' + c.biases.map((b) => esc(biasById.get(b).name)).join(" · ") + '</div></td><td><select data-check="' + c.id + '" aria-label="Status for check ' + (i + 1) + '">' +
      STATUS_OPTS.map(([v, l]) => '<option value="' + v + '"' + (v === r ? " selected" : "") + ">" + l + "</option>").join("") + "</select></td></tr>";
  });
  if (!isPro()) html += '<tr><td></td><td colspan="2"><button type="button" class="link" data-unlock="Full 14-point bias checklist">Unlock the remaining ' + (CHECKLIST.length - FREE_CHECK_COUNT) + ' checks with Pro</button></td></tr>';
  $("checkTable").innerHTML = html + "</tbody>";
}
$("checkTable").addEventListener("change", (e) => {
  const id = e.target.dataset && e.target.dataset.check;
  if (!id) return;
  if (e.target.value) current.ratings[id] = e.target.value; else delete current.ratings[id];
  recompute(); renderAuditResults();
});
$("checkTable").addEventListener("click", onUnlockClick);
$("signalList").addEventListener("click", (e) => { const b = e.target.closest("[data-bias]"); if (b) openBias(b.dataset.bias); });
function onUnlockClick(e) { const b = e.target.closest("[data-unlock]"); if (b) needPro(b.dataset.unlock); }

function renderExposure() {
  const ex = current.exposure || [];
  if (!current.analyzed && !ex.length) { $("exposureBox").innerHTML = '<div class="empty">Exposure appears after analysis.</div>'; return; }
  if (!ex.length) { $("exposureBox").innerHTML = '<div class="empty">No exposure recorded yet.</div>'; return; }
  const max = Math.max(...ex.map((e) => e.exposure));
  $("exposureBox").innerHTML = ex.slice(0, isPro() ? 12 : 5).map((e) =>
    '<div style="display:grid;grid-template-columns:minmax(120px,190px) 1fr 44px;gap:10px;align-items:center;padding:4px 0">' +
    '<button type="button" class="link" data-bias="' + e.biasId + '" style="justify-content:flex-start;text-align:left">' + esc(e.name) + "</button>" +
    '<div class="meter"><i style="width:' + Math.round((e.exposure / max) * 100) + '%"></i></div>' +
    '<span class="num" style="text-align:right">' + e.exposure + "</span></div>").join("") +
    (!isPro() && ex.length > 5 ? '<button type="button" class="link" data-unlock="Full bias exposure breakdown">Show all ' + ex.length + ' biases (Pro)</button>' : "");
}
$("exposureBox").addEventListener("click", (e) => { onUnlockClick(e); const b = e.target.closest("[data-bias]"); if (b) openBias(b.dataset.bias); });

$("analyzeBtn").onclick = analyze;
$("sampleBtn").onclick = () => {
  current = blankAudit();
  Object.assign(current, { title: SAMPLE_MEMO.title, context: SAMPLE_MEMO.context, recommendation: SAMPLE_MEMO.recommendation, text: SAMPLE_MEMO.text });
  fillForm(); analyze();
};
$("newAuditBtn").onclick = () => { current = blankAudit(); fillForm(); status("New audit"); $("auditTitle").focus(); };

function saveAudit() {
  readForm();
  if (!current.text.trim() && !current.title) { toast("Nothing to save yet."); return; }
  if (!current.analyzed && current.text.trim()) { current.signals = detectSignals(current.text); current.suggested = suggestChecklist(current.signals); current.analyzed = true; }
  recompute();
  const idx = db.audits.findIndex((a) => a.id === current.id);
  if (idx < 0 && !isPro() && db.audits.length >= FREE_SAVED_AUDITS) { needPro("More than " + FREE_SAVED_AUDITS + " saved audits"); return; }
  current.saved = true;
  current.updatedAt = new Date().toISOString();
  if (idx >= 0) db.audits[idx] = current; else db.audits.unshift(current);
  db.currentId = current.id;
  persist(); renderPicker(); renderAuditResults();
  status("Saved audit: " + (current.title || "Untitled decision")); toast("Audit saved");
}
$("saveAuditBtn").onclick = saveAudit;
$("deleteAuditBtn").onclick = () => {
  const idx = db.audits.findIndex((a) => a.id === current.id);
  if (idx >= 0) { db.audits.splice(idx, 1); persist(); }
  current = db.audits[0] || blankAudit(); db.currentId = current.saved ? current.id : null; persist();
  fillForm(); status("Audit deleted");
};

/* ---------- library ---------- */
let libFilter = "All";
let libSelected = BIASES[0].id;
function renderLibChips() {
  $("libChips").innerHTML = ["All", ...CATEGORIES].map((c) => '<button type="button" class="chip" data-cat="' + esc(c) + '" aria-pressed="' + (c === libFilter) + '">' + esc(c) + "</button>").join("");
}
function renderLibrary() {
  renderLibChips();
  const q = $("libSearch").value.trim().toLowerCase();
  const rows = BIASES.map((b, i) => ({ b, i })).filter(({ b }) => (libFilter === "All" || b.category === libFilter) && (!q || (b.name + " " + b.summary + " " + b.category).toLowerCase().includes(q)));
  $("libList").innerHTML = rows.map(({ b, i }) => {
    const locked = !isPro() && i >= FREE_BIAS_COUNT;
    return '<li><button type="button" class="row" data-id="' + b.id + '" aria-current="' + (b.id === libSelected) + '"><strong>' + esc(b.name) + "</strong>" + (locked ? ' <span class="pro-tag">PRO</span>' : "") + '<div class="muted small-text">' + esc(b.category) + "</div></button></li>";
  }).join("") || '<li class="empty">No biases match.</li>';
  renderLibDetail();
}
function renderLibDetail() {
  const i = BIASES.findIndex((b) => b.id === libSelected);
  const b = BIASES[i];
  if (!b) return;
  if (!isPro() && i >= FREE_BIAS_COUNT) {
    $("libDetail").innerHTML = '<header><h3>' + esc(b.name) + ' <span class="pro-tag">PRO</span></h3></header><div class="card-body"><div class="lock-box"><strong>' + esc(b.name) + ' is part of the full library</strong><span class="muted">The free tier includes ' + FREE_BIAS_COUNT + " of " + BIASES.length + ' bias profiles. Pro unlocks every profile with diagnostic questions and debiasing protocols.</span><button type="button" class="primary" data-unlock="Full bias library">Unlock Pro</button></div></div>';
    return;
  }
  $("libDetail").innerHTML = '<header><h3>' + esc(b.name) + '</h3><span class="badge info">' + esc(b.category) + "</span></header>" +
    '<div class="card-body stack">' +
    "<p>" + esc(b.summary) + "</p>" +
    '<div class="cols-2"><div><h3>How it shows up in decisions</h3><ul>' + b.signs.map((s) => "<li>" + esc(s) + "</li>").join("") + "</ul></div>" +
    '<div><h3>Diagnostic questions</h3><ol>' + b.diagnostics.map((s) => "<li>" + esc(s) + "</li>").join("") + "</ol></div></div>" +
    '<div><h3>Debiasing protocol</h3><ol>' + b.protocol.map((s) => "<li>" + esc(s) + "</li>").join("") + "</ol></div>" +
    '<div><h3>Signal phrases the analyzer looks for</h3><div class="chips">' + b.signals.map((s) => '<span class="badge">' + esc(s) + "</span>").join("") + "</div></div>" +
    "</div>";
}
function openBias(id) { libSelected = id; showView("library"); renderLibrary(); }
$("libList").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) { libSelected = b.dataset.id; renderLibrary(); if (window.innerWidth <= 980) $("libDetail").scrollIntoView({ behavior: "smooth", block: "start" }); } });
$("libDetail").addEventListener("click", onUnlockClick);
$("libChips").addEventListener("click", (e) => { const b = e.target.closest("[data-cat]"); if (b) { libFilter = b.dataset.cat; renderLibrary(); } });
$("libSearch").addEventListener("input", renderLibrary);

/* ---------- cases ---------- */
let caseSelected = CASES[0].id;
let caseDraft = {};
function caseResult(id) { return db.cases.find((r) => r.caseId === id); }
function renderCaseList() {
  $("caseList").innerHTML = CASES.map((c, i) => {
    const locked = !isPro() && i >= FREE_CASE_COUNT;
    const r = caseResult(c.id);
    return '<li><button type="button" class="row" data-id="' + c.id + '" aria-current="' + (c.id === caseSelected) + '"><strong>' + esc(c.title) + "</strong>" + (locked ? ' <span class="pro-tag">PRO</span>' : "") +
      '<div class="muted small-text">' + esc(c.domain) + (r ? ' · Score ' + r.correct + "/" + r.total : "") + "</div></button></li>";
  }).join("");
}
function renderCase() {
  renderCaseList();
  const i = CASES.findIndex((c) => c.id === caseSelected);
  const c = CASES[i];
  if (!isPro() && i >= FREE_CASE_COUNT) {
    $("caseDetail").innerHTML = '<header><h3>' + esc(c.title) + ' <span class="pro-tag">PRO</span></h3></header><div class="card-body"><div class="lock-box"><strong>This case study is part of Pro</strong><span class="muted">The free tier includes ' + FREE_CASE_COUNT + " of " + CASES.length + ' case studies. Pro unlocks all executive, investing, hiring and personal-finance cases with diagnostic scoring and debriefs.</span><button type="button" class="primary" data-unlock="Full case study library">Unlock Pro</button></div></div>';
    return;
  }
  const saved = caseResult(c.id);
  const draft = caseDraft[c.id] || (saved ? saved.answers.slice() : c.questions.map(() => null));
  caseDraft[c.id] = draft;
  const submitted = !!(saved && saved.submitted);
  let html = '<header><h3>' + esc(c.title) + '</h3><span class="badge info">' + esc(c.domain) + "</span></header><div class=\"card-body stack\">";
  html += '<p class="muted">' + esc(c.context) + "</p>";
  html += '<div class="note">' + esc(c.memo) + "</div>";
  html += '<div class="stack" style="gap:10px">';
  c.questions.forEach((q, qi) => {
    html += '<div><strong>' + (qi + 1) + ". " + esc(q.q) + '</strong><div style="display:grid;gap:4px;margin-top:6px">';
    q.options.forEach((o, oi) => {
      const sel = draft[qi] === oi;
      let cls = "";
      if (submitted) { if (oi === q.answer) cls = "ok"; else if (sel) cls = "err"; }
      html += '<label style="display:flex;gap:8px;align-items:flex-start;padding:5px 8px;border:1px solid var(--line);border-radius:5px;' + (sel ? "background:var(--accent-soft);" : "") + '"><input type="radio" name="q' + qi + '" data-q="' + qi + '" value="' + oi + '"' + (sel ? " checked" : "") + (submitted ? " disabled" : "") + '> <span class="' + cls + '">' + esc(o) + "</span></label>";
    });
    html += "</div>";
    if (submitted) { const ok = draft[qi] === q.answer; html += '<div class="note ' + (ok ? "ok" : "err") + '" style="margin-top:6px"><strong>' + (ok ? "Correct. " : "Review. ") + "</strong>" + esc(q.why) + "</div>"; }
    html += "</div>";
  });
  html += "</div>";
  if (submitted) {
    html += '<div class="kpis"><div class="kpi"><div class="k">Diagnostic score</div><div class="v">' + saved.correct + " / " + saved.total + '</div><div class="s">' + Math.round((saved.correct / saved.total) * 100) + '% correct</div></div><div class="kpi"><div class="k">Biases present in this case</div><div class="v" style="font-size:14px;line-height:1.6">' + c.biases.map((b) => esc(biasById.get(b).name)).join(", ") + "</div></div></div>";
    html += '<div><h3>Evidence-based debrief</h3><p style="margin-top:4px">' + esc(c.debrief) + "</p></div>";
    html += '<div class="tools"><button type="button" id="retryCaseBtn">Retry case</button></div>';
  } else {
    html += '<div class="tools"><button type="button" class="primary" id="submitCaseBtn">Submit diagnosis</button><span class="muted small-text">' + draft.filter((x) => x !== null).length + " of " + c.questions.length + " answered</span></div>";
  }
  $("caseDetail").innerHTML = html + "</div>";
}
$("caseList").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) { caseSelected = b.dataset.id; renderCase(); if (window.innerWidth <= 980) $("caseDetail").scrollIntoView({ behavior: "smooth", block: "start" }); } });
$("caseDetail").addEventListener("change", (e) => {
  const qi = e.target.dataset && e.target.dataset.q;
  if (qi === undefined) return;
  caseDraft[caseSelected][Number(qi)] = Number(e.target.value);
  renderCase();
});
$("caseDetail").addEventListener("click", (e) => {
  onUnlockClick(e);
  if (e.target.id === "submitCaseBtn") {
    const c = CASES.find((x) => x.id === caseSelected);
    const draft = caseDraft[c.id];
    if (draft.some((x) => x === null)) { toast("Answer every question before submitting."); return; }
    const s = scoreCase(c, draft);
    db.cases = db.cases.filter((r) => r.caseId !== c.id);
    db.cases.push({ caseId: c.id, domain: c.domain, answers: draft.slice(), correct: s.correct, total: s.total, submitted: true, at: new Date().toISOString() });
    persist(); renderCase(); status("Case scored: " + s.correct + " / " + s.total);
  }
  if (e.target.id === "retryCaseBtn") {
    const c = CASES.find((x) => x.id === caseSelected);
    db.cases = db.cases.filter((r) => r.caseId !== c.id);
    caseDraft[c.id] = c.questions.map(() => null);
    persist(); renderCase();
  }
});

/* ---------- profile ---------- */
function radarSVG(rows) {
  const size = 380, cx = size / 2, cy = size / 2 + 4, R = 120;
  const vals = rows.map((r) => r.susceptibility || 0);
  const rings = [25, 50, 75, 100].map((p) => '<polygon points="' + radarPoints(rows.map(() => p), cx, cy, R).map((pt) => pt.join(",")).join(" ") + '" fill="none" stroke="var(--line)" />').join("");
  const axes = radarPoints(rows.map(() => 100), cx, cy, R).map((pt) => '<line x1="' + cx + '" y1="' + cy + '" x2="' + pt[0] + '" y2="' + pt[1] + '" stroke="var(--line)" />').join("");
  const labels = radarPoints(rows.map(() => 100), cx, cy, R + 18).map((pt, i) => {
    const anchor = pt[0] < cx - 8 ? "end" : pt[0] > cx + 8 ? "start" : "middle";
    const name = rows[i].name.replace("Fundamental ", "").replace(" effect", "").replace(" bias", "");
    return '<text x="' + pt[0] + '" y="' + (pt[1] + 4) + '" text-anchor="' + anchor + '" font-size="10.5" fill="var(--muted)">' + esc(name) + "</text>";
  }).join("");
  const poly = radarPoints(vals, cx, cy, R).map((pt) => pt.join(",")).join(" ");
  return '<svg viewBox="0 0 ' + size + " " + size + '" width="100%" style="max-width:440px;display:block;margin:auto" role="img" aria-label="Bias susceptibility radar">' + rings + axes + '<polygon points="' + poly + '" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2" />' + labels + "</svg>";
}
function renderProfile() {
  const p = buildProfile(db.cases, CASES, db.audits);
  const head = '<div class="kpis"><div class="kpi"><div class="k">Case questions answered</div><div class="v">' + p.answered + '</div><div class="s">' + db.cases.length + ' of ' + CASES.length + ' cases completed</div></div>' +
    '<div class="kpi"><div class="k">Diagnostic accuracy</div><div class="v">' + (p.accuracy === null ? "—" : p.accuracy + "%") + '</div><div class="s">' + p.correct + ' correct</div></div>' +
    '<div class="kpi"><div class="k">Saved memo audits</div><div class="v">' + db.audits.length + '</div><div class="s">Feed the exposure bars</div></div></div>';
  if (!isPro()) {
    $("profileBody").innerHTML = '<div class="stack" style="margin-top:12px">' + head + '<div class="lock-box"><strong>Radar and bar analytics are part of Pro</strong><span class="muted">Pro shows susceptibility by bias as a radar chart and ranked bars, plus accuracy by domain.</span><button type="button" class="primary" data-unlock="Personal bias profile analytics">Unlock Pro</button></div></div>';
    return;
  }
  const seen = p.rows.filter((r) => r.seen > 0).sort((a, b) => (b.susceptibility || 0) - (a.susceptibility || 0));
  const radarRows = (seen.length >= 3 ? seen : p.rows.slice(0, 8)).slice(0, 10);
  const flagged = p.rows.filter((r) => r.auditFlags > 0).sort((a, b) => b.auditFlags - a.auditFlags).slice(0, 10);
  const maxFlag = Math.max(1, ...flagged.map((r) => r.auditFlags));
  let html = '<div class="stack" style="margin-top:12px">' + head + '<div class="cols-2">';
  html += '<section class="card"><header><h3>Susceptibility by bias</h3><span class="muted">Share of related case questions missed</span></header><div class="card-body">' + (p.answered ? radarSVG(radarRows) : '<div class="empty">Complete case studies to build the radar.</div>') + "</div></section>";
  html += '<section class="card"><header><h3>Biases most often missed</h3></header><div class="card-body">' + (seen.length ? seen.slice(0, 10).map((r) => bar(r.name, r.susceptibility || 0, 100, (r.susceptibility || 0) + "%")).join("") : '<div class="empty">No case results yet.</div>') + "</div></section>";
  html += '<section class="card"><header><h3>Bias exposure across saved audits</h3></header><div class="card-body">' + (flagged.length ? flagged.map((r) => bar(r.name, r.auditFlags, maxFlag, String(r.auditFlags))).join("") : '<div class="empty">Save memo audits to see which biases recur.</div>') + "</div></section>";
  html += '<section class="card"><header><h3>Accuracy by domain</h3></header><div class="table-wrap"><table class="grid"><thead><tr><th>Domain</th><th class="num">Answered</th><th class="num">Correct</th><th class="num">Accuracy</th></tr></thead><tbody>' +
    (p.domains.length ? p.domains.map((d) => "<tr><td>" + esc(d.domain) + '</td><td class="num">' + d.answered + '</td><td class="num">' + d.correct + '</td><td class="num">' + d.accuracy + "%</td></tr>").join("") : '<tr><td colspan="4" class="empty">No case results yet.</td></tr>') + "</tbody></table></div></section>";
  html += "</div></div>";
  $("profileBody").innerHTML = html;
}
function bar(label, v, max, text) {
  return '<div style="display:grid;grid-template-columns:minmax(120px,200px) 1fr 48px;gap:10px;align-items:center;padding:4px 0"><span>' + esc(label) + '</span><div class="meter"><i style="width:' + Math.round((v / max) * 100) + '%"></i></div><span class="num" style="text-align:right">' + esc(text) + "</span></div>";
}
$("profileBody").addEventListener("click", onUnlockClick);
$("resetProfileBtn").onclick = () => { db.cases = []; persist(); caseDraft = {}; renderProfile(); renderCaseList(); toast("Profile data reset"); };

/* ---------- reports ---------- */
function currentForReport() { readForm(); recompute(); return current; }
function mdToHtml(md) {
  // minimal renderer for the report preview: headings, lists, tables, paragraphs
  const lines = md.split("\n");
  let out = "", inList = false, inTable = false;
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  for (const line of lines) {
    if (/^\|/.test(line)) {
      if (/^\|\s*-/.test(line)) continue;
      const cells = line.split("|").slice(1, -1).map((c) => c.trim());
      if (!inTable) { out += '<div class="table-wrap"><table class="grid"><thead><tr>' + cells.map((c) => "<th>" + inline(c) + "</th>").join("") + "</tr></thead><tbody>"; inTable = true; }
      else out += "<tr>" + cells.map((c) => "<td>" + inline(c) + "</td>").join("") + "</tr>";
      continue;
    }
    if (inTable) { out += "</tbody></table></div>"; inTable = false; }
    if (/^- /.test(line)) { if (!inList) { out += "<ul>"; inList = true; } out += "<li>" + inline(line.slice(2)) + "</li>"; continue; }
    if (inList) { out += "</ul>"; inList = false; }
    if (/^### /.test(line)) out += "<h4 style='margin-top:10px'>" + inline(line.slice(4)) + "</h4>";
    else if (/^## /.test(line)) out += "<h3 style='margin-top:14px;font-size:14px'>" + inline(line.slice(3)) + "</h3>";
    else if (/^# /.test(line)) out += "<h2 style='font-size:18px'>" + inline(line.slice(2)) + "</h2>";
    else if (/^---$/.test(line)) out += "<hr style='border:0;border-top:1px solid var(--line);margin:12px 0'>";
    else if (line.trim()) out += "<p style='margin-top:4px'>" + inline(line) + "</p>";
  }
  if (inList) out += "</ul>";
  if (inTable) out += "</tbody></table></div>";
  return out;
}
function renderReport() {
  const a = currentForReport();
  document.querySelectorAll("[data-pro-tag]").forEach((t) => { t.hidden = isPro(); });
  if (!a.text.trim()) { $("reportPreview").innerHTML = '<div class="empty">Create or open a decision audit to preview its report.</div>'; return; }
  $("reportPreview").innerHTML = mdToHtml(auditReportMarkdown(a));
}
function download(name, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("exportMdBtn").onclick = () => { const a = currentForReport(); if (!a.text.trim()) { toast("Nothing to export yet."); return; } download(downloadName(a.title, "md"), auditReportMarkdown(a), "text/markdown"); status("Exported Markdown report"); };
$("exportJsonBtn").onclick = () => { if (needPro("JSON export")) return; const a = currentForReport(); if (!a.text.trim()) { toast("Nothing to export yet."); return; } download(downloadName(a.title, "json"), auditReportJSON(a), "application/json"); status("Exported JSON report"); };
function printReport() {
  if (needPro("Printable PDF report")) return;
  const a = currentForReport(); if (!a.text.trim()) { toast("Nothing to print yet."); return; }
  showView("reports"); renderReport();
  setTimeout(() => window.print(), 150);
}
$("printBtn").onclick = printReport;

/* ---------- shortcuts ---------- */
$("helpBtn").onclick = () => $("helpModal").showModal();
$("helpModal").addEventListener("click", (e) => { if (e.target.closest("[data-close]")) $("helpModal").close(); });
document.addEventListener("keydown", (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key === "Enter") { e.preventDefault(); showView("audit"); analyze(); }
  else if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); saveAudit(); }
  else if (mod && e.key.toLowerCase() === "p") { e.preventDefault(); printReport(); }
  else if (e.altKey && /^[1-5]$/.test(e.key)) { e.preventDefault(); showView(VIEWS[Number(e.key) - 1]); }
  else if (e.key === "?" && !/input|textarea|select/i.test(document.activeElement.tagName)) { $("helpModal").showModal(); }
});

/* ---------- pro gate ---------- */
function refreshProUI() {
  document.querySelectorAll("[data-pro-tag]").forEach((t) => { t.hidden = isPro(); });
  renderAuditResults(); renderLibrary(); renderCase();
  if (view === "profile") renderProfile();
  if (view === "reports") renderReport();
}
if (window.ClayFolksPro && window.ClayFolksProConfig) {
  const cfg = window.ClayFolksProConfig;
  pro = window.ClayFolksPro.init({
    app: cfg.slug, buyAppUrl: cfg.buyAppUrl, buyAllUrl: cfg.buyAllUrl,
    mount: "#pro-slot",
    freeLabel: "Free Tier · core audit tools",
    onChange: refreshProUI
  });
}

fillForm();
renderLibrary();
renderCase();
showView(VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "audit");
status("Ready · " + BIASES.length + " bias profiles · " + CASES.length + " case studies");

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

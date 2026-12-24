// Made by Farbod Yekta.
// Bias Arena web app: Decision Arena, Bias Profile, Field Guide, and Debias Checklist.
import {
  FAMILIES,
  CATEGORIES,
  buildProfile,
  evaluateChoice,
  filterBiases,
  nextScenario,
  radarPoints,
  scoreChecklist,
  summaryText,
} from "./score.js";

/* ---------- Free vs Pro ----------
 * Free: 6 of 24 arena scenarios (about 25%) with bias reveal, the first 5 of 18 field-guide biases, running score.
 * Pro (license key): the other 18 scenarios, Bias Profile radar and family breakdown, decision history,
 * the other 13 field-guide entries, all 3 debiasing checklists with readiness gauge, and custom reminders.
 */
const FREE_SCENARIO_COUNT = 6;
const FREE_GUIDE_COUNT = 5;
const gate = window.ClayFolksGate;
let pro = null;
function isPro() { return !!(pro && pro.isUnlocked()); }
function unlock(feature) { if (pro) pro.requirePro(feature); }
function scenarioLocked(id) {
  if (isPro()) return false;
  const i = state.scenarios.findIndex((s) => s.id === id);
  return i >= FREE_SCENARIO_COUNT;
}
function guideLocked(id) {
  if (isPro()) return false;
  return state.biases.findIndex((b) => b.id === id) >= FREE_GUIDE_COUNT;
}
function firstFreeScenario() {
  const free = state.scenarios.slice(0, FREE_SCENARIO_COUNT);
  return free.find((s) => state.answers[s.id] === undefined) || free[0] || null;
}

const STORE = {
  answers: "bias-arena:answers",
  checks: "bias-arena:checks",
  reminders: "bias-arena:reminders",
};

const state = {
  scenarios: [],
  biases: [],
  checklists: { modes: [], thresholds: [] },
  answers: load(STORE.answers, {}),
  checks: load(STORE.checks, {}),
  reminders: load(STORE.reminders, []),
  category: "ALL",
  currentId: null,
  guideQuery: "",
  guideFamily: "ALL",
  mode: "buy",
  source: "local",
};

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

const $ = (sel) => document.querySelector(sel);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let toastTimer = null;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

async function fetchJson(url) {
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

/** Try the local REST API first (npm start); fall back to bundled JSON on GitHub Pages / offline. */
async function loadAll() {
  try {
    const health = await fetchJson("api/health");
    if (health && health.service === "bias-arena") {
      const [s, b, c] = await Promise.all([
        fetchJson("api/scenarios?reveal=1"),
        fetchJson("api/biases"),
        fetchJson("api/checklists"),
      ]);
      state.source = "api";
      return { scenarios: s.scenarios, biases: b.biases, checklists: c };
    }
  } catch {
    /* no API available */
  }
  const [scenarios, biases, checklists] = await Promise.all([
    fetchJson("data/scenarios.json"),
    fetchJson("data/biases.json"),
    fetchJson("data/checklists.json"),
  ]);
  state.source = "local";
  return { scenarios, biases, checklists };
}

const biasById = (id) => state.biases.find((b) => b.id === id);
const scenarioById = (id) => state.scenarios.find((s) => s.id === id);

/* ---------------- Tabs ---------------- */
function showTab(tab) {
  if (!isPro() && (tab === "profile" || tab === "checklist")) {
    unlock(tab === "profile" ? "Your personal Bias Profile" : "Debiasing checklists and reminders");
    return;
  }
  document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + tab));
  if (tab === "profile") renderProfile();
  if (tab === "guide") renderGuide();
  if (tab === "checklist") renderChecklist();
  window.scrollTo({ top: 0 });
}

/* ---------------- Arena ---------------- */
function renderCategoryChips() {
  const cats = ["ALL"].concat(CATEGORIES);
  $("#category-chips").innerHTML = cats
    .map((c) => {
      const n = c === "ALL" ? state.scenarios.length : state.scenarios.filter((s) => s.category === c).length;
      return `<button type="button" class="chip${state.category === c ? " active" : ""}" data-category="${esc(c)}">${c === "ALL" ? "All scenarios" : esc(c)} · ${n}</button>`;
    })
    .join("");
}

function renderRounds() {
  $("#round-grid").innerHTML = state.scenarios
    .map((s, i) => {
      const a = state.answers[s.id];
      let cls = "";
      if (a !== undefined) {
        const r = evaluateChoice(s, a, state.biases);
        cls = r && r.resisted ? " good" : " bad";
      }
      if (s.id === state.currentId) cls += " current";
      if (state.category !== "ALL" && s.category !== state.category) cls += " filtered-out";
      const locked = scenarioLocked(s.id);
      if (locked) cls += " cf-locked-item";
      return `<button type="button" class="round-btn${cls}" data-scenario="${esc(s.id)}"${locked ? ' data-cf-locked="1" data-cf-feature="More arena scenarios"' : ""} title="${esc(locked ? "Pro scenario" : s.title)}" aria-label="Scenario ${i + 1}${locked ? " (Pro)" : ": " + esc(s.title)}">${locked ? "🔒" : i + 1}</button>`;
    })
    .join("");
}

function renderScoreStrip() {
  const p = buildProfile(state.answers, state.scenarios, state.biases);
  $("#score-strip").innerHTML = `
    <div class="score-box"><b>${p.completed}</b><span>Played</span></div>
    <div class="score-box good"><b>${p.resisted}</b><span>Resisted</span></div>
    <div class="score-box bad"><b>${p.biased}</b><span>Nudged</span></div>`;
  const pct = p.total ? Math.round((p.completed / p.total) * 100) : 0;
  $("#arena-progress-fill").style.width = pct + "%";
  $("#arena-progress-label").textContent = p.completed + " of " + p.total + " completed";
  $("#progress-badge").textContent = p.completed + " / " + p.total + " played";
}

function renderScenario() {
  let s = scenarioById(state.currentId) || state.scenarios[0];
  if (s && scenarioLocked(s.id)) {
    const f = firstFreeScenario();
    if (f) { s = f; state.currentId = f.id; }
  }
  if (!s) return;
  state.currentId = s.id;
  const idx = state.scenarios.indexOf(s) + 1;
  const chosen = state.answers[s.id];
  const answered = chosen !== undefined;
  const result = answered ? evaluateChoice(s, chosen, state.biases) : null;
  const bias = biasById(s.biasId);

  const options = s.options
    .map((o, i) => {
      let cls = "";
      let note = "";
      if (answered) {
        if (o.id === chosen) {
          cls = o.biased ? " chosen-bad" : " chosen-good";
          note = o.biased ? "Your pick · nudged" : "Your pick · resisted";
        } else if (!o.biased) {
          cls = " is-good";
          note = "Resists the bias";
        } else {
          cls = " dim";
        }
      }
      return `<button type="button" class="option-btn${cls}" data-option="${esc(o.id)}"${answered ? " disabled" : ""}>
        <span class="option-letter">${"ABCDE"[i]}</span><span>${esc(o.label)}</span>${note ? `<span class="option-note">${esc(note)}</span>` : ""}
      </button>`;
    })
    .join("");

  let reveal = "";
  if (answered && result) {
    const good = result.resisted;
    reveal = `<div class="reveal">
      <div class="reveal-banner ${good ? "good" : "bad"}">
        <div class="reveal-icon">${good ? "✓" : "!"}</div>
        <div>
          <div class="reveal-kicker">${good ? "You resisted the nudge" : "This choice was nudged by"}</div>
          <div class="reveal-bias">${esc(bias ? bias.name : s.biasId)}${bias ? ` <span class="tag tag-muted">${esc(bias.family)} family</span>` : ""}</div>
        </div>
      </div>
      <div class="reveal-grid">
        <div class="reveal-block"><h3>Why our brains fall for it</h3><p>${esc(s.reveal.why)}</p></div>
        <div class="reveal-block"><h3>The logic behind the trap</h3><p>${esc(s.reveal.logic)}</p></div>
      </div>
      <div class="rule-box"><span class="rule-icon">💡</span><div><strong>Debiasing rule</strong><p>${esc(s.reveal.rule)}</p></div></div>
      <div class="reveal-actions">
        <button type="button" class="btn-primary" data-action="next">Next scenario →</button>
        <button type="button" class="btn-ghost-dark" data-action="replay">Try again</button>
        ${bias ? `<button type="button" class="btn-secondary" data-action="guide" data-bias="${esc(bias.id)}">Read about ${esc(bias.name)}</button>` : ""}
      </div>
    </div>`;
  }

  $("#scenario-card").innerHTML = `
    <div class="scenario-meta">
      <span class="tag">${esc(s.category)}</span>
      <span class="tag tag-muted">Scenario ${idx} of ${state.scenarios.length}</span>
      ${answered ? `<span class="tag tag-muted">Answered</span>` : ""}
    </div>
    <h2 class="scenario-title">${esc(s.title)}</h2>
    <p class="scenario-prompt">${esc(s.prompt)}</p>
    <div class="gut-label">${answered ? "Your gut call" : "What's your gut call?"}</div>
    <div class="options">${options}</div>
    ${reveal}`;

  renderRounds();
  renderScoreStrip();
  if (!isPro() && gate) {
    const card = $("#scenario-card");
    if (card && !card.querySelector(":scope > .cf-free-note")) {
      const note = document.createElement("p");
      note.className = "cf-free-note cf-lock-note";
      note.innerHTML = `Free includes ${FREE_SCENARIO_COUNT} of ${state.scenarios.length} scenarios. <span data-cf-locked="1" data-cf-feature="More arena scenarios" role="button" tabindex="0" style="cursor:pointer">Unlock the other ${state.scenarios.length - FREE_SCENARIO_COUNT} ${gate.pill}</span>`;
      card.appendChild(note);
    }
  }
}

function chooseOption(optionId) {
  const s = scenarioById(state.currentId);
  if (!s || state.answers[s.id] !== undefined) return;
  state.answers[s.id] = optionId;
  save(STORE.answers, state.answers);
  renderScenario();
}

function goNext() {
  const pool = isPro() ? state.scenarios : state.scenarios.slice(0, FREE_SCENARIO_COUNT);
  const next = nextScenario(pool, state.answers, state.category, state.currentId);
  if (next && scenarioLocked(next.id)) { unlock("More arena scenarios"); return; }
  if (next) state.currentId = next.id;
  else if (!isPro()) { unlock("More arena scenarios"); return; }
  renderScenario();
  $("#scenario-card").scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------------- Profile ---------------- */
function radarSvg(profile) {
  const size = 520;
  const cx = size / 2;
  const cy = 262;
  const R = 170;
  const n = FAMILIES.length;
  const rings = [25, 50, 75, 100]
    .map((lvl) => {
      const pts = radarPoints(new Array(n).fill(lvl), cx, cy, R).map((p) => p.join(",")).join(" ");
      return `<polygon points="${pts}" fill="none" stroke="#e2e2ee" stroke-width="1"/>`;
    })
    .join("");
  const axes = radarPoints(new Array(n).fill(100), cx, cy, R);
  const spokes = axes.map((p) => `<line x1="${cx}" y1="${cy}" x2="${p[0]}" y2="${p[1]}" stroke="#e2e2ee" stroke-width="1"/>`).join("");
  const values = profile.families.map((f) => (f.resistance === null ? 0 : f.resistance));
  const pts = radarPoints(values, cx, cy, R);
  const poly = pts.map((p) => p.join(",")).join(" ");
  const dots = pts
    .map((p, i) => {
      const f = profile.families[i];
      return f.resistance === null
        ? `<circle cx="${axes[i][0] * 0 + cx + (axes[i][0] - cx) * 0.0}" cy="${cy}" r="0"/>`
        : `<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="#fff" stroke="#7c3aed" stroke-width="3"/>`;
    })
    .join("");
  const untested = profile.families
    .map((f, i) => (f.resistance === null ? `<circle cx="${axes[i][0]}" cy="${axes[i][1]}" r="5" fill="#fff" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="2 2"/>` : ""))
    .join("");
  const labels = axes
    .map((p, i) => {
      const f = profile.families[i];
      const dx = p[0] - cx;
      const dy = p[1] - cy;
      const lx = cx + dx * 1.2;
      const ly = cy + dy * 1.2;
      const anchor = Math.abs(dx) < 5 ? "middle" : dx > 0 ? "start" : "end";
      const val = f.resistance === null ? "not tested" : f.resistance + "% resisted";
      const yAdj = dy < -5 ? -6 : dy > 5 ? 12 : 4;
      return `<text x="${lx}" y="${ly + yAdj}" text-anchor="${anchor}" font-size="14" font-weight="700" fill="#1e1b4b">${esc(f.family)}</text>
        <text x="${lx}" y="${ly + yAdj + 16}" text-anchor="${anchor}" font-size="12" fill="${f.resistance === null ? "#94a3b8" : "#6d28d9"}">${val}</text>`;
    })
    .join("");
  const ringLabels = [50, 100]
    .map((lvl) => `<text x="${cx + 4}" y="${cy - (lvl / 100) * R + 12}" font-size="10" fill="#94a3b8">${lvl}%</text>`)
    .join("");
  return `<svg viewBox="-40 0 ${size + 80} ${size}" role="img" aria-label="Radar chart of resistance by bias family" xmlns="http://www.w3.org/2000/svg" font-family="-apple-system, Segoe UI, Roboto, Arial, sans-serif">
    ${rings}${spokes}${ringLabels}
    <polygon points="${poly}" fill="rgba(124,58,237,0.25)" stroke="#7c3aed" stroke-width="2.5" stroke-linejoin="round"/>
    ${dots}${untested}${labels}
  </svg>`;
}

function renderProfile() {
  const p = buildProfile(state.answers, state.scenarios, state.biases);
  $("#radar-wrap").innerHTML = radarSvg(p);

  const strongest = p.strongest
    ? `<p class="summary-line">Strongest: <b>${esc(p.strongest.family)}</b> · ${p.strongest.resistance}% resisted</p>`
    : "";
  const weakest =
    p.weakest && p.weakest !== p.strongest
      ? `<p class="summary-line">Watch out for: <b>${esc(p.weakest.family)}</b> · ${p.weakest.susceptibility}% susceptibility</p>`
      : "";
  $("#summary-card").innerHTML = `
    <div class="summary-kicker">Your Bias Profile</div>
    <div class="summary-level">${esc(p.level)}</div>
    <div class="summary-stats">
      <div><b>${p.completed}/${p.total}</b><span>Completed</span></div>
      <div><b>${p.accuracy}%</b><span>Resisted</span></div>
      <div><b>${p.families.filter((f) => f.attempts).length}/8</b><span>Families tested</span></div>
    </div>
    ${p.completed ? strongest + weakest : `<p class="summary-line">${esc(summaryText(p))}</p>`}
    <div class="summary-actions">
      <button type="button" class="solid" data-action="copy-summary">Copy summary</button>
      <button type="button" data-action="share-summary">Share</button>
      <button type="button" data-goto="arena">Play more rounds</button>
    </div>`;

  $("#family-bars").innerHTML = p.families
    .map((f) => {
      if (!f.attempts) {
        return `<div class="family-row"><span class="family-name">${esc(f.family)}</span><div class="bar-track untested"></div><span class="family-val"><small>—</small></span></div>`;
      }
      return `<div class="family-row"><span class="family-name">${esc(f.family)}</span>
        <div class="bar-track" title="${f.resisted} resisted, ${f.biased} nudged"><div class="bar-resist" style="width:${f.resistance}%"></div><div class="bar-suscept" style="width:${f.susceptibility}%"></div></div>
        <span class="family-val">${f.resistance}% <small>(${f.attempts})</small></span></div>`;
    })
    .join("");

  if (!p.history.length) {
    $("#history-list").innerHTML = `<div class="empty-state">No decisions yet. Head to the Decision Arena and make your first gut call.</div>`;
    return;
  }
  $("#history-list").innerHTML = p.history
    .map(
      (h) => `<div class="history-item">
        <span class="history-mark ${h.resisted ? "good" : "bad"}">${h.resisted ? "✓" : "!"}</span>
        <div><div class="history-title">${esc(h.title)}</div><div class="history-sub">${h.resisted ? "Resisted" : "Nudged by"} ${esc(h.biasName)} · ${esc(h.category)}</div></div>
        <span class="tag">${esc(h.family || "")}</span>
        <button type="button" class="btn-ghost-dark btn-sm" data-replay="${esc(h.scenarioId)}">Replay</button>
      </div>`
    )
    .join("");
}

async function copySummary() {
  const text = summaryText(buildProfile(state.answers, state.scenarios, state.biases));
  try {
    await navigator.clipboard.writeText(text);
    toast("Summary copied to clipboard");
  } catch {
    toast(text);
  }
}

async function shareSummary() {
  const text = summaryText(buildProfile(state.answers, state.scenarios, state.biases));
  if (navigator.share) {
    try {
      await navigator.share({ title: "My Bias Profile", text });
      return;
    } catch {
      /* cancelled */
    }
  }
  copySummary();
}

/* ---------------- Field Guide ---------------- */
function renderGuide() {
  const fams = ["ALL"].concat(FAMILIES);
  $("#family-chips").innerHTML = fams
    .map((f) => `<button type="button" class="chip${state.guideFamily === f ? " active" : ""}" data-family="${esc(f)}">${f === "ALL" ? "All families" : esc(f)}</button>`)
    .join("");
  const list = filterBiases(state.biases, state.guideQuery, state.guideFamily);
  $("#guide-summary").textContent = `Showing ${list.length} of ${state.biases.length} cognitive biases`;
  $("#guide-count-pill").textContent = state.biases.length;
  if (!list.length) {
    $("#guide-grid").innerHTML = `<div class="empty-state">No biases match that search.</div>`;
    return;
  }
  $("#guide-grid").innerHTML = list
    .map((b) => {
      const count = state.scenarios.filter((s) => s.biasId === b.id).length;
      if (guideLocked(b.id)) {
        return `<article class="card bias-card cf-locked-item" id="bias-${esc(b.id)}" data-cf-locked="1" data-cf-feature="The full bias field guide" role="button" tabindex="0">
        <div class="bias-head">
          <div><h3 class="bias-name">${esc(b.name)} ${gate.pill}</h3><p class="bias-tagline">${esc(b.tagline)}</p></div>
          <span class="tag">${esc(b.family)}</span>
        </div>
        <p class="bias-def muted">This field-guide entry is part of Pro. Unlock Pro to read the definition, real-world examples, quick tells and counter-questions.</p>
      </article>`;
      }
      return `<article class="card bias-card" id="bias-${esc(b.id)}">
        <div class="bias-head">
          <div><h3 class="bias-name">${esc(b.name)}</h3><p class="bias-tagline">${esc(b.tagline)}</p></div>
          <span class="tag">${esc(b.family)}</span>
        </div>
        <p class="bias-def">${esc(b.definition)}</p>
        <div class="bias-cols">
          <div class="bias-list"><h4>Real-world examples</h4><ul>${b.examples.map((e) => `<li>${esc(e)}</li>`).join("")}</ul></div>
          <div class="bias-list"><h4>Spot it fast</h4><ul>${b.spotIt.map((e) => `<li>${esc(e)}</li>`).join("")}</ul></div>
        </div>
        <div class="bias-list counter"><h4>Ask before deciding</h4><ul>${b.counterQuestions.map((e) => `<li>${esc(e)}</li>`).join("")}</ul></div>
        <div class="bias-foot"><span>${count ? count + " arena scenario" + (count > 1 ? "s" : "") : "Reference entry"}</span>
          ${count ? `<button type="button" class="btn-secondary btn-sm" data-practice="${esc(b.id)}">Practice this bias</button>` : ""}</div>
      </article>`;
    })
    .join("");
}

/* ---------------- Checklist ---------------- */
function currentMode() {
  return state.checklists.modes.find((m) => m.id === state.mode) || state.checklists.modes[0];
}

function gaugeSvg(score, tone) {
  const color = tone === "good" ? "#059669" : tone === "warn" ? "#d97706" : "#e11d48";
  const r = 70;
  const c = 2 * Math.PI * r;
  const off = c * (1 - score / 100);
  return `<svg viewBox="0 0 180 180" width="180" height="180" role="img" aria-label="Decision readiness ${score}%">
    <circle cx="90" cy="90" r="${r}" fill="none" stroke="#ececf6" stroke-width="14"/>
    <circle cx="90" cy="90" r="${r}" fill="none" stroke="${color}" stroke-width="14" stroke-linecap="round"
      stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}" transform="rotate(-90 90 90)"/>
    <text x="90" y="98" text-anchor="middle" font-size="34" font-weight="800" fill="#1e1b4b" font-family="-apple-system, Segoe UI, Roboto, Arial, sans-serif">${score}%</text>
    <text x="90" y="120" text-anchor="middle" font-size="12" fill="#64748b" font-family="-apple-system, Segoe UI, Roboto, Arial, sans-serif">readiness</text>
  </svg>`;
}

function renderChecklist() {
  $("#mode-switch").innerHTML = state.checklists.modes
    .map((m) => `<button type="button" data-mode="${esc(m.id)}" class="${m.id === state.mode ? "active" : ""}">${esc(m.label)}</button>`)
    .join("");
  const mode = currentMode();
  if (!mode) return;
  const checked = new Set(state.checks[mode.id] || []);
  $("#checklist-items").innerHTML = mode.items
    .map(
      (it) => `<label class="check-item${checked.has(it.id) ? " checked" : ""}">
        <input type="checkbox" data-check="${esc(it.id)}"${checked.has(it.id) ? " checked" : ""}>
        <span class="check-text">${esc(it.text)}<span class="check-guards">Guards against ${esc(it.guards)}</span></span>
        <span class="check-weight">${it.weight >= 2 ? "Key check" : ""}</span>
      </label>`
    )
    .join("");
  const r = scoreChecklist(mode, checked, state.checklists.thresholds);
  $("#readiness-card").innerHTML = `
    <h2 class="section-title">Decision readiness</h2>
    <p class="section-sub">${esc(mode.label)} · ${r.checkedCount} of ${r.totalCount} checks done</p>
    <div class="gauge-wrap">${gaugeSvg(r.score, r.tone)}</div>
    <div class="readiness-label ${esc(r.tone)}">${esc(r.label)}</div>
    ${r.remaining.length ? `<div class="readiness-remaining"><b>Still open:</b><ul>${r.remaining.map((it) => `<li>${esc(it.guards)}</li>`).join("")}</ul></div>` : `<div class="readiness-remaining">Every check is done. Decide with a clear head.</div>`}`;
  renderReminders();
}

function renderReminders() {
  const list = state.reminders;
  $("#reminder-list").innerHTML = list.length
    ? list.map((t, i) => `<li><span>${esc(t)}</span><button type="button" data-remove-reminder="${i}" aria-label="Remove reminder">✕</button></li>`).join("")
    : `<li class="reminder-empty" style="background:none;border:1px dashed var(--border-strong)">No reminders yet. Add a rule you want to keep in mind.</li>`;
}

/* ---------------- Events ---------------- */
function bindEvents() {
  document.addEventListener("click", (e) => {
    const lockedEl = e.target.closest && e.target.closest("[data-cf-locked]");
    if (lockedEl && !isPro()) {
      e.preventDefault();
      e.stopPropagation();
      unlock(lockedEl.getAttribute("data-cf-feature") || "This");
      return;
    }
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.scenario && scenarioLocked(t.dataset.scenario)) return unlock("More arena scenarios");
    if (t.classList.contains("nav-tab")) return showTab(t.dataset.tab);
    if (t.dataset.goto) return showTab(t.dataset.goto);
    if (t.dataset.category) {
      state.category = t.dataset.category;
      renderCategoryChips();
      const pool = state.scenarios.filter((s) => state.category === "ALL" || s.category === state.category);
      const cur = scenarioById(state.currentId);
      if (!cur || !pool.includes(cur)) {
        const open = pool.find((s) => state.answers[s.id] === undefined) || pool[0];
        if (open) state.currentId = open.id;
      }
      return renderScenario();
    }
    if (t.dataset.scenario) {
      state.currentId = t.dataset.scenario;
      return renderScenario();
    }
    if (t.dataset.option) return chooseOption(t.dataset.option);
    if (t.dataset.action === "next") return goNext();
    if (t.dataset.action === "replay") {
      delete state.answers[state.currentId];
      save(STORE.answers, state.answers);
      return renderScenario();
    }
    if (t.dataset.action === "guide") {
      if (guideLocked(t.dataset.bias)) return unlock("The full bias field guide");
      state.guideQuery = "";
      state.guideFamily = "ALL";
      $("#guide-search").value = "";
      showTab("guide");
      const el = document.getElementById("bias-" + t.dataset.bias);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (t.dataset.action === "copy-summary") return copySummary();
    if (t.dataset.action === "share-summary") return shareSummary();
    if (t.dataset.replay) {
      const s = scenarioById(t.dataset.replay);
      if (!s) return;
      delete state.answers[s.id];
      save(STORE.answers, state.answers);
      state.category = "ALL";
      state.currentId = s.id;
      renderCategoryChips();
      showTab("arena");
      return renderScenario();
    }
    if (t.dataset.family) {
      state.guideFamily = t.dataset.family;
      return renderGuide();
    }
    if (t.dataset.practice) {
      const s = state.scenarios.find((x) => x.biasId === t.dataset.practice);
      if (!s) return;
      if (scenarioLocked(s.id)) return unlock("More arena scenarios");
      delete state.answers[s.id];
      save(STORE.answers, state.answers);
      state.category = "ALL";
      state.currentId = s.id;
      renderCategoryChips();
      showTab("arena");
      return renderScenario();
    }
    if (t.dataset.mode) {
      state.mode = t.dataset.mode;
      return renderChecklist();
    }
    if (t.dataset.removeReminder !== undefined) {
      state.reminders.splice(Number(t.dataset.removeReminder), 1);
      save(STORE.reminders, state.reminders);
      return renderReminders();
    }
    if (t.id === "reset-profile-btn") {
      if (!Object.keys(state.answers).length) return toast("Profile is already empty");
      state.answers = {};
      save(STORE.answers, state.answers);
      renderScenario();
      renderProfile();
      return toast("Profile reset");
    }
    if (t.id === "clear-checks-btn") {
      state.checks[state.mode] = [];
      save(STORE.checks, state.checks);
      return renderChecklist();
    }
  });

  document.addEventListener("change", (e) => {
    const input = e.target;
    if (input.dataset && input.dataset.check) {
      const set = new Set(state.checks[state.mode] || []);
      if (input.checked) set.add(input.dataset.check);
      else set.delete(input.dataset.check);
      state.checks[state.mode] = Array.from(set);
      save(STORE.checks, state.checks);
      renderChecklist();
    }
  });

  $("#guide-search").addEventListener("input", (e) => {
    state.guideQuery = e.target.value;
    renderGuide();
  });

  $("#reminder-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("#reminder-input");
    const text = input.value.trim();
    if (!text) return;
    state.reminders.unshift(text);
    state.reminders = state.reminders.slice(0, 30);
    save(STORE.reminders, state.reminders);
    input.value = "";
    renderReminders();
    toast("Reminder saved");
  });
}

/** Demo/deep-link parameters used for sharing and screenshots: ?tab=&scenario=&category=&family=&q=&mode= */
function applyParams() {
  const p = new URLSearchParams(location.search);
  if (p.get("category")) state.category = p.get("category");
  if (p.get("scenario") && scenarioById(p.get("scenario"))) state.currentId = p.get("scenario");
  if (p.get("family")) state.guideFamily = p.get("family");
  if (p.get("q")) {
    state.guideQuery = p.get("q");
    $("#guide-search").value = state.guideQuery;
  }
  if (p.get("mode")) state.mode = p.get("mode");
  if (p.get("demo") === "sample") applySampleProgress();
  return p.get("tab");
}

/** Sample progress for shared demo links (?demo=sample); kept in memory only, never saved. */
function applySampleProgress() {
  const picks = ["a", "b", "a", "b", "b", "a", "c", "b", "a", "b", "b", "b", "a", "b", "b", "a", "b", "a", "b", "b"];
  const answers = {};
  state.scenarios.slice(0, picks.length).forEach((sc, i) => {
    if (sc.options.some((o) => o.id === picks[i])) answers[sc.id] = picks[i];
  });
  state.answers = answers;
  const buy = state.checklists.modes.find((m) => m.id === "buy");
  if (buy) state.checks = { ...state.checks, buy: buy.items.filter((_, i) => i !== 2 && i !== 5).map((it) => it.id) };
  if (!state.reminders.length) {
    state.reminders = [
      "Sleep on any purchase over $200",
      "Ask: would I buy this today at today's price?",
      "Convert monthly prices to yearly totals",
    ];
  }
}

function showTabFree(tab) {
  document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + tab));
}

function decorateTabs() {

  document.querySelectorAll(".nav-tab").forEach((b) => {
    if (gate) gate.markTab(b, !isPro() && (b.dataset.tab === "profile" || b.dataset.tab === "checklist"));
  });
}

async function init() {
  if (window.ClayFolksPro && window.ClayFolksProConfig) {
    const cfg = window.ClayFolksProConfig;
    pro = window.ClayFolksPro.init({
      app: cfg.slug, buyAppUrl: cfg.buyAppUrl, buyAllUrl: cfg.buyAllUrl,
      freeLabel: "Free · 6 of 24 scenarios",
      onChange: function () {
        decorateTabs();
        if (!state.scenarios.length) return;
        renderCategoryChips();
        renderScenario();
        renderGuide();
        const active = document.querySelector(".nav-tab.active");
        if (!isPro() && active && (active.dataset.tab === "profile" || active.dataset.tab === "checklist")) showTabFree("arena");
        else if (active && active.dataset.tab === "profile") renderProfile();
      }
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target.closest && e.target.closest('[data-cf-locked][role="button"]');
    if (el && !isPro()) { e.preventDefault(); unlock(el.getAttribute("data-cf-feature") || "This"); }
  });
  bindEvents();
  try {
    const data = await loadAll();
    Object.assign(state, data);
  } catch (err) {
    $("#scenario-card").innerHTML = `<div class="empty-state">Could not load scenarios. Please reload the page.</div>`;
    return;
  }
  // Drop stored answers that no longer match the data.
  for (const [sid, oid] of Object.entries(state.answers)) {
    const s = scenarioById(sid);
    if (!s || !s.options.some((o) => o.id === oid)) delete state.answers[sid];
  }
  const badge = $("#data-badge");
  badge.textContent = state.source === "api" ? "REST API · live" : "Offline data · bundled JSON";
  badge.classList.add(state.source === "api" ? "api" : "local");

  const tab = applyParams();
  if (!state.currentId) {
    const open = state.scenarios.find((s) => state.answers[s.id] === undefined) || state.scenarios[0];
    state.currentId = open ? open.id : null;
  }
  if (!state.checklists.modes.some((m) => m.id === state.mode)) state.mode = (state.checklists.modes[0] || {}).id;
  renderCategoryChips();
  renderScenario();
  renderGuide();
  decorateTabs();
  if (tab && ["arena", "profile", "guide", "checklist"].includes(tab)) {
    if (!isPro() && (tab === "profile" || tab === "checklist")) showTabFree("arena");
    else showTab(tab);
  }

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

init();

// ---------- v2 Rapid-Fire, Streak, Export & Theme ----------
let rapidMode = false;
let rapidTimer = null;
let rapidSec = 15;

function stopRapidTimer() {
  if (rapidTimer) { clearInterval(rapidTimer); rapidTimer = null; }
}

function startRapidTimer() {
  stopRapidTimer();
  const bar = document.getElementById("rapid-bar");
  const clock = document.getElementById("rapid-clock");
  const fill = document.getElementById("rapid-fill");
  if (!rapidMode || !bar) { if (bar) bar.hidden = true; return; }
  bar.hidden = false;
  rapidSec = 15;
  if (clock) clock.textContent = rapidSec + "s";
  if (fill) fill.style.width = "100%";
  rapidTimer = setInterval(() => {
    rapidSec = Math.max(0, rapidSec - 1);
    if (clock) clock.textContent = rapidSec + "s";
    if (fill) fill.style.width = ((rapidSec / 15) * 100).toFixed(1) + "%";
    if (rapidSec === 0) {
      stopRapidTimer();
      showToast("Time's up! Make your gut call now.");
    }
  }, 1000);
}

(function wireV2Enhancements() {
  try {
    const t = localStorage.getItem("ba.theme");
    if (t === "dark" || t === "light") document.documentElement.setAttribute("data-theme", t);
  } catch {}
  const themeBtn = document.getElementById("theme-toggle");
  if (themeBtn) themeBtn.addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme");
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("ba.theme", next); } catch {}
    showToast("Theme: " + next);
  });
  const rapidBtn = document.getElementById("rapid-toggle");
  if (rapidBtn) rapidBtn.addEventListener("click", () => {
    rapidMode = !rapidMode;
    rapidBtn.setAttribute("aria-pressed", String(rapidMode));
    rapidBtn.textContent = rapidMode ? "⚡ Rapid-Fire: On (15s)" : "⚡ Rapid-Fire: Off";
    if (rapidMode) { startRapidTimer(); showToast("Rapid-Fire Challenge active — 15s per round!"); }
    else { stopRapidTimer(); const b = document.getElementById("rapid-bar"); if (b) b.hidden = true; showToast("Rapid-Fire off"); }
  });
  document.addEventListener("click", (e) => {
    if (rapidMode && e.target.closest && (e.target.closest("[data-next]") || e.target.closest("[data-round]") || e.target.closest(".round-dot"))) {
      setTimeout(startRapidTimer, 50);
    }
    if (rapidMode && e.target.closest && e.target.closest("[data-option]")) {
      stopRapidTimer();
    }
  });
  const copyBtn = document.getElementById("copy-profile-btn");
  if (copyBtn) copyBtn.addEventListener("click", async () => {
    const p = buildProfile(state.answers, state.scenarios, state.biases);
    const st = computeStreakStats(state.answers, state.scenarios, state.biases);
    const txt = summaryText(p) + "\nStreak: " + st.currentStreak + " (Best: " + st.bestStreak + ") · Accuracy: " + st.accuracy + "%";
    try { await navigator.clipboard.writeText(txt); showToast("Copied Bias Profile summary!"); } catch { showToast("Profile summary ready"); }
  });
  const expBtn = document.getElementById("export-profile-btn");
  if (expBtn) expBtn.addEventListener("click", () => {
    const p = buildProfile(state.answers, state.scenarios, state.biases);
    const st = computeStreakStats(state.answers, state.scenarios, state.biases);
    const blob = new Blob([JSON.stringify({ profile: p, streak: st }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "bias-arena-profile.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Exported Bias Profile JSON");
  });
})();

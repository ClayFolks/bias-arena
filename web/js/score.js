// Shared scoring engine for Bias Arena (web, REST API, and React Native).

export const FAMILIES = [
  "Anchoring",
  "Sunk Cost",
  "Framing",
  "Base-Rate Neglect",
  "Survivorship",
  "Loss Aversion",
  "Availability",
  "Confirmation",
];

export const CATEGORIES = [
  "Money & Investing",
  "Shopping & Deals",
  "News & Stats",
  "Work & Career",
  "Everyday Choices",
];

export function biasIndex(biases) {
  const map = {};
  for (const b of biases || []) map[b.id] = b;
  return map;
}

export function familyOf(scenario, biases) {
  const idx = Array.isArray(biases) ? biasIndex(biases) : biases || {};
  const bias = idx[scenario.biasId];
  return bias ? bias.family : null;
}

/** Evaluate one scenario choice. answers map scenarioId -> optionId. */
export function evaluateChoice(scenario, optionId, biases) {
  const option = (scenario.options || []).find((o) => o.id === optionId);
  if (!option) return null;
  const idx = Array.isArray(biases) ? biasIndex(biases) : biases || {};
  const bias = idx[scenario.biasId] || null;
  return {
    scenarioId: scenario.id,
    optionId,
    biased: !!option.biased,
    resisted: !option.biased,
    biasId: scenario.biasId,
    biasName: bias ? bias.name : scenario.biasId,
    family: bias ? bias.family : null,
    reveal: scenario.reveal,
  };
}

/**
 * Build the personal bias profile from an answers map.
 * Returns per-family stats, overall accuracy, strongest/most-susceptible family.
 */
export function buildProfile(answers, scenarios, biases) {
  const idx = biasIndex(biases);
  const ans = answers || {};
  const families = {};
  for (const f of FAMILIES) {
    families[f] = { family: f, attempts: 0, resisted: 0, biased: 0, resistance: null, susceptibility: null };
  }
  let completed = 0;
  let resistedTotal = 0;
  const history = [];
  for (const s of scenarios || []) {
    const optionId = ans[s.id];
    if (optionId === undefined || optionId === null) continue;
    const result = evaluateChoice(s, optionId, idx);
    if (!result) continue;
    completed += 1;
    if (result.resisted) resistedTotal += 1;
    const fam = families[result.family];
    if (fam) {
      fam.attempts += 1;
      if (result.resisted) fam.resisted += 1;
      else fam.biased += 1;
    }
    history.push({ scenarioId: s.id, title: s.title, category: s.category, ...result });
  }
  for (const f of FAMILIES) {
    const fam = families[f];
    if (fam.attempts > 0) {
      fam.resistance = Math.round((fam.resisted / fam.attempts) * 100);
      fam.susceptibility = 100 - fam.resistance;
    }
  }
  const tested = FAMILIES.map((f) => families[f]).filter((f) => f.attempts > 0);
  const sorted = tested.slice().sort((a, b) => b.resistance - a.resistance || b.attempts - a.attempts);
  const accuracy = completed ? Math.round((resistedTotal / completed) * 100) : 0;
  return {
    completed,
    total: (scenarios || []).length,
    resisted: resistedTotal,
    biased: completed - resistedTotal,
    accuracy,
    level: profileLevel(completed, accuracy),
    families: FAMILIES.map((f) => families[f]),
    strongest: sorted.length ? sorted[0] : null,
    weakest: sorted.length ? sorted[sorted.length - 1] : null,
    history,
  };
}

export function profileLevel(completed, accuracy) {
  if (!completed) return "Not started";
  if (completed < 4) return "Warming up";
  if (accuracy >= 85) return "Bias Spotter";
  if (accuracy >= 65) return "Clear Thinker";
  if (accuracy >= 45) return "Getting Sharper";
  return "Easily Nudged";
}

export function summaryText(profile) {
  if (!profile.completed) return "Play a few rounds in the Decision Arena to build your Bias Profile.";
  const parts = [
    "My Bias Arena profile: resisted the nudge in " +
      profile.resisted + " of " + profile.completed + " decisions (" + profile.accuracy + "%), level: " + profile.level + ".",
  ];
  if (profile.strongest) parts.push("Strongest: " + profile.strongest.family + " (" + profile.strongest.resistance + "% resisted).");
  if (profile.weakest && profile.weakest !== profile.strongest)
    parts.push("Watch out for: " + profile.weakest.family + " (" + profile.weakest.susceptibility + "% susceptibility).");
  return parts.join(" ");
}

/** Score a checklist mode given a set/array/object of checked item ids. */
export function scoreChecklist(mode, checked, thresholds) {
  const set = checked instanceof Set ? checked : new Set(Array.isArray(checked) ? checked : Object.keys(checked || {}).filter((k) => checked[k]));
  const items = (mode && mode.items) || [];
  const totalWeight = items.reduce((sum, it) => sum + (it.weight || 1), 0);
  const doneWeight = items.filter((it) => set.has(it.id)).reduce((sum, it) => sum + (it.weight || 1), 0);
  const score = totalWeight ? Math.round((doneWeight / totalWeight) * 100) : 0;
  const checkedCount = items.filter((it) => set.has(it.id)).length;
  const th = (thresholds || []).slice().sort((a, b) => b.min - a.min);
  const verdict = th.find((t) => score >= t.min) || { label: "", tone: "warn" };
  return {
    score,
    checkedCount,
    totalCount: items.length,
    remaining: items.filter((it) => !set.has(it.id)),
    label: verdict.label,
    tone: verdict.tone,
  };
}

/** Search + filter biases by query and family. */
export function filterBiases(biases, query, family) {
  const q = String(query || "").trim().toLowerCase();
  return (biases || []).filter((b) => {
    if (family && family !== "ALL" && b.family !== family) return false;
    if (!q) return true;
    const hay = [b.name, b.family, b.tagline, b.definition]
      .concat(b.examples || [], b.spotIt || [], b.counterQuestions || [])
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

/** Pick the next unanswered scenario, optionally within a category; falls back to any. */
export function nextScenario(scenarios, answers, category, currentId) {
  const ans = answers || {};
  const pool = (scenarios || []).filter((s) => !category || category === "ALL" || s.category === category);
  const open = pool.filter((s) => ans[s.id] === undefined && s.id !== currentId);
  if (open.length) return open[0];
  const others = pool.filter((s) => s.id !== currentId);
  if (others.length) {
    const i = Math.max(0, others.findIndex((s) => s.id === currentId));
    return others[(i + 1) % others.length] || others[0];
  }
  return pool[0] || null;
}

/** Radar chart geometry: returns polygon points for values (0..100) on N axes. */
export function radarPoints(values, cx, cy, radius) {
  const n = values.length;
  return values.map((v, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const r = (Math.max(0, Math.min(100, v || 0)) / 100) * radius;
    return [Math.round((cx + r * Math.cos(angle)) * 100) / 100, Math.round((cy + r * Math.sin(angle)) * 100) / 100];
  });
}

export function computeStreakStats(answers, scenarios, biases) {
  let current = 0;
  let best = 0;
  let resisted = 0;
  let answered = 0;
  for (const s of scenarios || []) {
    const optId = answers && answers[s.id];
    if (!optId) continue;
    const ev = evaluateChoice(s, optId, biases);
    if (!ev) continue;
    answered++;
    if (ev.resisted) {
      resisted++;
      current++;
      if (current > best) best = current;
    } else {
      current = 0;
    }
  }
  const accuracy = answered ? Math.round((resisted / answered) * 100) : 0;
  return { answered, resisted, currentStreak: current, bestStreak: best, accuracy };
}

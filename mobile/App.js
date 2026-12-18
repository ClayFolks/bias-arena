// Made by Farbod Yekta.
import React, { useEffect, useMemo, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";

import scenariosData from "./data/scenarios.json";
import biasesData from "./data/biases.json";
import checklistsData from "./data/checklists.json";
import {
  CATEGORIES,
  FAMILIES,
  buildProfile,
  evaluateChoice,
  filterBiases,
  nextScenario,
  scoreChecklist,
  summaryText,
} from "./src/score";
import { loadJSON, saveJSON } from "./src/storage";

const TABS = [
  { id: "arena", label: "Arena" },
  { id: "profile", label: "Profile" },
  { id: "guide", label: "Guide" },
  { id: "checklist", label: "Checklist" },
];

const KEYS = {
  answers: "bias-arena:answers",
  checks: "bias-arena:checks",
  reminders: "bias-arena:reminders",
};

// Optional REST API base (e.g. "http://localhost:3000"). Empty = use bundled JSON.
const API_BASE = "";

const C = {
  ink: "#1e1b4b",
  muted: "#64748b",
  body: "#334155",
  border: "#e4e4f0",
  accent: "#7c3aed",
  accentSoft: "#ede9fe",
  green: "#059669",
  greenSoft: "#d1fae5",
  red: "#e11d48",
  redSoft: "#ffe4e6",
  amberSoft: "#fffbeb",
};

function Chip({ label, active, onPress }) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function App() {
  const [tab, setTab] = useState("arena");
  const [scenarios, setScenarios] = useState(scenariosData);
  const [biases, setBiases] = useState(biasesData);
  const [checklists, setChecklists] = useState(checklistsData);
  const [source, setSource] = useState("Bundled JSON");
  const [answers, setAnswers] = useState(() => loadJSON(KEYS.answers, {}));
  const [checks, setChecks] = useState(() => loadJSON(KEYS.checks, {}));
  const [reminders, setReminders] = useState(() => loadJSON(KEYS.reminders, []));
  const [category, setCategory] = useState("ALL");
  const [currentId, setCurrentId] = useState(scenariosData[0] ? scenariosData[0].id : null);
  const [guideQuery, setGuideQuery] = useState("");
  const [guideFamily, setGuideFamily] = useState("ALL");
  const [mode, setMode] = useState("buy");
  const [reminderText, setReminderText] = useState("");

  useEffect(() => {
    if (!API_BASE) return;
    let active = true;
    Promise.all([
      fetch(API_BASE + "/api/scenarios?reveal=1").then((r) => r.json()),
      fetch(API_BASE + "/api/biases").then((r) => r.json()),
      fetch(API_BASE + "/api/checklists").then((r) => r.json()),
    ])
      .then(([s, b, c]) => {
        if (!active) return;
        setScenarios(s.scenarios);
        setBiases(b.biases);
        setChecklists(c);
        setSource("REST API");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const biasById = useMemo(() => {
    const m = {};
    biases.forEach((b) => (m[b.id] = b));
    return m;
  }, [biases]);

  const scenario = scenarios.find((s) => s.id === currentId) || scenarios[0];
  const profile = useMemo(() => buildProfile(answers, scenarios, biases), [answers, scenarios, biases]);

  function updateAnswers(next) {
    setAnswers(next);
    saveJSON(KEYS.answers, next);
  }

  function choose(optionId) {
    if (!scenario || answers[scenario.id] !== undefined) return;
    updateAnswers({ ...answers, [scenario.id]: optionId });
  }

  function replay(id) {
    const next = { ...answers };
    delete next[id];
    updateAnswers(next);
    setCurrentId(id);
    setCategory("ALL");
    setTab("arena");
  }

  function goNext() {
    const n = nextScenario(scenarios, answers, category, scenario ? scenario.id : null);
    if (n) setCurrentId(n.id);
  }

  function selectCategory(cat) {
    setCategory(cat);
    const pool = scenarios.filter((s) => cat === "ALL" || s.category === cat);
    if (!scenario || !pool.includes(scenario)) {
      const open = pool.find((s) => answers[s.id] === undefined) || pool[0];
      if (open) setCurrentId(open.id);
    }
  }

  function toggleCheck(itemId) {
    const set = new Set(checks[mode] || []);
    if (set.has(itemId)) set.delete(itemId);
    else set.add(itemId);
    const next = { ...checks, [mode]: Array.from(set) };
    setChecks(next);
    saveJSON(KEYS.checks, next);
  }

  function addReminder() {
    const t = reminderText.trim();
    if (!t) return;
    const next = [t].concat(reminders).slice(0, 30);
    setReminders(next);
    saveJSON(KEYS.reminders, next);
    setReminderText("");
  }

  function removeReminder(i) {
    const next = reminders.filter((_, idx) => idx !== i);
    setReminders(next);
    saveJSON(KEYS.reminders, next);
  }

  /* ---------- Arena ---------- */
  function renderArena() {
    if (!scenario) return null;
    const chosen = answers[scenario.id];
    const answered = chosen !== undefined;
    const result = answered ? evaluateChoice(scenario, chosen, biases) : null;
    const bias = biasById[scenario.biasId];
    const idx = scenarios.indexOf(scenario) + 1;
    return (
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Chip label={"All · " + scenarios.length} active={category === "ALL"} onPress={() => selectCategory("ALL")} />
          {CATEGORIES.map((c) => (
            <Chip key={c} label={c} active={category === c} onPress={() => selectCategory(c)} />
          ))}
        </ScrollView>

        <View style={styles.progressRow}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: (profile.total ? (profile.completed / profile.total) * 100 : 0) + "%" }]} />
          </View>
          <Text style={styles.progressLabel}>
            {profile.completed} of {profile.total} · {profile.resisted} resisted
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.metaRow}>
            <Text style={styles.tag}>{scenario.category}</Text>
            <Text style={styles.tagMuted}>
              Scenario {idx} of {scenarios.length}
            </Text>
          </View>
          <Text style={styles.scenarioTitle}>{scenario.title}</Text>
          <Text style={styles.prompt}>{scenario.prompt}</Text>
          <Text style={styles.gutLabel}>{answered ? "YOUR GUT CALL" : "WHAT'S YOUR GUT CALL?"}</Text>
          {scenario.options.map((o, i) => {
            const isChosen = answered && o.id === chosen;
            const good = answered && !o.biased;
            return (
              <TouchableOpacity
                key={o.id}
                disabled={answered}
                onPress={() => choose(o.id)}
                style={[
                  styles.option,
                  isChosen && (o.biased ? styles.optionBad : styles.optionGood),
                  !isChosen && good && styles.optionGoodOutline,
                  answered && !isChosen && o.biased && styles.optionDim,
                ]}
              >
                <View style={[styles.letter, isChosen && (o.biased ? styles.letterBad : styles.letterGood)]}>
                  <Text style={[styles.letterText, isChosen && styles.letterTextChosen]}>{"ABCDE"[i]}</Text>
                </View>
                <Text style={styles.optionText}>{o.label}</Text>
                {answered && (isChosen || good) ? (
                  <Text style={[styles.optionNote, o.biased ? styles.noteBad : styles.noteGood]}>
                    {isChosen ? (o.biased ? "Nudged" : "Resisted") : "Resists"}
                  </Text>
                ) : null}
              </TouchableOpacity>
            );
          })}

          {answered && result ? (
            <View style={styles.reveal}>
              <View style={[styles.banner, result.resisted ? styles.bannerGood : styles.bannerBad]}>
                <Text style={styles.bannerKicker}>{result.resisted ? "YOU RESISTED THE NUDGE" : "THIS CHOICE WAS NUDGED BY"}</Text>
                <Text style={styles.bannerTitle}>{bias ? bias.name : scenario.biasId}</Text>
              </View>
              <Text style={styles.blockTitle}>WHY OUR BRAINS FALL FOR IT</Text>
              <Text style={styles.blockText}>{scenario.reveal.why}</Text>
              <Text style={styles.blockTitle}>THE LOGIC BEHIND THE TRAP</Text>
              <Text style={styles.blockText}>{scenario.reveal.logic}</Text>
              <View style={styles.ruleBox}>
                <Text style={styles.ruleTitle}>💡 DEBIASING RULE</Text>
                <Text style={styles.ruleText}>{scenario.reveal.rule}</Text>
              </View>
              <View style={styles.actionRow}>
                <TouchableOpacity style={styles.btnPrimary} onPress={goNext}>
                  <Text style={styles.btnPrimaryText}>Next scenario →</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.btnGhost} onPress={() => replay(scenario.id)}>
                  <Text style={styles.btnGhostText}>Try again</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Your rounds</Text>
          <View style={styles.roundGrid}>
            {scenarios.map((s, i) => {
              const a = answers[s.id];
              const r = a !== undefined ? evaluateChoice(s, a, biases) : null;
              return (
                <TouchableOpacity
                  key={s.id}
                  onPress={() => setCurrentId(s.id)}
                  style={[
                    styles.round,
                    r && (r.resisted ? styles.roundGood : styles.roundBad),
                    s.id === scenario.id && styles.roundCurrent,
                  ]}
                >
                  <Text style={styles.roundText}>{i + 1}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    );
  }

  /* ---------- Profile ---------- */
  function renderProfile() {
    const p = profile;
    return (
      <View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryKicker}>YOUR BIAS PROFILE</Text>
          <Text style={styles.summaryLevel}>{p.level}</Text>
          <View style={styles.summaryStats}>
            <View style={styles.summaryStat}>
              <Text style={styles.summaryStatVal}>{p.completed}/{p.total}</Text>
              <Text style={styles.summaryStatLabel}>Completed</Text>
            </View>
            <View style={styles.summaryStat}>
              <Text style={styles.summaryStatVal}>{p.accuracy}%</Text>
              <Text style={styles.summaryStatLabel}>Resisted</Text>
            </View>
            <View style={styles.summaryStat}>
              <Text style={styles.summaryStatVal}>{p.families.filter((f) => f.attempts).length}/8</Text>
              <Text style={styles.summaryStatLabel}>Families</Text>
            </View>
          </View>
          {p.strongest ? (
            <Text style={styles.summaryLine}>Strongest: {p.strongest.family} · {p.strongest.resistance}% resisted</Text>
          ) : null}
          {p.weakest && p.weakest !== p.strongest ? (
            <Text style={styles.summaryLine}>Watch out for: {p.weakest.family} · {p.weakest.susceptibility}% susceptibility</Text>
          ) : null}
          <Text style={styles.summaryShare}>{summaryText(p)}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Resistance by bias family</Text>
          <Text style={styles.cardSub}>Purple = resisted · Pink = nudged · Striped = not yet tested</Text>
          {p.families.map((f) => (
            <View key={f.family} style={styles.familyRow}>
              <Text style={styles.familyName}>{f.family}</Text>
              <View style={[styles.barTrack, !f.attempts && styles.barUntested]}>
                {f.attempts ? <View style={[styles.barResist, { width: f.resistance + "%" }]} /> : null}
                {f.attempts ? <View style={[styles.barSuscept, { width: f.susceptibility + "%" }]} /> : null}
              </View>
              <Text style={styles.familyVal}>{f.attempts ? f.resistance + "%" : "—"}</Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Decision history</Text>
            <TouchableOpacity onPress={() => updateAnswers({})}>
              <Text style={styles.resetText}>Reset</Text>
            </TouchableOpacity>
          </View>
          {p.history.length === 0 ? <Text style={styles.cardSub}>No decisions yet. Play a round in the Arena.</Text> : null}
          {p.history.map((h) => (
            <View key={h.scenarioId} style={styles.historyItem}>
              <View style={[styles.historyMark, { backgroundColor: h.resisted ? C.green : C.red }]}>
                <Text style={styles.historyMarkText}>{h.resisted ? "✓" : "!"}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.historyTitle}>{h.title}</Text>
                <Text style={styles.cardSub}>
                  {h.resisted ? "Resisted" : "Nudged by"} {h.biasName}
                </Text>
              </View>
              <TouchableOpacity style={styles.btnGhostSm} onPress={() => replay(h.scenarioId)}>
                <Text style={styles.btnGhostText}>Replay</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      </View>
    );
  }

  /* ---------- Guide ---------- */
  function renderGuide() {
    const list = filterBiases(biases, guideQuery, guideFamily);
    return (
      <View>
        <TextInput
          style={styles.input}
          placeholder="Search biases, examples, or cues…"
          value={guideQuery}
          onChangeText={setGuideQuery}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Chip label="All families" active={guideFamily === "ALL"} onPress={() => setGuideFamily("ALL")} />
          {FAMILIES.map((f) => (
            <Chip key={f} label={f} active={guideFamily === f} onPress={() => setGuideFamily(f)} />
          ))}
        </ScrollView>
        <Text style={styles.cardSub}>
          Showing {list.length} of {biases.length} cognitive biases
        </Text>
        {list.map((b) => {
          const practice = scenarios.find((s) => s.biasId === b.id);
          return (
            <View key={b.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.biasName}>{b.name}</Text>
                <Text style={styles.tag}>{b.family}</Text>
              </View>
              <Text style={styles.biasTagline}>{b.tagline}</Text>
              <Text style={styles.blockText}>{b.definition}</Text>
              <Text style={styles.blockTitle}>REAL-WORLD EXAMPLES</Text>
              {b.examples.map((e, i) => (
                <Text key={i} style={styles.bullet}>• {e}</Text>
              ))}
              <Text style={styles.blockTitle}>SPOT IT FAST</Text>
              {b.spotIt.map((e, i) => (
                <Text key={i} style={styles.bullet}>• {e}</Text>
              ))}
              <View style={styles.ruleBox}>
                <Text style={styles.ruleTitle}>ASK BEFORE DECIDING</Text>
                {b.counterQuestions.map((e, i) => (
                  <Text key={i} style={styles.counterText}>• {e}</Text>
                ))}
              </View>
              {practice ? (
                <TouchableOpacity style={[styles.btnSecondary, { marginTop: 12 }]} onPress={() => replay(practice.id)}>
                  <Text style={styles.btnSecondaryText}>Practice this bias</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          );
        })}
      </View>
    );
  }

  /* ---------- Checklist ---------- */
  function renderChecklist() {
    const m = checklists.modes.find((x) => x.id === mode) || checklists.modes[0];
    if (!m) return null;
    const checked = new Set(checks[m.id] || []);
    const r = scoreChecklist(m, checked, checklists.thresholds);
    const toneColor = r.tone === "good" ? C.green : r.tone === "warn" ? "#d97706" : C.red;
    return (
      <View>
        <View style={styles.segmented}>
          {checklists.modes.map((x) => (
            <TouchableOpacity key={x.id} style={[styles.segment, x.id === m.id && styles.segmentActive]} onPress={() => setMode(x.id)}>
              <Text style={[styles.segmentText, x.id === m.id && styles.segmentTextActive]}>{x.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={[styles.card, { alignItems: "center" }]}>
          <Text style={styles.cardTitle}>Decision readiness</Text>
          <Text style={[styles.readinessScore, { color: toneColor }]}>{r.score}%</Text>
          <View style={[styles.progressTrack, { alignSelf: "stretch", flexDirection: "row" }]}>
            <View style={[styles.progressFill, { width: r.score + "%", backgroundColor: toneColor }]} />
          </View>
          <Text style={[styles.readinessLabel, { color: toneColor }]}>{r.label}</Text>
          <Text style={styles.cardSub}>{r.checkedCount} of {r.totalCount} checks done</Text>
        </View>

        <View style={styles.card}>
          {m.items.map((it) => {
            const on = checked.has(it.id);
            return (
              <TouchableOpacity key={it.id} style={[styles.checkItem, on && styles.checkItemOn]} onPress={() => toggleCheck(it.id)}>
                <View style={[styles.checkbox, on && styles.checkboxOn]}>
                  {on ? <Text style={styles.checkboxMark}>✓</Text> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.checkText}>{it.text}</Text>
                  <Text style={styles.cardSub}>Guards against {it.guards}{it.weight >= 2 ? " · Key check" : ""}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            onPress={() => {
              const next = { ...checks, [m.id]: [] };
              setChecks(next);
              saveJSON(KEYS.checks, next);
            }}
          >
            <Text style={[styles.resetText, { color: C.muted, marginTop: 6 }]}>Uncheck all</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>My reminders</Text>
          <Text style={styles.cardSub}>Personal rules to remember before deciding.</Text>
          <View style={styles.reminderForm}>
            <TextInput
              style={[styles.input, { flex: 1, marginBottom: 0 }]}
              placeholder="Add a reminder…"
              value={reminderText}
              onChangeText={setReminderText}
              onSubmitEditing={addReminder}
              maxLength={120}
            />
            <TouchableOpacity style={styles.btnPrimary} onPress={addReminder}>
              <Text style={styles.btnPrimaryText}>Add</Text>
            </TouchableOpacity>
          </View>
          {reminders.length === 0 ? <Text style={styles.cardSub}>No reminders yet.</Text> : null}
          {reminders.map((t, i) => (
            <View key={i} style={styles.reminderItem}>
              <Text style={styles.reminderText}>{t}</Text>
              <TouchableOpacity onPress={() => removeReminder(i)}>
                <Text style={styles.reminderRemove}>✕</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Bias Arena</Text>
          <Text style={styles.subtitle}>Make the gut call. Then see which bias nudged you.</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{source}</Text>
        </View>
      </View>
      <View style={styles.tabs}>
        {TABS.map((t) => (
          <TouchableOpacity key={t.id} style={[styles.tab, tab === t.id && styles.tabActive]} onPress={() => setTab(t.id)}>
            <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyPad}>
        {tab === "arena" && renderArena()}
        {tab === "profile" && renderProfile()}
        {tab === "guide" && renderGuide()}
        {tab === "checklist" && renderChecklist()}
        <Text style={styles.footer}>Bias Arena · ClayFolks · MIT License</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.ink },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10 },
  title: { color: "#fff", fontSize: 22, fontWeight: "800" },
  subtitle: { color: "#c4b5fd", fontSize: 12, marginTop: 2 },
  badge: { backgroundColor: "#312e81", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: "#4338ca" },
  badgeText: { color: "#ddd6fe", fontSize: 11, fontWeight: "600" },
  tabs: { flexDirection: "row", paddingHorizontal: 8 },
  tab: { flex: 1, alignItems: "center", paddingVertical: 10, borderBottomWidth: 3, borderBottomColor: "transparent" },
  tabActive: { borderBottomColor: "#a78bfa" },
  tabText: { color: "#c7d2fe", fontWeight: "600", fontSize: 13 },
  tabTextActive: { color: "#fff" },
  body: { flex: 1, backgroundColor: "#f5f5fb" },
  bodyPad: { padding: 14, paddingBottom: 32 },
  card: { backgroundColor: "#fff", borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 16, marginBottom: 14 },
  cardTitle: { fontSize: 16, fontWeight: "700", color: C.ink, marginBottom: 4 },
  cardSub: { fontSize: 12, color: C.muted, marginBottom: 6 },
  chipRow: { gap: 8, paddingBottom: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: "#fff", borderWidth: 1, borderColor: C.border, marginRight: 8 },
  chipActive: { backgroundColor: C.accent, borderColor: C.accent },
  chipText: { fontSize: 12, fontWeight: "600", color: "#475569" },
  chipTextActive: { color: "#fff" },
  progressRow: { flexDirection: "row", alignItems: "center", marginBottom: 12, gap: 10 },
  progressTrack: { flex: 1, height: 8, borderRadius: 999, backgroundColor: "#ececf6", overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: C.accent },
  progressLabel: { fontSize: 12, color: "#475569", fontWeight: "600" },
  metaRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  tag: { backgroundColor: C.accentSoft, color: "#5b21b6", fontSize: 11, fontWeight: "700", paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, overflow: "hidden" },
  tagMuted: { backgroundColor: "#f1f5f9", color: C.muted, fontSize: 11, fontWeight: "700", paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, overflow: "hidden", marginLeft: 6 },
  scenarioTitle: { fontSize: 22, fontWeight: "800", color: C.ink, marginBottom: 6 },
  prompt: { fontSize: 15, color: C.body, lineHeight: 22, marginBottom: 14 },
  gutLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 1, color: C.muted, marginBottom: 8 },
  option: { flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderColor: C.border, backgroundColor: "#f8f8fd", borderRadius: 12, padding: 12, marginBottom: 8 },
  optionGood: { borderColor: "#6ee7b7", backgroundColor: C.greenSoft },
  optionBad: { borderColor: "#fda4af", backgroundColor: C.redSoft },
  optionGoodOutline: { borderColor: "#a7f3d0" },
  optionDim: { opacity: 0.6 },
  letter: { width: 28, height: 28, borderRadius: 8, backgroundColor: "#fff", borderWidth: 1, borderColor: "#c7c7dc", alignItems: "center", justifyContent: "center", marginRight: 10 },
  letterGood: { backgroundColor: C.green, borderColor: C.green },
  letterBad: { backgroundColor: C.red, borderColor: C.red },
  letterText: { fontWeight: "700", color: "#475569", fontSize: 12 },
  letterTextChosen: { color: "#fff" },
  optionText: { flex: 1, fontSize: 14, color: C.ink },
  optionNote: { fontSize: 11, fontWeight: "700", marginLeft: 6 },
  noteGood: { color: C.green },
  noteBad: { color: C.red },
  reveal: { marginTop: 10, borderTopWidth: 1, borderTopColor: "#c7c7dc", paddingTop: 14 },
  banner: { borderRadius: 12, padding: 12, marginBottom: 10, borderWidth: 1 },
  bannerGood: { backgroundColor: C.greenSoft, borderColor: "#a7f3d0" },
  bannerBad: { backgroundColor: C.redSoft, borderColor: "#fecdd3" },
  bannerKicker: { fontSize: 10, fontWeight: "700", letterSpacing: 1, color: C.muted },
  bannerTitle: { fontSize: 18, fontWeight: "800", color: C.ink },
  blockTitle: { fontSize: 11, fontWeight: "700", letterSpacing: 1, color: "#5b21b6", marginTop: 10, marginBottom: 3 },
  blockText: { fontSize: 14, color: C.body, lineHeight: 20 },
  ruleBox: { backgroundColor: C.amberSoft, borderWidth: 1, borderColor: "#fde68a", borderRadius: 10, padding: 12, marginTop: 12 },
  ruleTitle: { fontSize: 11, fontWeight: "700", letterSpacing: 1, color: "#92400e", marginBottom: 3 },
  ruleText: { fontSize: 14, fontWeight: "600", color: "#78350f" },
  counterText: { fontSize: 13, color: "#78350f", lineHeight: 19 },
  actionRow: { flexDirection: "row", gap: 8, marginTop: 14 },
  btnPrimary: { backgroundColor: C.accent, borderRadius: 9, paddingHorizontal: 14, paddingVertical: 10, marginRight: 8 },
  btnPrimaryText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  btnGhost: { borderWidth: 1, borderColor: "#c7c7dc", borderRadius: 9, paddingHorizontal: 14, paddingVertical: 10 },
  btnGhostSm: { borderWidth: 1, borderColor: "#c7c7dc", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  btnGhostText: { color: "#475569", fontWeight: "600", fontSize: 13 },
  btnSecondary: { backgroundColor: C.accentSoft, borderRadius: 9, paddingVertical: 9, alignItems: "center" },
  btnSecondaryText: { color: "#5b21b6", fontWeight: "700", fontSize: 13 },
  roundGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  round: { width: 40, height: 40, borderRadius: 8, borderWidth: 1, borderColor: "#c7c7dc", alignItems: "center", justifyContent: "center", marginRight: 6, marginBottom: 6, backgroundColor: "#fff" },
  roundGood: { backgroundColor: C.greenSoft, borderColor: "#6ee7b7" },
  roundBad: { backgroundColor: C.redSoft, borderColor: "#fda4af" },
  roundCurrent: { borderColor: C.accent, borderWidth: 2 },
  roundText: { fontWeight: "700", color: "#475569", fontSize: 12 },
  summaryCard: { backgroundColor: "#312e81", borderRadius: 14, padding: 18, marginBottom: 14 },
  summaryKicker: { color: "#c4b5fd", fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  summaryLevel: { color: "#fff", fontSize: 26, fontWeight: "800", marginVertical: 4 },
  summaryStats: { flexDirection: "row", gap: 8, marginVertical: 8 },
  summaryStat: { flex: 1, backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 10, padding: 8, alignItems: "center", marginRight: 6 },
  summaryStatVal: { color: "#fff", fontSize: 18, fontWeight: "800" },
  summaryStatLabel: { color: "#ddd6fe", fontSize: 11 },
  summaryLine: { color: "#ede9fe", fontSize: 13, marginTop: 3 },
  summaryShare: { color: "#c4b5fd", fontSize: 12, marginTop: 10, lineHeight: 17 },
  familyRow: { flexDirection: "row", alignItems: "center", marginTop: 9 },
  familyName: { width: 118, fontSize: 12, fontWeight: "600", color: C.ink },
  barTrack: { flex: 1, height: 11, borderRadius: 999, backgroundColor: "#ececf6", overflow: "hidden", flexDirection: "row" },
  barUntested: { backgroundColor: "#e6e6f1" },
  barResist: { backgroundColor: C.accent, height: "100%" },
  barSuscept: { backgroundColor: "#fb7185", height: "100%" },
  familyVal: { width: 42, textAlign: "right", fontSize: 12, fontWeight: "700", color: "#475569" },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  resetText: { color: C.red, fontWeight: "600", fontSize: 13 },
  historyItem: { flexDirection: "row", alignItems: "center", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#f1f1f8" },
  historyMark: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", marginRight: 10 },
  historyMarkText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  historyTitle: { fontWeight: "700", color: C.ink, fontSize: 14 },
  input: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#c7c7dc", borderRadius: 9, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, marginBottom: 10, color: C.ink },
  biasName: { fontSize: 18, fontWeight: "800", color: C.ink },
  biasTagline: { fontSize: 13, fontWeight: "600", color: "#5b21b6", marginTop: 2, marginBottom: 6 },
  bullet: { fontSize: 13, color: C.body, lineHeight: 19, marginBottom: 2 },
  segmented: { flexDirection: "row", backgroundColor: "#eeeef8", borderRadius: 10, padding: 3, marginBottom: 14 },
  segment: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 8 },
  segmentActive: { backgroundColor: "#fff" },
  segmentText: { fontSize: 12, fontWeight: "600", color: "#475569" },
  segmentTextActive: { color: "#5b21b6" },
  readinessScore: { fontSize: 40, fontWeight: "800", marginVertical: 4 },
  readinessLabel: { fontSize: 15, fontWeight: "700", marginTop: 8 },
  checkItem: { flexDirection: "row", alignItems: "flex-start", borderWidth: 1, borderColor: C.border, backgroundColor: "#f8f8fd", borderRadius: 11, padding: 12, marginBottom: 8 },
  checkItemOn: { backgroundColor: C.greenSoft, borderColor: "#a7f3d0" },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: "#c7c7dc", backgroundColor: "#fff", alignItems: "center", justifyContent: "center", marginRight: 10 },
  checkboxOn: { backgroundColor: C.green, borderColor: C.green },
  checkboxMark: { color: "#fff", fontWeight: "800", fontSize: 13 },
  checkText: { fontSize: 14, color: C.ink },
  reminderForm: { flexDirection: "row", alignItems: "center", marginVertical: 10 },
  reminderItem: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: C.accentSoft, borderWidth: 1, borderColor: "#ddd6fe", borderRadius: 9, padding: 10, marginBottom: 6 },
  reminderText: { flex: 1, color: "#3b0764", fontSize: 13 },
  reminderRemove: { color: C.accent, fontSize: 14, marginLeft: 8 },
  footer: { textAlign: "center", color: C.muted, fontSize: 12, marginTop: 6 },
});

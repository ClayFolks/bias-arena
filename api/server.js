// Made by Farbod Yekta.
/**
 * Bias Arena REST API.
 * Serves scenarios, the bias field guide, debiasing checklists, and answer evaluation.
 * Also hosts the static /web PWA when run via "npm start".
 */
import express from "express";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  FAMILIES,
  CATEGORIES,
  buildProfile,
  evaluateChoice,
  filterBiases,
  scoreChecklist,
} from "../web/js/score.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

export function loadData(dir) {
  const base = dir || path.join(root, "data");
  const read = (name) => JSON.parse(readFileSync(path.join(base, name + ".json"), "utf8"));
  return {
    scenarios: read("scenarios"),
    biases: read("biases"),
    checklists: read("checklists"),
  };
}

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function stripAnswers(scenario) {
  // Public scenario view without revealing which option is the biased one.
  return {
    ...scenario,
    options: scenario.options.map((o) => ({ id: o.id, label: o.label })),
    reveal: undefined,
  };
}

export function createApp(options) {
  const opts = options || {};
  const db = opts.data || loadData();
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "64kb" }));

  app.use("/api", (req, res, next) => {
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Cache-Control", "no-store");
    next();
  });

  app.get("/api/health", (req, res) => {
    res.json({
      ok: true,
      service: "bias-arena",
      scenarios: db.scenarios.length,
      biases: db.biases.length,
      families: FAMILIES.length,
      checklistModes: db.checklists.modes.length,
    });
  });

  app.get("/api/scenarios", (req, res) => {
    let list = db.scenarios;
    if (req.query.category) {
      const c = String(req.query.category).toLowerCase();
      list = list.filter((s) => s.category.toLowerCase() === c);
    }
    if (req.query.bias) {
      const b = String(req.query.bias).toLowerCase();
      list = list.filter((s) => s.biasId === b);
    }
    if (req.query.family) {
      const f = String(req.query.family).toLowerCase();
      const ids = new Set(db.biases.filter((x) => x.family.toLowerCase() === f).map((x) => x.id));
      list = list.filter((s) => ids.has(s.biasId));
    }
    const reveal = req.query.reveal === "1" || req.query.reveal === "true";
    const out = reveal ? list : list.map(stripAnswers);
    res.json({ count: out.length, categories: CATEGORIES, scenarios: out });
  });

  app.get("/api/scenarios/:id", (req, res, next) => {
    const s = db.scenarios.find((x) => x.id === String(req.params.id).toLowerCase());
    if (!s) return next(new HttpError(404, "not_found", "Unknown scenario: " + req.params.id));
    const reveal = req.query.reveal === "1" || req.query.reveal === "true";
    res.json(reveal ? s : stripAnswers(s));
  });

  app.get("/api/biases", (req, res) => {
    const list = filterBiases(db.biases, req.query.q, req.query.family ? String(req.query.family) : "ALL");
    res.json({ count: list.length, families: FAMILIES, biases: list });
  });

  app.get("/api/biases/:id", (req, res, next) => {
    const b = db.biases.find((x) => x.id === String(req.params.id).toLowerCase());
    if (!b) return next(new HttpError(404, "not_found", "Unknown bias: " + req.params.id));
    const scenarios = db.scenarios.filter((s) => s.biasId === b.id).map((s) => s.id);
    res.json({ ...b, scenarios });
  });

  app.get("/api/checklists", (req, res) => {
    res.json(db.checklists);
  });

  /**
   * POST /api/evaluate
   * Body: { scenarioId, optionId } for a single answer,
   *    or { answers: { scenarioId: optionId } } for a full profile,
   *    or { checklist: { mode, checked: [itemIds] } } for checklist readiness.
   */
  const evaluate = (req, res, next) => {
    try {
      const body = req.method === "GET" ? req.query : req.body || {};
      if (body.scenarioId) {
        const s = db.scenarios.find((x) => x.id === String(body.scenarioId));
        if (!s) throw new HttpError(404, "not_found", "Unknown scenario: " + body.scenarioId);
        if (!body.optionId) throw new HttpError(400, "bad_request", "optionId is required");
        const result = evaluateChoice(s, String(body.optionId), db.biases);
        if (!result) throw new HttpError(400, "bad_request", "Unknown option: " + body.optionId);
        const bias = db.biases.find((b) => b.id === s.biasId);
        return res.json({ ...result, bias });
      }
      let answers = body.answers;
      if (typeof answers === "string") {
        try {
          answers = JSON.parse(answers);
        } catch {
          throw new HttpError(400, "bad_request", "answers must be a JSON object");
        }
      }
      if (answers && typeof answers === "object" && !Array.isArray(answers)) {
        return res.json(buildProfile(answers, db.scenarios, db.biases));
      }
      let checklist = body.checklist;
      if (typeof checklist === "string") {
        try {
          checklist = JSON.parse(checklist);
        } catch {
          throw new HttpError(400, "bad_request", "checklist must be a JSON object");
        }
      }
      if (checklist && typeof checklist === "object") {
        const mode = db.checklists.modes.find((m) => m.id === checklist.mode);
        if (!mode) throw new HttpError(404, "not_found", "Unknown checklist mode: " + checklist.mode);
        return res.json({ mode: mode.id, ...scoreChecklist(mode, checklist.checked || [], db.checklists.thresholds) });
      }
      throw new HttpError(400, "bad_request", "Provide scenarioId + optionId, answers, or checklist");
    } catch (err) {
      next(err);
    }
  };
  app.post("/api/evaluate", evaluate);
  app.get("/api/evaluate", evaluate);

  app.use("/api", (req, res) => {
    res.status(404).json({ error: "not_found", message: "Unknown API route" });
  });

  app.use((err, req, res, _next) => {
    const status = err instanceof HttpError ? err.status : err.type === "entity.parse.failed" ? 400 : 500;
    res.status(status).json({
      error: err.code || (status === 400 ? "bad_request" : "internal_error"),
      message: status === 500 ? "Unexpected server error" : err.message,
    });
  });

  app.use(express.static(path.join(root, "web")));
  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000);
  const app = createApp();
  app.listen(port, () => {
    console.log("Bias Arena running at http://localhost:" + port);
  });
}

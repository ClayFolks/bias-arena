# Bias Arena

An interactive cognitive-bias and decision-making lab. Play through short, realistic everyday scenarios, make your gut call first, then see which cognitive bias nudged your choice. Your answers build a personal Bias Profile across 8 bias families, and a field guide plus pre-decision checklist help you catch the same traps in real life.

**Live Demo:** [https://clayfolks.github.io/bias-arena/](https://clayfolks.github.io/bias-arena/)

## Free vs. Pro

The web app is free for its core features (about 25% of the features). A one-time license key unlocks the rest.

**Free for everyone:**

- 6 of 24 Decision Arena scenarios, with the bias reveal and explanation
- Field guide: the first 5 of 18 biases
- Running score

**Pro unlocks:**

- The other 18 scenarios
- Personal Bias Profile radar chart and family breakdown
- Decision history
- The other 13 field-guide entries
- All 3 debiasing checklists with readiness gauge
- Custom reminders

- [$4.99 App Pro License](https://payhip.com/b/sPzZD)
- [$19.99 ClayFolks All-Access Pass (All 12 Apps)](https://payhip.com/b/DQT94)

To activate, click **Unlock Pro** in the app and paste the license key from your Payhip download PDF.
The key is checked on your device, and Pro stays unlocked in that browser until you click **Clear / Lock**.

## Key Features

- **Decision Arena:** 24 crisp scenarios across Money & Investing, Shopping & Deals, News & Stats, Work & Career, and Everyday Choices. After you choose, the reveal names the bias, explains why our brains fall for it, shows the math or logic behind the trap, and gives a one-sentence debiasing rule. A round grid tracks open, resisted, and nudged scenarios.
- **Personal Bias Profile:** Completed scenarios are saved in localStorage and charted as a pure-SVG radar chart plus family bars showing resistance versus susceptibility for Anchoring, Sunk Cost, Framing, Base-Rate Neglect, Survivorship, Loss Aversion, Availability, and Confirmation. Includes a profile level, a copyable/shareable summary, decision history with replay, and reset.
- **Bias Field Guide:** Searchable, family-filterable catalog of 18 cognitive biases with real-world examples, "Spot it fast" cues, counter-questions to ask before deciding, and a "Practice this bias" shortcut into the arena.
- **Quick Debiasing Checklist:** "Before you buy", "Before you sign", and "Before you invest" checklists with weighted key checks, an SVG readiness gauge and verdict, plus custom reminders saved in localStorage.
- **Offline-ready PWA:** Installable, works offline through a service worker, and uses the local REST API when available with automatic fallback to bundled JSON data on GitHub Pages.

## Screenshots

| Decision Arena | Reveal After Your Gut Call |
| --- | --- |
| ![Decision Arena](docs/screenshots/arena.png) | ![Bias reveal](docs/screenshots/reveal.png) |

| Bias Profile | Field Guide |
| --- | --- |
| ![Bias Profile radar chart](docs/screenshots/profile.png) | ![Bias Field Guide](docs/screenshots/guide.png) |

| Mobile Viewport |
| --- |
| <img src="docs/screenshots/mobile.png" alt="Mobile view" width="320"> |

## Stack & Project Structure

- web/ — Zero-build plain HTML, CSS, and ES-module JavaScript PWA with relative paths, manifest.webmanifest, and offline sw.js.
- data/ — Canonical JSON datasets (scenarios.json, biases.json, checklists.json), synced to web/data/ and mobile/data/ via npm run sync.
- api/ — Express RESTful API (/api/health, /api/scenarios, /api/scenarios/:id, /api/biases, /api/biases/:id, /api/checklists, /api/evaluate) that also serves /web.
- mobile/ — Complete React Native (Expo) app with Arena, Profile, Guide, and Checklist tabs, sharing the same scoring engine and JSON data.
- tests/ — Node built-in test runner suite covering scoring and profile math, data integrity, REST API endpoints, and PWA, manifest, and credit checks.

## Running Locally

### 1. Web App + REST API
```bash
npm install
npm test
npm start
# Open http://localhost:3000
```

### 2. Sync Canonical Data (after editing data/ or web/js/score.js)
```bash
npm run sync
```

### 3. React Native (Expo) Mobile App
```bash
cd mobile
npm install
npm start
```

## REST API Examples

```bash
curl http://localhost:3000/api/health
curl "http://localhost:3000/api/scenarios?category=Shopping%20%26%20Deals"
curl "http://localhost:3000/api/biases?family=Anchoring"
curl -X POST http://localhost:3000/api/evaluate -H "Content-Type: application/json" \
  -d '{"scenarioId":"rare-condition","optionId":"a"}'
```

## License

MIT License — see [LICENSE](LICENSE) for details.

# Bias Arena

Bias Arena is a Cognitive Bias & Decision Audit Workbench. Paste or write a real business or personal decision memo, run a systematic bias checklist against it, study rigorous cognitive bias profiles with debiasing protocols, work through realistic executive, investing, hiring and personal-finance case studies with diagnostic scoring, track a personal bias profile, and export Decision Audit Reports.

**Live app:** [https://clayfolks.github.io/bias-arena/](https://clayfolks.github.io/bias-arena/)

## Languages and tech stack

| Part | Built with |
| --- | --- |
| Web app (PWA) | HTML5, CSS3, JavaScript (ES modules), no build step |
| Analysis engine | JavaScript: sentence segmentation, signal-phrase detection, weighted checklist scoring, bias exposure, case scoring, profile analytics |
| Charts | Inline SVG (radar chart and bar analytics) generated in JavaScript |
| Data | JSON datasets for the REST API and the React Native app |
| REST API | Node.js, Express |
| Mobile app | JavaScript, React Native (Expo) |
| Tests | Node.js built-in test runner |

## Workbench sections

- **Decision audit:** enter a decision title, context, recommendation and memo. The analyzer splits the memo into sentences and flags bias signal phrases for 28 biases, marks related checklist items for review, and scores a 14-point structured bias checklist (Addressed, Partial, Missing, N/A). KPI tiles show the checklist score, bias risk level, signals flagged and open gaps, and a bias exposure breakdown combines text signals with checklist gaps. Audits are saved in `localStorage`.
- **Bias library:** 28 cognitive bias profiles across six categories, each with a definition, how it shows up in decisions, diagnostic questions, a debiasing protocol and the signal phrases used by the analyzer. Search and category filters.
- **Case studies:** 8 realistic cases (executive, investing, hiring, personal finance). Each has a decision memo, four diagnostic questions, scoring with explanations, the biases present, and an evidence-based debrief.
- **Bias profile:** personal analytics from case results and saved audits: susceptibility radar chart, ranked bars of biases most often missed, bias exposure across saved audits, and accuracy by domain.
- **Reports:** Decision Audit Report preview with Markdown export, JSON export and a printable report that can be saved as PDF.

## Free vs. Pro

The web app is free for its core features. A one-time license key unlocks the rest.

**Free for everyone:**

- Decision memo analyzer with signal detection
- 8 of 14 checklist items, checklist scoring and the top bias exposures
- Up to 2 saved audits
- 10 of 28 bias library profiles
- 2 of 8 case studies with scoring and debriefs
- Profile summary counts
- Markdown report export

**Pro unlocks:**

- The full 14-point bias checklist and full exposure breakdown
- Unlimited saved audits
- All 28 bias profiles
- All 8 case studies
- Radar and bar analytics in the bias profile
- JSON export and printable PDF reports

- [$4.99 App Pro License](https://payhip.com/b/sPzZD)
- [$29.99 ClayFolks All-Access Pass](https://payhip.com/b/DQT94)

To activate, click **Unlock Pro** in the app and paste the license key from your Payhip download PDF. The key is checked on your device, and Pro stays unlocked in that browser until you clear it.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| Ctrl/Cmd + Enter | Analyze the memo |
| Ctrl/Cmd + S | Save the current audit |
| Alt + 1 … 5 | Switch sections |
| Ctrl/Cmd + P | Printable report (Pro) |
| ? | Show shortcuts |

## Running locally

```bash
npm install
npm test
npm start
# Open http://localhost:3000
```

The REST API keeps the earlier scenario, bias and checklist endpoints (`/api/health`, `/api/scenarios`, `/api/biases`, `/api/checklists`, `/api/evaluate`). Run `npm run sync` after editing `data/` or `web/js/score.js`.

The React Native app in `mobile/` is the earlier companion app and shares the scoring engine and JSON data.

## Privacy

Memos, audits, checklist ratings and case results stay in your browser. The workbench makes no network calls after loading.

## License

MIT. Copyright (c) 2026 ClayFolks. See [LICENSE](LICENSE).

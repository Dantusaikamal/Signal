# What you are building: Automation Idea Intake

A web app where anyone types in a manual task they want automated. A **UiPath Flow** scores it,
saves it to **Data Fabric**, and the app shows the result plus a board of every idea, best payback first.

```
Your app (Coded App)  ──processes.start──▶  IdeaScorer Flow  ──▶  Data Fabric: AutomationIdea
        ▲                                     score + pitch              │
        └────────── jobs.getOutput ◀──────────────┘                     │
        └────────── listIdeas (entities) ◀──────────────────────────────┘
```

The Flow and the entity are already in this repo (`automation/`). `npm run flow:ship` deploys them;
`npm run flow:test` runs the Flow once from your terminal. You build the app around them with Codex.

**Spec (paste into M1, then make it yours):**
- A form: task name, your name, minutes per run, runs per week, people who do it, hourly cost, build effort in days.
- Submit calls `scoreIdea()` from `src/uipath/ideas.ts` and shows the hours and money saved, payback, priority and pitch.
- A board below lists every idea from `listIdeas()`, best payback first, with a priority badge.

**Make it yours (pick one for M3):**
- A "Copy pitch" button that formats the result for Slack or email.
- Filters for High, Medium and Low priority, plus totals at the top (hours and money across all ideas).
- A team view: group the board by who submitted it.
- Change the Flow itself: a different priority rule, or a new field (see `prompts/milestones.md`, M4 stretch).

## Plan B · if the Flow cannot deploy on your org

Build one of these with local state only (no UiPath data) and ship it the same way:

1. **Automation ROI calculator:** the same form and math as the Flow, in the browser, compare up to 5 tasks.
2. **Meeting cost clock:** attendees × hourly rate, a live ticker, a timer per agenda item.
3. **Team prompt library:** save, tag, search and copy your best Codex prompts; import and export JSON.
4. **Release notes builder:** paste commit messages, get Added, Changed and Fixed sections to copy.

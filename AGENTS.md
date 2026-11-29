# AGENTS.md

Instructions for Codex in this repository. This app ships as a **UiPath Coded App**:
a static build served at `https://<org>.uipath.host/<app-name>/`.

## UiPath Coded Apps rules (never break these)

- Stack: Vite + React + TypeScript. Static build to `dist/`. No server code, no SSR, no Next.js.
- `vite.config.ts` keeps `base: './'` and the `uipathCodedApps()` plugin. Do not remove either.
- No absolute asset paths. Import images and files from `src/` (`import logo from './logo.svg'`).
  Never write `src="/logo.svg"` or put new assets in `public/`.
- If you add a router, its basename is `getAppBase()` from `@uipath/uipath-typescript`.
- Data the app saves goes through the Flow (Data Fabric). Use React state for anything else.
- No secrets in the repo or the build: no API keys, tokens or client secrets in code, `uipath.json` or `.env` files that get committed.
- Do not edit `uipath.json`, `scripts/`, `automation/IdeaIntake` or `.codex/hooks.json` unless asked.

## The UiPath automation behind this app

- The app calls a UiPath **Flow** (`IdeaScorer`) that scores an automation idea and saves it to the
  Data Fabric entity `AutomationIdea`. Use the helpers in `src/uipath/ideas.ts`:
  `scoreIdea(sdk, idea)` starts the Flow and returns its output; `listIdeas(sdk)` reads the board.
  Do not edit `src/uipath/ideas.ts`, `src/uipath/auth.tsx` or `src/uipath/automation.json`.
- Get the SDK from `useAuth()` in `src/uipath/auth.tsx`. Call `login()` before any UiPath call.
- The Flow's source is `automation/IdeaIntake/IdeaScorer/.flow-sdk/IdeaScorer.flow.ts`. Change the Flow
  only when asked, using the UiPath skills (`uipath-maestro-flow`); then run `npm run flow:build`.
  Never hand-edit `IdeaScorer.flow`, `operate.json`, `project.uiproj` or files under `resources/`.
- Every scope you need must be in `uipath.json` → `scope`. Before calling a new SDK service, read its
  types in `node_modules/@uipath/uipath-typescript/dist/<service>/index.d.ts`. Do not guess method names.

## AI agents on UiPath (Community plan: they work, and they use your monthly credits)

- `automation/PitchPilot` is a working example: a Flow whose middle step is an **inline agent**
  (`inlineAgent()` in `automation/PitchPilot/PitchPilot/.flow-sdk/PitchPilot.flow.ts`), followed by a script step.
  `npm run pitch:test -- "idea"` runs it on the user's org. Copy this pattern for new agent Flows.
- Use the UiPath skills: `uipath-maestro-flow` for Flows (inline agents included), `uipath-agents` for standalone agents.
- List the models the org can use with `uip agent model list --output table`. Prefer non-preview models;
  `gpt-5-mini-2025-08-07` is tested and cheap.
- **Known issue:** `uip agent init` writes `"maxTokens": 128000` into `agent.json` for every model. Models with a lower
  cap (for example Claude Sonnet 4.5, which needs < 64000) fail with "LLM provider rejected the request". Set
  `"maxTokens": 8000` in `agent.json`, or `maxTokenPerResponse: 4000` on an `inlineAgent()`.
- Test a standalone agent with `uip agent debug <project> --inputs '<json>'`, a Flow with
  `uip maestro flow debug <Name>` from its solution folder. Both are real runs that use credits; keep test runs few.
- After a debug run the `.uipx` gets the org's `SolutionId`. That is expected; commit it.

## Working style

- Work in small steps. After each step, tell me what changed and suggest a one-line commit message.
- Run `npm run build` before you say a task is done. Fix every error it reports.
- Keep the UI mobile-friendly, with a clear empty state and the footer
  "Built with OpenAI Codex · sessions tracked by Entire · hosted on UiPath Coded Apps".
- Do not run `npm run ship`, `npm run flow:ship`, `uip codedapp publish/deploy` or `uip solution publish/deploy`. I ship.
- Do not run `git push --force` or rewrite history.

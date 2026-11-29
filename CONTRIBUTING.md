# Contributing to Signal

1. Open an issue describing the bug or proposed change. For data sources, explain the public API, limits and supporting evidence.
2. Create a focused branch and follow [AGENTS.md](AGENTS.md). Preserve the React/Vite static architecture, relative asset paths and current design.
3. Install with `npm ci` and develop with `npm run dev`. Label unavailable data explicitly; never invent metrics or listings.
4. Run `npm test` and `npm run build`. For Flow changes, use installed UiPath skills, edit `.flow-sdk` source and run `npm run signal:build`. Do not hand-edit generated artifacts.
5. Open a pull request explaining changes, validation and limitations. Include screenshots for visible changes and distinguish implemented behavior from plans.

## Cloud operations and privacy

Cloud debug runs use credits and create records. Agree on real runs in advance and inspect existing failures before retrying. Publishing, deployment and schema changes require explicit review; they are not routine local checks.

Never commit tokens, passwords, private keys, client secrets, `.env` files or cloud outputs. Configure your own public OAuth client for another tenant. Review screenshots and Entire transcripts before sharing. Preserve `.entire`, `.codex/hooks.json` and existing checkpoints; do not rewrite history or force-push.

## Reference integrations

`automation/IdeaIntake`, `automation/PitchPilot`, `flow:*`, `pitch:test` and `src/uipath/ideas.ts` are retained starter examples. They are separate from Signal's active Intelligence workflow; avoid changing them during unrelated fixes.

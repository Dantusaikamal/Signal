# Signal

Developer intelligence for the work you put into the world.

Signal brings package adoption, GitHub activity and relevant opportunities into one dashboard. Its UiPath AI analyst turns a developer snapshot into an executive briefing with milestones, prioritized actions and supporting evidence.

**First place — Codex Community Meetup Hyderabad**, held at EPAM on **November 29, 2026**. Built with OpenAI Codex, UiPath and Entire.

![Signal overview](docs/screenshots/overview.png)

## Implemented features

- **Package adoption:** npm and crates.io downloads for the last 30 complete UTC days, daily trends and package comparisons.
- **GitHub activity:** public repositories, stars, forks, issue/PR counts, recent events and tracked upstream contributions. Unavailable sources and rate limits are explicit.
- **Opportunity Radar:** real Arbeitnow jobs filtered by interests and remote preference. Other categories accept labeled, user-supplied records.
- **Intelligence:** snapshot preparation, inline AI analysis, evidence validation, Data Fabric persistence, report presentation and saved history.
- **Personal configuration:** username, packages, PRs and interests, with profile JSON import/export. Settings remain in the current session.

Downloads are not unique users. Missing metrics do not become zero. Listings do not guarantee eligibility or availability; AI explanations need human review.

| Integration | Purpose |
| --- | --- |
| GitHub public API | Repositories, activity and contributions |
| npm downloads API and crates.io | Package adoption and daily downloads |
| Arbeitnow | Jobs; currently the first page of its public feed |
| UiPath Maestro / Studio Web | Signal Intelligence Flow authoring and execution |
| UiPath Data Fabric | Persisted briefings and evidence |
| UiPath TypeScript SDK / OAuth PKCE | Browser sign-in, jobs and report reads |
| Entire | Codex session checkpoints |

## Product views

### Package performance

![Package analytics and unavailable GitHub activity state](docs/screenshots/package-performance.png)

### Opportunity Radar

![Source-linked opportunities matched to developer interests](docs/screenshots/opportunity-radar.png)

### UiPath AI analyst Flow

![SignalBriefing in UiPath Studio Web](docs/screenshots/uipath-maestro.png)

Actual development screenshots captured on November 29, 2026. Values reflect capture time. The Studio Web image shows the earlier six-node design; current source adds a saved-record receipt step. Screenshots do not establish production deployment or verify every displayed metric.

## Architecture

Signal is a static **React + TypeScript + Vite** application. Public data is fetched in the browser and cached in memory for five minutes. Public analytics require no application server or private API key.

```text
GitHub · npm · crates.io · Arbeitnow
                 |
          Signal dashboard
                 | developer snapshot + request key
          UiPath SignalBriefing Flow
                 |
  Prepare evidence → Inline AI analyst → Validate report
                 |
      Data Fabric create → Validate receipt → Return
                 |
       Briefing, citations and saved history
```

The [Maestro Flow source](automation/SignalIntelligence/SignalBriefing/.flow-sdk/SignalBriefing.flow.ts) uses an inline `gpt-5-mini-2025-08-07` analyst through UiPath. It validates citation IDs and opportunities, resolves links from supplied records and rejects expired matches. Bounded transport preserves package totals and discloses omitted events or opportunities. Within-window trends are compared only when supported by the snapshot.

The tenant-level `SignalBriefing` entity stores the username, unique request key, timestamp, executive summary, report JSON and evidence JSON. Each JSON field is limited to 10,000 characters and checked before writing. See the [schema](automation/SignalBriefing.entity.json).

**Verification status:** a real cloud debug run completed and its briefing was independently read back from Data Fabric. The run returned a null record ID despite saving successfully. An explicit receipt step was added and validated locally against the captured record; final cloud verification remains pending. The design is uploaded to Studio Web, but **the Flow and web app are not deployed**. Browser generation requires a deployed `SignalBriefing` process. Structural checks do not prove semantic accuracy of AI prose.

## Local development

Use **Node.js 22.18+**, npm and Git. Tests use Node's TypeScript stripping.

```powershell
git clone https://github.com/Dantusaikamal/Signal.git
cd Signal
npm ci
npm run dev
```

Open the Vite URL and configure your profile in **Settings**. Public analytics need no UiPath sign-in. Export your profile before closing the session to reuse it.

```powershell
npm test
npm run build
npm run preview
```

### UiPath setup

The public OAuth client in `uipath.json` belongs to the demo tenant and contains no secret. Configure your own client for another tenant. Install the UiPath CLI, its Maestro, solution, Data Fabric and Coded Apps tools, and the Maestro builder SDK. The optional `npm run setup` installer also installs Codex, Entire and UiPath skills; review it first.

```powershell
npm run login
node scripts/uipath-setup.mjs --name signal
npm run signal:provision
```

The last command previews the schema. After reviewing and approving the tenant-level schema:

```powershell
node scripts/signal-provision.mjs --tenant --approve-schema
npm run signal:build
npm run signal:upload
```

Upload changes authoring files without deploying or running AI. Browser sign-in is separate from CLI sign-in; restart Vite after configuration changes. Required scopes: `OR.Execution OR.Jobs OR.Folders.Read DataFabric.Schema.Read DataFabric.Data.Read`. Studio Web debugging requires Personal Automation and Personal Workspace enabled for the user.

### Real cloud test

In Intelligence, choose **Copy source snapshot**, then save the clipboard locally:

```powershell
New-Item -ItemType Directory -Force .uipath | Out-Null
Get-Clipboard -Raw | Set-Content -Encoding UTF8 .uipath/signal-snapshot.json
npm run signal:test -- .uipath/signal-snapshot.json
```

This uses UiPath credits and saves a real briefing; it does not deploy. Success requires a completed run, no failed elements, a briefing and a saved record ID. Receipts stay in ignored `.uipath/`. Inspect existing failed instances before retrying.

### Deployment

Commit reviewed changes first, then deliberately run:

```powershell
npm run signal:ship
# Review and commit the updated src/uipath/signal.json.
npm run build
npm run dev
# Sign in through Intelligence and verify Generate intelligence.

# Optional web-app hosting on UiPath Coded Apps:
npm run ship
```

`signal:ship` validates, packs, publishes and deploys the Signal solution under `Shared` (override with `UIPATH_FOLDER`). It requires the entity and refuses a dirty working tree by default. Web-app hosting is separate. Older `flow:*` and `pitch:test` commands are reference examples, not Signal deployment commands.

## Entire session tracking

Configuration and Codex hooks remain in `.entire/settings.json` and `.codex/hooks.json`. Existing checkpoints are preserved; some sessions were imported rather than recorded live. Approve installed hooks through `/hooks` for future recording. Dashboard sync requires a separate Entire login.

```powershell
entire status
entire checkpoint list
entire checkpoint explain <checkpoint-id>
entire checkpoint list --outgoing
```

Review transcripts before publishing checkpoints. Never paste credentials into agent sessions. Tokens, secrets, `.env` files and captured cloud outputs must stay local; a public OAuth client ID is not a secret.

## Roadmap — planned

- Complete cloud verification of the corrected receipt and deploy the production Flow and app.
- Compare saved snapshots for newly crossed milestones and longer-term trends.
- Add verified sources for CFPs, hackathons, grants and developer benefits beyond jobs.
- Add scheduled refreshes, notifications and persistent profile settings.
- Expand evaluation of AI factual accuracy and recommendation quality.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Focused fixes, source integrations and evidence-quality improvements are welcome. Preserve the current design and distinguish implemented behavior from proposals.

## Acknowledgments

Signal began from [Yash Sharma's Codex meetup starter](https://github.com/Yashsharma1911/codex-meetup). Original IdeaIntake and PitchPilot examples and shared authentication helpers remain as reference integrations. Signal uses its own Intelligence Flow.

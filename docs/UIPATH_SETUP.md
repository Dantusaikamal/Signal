# UiPath setup and troubleshooting

**Verification status:** a real cloud debug run completed and its briefing was independently read back from Data Fabric. The run returned a null record ID despite saving successfully. An explicit receipt step was added and validated locally against the captured record; final cloud verification remains pending. The design is uploaded to Studio Web, but **the Flow and web app are not deployed**. Browser generation requires a deployed `SignalBriefing` process. Structural checks do not prove semantic accuracy of AI prose.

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

## Troubleshooting

- **Missing personal robot (HTTP 409 / 1230):** enable Personal Automation and Personal Workspace for the signed-in user, then open the Flow in Studio Web. Do not change roles or purchase runtimes just to bypass this error.
- **Completed run, missing record ID:** inspect the saved debug response and existing Data Fabric record before retrying. The original run persisted a briefing but returned a null receipt. The current explicit receipt step is locally validated; its final cloud verification is pending.
- **Input exceeds 10,000 characters:** use Signal's snapshot transport rather than submitting an unbounded JSON payload. Included package totals are retained and omitted events/opportunities are disclosed.
- **Schema rejected:** preview the exact schema first. This implementation uses separate bounded report and evidence fields because the demo tenant did not enable long-text storage. Do not silently change an existing entity.
- **Browser generation unavailable:** uploading a design does not deploy an Orchestrator process. Deploy deliberately, review the recorded folder and sign in through the browser.
- **GitHub rate-limited:** wait for the source retry window. Continue with available package and opportunity evidence; missing activity is not evidence of inactivity.

Debug responses, run IDs, record IDs and errors belong in ignored `.uipath/`, not public application configuration. The test script keeps diagnostics there. The Studio Web authoring URL and public OAuth configuration remain so the existing configuration link and sign-in continue to work.

See UiPath's [automation capabilities guide](https://docs.uipath.com/orchestrator/automation-cloud/latest/user-guide/configuring-automation-capabilities). Return to the [product README](../README.md).

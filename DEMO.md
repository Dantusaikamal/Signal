# Demo: Automation Idea Intake (Codex + Entire + UiPath Community)

The finished version of the workshop starter: a Coded App whose form starts the **IdeaScorer**
Maestro Flow, which scores the idea and saves it to **Data Fabric**. No agent step, so it runs on a
Community org even with no agent credits left.

## Prep tonight (about 20 minutes, in the org you will demo from)

```bash
npm install
npm run doctor                       # fix anything red
entire enable --agent codex          # so the build is recorded
npm run uipath:setup                 # sign in, app name, your OAuth app, uipath.json
git add -A && git commit -m "Connect demo to UiPath"
npm run flow:ship                    # Data Fabric entity + IdeaScorer Flow in Shared/IdeaIntake
git add -A && git commit -m "Flow deployed"   # if it updated src/uipath/automation.json
npm run flow:test                    # prints a score: the automation works
npm run ship                         # the app, live at https://<org>.uipath.host/<app>
uip solution upload automation/IdeaIntake    # puts the Flow on the Studio Web canvas
```

Then open the live URL, sign in, and score 3 ideas so the board is not empty on stage.

## The 10-minute demo

1. **UiPath Community (1 min).** cloud.uipath.com → your org home: Studio Web, Orchestrator, Maestro, Data Fabric, Apps.
2. **The Flow (2 min).** Studio Web → IdeaIntake solution → IdeaScorer: trigger → `score` script → Data Fabric create → end. Click `score` to show the payback math and the pitch template.
3. **Codex drives UiPath (2 min).** In `codex`: *"Using the UiPath skills, run the IdeaScorer flow once with sample numbers and tell me the priority it returns."*
4. **The app (2 min).** Live URL → Load sample → Score it with UiPath → result card → board updates.
5. **Proof it ran (1 min).** Orchestrator → Jobs → the IdeaScorer job. Data Fabric → AutomationIdea → the new record.
6. **Entire (2 min).** `entire checkpoint list`, then `entire checkpoint explain <id>`: the prompt behind the board.

Backup: record a 60-second screen capture of steps 2 to 5 tonight.

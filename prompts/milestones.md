# Milestone prompts

Paste one prompt at a time into Codex. Fill in the `[brackets]` first.
After each milestone: check the app at http://localhost:5173, then commit.

```bash
git add -A && git commit -m "M1: intake form calls the Flow"
entire checkpoint list
```

Before M1, `npm run flow:test` should print a score. If it does not, ask a helper, or build a Plan B project.

---

## M1 · Intake form wired to the Flow (0:40)

```text
GOAL: Replace the placeholder page with "[app name]", an automation idea intake app.
A form takes: task name, submitted by, minutes per run, runs per week, people, hourly cost,
build effort in days. Submit calls scoreIdea(sdk, idea) from src/uipath/ideas.ts and shows the
result: hours per year, savings per year, payback in weeks (999 = never), priority and pitch.

CONSTRAINTS: Follow AGENTS.md. Get the SDK with useAuth() from src/uipath/auth.tsx; if the user
is not signed in, show a "Sign in with UiPath" button that calls login(). Show a loading state
while the Flow runs (it takes a few seconds) and show errors in plain words.
Do not change src/uipath/ideas.ts or anything in automation/.

DONE WHEN: npm run build passes, and on npm run dev I can sign in, submit an idea and see its score.
Tell me the commit message to use.
```

## M2 · Ship it (0:55)

No prompt. Commit, then:

```bash
npm run ship
```

Open your live URL, sign in and submit one idea there too.

## M3 · Idea board and polish (1:00)

```text
GOAL: Under the form, show a board of every idea from listIdeas(sdk), best payback first:
title, who submitted it, savings per year, payback and a coloured priority badge.
Refresh the board after each new submission. Then [one "make it yours" item from prompts/projects.md].

CONSTRAINTS: Follow AGENTS.md. A bold palette, works at 375px wide, a helpful empty state.
Keep the "Built with" footer.

DONE WHEN: npm run build passes and you list the three biggest changes.
```

## M4 · Review and final ship (1:10)

Run `/review` in Codex first, then:

```text
Fix the issues from the review that would break the demo or the deployed build.
Check there are no absolute asset paths and no secrets in the repo.
Run npm run build. DONE WHEN it passes.
```

Then commit and run `npm run ship`.

### M4 stretch · change the automation itself

Needs the Flow builder: `npm install -g @uipath/maestro-builder-sdk`.

```text
Using the UiPath skills, change the IdeaScorer Flow in automation/IdeaIntake/IdeaScorer:
[e.g. make High mean payback within 4 weeks, or add a "Department" input saved to Data Fabric].
Edit .flow-sdk/IdeaScorer.flow.ts, then run npm run flow:build until it passes.
Do not deploy; I run npm run flow:ship.
```

Then commit and run `npm run flow:ship` (it upgrades the Flow in place).

---

## If you are stuck

```text
npm run build fails with the error below. Explain the cause in one sentence, fix it,
and rebuild until it passes.

[paste the error]
```

```text
scoreIdea() fails with the error below. Read src/uipath/ideas.ts and src/uipath/automation.json,
explain the likely cause (sign-in, scopes in uipath.json, folder path, or the Flow failing),
and tell me which command or helper fixes it. Do not edit ideas.ts.

[paste the error]
```

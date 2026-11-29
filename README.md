# Signal — Intelligence for builders

Signal is a static React + TypeScript dashboard built on the workshop starter below. **M1 is implemented; the custom intelligence Flow, Data Fabric persistence and deployment are M2.** The original workshop automation and UiPath SDK/authentication helpers are preserved.

```powershell
npm install
npm run dev
npm test
npm run build
```

Open the URL printed by Vite. Public analytics do not need UiPath sign-in. Configure your GitHub username, npm packages, Rust crates, tracked PR URLs and interests in **Settings**. Configuration and manually tracked opportunities live in the current session; export/import your profile JSON to reuse it. API responses are cached in memory for five minutes.

- GitHub: paginated owned public repositories, stars, forks, separate issue/PR search counts, recent public events, external PR details, review events and commit statuses. GitHub Checks can differ from commit statuses.
- Downloads: the last 30 complete UTC days, shared across npm and crates.io. Crate versions and older-version extra downloads are summed by day. Downloads are **not unique users**. Failed sources are omitted and partial totals are labeled.
- Radar: the first page of the public [Arbeitnow jobs API](https://www.arbeitnow.com/blog/job-board-api), filtered by title/tag keywords from your interests. Match explanations are deterministic, not AI-generated. Confirm availability, location, eligibility and deadlines at the original source. Other categories support labeled, user-supplied source records; no listings are fabricated.
- Intelligence: an honest M2 placeholder, existing UiPath sign-in and a copyable public-data snapshot. It does not call an unrelated workshop Flow or claim a briefing was saved.

`npm test` uses Node 22's experimental TypeScript stripping to check UTC date windows, aggregation, input validation, caching, rate limits and partial-source failures. `npm run build` creates the deployable `dist/` using the existing relative-path UiPath Coded Apps configuration.

Entire is enabled in `.entire/settings.json` and `.codex/hooks.json`. Approve the installed hooks in `/hooks` to record future work. Existing repo sessions can be imported locally with `entire import codex`; dashboard sync additionally needs `entire login`. Review outgoing checkpoints before publishing transcripts. No deployment or push is part of M1.

---

# Original workshop: Build & Ship in 2 Hours · Codex + Entire + UiPath

Codex builds your app, Entire records every session, your free UiPath Community org hosts it
and runs the automation behind it, and you post it before you leave the room.

**What you build:** Automation Idea Intake. People type in a manual task; a **UiPath Flow** scores it
(hours and money saved, payback, priority, a pitch), saves it to **Data Fabric**, and your app shows
a ranked board of every idea. The Flow ships in this repo; you build the app around it with Codex.
See [`prompts/projects.md`](prompts/projects.md).

**Definition of done:** a live `https://<your-org>.uipath.host/<your-app>` URL, a GitHub repo
whose commits link to Entire checkpoints, and a public post.

---

## 0 · Before you arrive (20 minutes, do it the night before)

### Accounts

| Account | Why | Get it |
|---|---|---|
| UiPath Community (free) | Runs your agents, Flows and apps | Sign up at https://cloud.uipath.com. Note your **org name**: the part after `cloud.uipath.com/` in the URL. |
| ChatGPT with Codex | Codex signs in with it | Plus, Pro, Business, Edu or Enterprise work best. Free and Go have tight limits. |
| GitHub | Your repo and Entire checkpoints | https://github.com/signup |

### Install and sign in (one command, then three sign-ins)

You need **Node.js 22 LTS** (or 20.19+) and **Git** first: https://nodejs.org and https://git-scm.com.
Then get this repo and let the setup script install everything else (UiPath CLI and its tools, the Flow SDK,
the UiPath skills for Codex, the Codex CLI, the Entire CLI, npm packages). It is safe to run again.

```bash
gh repo create my-app --template Yashsharma1911/codex-meetup --public --clone   # or: git clone https://github.com/Yashsharma1911/codex-meetup my-app
cd my-app
npm run setup
npm run login                  # UiPath: browser opens, pick your Community org, then DefaultTenant
codex                          # choose "Sign in with ChatGPT", then type /quit
gh auth login                  # optional, makes pushing easier
```

New to all of this? Copy the prompt in [`prompts/setup-with-codex.md`](prompts/setup-with-codex.md) into Codex and it does the installs for you.

Stuck? Open Codex in the folder and paste:
*"Run `npm run setup`, then `npm run doctor`. Fix anything red and tell me when everything is green."*

### Prove it

```bash
npm run doctor                 # every required check green?
npm run pitch:test -- "your automation idea"   # runs a Flow with an AI agent step on YOUR org (about 30 s)
```

All green and PitchPilot printed a score? You are ready. Anything red: post the output in the workshop channel tonight.

---

## 1 · Get recording (0:15)

Skip the first line if you did the pre-work.

```bash
gh repo create my-app --template Yashsharma1911/codex-meetup --public --clone && cd my-app && npm install
entire enable --agent codex
entire status
```

No GitHub CLI? `git clone https://github.com/Yashsharma1911/codex-meetup my-app`, then
`cd my-app && rm -rf .git && npm install && entire enable --agent codex` (Entire offers to create the Git repo).
Publish it later with `gh repo create my-app --public --source . --push` or on github.com.

> **Public repo = public transcripts.** Entire pushes checkpoints (your prompts and Codex's replies)
> with your code. Never paste a key or secret into Codex. Before every push: `entire checkpoint list --outgoing`.
> Want them private? `entire configure --local --checkpoint-remote github:<you>/<private-repo>`.

## 2 · Ship v1 and the automation first (0:15)

Deploy the placeholder and the Flow now, so the hard part is done before you build anything.

```bash
npm run uipath:setup      # signs you in, names your app, creates YOUR OAuth app, fills uipath.json
git add -A && git commit -m "Connect to UiPath"
git push
npm run ship              # build → pack → publish → deploy the app
```

Open the URL it prints. You see a UiPath sign-in, then your placeholder. **You are live.**

Then, in a second terminal (it takes a few minutes, so let it run during the Codex primer):

```bash
npm run flow:ship         # creates the AutomationIdea entity, deploys the IdeaScorer Flow to Shared/IdeaIntake
git add -A && git commit -m "Deploy the Flow"   # only if it updated src/uipath/automation.json
npm run flow:test         # runs the Flow once with sample numbers and prints the score
```

`flow:test` printed a priority and a pitch? **Your automation runs.** Check Data Fabric → AutomationIdea for the record.

What `npm run ship` runs, if you ever need it by hand:

```bash
npm run build
uip codedapp pack dist --name <app> --version 1.0.<n> \
  --repository-url <repo-url> --repository-commit $(git rev-parse HEAD)
uip codedapp publish --name <app> --version 1.0.<n>
uip codedapp deploy --name <app> --path-name <app> --folder-path Shared
```

## 3 · Build with Codex (0:40 → 1:20)

```bash
codex
```

In Codex: `/permissions` → pick the option that lets Codex edit and run commands in this folder.
`AGENTS.md` already holds the UiPath rules, so you can skip `/init`.

Read the spec in [`prompts/projects.md`](prompts/projects.md), then paste the milestone prompts from
[`prompts/milestones.md`](prompts/milestones.md) one at a time. The app calls the Flow through two
helpers that are already written: `scoreIdea()` and `listIdeas()` in `src/uipath/ideas.ts`.
After every milestone, run the loop:

```bash
# in a second terminal
npm run dev                         # check the app on http://localhost:5173
git add -A && git commit -m "M1: core feature"
entire checkpoint list              # your prompt is now attached to that commit
npm run ship                        # whenever you want the live URL updated
```

## 4 · Trace it (1:25)

```bash
entire checkpoint list
entire checkpoint explain <id>      # the prompt, transcript and files behind a commit
```

Live app → package records the commit → commit carries an `Entire-Checkpoint` trailer → the prompt that built it.

## 5 · Share it (1:40)

1. Record a 30-second clip: the live URL (5s), using the app (15s), the Codex prompt (5s), `entire checkpoint list` (5s).
   macOS: Cmd+Shift+5. Windows: Win+Alt+R.
2. Draft the caption: `entire dispatch --local --agent codex`, then trim.
3. `entire checkpoint list --outgoing` and skim one transcript for secrets, then `git push`.
4. Post, and paste the link into the showcase wall.

```text
I built and shipped [app name] in a 2-hour workshop today.
- Built by prompting OpenAI Codex
- Every session tracked with Entire
- A UiPath Flow scores every idea and saves it to Data Fabric
- Deployed as a UiPath Coded App on my free UiPath Community org
Best prompt: "[your prompt]"
Code + sessions: [GitHub link]
#BuildInPublic #Codex #UiPath #[WorkshopTag]
```

The live URL asks visitors to sign in to your UiPath org, so lead the post with the clip and the repo.

---

## When you get stuck

| Symptom | Fix |
|---|---|
| `npm run doctor` shows red | Run the `fix:` line it prints. Still red: raise your red sticky. |
| `uip: command not found` | Open a new terminal. Still missing: `npm install -g @uipath/cli`. |
| `entire status` shows no Codex session | Quit Codex, run `entire agent add codex --force`, start Codex again and accept any hook or trust prompt. |
| Session stuck ACTIVE | `entire doctor`, then `entire clean --force`. |
| Codex keeps asking for approval | `/permissions` in Codex, pick a mode that can edit and run in this folder. |
| Setup cannot create the OAuth app | Follow the manual steps it prints (Admin → External Applications). |
| `clientId ... is not valid` on deploy | `uipath.json` has an ID from another org. Clear `clientId`, rerun `npm run uipath:setup`. |
| `routing name must be unique` | Name is taken: `npm run uipath:setup -- --name <app>-2`. |
| Publish says the version exists | Commit something new, then `npm run ship` again. |
| Deploy cannot find folder `Shared` | `UIPATH_FOLDER="<your folder>" npm run ship`, or run `uip codedapp deploy --name <app>` and pick one. |
| `flow:ship` cannot create the entity | Create `AutomationIdea` in Data Fabric with the fields in `automation/AutomationIdea.entity.json`, rerun. |
| `flow:ship` deploy stops in Draft | Read the `Instructions` it prints; ask the UiPath helper. Do not rerun with a new name. |
| `scoreIdea()` fails: not found / 404 | `src/uipath/automation.json` folder must match where the Flow landed (`flow:ship` prints it). |
| `scoreIdea()` fails: 401 / 403 | Scopes: rerun `npm run uipath:setup`, then sign out and in again in the app. |
| The Flow job ends Faulted | Orchestrator → Jobs → the IdeaScorer job shows why; usually the Data Fabric entity or its fields. |
| Flow cannot deploy on your org at all | Build a Plan B project from `prompts/projects.md`; ship it the same way. |
| Live page is blank, assets 404 | Absolute path somewhere (`/logo.svg`). Ask Codex to fix per AGENTS.md, commit, ship. |
| `invalid_redirect_uri` on localhost | `uip admin external-apps update <clientId> --redirect-uri "http://localhost:5173,http://localhost:5173/"` |

Changing the Flow (M4 stretch): `npm install -g @uipath/maestro-builder-sdk`, edit
`automation/IdeaIntake/IdeaScorer/.flow-sdk/IdeaScorer.flow.ts` with Codex, `npm run flow:build`, commit, `npm run flow:ship`.

Docs: [Coded Apps](https://uipath.github.io/uipath-typescript/coded-apps/getting-started/) ·
[uip CLI reference](https://uipath.github.io/uipath-typescript/coded-apps/cli-reference/) ·
[Entire](https://docs.entire.com) · [Codex CLI](https://developers.openai.com/codex/cli) ·
[UiPath skills](https://www.npmjs.com/package/@uipath/skills)

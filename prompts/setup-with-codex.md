# Set up with Codex (copy, paste, done)

New to UiPath? Let Codex do the installs. You need three things first:

1. **Node.js 22 LTS** and **Git**: https://nodejs.org and https://git-scm.com
2. **A free UiPath Community account**: sign up at https://cloud.uipath.com
3. **Codex**: `npm install -g @openai/codex`, then run `codex` and choose "Sign in with ChatGPT"

In Codex, run `/permissions` and allow network access and running commands, so the installs are not blocked.
Then paste the prompt below.

---

```text
Set up this machine for a UiPath + Codex + Entire build. Work step by step and tell me what you did after each step.

1. Clone https://github.com/Yashsharma1911/codex-meetup into a folder called codex-meetup and cd into it.
   If the folder already exists, use it and run git pull instead.
2. Read START.md and AGENTS.md so you know how this repo works.
3. Check that Node.js is 20.19 or newer and that Git is installed. If not, stop and tell me what to install.
4. Run `npm run setup`. It installs the UiPath CLI (uip) and its tools, the Flow SDK, the UiPath skills
   for Codex, the Codex CLI, the Entire CLI and the npm packages. It is safe to run again.
5. Run `npm run doctor`. For every red line, run the "fix" it prints, then run doctor again.
   Repeat until every required check is green.

Take care:
- If a global npm install fails with a permissions error (EACCES), fix npm's global folder as
  https://docs.npmjs.com/resolving-eacces-permissions-errors-when-installing-packages-globally describes.
  Do not use sudo unless I say yes.
- If a tool is installed but "not found", tell me to open a new terminal instead of reinstalling it.
- On Windows, use PowerShell, and ask me before running the Entire installer.
- Do NOT run `npm run login`, `uip login` or `entire enable` yourself. They need me (a browser sign-in
  and a Codex restart). Tell me to run them when you are done.
- Never ask me for, print or save a password, token, API key or client secret.
- Do not run `npm run ship`, `npm run flow:ship`, any deploy, or `uip agent debug` / `uip maestro flow debug`
  during setup. Agent runs use my UiPath credits.

When everything is green, give me exactly these next steps to run myself:
  npm run login                    # browser opens: pick my Community org, then DefaultTenant
  entire enable --agent codex      # then quit and start codex again in this folder
  npm run pitch:test -- "my idea"  # runs the PitchPilot agent Flow once on my org
```

---

## Things to know once you start building

- AI agents run on your Community plan's monthly credits (Admin → Licenses → Consumables). Test with single runs, never a loop.
- `uip agent init` writes `"maxTokens": 128000` into `agent.json`. Models with a lower limit (Claude Sonnet 4.5, for example)
  fail with "LLM provider rejected the request". Set it to `8000`.
- The sign-in window times out after 5 minutes. New orgs get a random name like `testabcd`: that one is yours.
- Public repo = public Entire transcripts. Never paste a key or password into Codex.

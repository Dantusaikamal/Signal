# Start here (5 steps)

**Rather let Codex do the installs?** Copy the prompt in [`prompts/setup-with-codex.md`](prompts/setup-with-codex.md) into Codex.

1. **Sign up for UiPath Community** (free): https://cloud.uipath.com. Use a personal email.
2. **Install Node.js 22 LTS and Git**: https://nodejs.org, https://git-scm.com.
3. **Get this repo**: `gh repo create my-app --template Yashsharma1911/codex-meetup --public --clone` (or `git clone https://github.com/Yashsharma1911/codex-meetup my-app`), then `cd my-app`.
4. **Install everything**: `npm run setup`. Then sign in: `npm run login` (UiPath), `codex` (ChatGPT), `entire enable --agent codex` (starts recording).
5. **Check**: `npm run doctor` all green, and `npm run pitch:test -- "your idea"` prints a score.

Stuck at any step? Open `codex` in the folder and paste:

> Run `npm run setup`, then `npm run doctor`. Fix anything red and tell me when everything is green.

Good to know
- AI agents run on your Community plan's monthly credits (Admin → Licenses → Consumables). A small test run is cheap; don't loop it.
- Sign-in opens a browser and times out after 5 minutes. New orgs get a random name like `testabcd`: that one is yours.
- Public repo = public Entire transcripts. Never paste a key or password into Codex.

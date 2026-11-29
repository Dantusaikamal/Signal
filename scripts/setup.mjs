// npm run setup — installs everything this workshop needs. Safe to run again: each step is skipped when done.
//
//   1. Checks Node.js 20.19+ and Git (you install those yourself)
//   2. Installs the UiPath CLI (uip), its tools and the Flow SDK
//   3. Installs the UiPath skills for Codex (so Codex knows Coded Apps, Flows and Agents)
//   4. Installs the Codex CLI and the Entire CLI
//   5. Installs this project's npm packages
//   6. Runs npm run doctor
//
// It does not sign you in. Afterwards: npm run login (UiPath), codex (ChatGPT), entire enable --agent codex.
import { c, run, capture, uipJson, versionOf, atLeast } from './lib.mjs'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

const isWindows = process.platform === 'win32'
const isMac = process.platform === 'darwin'
let problems = 0
const step = (s) => console.log(c.bold(`\n▸ ${s}`))
const ok = (s) => console.log(c.ok(`  ✔ ${s}`))
const bad = (s, fix) => {
  problems++
  console.log(c.bad(`  ✘ ${s}`) + (fix ? `\n    ${c.bold('fix:')} ${fix}` : ''))
}

// 1. Prerequisites
step('Prerequisites')
const node = versionOf(process.version)
if (!atLeast(node, [20, 19, 0])) {
  bad(`Node.js ${process.version} is too old`, 'Install Node.js 22 LTS from https://nodejs.org, then rerun npm run setup')
  process.exit(1)
}
ok(`Node.js ${process.version}`)
capture('git', ['--version']).ok ? ok('Git') : bad('Git not found', 'Install Git from https://git-scm.com')

// 2. UiPath CLI, tools, Flow SDK
step('UiPath CLI')
const uipVersion = versionOf(capture('uip', ['--version']).stdout)
if (atLeast(uipVersion, [1, 206, 0])) ok(`uip ${uipVersion.join('.')}`)
else if (run('npm', ['install', '-g', '@uipath/cli@latest'])) ok('uip installed')
else bad('Could not install the UiPath CLI', 'npm install -g @uipath/cli@latest   (on macOS/Linux a permissions error means: fix npm\'s global folder, see https://docs.npmjs.com/resolving-eacces-permissions-errors-when-installing-packages-globally)')

const TOOLS = [
  ['codedapp-tool', 'codedapp'],
  ['admin-tool', 'admin-tool'],
  ['maestro-tool', 'maestro'],
  ['solution-tool', 'solution'],
  ['orchestrator-tool', 'orchestrator'],
  ['data-fabric-tool', '@uipath/data-fabric-tool'],
  ['agent-tool', 'agent'],
]
const have = (uipJson(['tools', 'list']).json?.Data ?? []).map((t) => t.Name)
for (const [name, pkg] of TOOLS) {
  if (have.includes(name)) ok(`uip ${name}`)
  else if (run('uip', ['tools', 'install', pkg])) ok(`uip ${name} installed`)
  else bad(`uip ${name} did not install`, `uip tools install ${pkg}`)
}

const sdk = capture('npm', ['ls', '-g', '@uipath/maestro-builder-sdk', '--depth=0'])
if (sdk.ok && sdk.stdout.includes('maestro-builder-sdk')) ok('Flow SDK (@uipath/maestro-builder-sdk)')
else if (run('npm', ['install', '-g', '@uipath/maestro-builder-sdk'])) ok('Flow SDK installed')
else bad('Flow SDK did not install', 'npm install -g @uipath/maestro-builder-sdk')

// 3. UiPath skills for Codex
step('UiPath skills for Codex')
const skillDirs = [join(homedir(), '.agents', 'skills'), join(homedir(), '.codex', 'skills')]
if (skillDirs.some((d) => existsSync(join(d, 'uipath-maestro-flow')))) ok('UiPath skills')
else if (run('uip', ['skills', 'install', '--agent', 'codex'])) ok('UiPath skills installed')
else bad('UiPath skills did not install', 'uip skills install --agent codex')

// 4. Codex and Entire
step('Codex and Entire')
if (atLeast(versionOf(capture('codex', ['--version']).stdout), [0, 142, 0])) ok('Codex CLI')
else if (run('npm', ['install', '-g', '@openai/codex@latest'])) ok('Codex CLI installed')
else bad('Codex CLI did not install', 'npm install -g @openai/codex@latest')

if (capture('entire', ['version']).ok) ok('Entire CLI')
else {
  const brew = isMac && capture('brew', ['--version']).ok
  const installed = brew
    ? run('brew', ['install', '--cask', 'entireio/tap/entire'])
    : isWindows
      ? run('powershell', ['-NoProfile', '-Command', 'irm https://entire.com/install.ps1 | iex'])
      : run('bash', ['-c', 'curl -fsSL https://entire.com/install.sh | bash'])
  installed && capture('entire', ['version']).ok
    ? ok('Entire CLI installed')
    : bad('Entire CLI not found on PATH yet', isWindows
        ? 'irm https://entire.com/install.ps1 | iex   (then open a new terminal)'
        : 'curl -fsSL https://entire.com/install.sh | bash   (then open a new terminal)')
}

// 5. Project packages
step('Project packages')
if (existsSync('node_modules/@uipath/coded-apps-dev')) ok('npm packages')
else if (run('npm', ['install', '--no-audit', '--no-fund'])) ok('npm packages installed')
else bad('npm install failed', 'npm install')

// 6. Doctor
step('Checking everything')
run('node', ['scripts/doctor.mjs'])

console.log(problems
  ? c.bad(c.bold(`\n${problems} install step(s) need a hand. Run the "fix" lines above, open a new terminal, then npm run setup again.`))
  : c.ok(c.bold(`\nInstalls done. Next:
  npm run login                 # UiPath: a browser opens, pick your Community org
  codex                         # choose "Sign in with ChatGPT", then /quit
  entire enable --agent codex   # start recording your Codex sessions`)))
if (problems) process.exitCode = 1

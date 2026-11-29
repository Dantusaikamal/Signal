// npm run doctor — checks this laptop is ready for the workshop.
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { c, capture, uipJson, loginStatus, versionOf, atLeast } from './lib.mjs'

let failures = 0
let warnings = 0

const pass = (name, detail = '') => console.log(`${c.ok('✔')} ${name}${detail ? c.dim('  ' + detail) : ''}`)
const fail = (name, fix) => {
  failures++
  console.log(`${c.bad('✘')} ${name}\n    ${c.bold('fix:')} ${fix}`)
}
const warn = (name, fix) => {
  warnings++
  console.log(`${c.warn('!')} ${name}\n    ${c.bold('fix:')} ${fix}`)
}

function checkTool({ name, cmd, args, min, install, required = true }) {
  const res = capture(cmd, args)
  const version = versionOf(res.stdout || res.stderr)
  if (!res.ok || !version) {
    return required ? fail(`${name} not found`, install) : warn(`${name} not found (optional)`, install)
  }
  const shown = version.join('.')
  if (min && !atLeast(version, min)) {
    return fail(`${name} ${shown} is too old (need ${min.join('.')}+)`, install)
  }
  pass(name, shown)
}

console.log(c.bold('\nTools'))
checkTool({ name: 'Node.js', cmd: 'node', args: ['--version'], min: [20, 19, 0], install: 'Install Node.js 22 LTS from https://nodejs.org (Vite needs 20.19+ or 22.12+)' })
checkTool({ name: 'npm', cmd: 'npm', args: ['--version'], min: [8, 0, 0], install: 'Comes with Node.js; reinstall Node.js 20+' })
checkTool({ name: 'Git', cmd: 'git', args: ['--version'], install: 'Install Git from https://git-scm.com' })
checkTool({ name: 'GitHub CLI', cmd: 'gh', args: ['--version'], required: false, install: 'brew install gh  (or https://cli.github.com), then gh auth login' })
checkTool({ name: 'OpenAI Codex CLI', cmd: 'codex', args: ['--version'], min: [0, 142, 0], install: 'npm install -g @openai/codex@latest' })
checkTool({ name: 'Entire CLI', cmd: 'entire', args: ['version'], min: [0, 13, 0], install: 'brew install --cask entireio/tap/entire  (or curl -fsSL https://entire.com/install.sh | bash)' })
checkTool({ name: 'UiPath CLI (uip)', cmd: 'uip', args: ['--version'], min: [1, 206, 0], install: 'npm install -g @uipath/cli@latest' })

console.log(c.bold('\nUiPath CLI tools and Codex skills'))
const tools = uipJson(['tools', 'list'])
const names = (tools.json?.Data ?? []).map((t) => t.Name)
names.includes('codedapp-tool') ? pass('uip codedapp tool') : fail('uip codedapp tool missing', 'uip tools install codedapp')
names.includes('admin-tool') ? pass('uip admin tool') : fail('uip admin tool missing (creates your OAuth app)', 'uip tools install admin-tool')
for (const [tool, install] of [['maestro-tool', 'maestro'], ['solution-tool', 'solution'], ['orchestrator-tool', 'orchestrator'], ['data-fabric-tool', '@uipath/data-fabric-tool']]) {
  names.includes(tool) ? pass(`uip ${tool}`) : warn(`uip ${tool} missing (deploys the Flow)`, `uip tools install ${install}`)
}
names.includes('agent-tool') ? pass('uip agent-tool') : warn('uip agent-tool missing (builds and tests agents)', 'uip tools install agent')
const flowSdk = capture('npm', ['ls', '-g', '@uipath/maestro-builder-sdk', '--depth=0'])
flowSdk.ok && flowSdk.stdout.includes('maestro-builder-sdk')
  ? pass('Flow SDK')
  : warn('Flow SDK missing (Codex uses it to write Flows)', 'npm install -g @uipath/maestro-builder-sdk')

const skillDirs = [
  join(homedir(), '.agents', 'skills', 'uipath-coded-apps'),
  join(homedir(), '.codex', 'skills', 'uipath-coded-apps'),
  join(process.cwd(), '.agents', 'skills', 'uipath-coded-apps'),
]
skillDirs.some(existsSync)
  ? pass('UiPath skills for Codex')
  : warn('UiPath skills for Codex not found', 'uip skills install --agent codex')

console.log(c.bold('\nAccounts'))
const codexLogin = capture('codex', ['login', 'status'])
codexLogin.ok
  ? pass('Codex signed in', (codexLogin.stdout || codexLogin.stderr).split('\n')[0])
  : warn('Codex is not signed in', 'Run codex and choose "Sign in with ChatGPT"')

const gh = capture('gh', ['auth', 'status'])
if (!gh.missing) {
  gh.ok ? pass('GitHub CLI signed in') : warn('GitHub CLI not signed in', 'gh auth login')
}

const uip = loginStatus()
uip.loggedIn
  ? pass('UiPath signed in', `${uip.org} / ${uip.tenant}`)
  : warn('Not signed in to UiPath yet (fine before the workshop)', 'npm run login   (pick your Community org)')

console.log(c.bold('\nThis project'))
existsSync('node_modules/@uipath/coded-apps-dev') ? pass('Dependencies installed') : fail('Dependencies not installed', 'npm install')
capture('git', ['rev-parse', '--is-inside-work-tree']).ok
  ? pass('Git repository')
  : warn('Not a Git repository yet', 'entire enable --agent codex   (offers to create one)')
existsSync('.codex/hooks.json') && existsSync('.entire')
  ? pass('Entire is recording Codex here')
  : warn('Entire is not enabled in this folder yet', 'entire enable --agent codex   (then: entire status)')

console.log('')
if (failures === 0) {
  console.log(c.ok(c.bold(`All required checks passed${warnings ? ` (${warnings} to finish in the room)` : ''}. Green sticky up!`)))
} else {
  console.log(c.bad(c.bold(`${failures} required check(s) failed. Fix them, then run npm run doctor again.`)))
  process.exitCode = 1
}

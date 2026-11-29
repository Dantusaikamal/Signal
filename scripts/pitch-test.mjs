// npm run pitch:test -- "your idea" — runs the PitchPilot Flow (it has an AI agent step) once on
// your UiPath org and prints the score, the UiPath product that fits, and a post for X.
// It is a debug run: the Flow is uploaded to Studio Web and runs there. Nothing is deployed.
import { c, runJson, loginStatus } from './lib.mjs'

const idea = process.argv.slice(2).join(' ').trim() ||
  'A bot that reads supplier invoices from Outlook, checks them against purchase orders, and flags mismatches to finance in Teams.'
if (!loginStatus().loggedIn) {
  console.log(c.bad('Not signed in to UiPath. Run: npm run login'))
  process.exit(1)
}
console.log(c.bold(`Running PitchPilot on: "${idea}"`))
process.chdir('automation/PitchPilot')
runJson('uip', ['solution', 'resources', 'refresh', '--solution-folder', '.'])
const res = runJson('uip', ['maestro', 'flow', 'debug', 'PitchPilot',
  '--inputs', JSON.stringify({ idea }),
  '--log-level', 'error',
  '--output-filter', '{status:finalStatus,url:studioWebUrl,score:variables.globals.score,product:variables.globals.product,why:variables.globals.why,post:variables.globals.post,incidents:incidents}',
])
const d = res.json?.Data
if (!res.ok || d?.status !== 'Completed') {
  console.log(c.bad('The run did not complete:'))
  console.log(res.text)
  process.exit(1)
}
console.log(`
${c.ok('✔ Completed')}
  Score:   ${d.score}/10
  Product: ${d.product}
  Why:     ${d.why}
  Post:    ${d.post}

  Open it in Studio Web: ${d.url}`)

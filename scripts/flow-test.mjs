// npm run flow:test — runs the deployed IdeaScorer Flow once with sample numbers and prints its output.
import { c, uipJson, runJson, readJson, findObject, pick } from './lib.mjs'

const cfg = readJson('src/uipath/automation.json')
const sample = {
  title: 'Copy invoice data into the ERP',
  submittedBy: 'flow:test',
  minutesPerRun: 15,
  runsPerWeek: 40,
  people: 3,
  hourlyCost: 35,
  buildDays: 5,
}

const list = uipJson(['maestro', 'flow', 'process', 'list', '--folder-path', cfg.folderPath])
const proc = findObject(list.json?.Data, (o) => JSON.stringify(Object.values(o)).includes(cfg.processName) && pick(o, 'processKey', 'key'))
const processKey = pick(proc, 'processKey', 'key')
const folderKey = pick(proc, 'folderKey')
if (!processKey || !folderKey) {
  console.log(c.bad(`Could not find ${cfg.processName} in ${cfg.folderPath}. Did npm run flow:ship succeed?`))
  console.log(list.stdout || list.stderr)
  process.exit(1)
}

const res = runJson('uip', ['maestro', 'flow', 'process', 'run', String(processKey), String(folderKey), '--inputs', JSON.stringify(sample), '--wait', '--timeout', '180'])
if (!res.ok) {
  console.log(c.bad('The run failed:'))
  console.log(res.text)
  process.exit(1)
}
console.log(JSON.stringify(res.json?.Data ?? res.json, null, 2))
console.log(c.ok(c.bold('\n✔ Your automation ran. Check Data Fabric → AutomationIdea for the new record.')))

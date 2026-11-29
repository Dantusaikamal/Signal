// npm run flow:ship — deploys the automation behind the app to YOUR Community org:
//   1. the AutomationIdea entity in Data Fabric (created once)
//   2. the IdeaScorer Flow, as the IdeaIntake solution in folder Shared/IdeaIntake
// and writes that folder into src/uipath/automation.json so the app can start the Flow.
//
// Env: UIPATH_FOLDER  parent folder for the solution folder (default: Shared)
// Flag: --allow-dirty  deploy with uncommitted changes
import { c, run, runJson, uipJson, git, loginStatus, readJson, writeJson, pick } from './lib.mjs'

const SOLUTION_DIR = 'automation/IdeaIntake'
const SOLUTION = 'IdeaIntake'
const FLOW = 'IdeaScorer'
const ENTITY = 'AutomationIdea'
const parent = process.env.UIPATH_FOLDER || 'Shared'
const allowDirty = process.argv.includes('--allow-dirty')
const stop = (msg) => {
  console.log(c.bad(msg))
  process.exit(1)
}

const status = loginStatus()
if (!status.loggedIn) stop('Not signed in to UiPath. Run: uip login')
if (git(['status', '--porcelain']).stdout && !allowDirty) stop('Commit first: git add -A && git commit -m "Update the flow"')

// 0. CLI tools this needs
const have = (uipJson(['tools', 'list']).json?.Data ?? []).map((t) => t.Name)
for (const [name, pkg] of [['maestro-tool', 'maestro'], ['solution-tool', 'solution'], ['orchestrator-tool', 'orchestrator'], ['data-fabric-tool', '@uipath/data-fabric-tool']]) {
  if (!have.includes(name)) run('uip', ['tools', 'install', pkg])
}

// 1. Data Fabric entity
const entities = uipJson(['df', 'entities', 'list'])
if (!entities.ok) stop('Could not list Data Fabric entities. Is Data Fabric enabled on your tenant?\n' + (entities.stderr || entities.stdout))
if (JSON.stringify(entities.json ?? {}).includes(`"${ENTITY}"`)) {
  console.log(c.ok(`✔ Data Fabric entity ${ENTITY} exists`))
} else if (!run('uip', ['df', 'entities', 'create', ENTITY, '--file', 'automation/AutomationIdea.entity.json'])) {
  stop(`Could not create the ${ENTITY} entity. Create it in Data Fabric with the fields in automation/AutomationIdea.entity.json, then rerun.`)
}

// 2. Validate, pack, publish
const version = `1.0.${git(['rev-list', '--count', 'HEAD']).stdout || '0'}`
console.log(c.bold(`\nDeploying ${SOLUTION} v${version} → ${status.org}/${status.tenant}, under "${parent}"`))
if (!run('uip', ['maestro', 'flow', 'validate', `${SOLUTION_DIR}/${FLOW}/${FLOW}.flow`])) stop('The flow does not validate. Ask Codex to fix it with the UiPath skills.')
if (!run('uip', ['solution', 'resources', 'refresh', '--solution-folder', SOLUTION_DIR])) stop('Resource refresh failed.')
if (!run('uip', ['solution', 'pack', SOLUTION_DIR, '.uipath/solution', '--version', version])) stop('Pack failed.')
if (!run('uip', ['solution', 'publish', `.uipath/solution/${SOLUTION}_${version}.zip`])) {
  stop('Publish failed. If the version exists, make a new commit and run flow:ship again.')
}

// 3. Deploy (first time) or upgrade (every time after)
const list = uipJson(['solution', 'deploy', 'list'])
const deployed = JSON.stringify(list.json?.Data ?? []).includes(`"${SOLUTION}"`)
const cfg = readJson('src/uipath/automation.json')
if (deployed) {
  if (!run('uip', ['solution', 'deploy', 'upgrade', '--name', SOLUTION, '--package-name', SOLUTION, '--version', version])) {
    stop('Upgrade failed. Read the Instructions above; a deployment left in Draft is explained there.')
  }
  console.log(c.ok(c.bold(`\n✔ ${FLOW} upgraded to v${version} in ${cfg.folderPath}`)))
} else {
  const res = runJson('uip', ['solution', 'deploy', 'run', '-n', SOLUTION, '--package-name', SOLUTION, '--package-version', version,
    '--folder-name', SOLUTION, '--parent-folder-path', parent])
  if (!res.ok) stop('Deploy failed:\n' + (res.json?.Message ?? '') + '\n' + (res.json?.Instructions ?? res.text))
  const data = res.json?.Data ?? {}
  let folderPath = String(pick(data, 'FolderPath') ?? `${parent}/${SOLUTION}`)
  if (!folderPath.startsWith(parent + '/')) folderPath = `${parent}/${folderPath}`
  if (cfg.folderPath !== folderPath) {
    cfg.folderPath = folderPath
    writeJson('src/uipath/automation.json', cfg)
    console.log(c.warn(`Folder is ${folderPath}; saved to src/uipath/automation.json. Commit it.`))
  }
  if (pick(data, 'ActivationStatus') && pick(data, 'ActivationStatus') !== 'SuccessfulActivate') {
    console.log(c.warn('Deployment needs activation: ' + JSON.stringify(pick(data, 'NextSteps') ?? pick(data, 'ActivationStatus'))))
  }
  console.log(c.ok(c.bold(`\n✔ ${FLOW} deployed to ${folderPath}`)))
}
console.log(c.dim('  Try it: npm run flow:test'))

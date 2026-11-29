// npm run uipath:setup — connects this project to YOUR UiPath Community org.
//
// 1. Signs you in (uip login) if needed
// 2. Picks a URL-safe app name and checks it is free in your org
// 3. Creates a non-confidential OAuth app (External Application) in your org
// 4. Writes clientId, scopes, org and tenant into uipath.json
//
// Every Community org is separate, so each attendee creates their own OAuth app.
// A client ID from someone else's org will not work in yours.
//
// Scopes: start the IdeaScorer Flow and read its job (OR.*), read the idea board (DataFabric.*).
//
// Options:
//   --name <handle-idea>   app name / URL path (otherwise you are asked)
//   --data-fabric-write    also let the app write Data Fabric records itself
import { c, run, uipJson, loginStatus, readJson, writeJson, ask, slugify } from './lib.mjs'

const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const option = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}

const BASE_SCOPES = ['OR.Execution', 'OR.Jobs', 'OR.Folders.Read', 'DataFabric.Schema.Read', 'DataFabric.Data.Read']
const WRITE_SCOPES = ['DataFabric.Data.Write']
const REDIRECTS = 'http://localhost:5173,http://localhost:5173/'

const pkg = readJson('package.json')
const cfg = readJson('uipath.json')

// 1. Sign in
let status = loginStatus()
if (!status.loggedIn) {
  console.log(c.bold('Signing you in to UiPath. A browser window opens; pick your Community org.'))
  if (!run('uip', ['login', '--interactive'])) {
    console.log(c.bad('Login failed. Run "uip login" yourself, then rerun npm run uipath:setup.'))
    process.exit(1)
  }
  status = loginStatus()
}
console.log(c.ok(`✔ Signed in: ${status.org} / ${status.tenant}`))

// 2. App name = package name = URL path
// A name already in package.json is yours from an earlier run, so it is not re-checked.
let name = option('--name') ? '' : pkg.name !== 'build-ship-starter' ? pkg.name : ''
let suggestion = option('--name')
while (!name) {
  const answer = slugify(suggestion || (await ask('App name for your URL, e.g. maria-roi-calc: ')))
  suggestion = ''
  if (!answer) continue
  const check = uipJson(['codedapp', 'validate', '--path-name', answer])
  const data = check.json?.Data ?? {}
  const available = data.Available ?? data.available
  if (available === false) {
    console.log(c.warn(`"${answer}" is taken in your org. Try another, e.g. ${answer}-2`))
    continue
  }
  if (!check.ok) console.log(c.warn('Could not check the name (continuing): ' + (check.stderr || check.stdout).split('\n')[0]))
  name = answer
}
name = slugify(name)
pkg.name = name
writeJson('package.json', pkg)
console.log(c.ok(`✔ App name: ${name}`))

// 3. OAuth app (External Application)
const scopes = [...BASE_SCOPES, ...(flag('--data-fabric-write') ? WRITE_SCOPES : [])]
const tools = uipJson(['tools', 'list'])
if (!(tools.json?.Data ?? []).some((t) => t.Name === 'admin-tool')) {
  run('uip', ['tools', 'install', 'admin-tool'])
}

if (cfg.clientId) {
  if (flag('--data-fabric-write')) {
    console.log('Updating scopes on your existing OAuth app…')
    const upd = uipJson(['admin', 'external-apps', 'update', cfg.clientId, '--user-scope', scopes.join(',')])
    if (!upd.ok) {
      console.log(c.bad('Could not update scopes:\n' + (upd.stderr || upd.stdout)))
      process.exit(1)
    }
  }
  console.log(c.ok(`✔ Using existing OAuth app ${cfg.clientId}`))
} else {
  console.log('Creating your OAuth app in UiPath…')
  const created = uipJson([
    'admin', 'external-apps', 'create', `${name} (workshop)`,
    '--non-confidential',
    '--user-scope', scopes.join(','),
    '--redirect-uri', REDIRECTS,
  ])
  const d = created.json?.Data ?? {}
  const id = d.id ?? d.Id ?? d.clientId ?? d.ClientId ?? d.applicationId ?? d.ApplicationId
  if (!created.ok || !id) {
    console.log(c.bad('Could not create the OAuth app automatically:'))
    console.log(created.stderr || created.stdout)
    console.log(`\nCreate it by hand (2 minutes):
  1. Open https://cloud.uipath.com → Admin → External Applications → Add application
  2. Name: ${name}; type: Non-Confidential application
  3. Add scopes (user scopes): ${BASE_SCOPES.join(', ')}
  4. Redirect URL: http://localhost:5173  (press Enter), and http://localhost:5173/
  5. Add, copy the App ID, paste it into uipath.json as "clientId", rerun this script.`)
    process.exit(1)
  }
  cfg.clientId = id
  console.log(c.ok(`✔ OAuth app created: ${id}`))
}

// 4. uipath.json
cfg.scope = scopes.join(' ')
cfg.orgName = status.org
cfg.tenantName = status.tenant
cfg.baseUrl = cfg.baseUrl || 'https://api.uipath.com'
cfg.redirectUri = cfg.redirectUri || 'http://localhost:5173'
writeJson('uipath.json', cfg)
console.log(c.ok('✔ uipath.json updated (it holds no secrets; commit it)'))

console.log(`
${c.bold('Next:')}
  git add -A && git commit -m "Connect to UiPath"
  npm run ship        # the app
  npm run flow:ship   # the automation behind it (second terminal; takes a few minutes)
`)

// npm run ship — build → pack → publish → deploy to your UiPath Community org.
//
// The version is 1.0.<number of commits>, so every commit you ship gets a new
// version and the package records the exact commit it was built from.
// That commit carries the Entire checkpoint, which links back to your prompts.
//
// Env: UIPATH_FOLDER  Orchestrator folder to deploy into (default: Shared)
// Flag: --allow-dirty  ship even with uncommitted changes (not recommended)
import { existsSync } from 'node:fs'
import { c, run, git, loginStatus, readJson } from './lib.mjs'

const allowDirty = process.argv.includes('--allow-dirty')
const folder = process.env.UIPATH_FOLDER || 'Shared'
const pkg = readJson('package.json')
const cfg = readJson('uipath.json')
const name = pkg.name

const stop = (msg) => {
  console.log(c.bad(msg))
  process.exit(1)
}

// Preflight
if (name === 'build-ship-starter' || !cfg.clientId) stop('Run npm run uipath:setup first.')
const status = loginStatus()
if (!status.loggedIn) stop('Not signed in to UiPath. Run: uip login')

const dirty = git(['status', '--porcelain']).stdout
if (dirty && !allowDirty) {
  stop('You have uncommitted changes. Commit first so the live app maps to a commit (and its Entire checkpoint):\n  git add -A && git commit -m "Describe this milestone"')
}

const count = git(['rev-list', '--count', 'HEAD']).stdout || '0'
const version = `1.0.${count}`
const commit = git(['rev-parse', 'HEAD']).stdout
const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']).stdout
const remote = git(['remote', 'get-url', 'origin']).stdout.replace(/^git@github\.com:/, 'https://github.com/').replace(/\.git$/, '')

const appConfig = readJson('.uipath/app.config.json', {})
const firstDeploy = !appConfig.deploymentId

console.log(c.bold(`\nShipping ${name} v${version} → ${status.org}/${status.tenant}, folder "${folder}"`))

// 1. Build
if (!run('npm', ['run', 'build'])) stop('Build failed. Ask Codex: "npm run build fails, fix it."')
if (!existsSync('dist/index.html')) stop('dist/index.html is missing after the build.')

// 2. Pack (local; records the commit inside the .nupkg)
const packArgs = ['codedapp', 'pack', 'dist', '--name', name, '--version', version, '--description', `${name} - developer intelligence`]
if (remote) packArgs.push('--repository-url', remote, '--repository-commit', commit, '--repository-branch', branch)
if (!run('uip', packArgs)) stop('Pack failed. Check uipath.json has a clientId.')

// 3. Publish (uploads the package to Orchestrator and registers the app)
if (!run('uip', ['codedapp', 'publish', '--name', name, '--version', version])) {
  stop(`Publish failed. If it says the version already exists, make a new commit and ship again.`)
}

// 4. Deploy (first time creates the URL; later runs upgrade in place)
const deployArgs = ['codedapp', 'deploy', '--name', name, '--folder-path', folder]
if (firstDeploy) deployArgs.push('--path-name', name)
if (!run('uip', deployArgs)) {
  stop(`Deploy failed.
  - "routing name must be unique": rerun npm run uipath:setup with --name ${name}-2
  - folder not found: set UIPATH_FOLDER to a folder you have, or run: uip codedapp deploy --name ${name}`)
}

console.log(c.ok(c.bold(`\n✔ Live: https://${status.org}.uipath.host/${name}`)))
console.log(c.dim(`  v${version} · commit ${commit.slice(0, 7)} · run "entire checkpoint list" to see the prompts behind it`))

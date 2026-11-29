// npm run login — signs you in to your UiPath Community org with the uip CLI.
import { c, run, loginStatus } from './lib.mjs'

const before = loginStatus()
if (before.loggedIn && !process.argv.includes('--again')) {
  console.log(c.ok(`✔ Already signed in: ${before.org} / ${before.tenant}`))
  console.log(c.dim('  Wrong org? npm run login -- --again'))
  process.exit(0)
}
console.log(c.bold(`A browser opens. Sign in with the account you used for UiPath Community.
If it asks for an organization, pick your Community org (new orgs get a random name, like "testabcd").
Then pick the tenant DefaultTenant.`))
if (!run('uip', ['login', '--interactive'])) {
  console.log(c.bad('Sign-in did not finish. Run npm run login again (the browser window times out after 5 minutes).'))
  process.exit(1)
}
const after = loginStatus()
after.loggedIn
  ? console.log(c.ok(`\n✔ Signed in: ${after.org} / ${after.tenant}`))
  : (console.log(c.bad('Not signed in. Run npm run login again.')), (process.exitCode = 1))

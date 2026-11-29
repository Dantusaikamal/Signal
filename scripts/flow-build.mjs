// npm run flow:build — after editing automation/IdeaIntake/IdeaScorer/.flow-sdk/IdeaScorer.flow.ts:
// check the source, compile it to IdeaScorer.flow, validate it. Needs the Flow builder SDK:
//   npm install -g @uipath/maestro-builder-sdk
import { c, run } from './lib.mjs'
import { chdir } from 'node:process'

chdir('automation/IdeaIntake/IdeaScorer')
const ok =
  run('uip', ['maestro', 'flow', 'check', '.flow-sdk/IdeaScorer.flow.ts', '--source']) &&
  run('uip', ['maestro', 'flow', 'compile', '.flow-sdk/IdeaScorer.flow.ts', '-o', 'IdeaScorer.flow']) &&
  run('uip', ['maestro', 'flow', 'validate', 'IdeaScorer.flow'])
console.log(ok ? c.ok(c.bold('\n✔ Flow compiled and valid. Commit, then npm run flow:ship')) : c.bad('\nFix the errors above (ask Codex), then run npm run flow:build again.'))
process.exitCode = ok ? 0 : 1

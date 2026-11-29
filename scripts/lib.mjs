// Shared helpers for doctor, uipath-setup and ship. Node 20+, no dependencies.
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'

const isWindows = process.platform === 'win32'

export const c = {
  ok: (s) => `\x1b[32m${s}\x1b[0m`,
  warn: (s) => `\x1b[33m${s}\x1b[0m`,
  bad: (s) => `\x1b[31m${s}\x1b[0m`,
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
}

function quote(arg) {
  // Only used on Windows, where npm-installed CLIs are .cmd shims and need a shell.
  return /[\s"&|<>^]/.test(arg) ? `"${arg.replace(/"/g, '\\"')}"` : arg
}

/** Run a command and capture its output. Never throws. */
export function capture(cmd, args = []) {
  const res = isWindows
    ? spawnSync([cmd, ...args].map(quote).join(' '), { shell: true, encoding: 'utf8' })
    : spawnSync(cmd, args, { encoding: 'utf8' })
  return {
    ok: res.status === 0,
    status: res.status,
    stdout: (res.stdout || '').trim(),
    stderr: (res.stderr || '').trim(),
    missing: res.error?.code === 'ENOENT' || (isWindows && res.status === 1 && /not recognized/i.test(res.stderr || '')),
  }
}

/** Run a command with the terminal attached (so prompts and browser logins work). */
export function run(cmd, args = []) {
  console.log(c.dim(`\n$ ${[cmd, ...args].join(' ')}`))
  const res = isWindows
    ? spawnSync([cmd, ...args].map(quote).join(' '), { shell: true, stdio: 'inherit' })
    : spawnSync(cmd, args, { stdio: 'inherit' })
  return res.status === 0
}

/** Parse the JSON envelope the uip CLI prints ({ Result, Code, Data }). */
export function uipJson(args) {
  const res = capture('uip', [...args, '--output', 'json'])
  const text = res.stdout || res.stderr
  try {
    const start = text.indexOf('{')
    return { ...res, json: JSON.parse(text.slice(start)) }
  } catch {
    return { ...res, json: null }
  }
}

export function loginStatus() {
  const res = uipJson(['login', 'status'])
  const data = res.json?.Data ?? {}
  const loggedIn = !!data.Status && !/not logged in/i.test(data.Status)
  return { loggedIn, org: data.Organization, tenant: data.Tenant, raw: data }
}

export function readJson(path, fallback = {}) {
  if (!existsSync(path)) return fallback
  return JSON.parse(readFileSync(path, 'utf8'))
}

export function writeJson(path, value) {
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n')
}

export async function ask(question, fallback = '') {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = (await rl.question(question)).trim()
  rl.close()
  return answer || fallback
}

export function git(args) {
  return capture('git', args)
}

export function versionOf(text) {
  const m = String(text).match(/(\d+)\.(\d+)\.(\d+)/)
  return m ? m.slice(1).map(Number) : null
}

export function atLeast(found, min) {
  if (!found) return false
  for (let i = 0; i < 3; i++) {
    if (found[i] > min[i]) return true
    if (found[i] < min[i]) return false
  }
  return true
}

export function slugify(s) {
  return String(s)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

/** Run with progress (stderr) shown live and stdout captured, then parse the uip JSON envelope. */
export function runJson(cmd, args = []) {
  console.log(c.dim(`\n$ ${[cmd, ...args].join(' ')}`))
  const all = [...args, '--output', 'json']
  const res = isWindows
    ? spawnSync([cmd, ...all].map(quote).join(' '), { shell: true, encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] })
    : spawnSync(cmd, all, { encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] })
  const text = (res.stdout || '').trim()
  let json = null
  try {
    json = JSON.parse(text.slice(text.indexOf('{')))
  } catch {
    // not JSON; caller shows text
  }
  return { ok: res.status === 0, json, text }
}

/** Depth-first search for the first object that satisfies `test`. */
export function findObject(value, test) {
  if (value && typeof value === 'object') {
    if (!Array.isArray(value) && test(value)) return value
    for (const child of Object.values(value)) {
      const hit = findObject(child, test)
      if (hit) return hit
    }
  }
  return null
}

/** Read a field by any of several names, ignoring case. */
export function pick(obj, ...names) {
  if (!obj) return undefined
  const lower = Object.fromEntries(Object.entries(obj).map(([k, v]) => [k.toLowerCase(), v]))
  for (const n of names) if (lower[n.toLowerCase()] !== undefined) return lower[n.toLowerCase()]
  return undefined
}

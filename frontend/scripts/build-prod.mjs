/**
 * Production build runner — resolves the environment variables, then runs the
 * build and the prerender step.
 *
 * Why this file exists (two separate traps, both of them silent):
 *
 * 1. These VITE_* vars are marked "Sensitive" on Vercel, so `vercel build` and
 *    `vercel env pull` return only the NAMES — the values come back empty.
 *
 * 2. Vercel also injects those same empty values into the build's process.env,
 *    and Vite gives process.env PRECEDENCE over .env files (it assumes they were
 *    supplied inline). The result: even when .env.production holds the correct
 *    values, the empty strings override them.
 *
 * In both cases the build still succeeded and shipped a bundle with no Firebase
 * config and no VITE_API_URL — Google Sign-In broken, and every API call sent to
 * a relative /api path. No error was raised anywhere.
 *
 * So this script:
 *   - collects non-empty values from every source
 *   - FAILS the build if any required var is missing
 *   - strips the empty VITE_* entries from the child process env and sets the
 *     correct values
 *   - then runs the build and the prerender
 */
import { readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const VERCEL_ENV = join(ROOT, '.vercel', '.env.production.local')
const VITE_ENV = join(ROOT, '.env.production')

const REQUIRED = [
  'VITE_API_URL',
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
]

/** Parses .env format; skips empty values. */
function parseEnv(text) {
  const out = {}
  for (const line of text.split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/)
    if (!m) continue
    let v = m[2].trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1)
    }
    if (v.trim()) out[m[1]] = v
  }
  return out
}

const readIfExists = (p) => (existsSync(p) ? parseEnv(readFileSync(p, 'utf8')) : {})

const fromProcess = Object.fromEntries(
  Object.entries(process.env).filter(([k, v]) => k.startsWith('VITE_') && v && v.trim()),
)
const fromVercelFile = readIfExists(VERCEL_ENV)
const fromViteFile = readIfExists(VITE_ENV)

// Order: file values first, then the real (non-empty) values from process.env.
const resolved = { ...fromVercelFile, ...fromViteFile, ...fromProcess }

const used = [
  Object.keys(fromProcess).length && `process.env (${Object.keys(fromProcess).length})`,
  Object.keys(fromViteFile).length && `.env.production (${Object.keys(fromViteFile).length})`,
  Object.keys(fromVercelFile).length && `.vercel/.env.production.local (${Object.keys(fromVercelFile).length})`,
].filter(Boolean)

console.log(`[build-prod] env sources: ${used.join(', ') || 'none'}`)

const missing = REQUIRED.filter((k) => !resolved[k])
if (missing.length) {
  console.error('')
  console.error('[build-prod] BUILD HALTED — the following environment variables are missing:')
  missing.forEach((k) => console.error(`               - ${k}`))
  console.error('')
  console.error('  Without them Google Sign-In will break and API calls will be')
  console.error('  sent to a relative /api path.')
  console.error('')
  console.error('  These vars are marked Sensitive on Vercel, so their values cannot')
  console.error('  be pulled. For a local build, create frontend/.env.production')
  console.error('  (gitignored) and fill in the values — all of it is public client')
  console.error('  config (Firebase Console > Project Settings > Your apps).')
  console.error('')
  process.exit(1)
}

// Child process environment: drop the empty VITE_* entries, then set the correct
// values. This step matters most — otherwise Vercel's empty strings override
// .env.production and the bundle is built with empty config, silently.
const childEnv = { ...process.env }
for (const key of Object.keys(childEnv)) {
  if (key.startsWith('VITE_') && !String(childEnv[key]).trim()) delete childEnv[key]
}
Object.assign(childEnv, resolved)

// Raise the heap for the children. `tsc && vite build` and the Playwright
// prerender both run close to the default ceiling on an 8 GB machine, and when
// they cross it Node aborts mid-build rather than degrading — on the prerender
// step that means a deploy that looks fine but ships un-prerendered HTML.
//
// Set here rather than as `NODE_OPTIONS=... npm run build` in package.json,
// because that inline-assignment syntax is POSIX-only and would break the build
// for anyone running it from cmd.exe or PowerShell. Appended, so an explicitly
// supplied NODE_OPTIONS still wins.
if (!/--max-old-space-size/.test(childEnv.NODE_OPTIONS ?? '')) {
  childEnv.NODE_OPTIONS = `${childEnv.NODE_OPTIONS ?? ''} --max-old-space-size=1200`.trim()
}

console.log(`[build-prod] ok — ${REQUIRED.length}/${REQUIRED.length} required vars set`)

function run(label, args) {
  console.log(`[build-prod] ${label}...`)
  const res = spawnSync('npm', args, { stdio: 'inherit', env: childEnv, shell: true, cwd: ROOT })
  if (res.status !== 0) process.exit(res.status ?? 1)
}

// Runs first: it is the cheapest step and catches a blog article that would
// otherwise build fine and then silently never be prerendered or indexed.
run('check:blog', ['run', 'check:blog'])
run('build', ['run', 'build'])
run('prerender', ['run', 'prerender'])

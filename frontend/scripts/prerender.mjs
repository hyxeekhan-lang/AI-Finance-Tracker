/**
 * Prerender — produces real HTML for the public pages.
 *
 * The problem: this app is a client-rendered SPA, so crawlers (Google, AdSense)
 * received only an empty <div id="root"> with no content.
 *
 * The fix: after the build, open each public route in headless Chromium, wait for
 * React to render, and write the complete HTML to dist/<route>/index.html. Vercel
 * serves the static file ahead of the rewrite, so the crawler gets the full
 * content while the SPA still behaves normally in the browser.
 *
 * Routes come from sitemap.xml — add a new page to the sitemap and the prerender
 * will pick it up automatically.
 *
 * To run:  npm run build && npm run prerender
 * (or simply: npm run build:prod)
 */
import { createServer } from 'node:http'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { extname, join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const DIST = join(ROOT, 'dist')
const SITEMAP = join(DIST, 'sitemap.xml')
const ORIGIN = 'https://aifinancepk.site'
const PORT = 4178

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

/** Serves dist/, with an SPA fallback. */
function startServer() {
  const server = createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname)
      let filePath = join(DIST, urlPath)

      // Directory ya unknown route -> index.html (SPA fallback)
      if (!extname(urlPath) || !existsSync(filePath)) {
        filePath = join(DIST, 'index.html')
      }

      const body = await readFile(filePath)
      res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] ?? 'application/octet-stream' })
      res.end(body)
    } catch {
      res.writeHead(404).end('not found')
    }
  })
  return new Promise((resolve) => server.listen(PORT, () => resolve(server)))
}

/**
 * These routes are not in the sitemap (they should not appear in search results),
 * but they still need to be prerendered.
 *
 * The reason: any route that is not prerendered gets index.html from Vercel's SPA
 * rewrite — and index.html is now the prerendered landing page. That made /login
 * and /register serve content identical to the homepage, so Google treated them
 * as duplicates and filed them under "Discovered - currently not indexed".
 *
 * Giving them their own HTML with noindex removes the duplicate signal.
 * aur Google ka crawl budget asli content par lage.
 */
const NOINDEX_ROUTES = ['/login', '/register', '/verify-email', '/forgot-password', '/reset-password']

/** Extracts every public route from sitemap.xml. */
async function readRoutes() {
  const xml = await readFile(SITEMAP, 'utf8')
  const routes = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)]
    .map((m) => m[1].replace(ORIGIN, '').trim())
    .map((p) => (p === '' ? '/' : p.replace(/\/$/, '') || '/'))
  return [...new Set([...routes, ...NOINDEX_ROUTES])]
}

async function main() {
  if (!existsSync(DIST)) {
    console.error('[prerender] dist/ not found — run `npm run build` first.')
    process.exit(1)
  }

  // If Chromium is unavailable, do not fail the build — warn and exit.
  // (No browser is present on Vercel's remote build.)
  let chromium
  try {
    ({ chromium } = await import('playwright'))
  } catch {
    console.warn('[prerender] SKIPPED — playwright is not installed.')
    return
  }

  let browser
  try {
    browser = await chromium.launch()
  } catch (err) {
    console.warn('[prerender] SKIPPED — Chromium failed to launch:', err.message.split('\n')[0])
    console.warn('[prerender] The site will still deploy, but WITHOUT prerendering (crawlers will receive empty HTML).')
    return
  }

  const routes = await readRoutes()
  const noindex = new Set(NOINDEX_ROUTES)
  const server = await startServer()
  console.log(`[prerender] Prerendering ${routes.length} routes (${noindex.size} noindex)...`)

  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  // The ads network request slows the prerender down — block it.
  await page.route('**/*', (route) => {
    const url = route.request().url()
    if (url.includes('googlesyndication') || url.includes('doubleclick')) return route.abort()
    return route.continue()
  })

  let ok = 0
  const failed = []

  // The page can reload between content mounting and capture while an async
  // third-party script (Monetag tag, fonts) is still loading — Playwright
  // then throws "Execution context was destroyed, most likely because of a
  // navigation" and the route is lost for the whole build. Retrying is cheap:
  // goto uses domcontentloaded, so a navigation race just re-runs the capture.
  const CAPTURE_RETRIES = 4
  const isNavRace = (err) =>
    /Execution context was destroyed|most likely because of a navigation/i.test(err.message ?? '')

  for (const route of routes) {
    for (let attempt = 0; attempt < CAPTURE_RETRIES; attempt++) {
      try {
        // `domcontentloaded` not `networkidle` — the app's auth/API warm-up calls
        // (loadUser/warmUpBackend) hit the live backend, and when that backend is
        // slow the XHR stays pending so `networkidle` never fires and the route
        // times out (seen on /blog and /register). Public pages render regardless
        // of those API calls, so waiting on networkidle only added flakiness.
        // `domcontentloaded` fires on HTML parse; the waitForFunction below is the
        // real gate for React having mounted.
        await page.goto(`http://localhost:${PORT}${route}`, { waitUntil: 'domcontentloaded', timeout: 45000 })
        // Wait for React to mount.
        await page.waitForFunction(() => {
          const el = document.getElementById('root')
          return el && el.textContent.trim().length > 200
        }, { timeout: 30000 })

        // Let the scroll-triggered (whileInView) animations finish, otherwise
        // content below the fold is captured at opacity: 0.
        await page.evaluate(async () => {
          const step = window.innerHeight
          for (let y = 0; y < document.body.scrollHeight; y += step) {
            window.scrollTo(0, y)
            await new Promise((r) => setTimeout(r, 120))
          }
          window.scrollTo(0, 0)
        })
        await page.waitForTimeout(700)

        // framer-motion leaves an inline `opacity: 0` plus a translate on every
        // animated element until its animation starts. In static HTML that hides
        // the content from crawlers — roughly 69% of the landing page text was
        // missing for this reason. Force them visible before capturing; in a real
        // browser the animations run normally once JS loads.
        await page.evaluate(() => {
          document.querySelectorAll('[style]').forEach((el) => {
            const s = el.style
            if (s.opacity !== '' && parseFloat(s.opacity) < 1) s.opacity = '1'
            if (s.transform && /translate|scale/.test(s.transform)) s.transform = 'none'
          })
        })

        // Auth pages ko search results se bahar rakho
        if (noindex.has(route)) {
          await page.evaluate(() => {
            let m = document.querySelector('meta[name="robots"]')
            if (!m) {
              m = document.createElement('meta')
              m.setAttribute('name', 'robots')
              document.head.appendChild(m)
            }
            m.setAttribute('content', 'noindex, follow')
            document.querySelector('link[rel="canonical"]')?.remove()
          })
        }

        let html = await page.evaluate(() => '<!DOCTYPE html>\n' + document.documentElement.outerHTML)

        const outDir = route === '/' ? DIST : join(DIST, route)
        await mkdir(outDir, { recursive: true })
        await writeFile(join(outDir, 'index.html'), html, 'utf8')

        const kb = (Buffer.byteLength(html) / 1024).toFixed(0)
        const tag = noindex.has(route) ? ' [noindex]' : ''
        console.log(`[prerender]   ok  ${route.padEnd(46)} ${kb} kB${tag}`)
        ok++
        break
      } catch (err) {
        if (attempt < CAPTURE_RETRIES - 1 && isNavRace(err)) {
          console.warn(`[prerender] retry ${route} — ${err.message.split('\n')[0]}`)
          await page.waitForTimeout(2000)
          continue
        }
        failed.push(route)
        console.error(`[prerender]  FAIL ${route} — ${err.message.split('\n')[0]}`)
        break
      }
    }
  }

  await browser.close()
  server.close()

  console.log(`[prerender] done — ${ok}/${routes.length} pages`)
  if (failed.length) {
    console.error(`[prerender] ${failed.length} routes fail hue:`, failed.join(', '))
    process.exit(1)
  }
}

main().catch((err) => {
  console.error('[prerender] error:', err)
  process.exit(1)
})

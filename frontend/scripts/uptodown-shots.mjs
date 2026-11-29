import { chromium } from 'playwright'
import { mkdirSync } from 'fs'

const OUT = 'public/uptodown-screenshots'
mkdirSync(OUT, { recursive: true })

// Phone viewport (~Pixel 5) so Uptodown reviewers see a mobile layout
const VIEWPORT = { width: 412, height: 915, deviceScaleFactor: 2 }

const pages = [
  { name: 'home', url: 'https://aifinancepk.site/' },
  { name: 'features', url: 'https://aifinancepk.site/#features' },
  { name: 'tools', url: 'https://aifinancepk.site/#tools' },
  { name: 'pricing', url: 'https://aifinancepk.site/pricing' },
  { name: 'about', url: 'https://aifinancepk.site/about' },
]

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2, isMobile: true })
const page = await ctx.newPage()

for (const p of pages) {
  try {
    await page.goto(p.url, { waitUntil: 'networkidle', timeout: 30000 })
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `${OUT}/${p.name}.png`, fullPage: false })
    console.log('saved', p.name)
  } catch (e) {
    console.log('FAILED', p.name, e.message)
  }
}

await browser.close()
console.log('DONE ->', OUT)

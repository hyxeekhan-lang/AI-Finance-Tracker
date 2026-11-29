import { chromium } from 'playwright'
import { mkdirSync } from 'fs'
const OUT = 'public/uptodown-screenshots'
mkdirSync(OUT, { recursive: true })
const V = { width: 412, height: 915, deviceScaleFactor: 2 }
const pages = [
  { name: 'home', url: 'https://aifinancepk.site/' },
  { name: 'blog', url: 'https://aifinancepk.site/blog' },
  { name: 'contact', url: 'https://aifinancepk.site/contact' },
  { name: 'login', url: 'https://aifinancepk.site/login' },
  { name: 'dashboard', url: 'https://aifinancepk.site/dashboard' },
  { name: 'zakat', url: 'https://aifinancepk.site/tools/zakat-calculator' },
]
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: V, deviceScaleFactor: 2, isMobile: true })
const page = await ctx.newPage()
for (const p of pages) {
  try {
    await page.goto(p.url, { waitUntil: 'domcontentloaded', timeout: 25000 })
    await page.waitForTimeout(2500)
    await page.screenshot({ path: `${OUT}/${p.name}.png`, fullPage: false })
    console.log('saved', p.name)
  } catch (e) { console.log('FAILED', p.name, e.message.split('\n')[0]) }
}
await browser.close()
console.log('DONE')

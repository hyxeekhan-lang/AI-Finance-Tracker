/**
 * Fails the build when the blog registry and public/sitemap.xml disagree.
 *
 * Prerendering takes its route list from sitemap.xml, not from the registry, so
 * an article that is registered but missing from the sitemap is never
 * prerendered — it still works for a visitor clicking through the site, but
 * search engines receive an empty shell and the article is never indexed. That
 * failure is completely silent: the build succeeds, the page loads, and the
 * article simply never appears in search.
 *
 * The reverse is just as bad. A slug left in the sitemap after its article is
 * renamed or removed makes the prerender step request a route that redirects to
 * /blog, and Search Console reports it as a soft 404.
 *
 * Both are caught here by comparing three lists that must be identical:
 *   - the article file names in src/content/blog/
 *   - the imports listed in src/content/blog/index.ts
 *   - the /blog/<slug> URLs in public/sitemap.xml
 *
 * Parsing the registry with a regex rather than importing it keeps this script
 * dependency-free: the files are TypeScript and import lucide-react, neither of
 * which plain Node can load.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const BLOG_DIR = join(ROOT, 'src', 'content', 'blog')
const REGISTRY = join(BLOG_DIR, 'index.ts')
const SITEMAP = join(ROOT, 'public', 'sitemap.xml')

/** Article files are named <slug>.ts; index.ts and types.ts are not articles. */
const fileSlugs = readdirSync(BLOG_DIR)
  .filter((f) => f.endsWith('.ts') && f !== 'index.ts' && f !== 'types.ts')
  .map((f) => f.replace(/\.ts$/, ''))

const registry = readFileSync(REGISTRY, 'utf8')
const registrySlugs = [...registry.matchAll(/^import \w+ from '\.\/([^']+)'$/gm)].map((m) => m[1])

const sitemap = readFileSync(SITEMAP, 'utf8')
const sitemapSlugs = [...sitemap.matchAll(/<loc>https:\/\/aifinancepk\.site\/blog\/([^<]+)<\/loc>/g)].map((m) => m[1])

const problems = []

const diff = (a, b) => a.filter((x) => !b.includes(x))

const missingFromRegistry = diff(fileSlugs, registrySlugs)
if (missingFromRegistry.length) {
  problems.push(
    `These article files are not imported in src/content/blog/index.ts, so they are not published:\n` +
      missingFromRegistry.map((s) => `    ${s}.ts`).join('\n'),
  )
}

const missingFiles = diff(registrySlugs, fileSlugs)
if (missingFiles.length) {
  problems.push(
    `index.ts imports these articles, but the files do not exist:\n` +
      missingFiles.map((s) => `    ${s}.ts`).join('\n'),
  )
}

const missingFromSitemap = diff(registrySlugs, sitemapSlugs)
if (missingFromSitemap.length) {
  problems.push(
    `These articles are published but missing from public/sitemap.xml, so they\n` +
      `  will not be prerendered and will not be indexed by search engines:\n` +
      missingFromSitemap.map((s) => `    <loc>https://aifinancepk.site/blog/${s}</loc>`).join('\n'),
  )
}

const staleInSitemap = diff(sitemapSlugs, registrySlugs)
if (staleInSitemap.length) {
  problems.push(
    `public/sitemap.xml lists these articles, but they no longer exist. The\n` +
      `  prerender step will hit a redirect and Search Console will report a soft 404:\n` +
      staleInSitemap.map((s) => `    /blog/${s}`).join('\n'),
  )
}

if (problems.length) {
  console.error('\n[check-blog] BUILD HALTED — the blog registry and the sitemap disagree.\n')
  for (const p of problems) console.error(`  ${p}\n`)
  console.error('  See the checklist at the top of src/content/blog/index.ts.\n')
  process.exit(1)
}

console.log(`[check-blog] ok — ${registrySlugs.length} articles, registry and sitemap agree`)

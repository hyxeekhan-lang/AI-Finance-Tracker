/**
 * Brand asset generator — builds every PNG icon from logo.svg.
 *
 * This file holds the single source of truth for the logo. To change the icon,
 * Edit `mark` and `defs`, then run `npm run gen:logo` — every size is rebuilt
 * and they stay consistent with one another.
 *
 * The colours are taken from the site: a navy background (#060D18 / #16263F) and
 * the same green gradient used across the rest of the UI (#22C55E -> #6EE7A0).
 * The previous logo was green-black (#0D2014), which clashed with the navy.
 */
import { writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const PUB = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')

const defs = (id) => `
    <linearGradient id="${id}bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#16263F"/><stop offset="1" stop-color="#060D18"/>
    </linearGradient>
    <linearGradient id="${id}ln" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="#22C55E"/><stop offset="1" stop-color="#6EE7A0"/>
    </linearGradient>`

/** An upward trend line with an arrow corner, over faint bars. */
const mark = (id) => `
  <g fill="#4ADE80" fill-opacity="0.15">
    <rect x="106" y="332" width="60" height="98" rx="18"/>
    <rect x="226" y="288" width="60" height="142" rx="18"/>
    <rect x="346" y="240" width="60" height="190" rx="18"/>
  </g>
  <g fill="none" stroke="url(#${id}ln)" stroke-width="36" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="106,330 196,240 268,292 388,164"/>
    <polyline points="306,164 388,164 388,246"/>
  </g>`

/** For the UI — a rounded square, matching the other icon boxes on the site. */
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>${defs('r')}
  </defs>
  <rect width="512" height="512" rx="120" fill="url(#rbg)"/>
  <rect x="5" y="5" width="502" height="502" rx="115" fill="none" stroke="#4ADE80" stroke-opacity="0.28" stroke-width="10"/>
${mark('r')}
</svg>
`

/**
 * For the install icon — the manifest declares purpose "any maskable", so Android
 * CROPS the icon to a circle or squircle. The background is therefore full-bleed
 * (no rounded corners — the mask supplies them) and the mark sits centred at 72%
 * so nothing is clipped when the crop is applied.
 */
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>${defs('m')}
  </defs>
  <rect width="512" height="512" fill="url(#mbg)"/>
  <g transform="translate(256,256) scale(0.72) translate(-247,-288)">
${mark('m')}
  </g>
</svg>
`

writeFileSync(join(PUB, 'logo.svg'), rounded)
writeFileSync(join(PUB, 'pwa-192x192.svg'), maskable)
writeFileSync(join(PUB, 'pwa-512x512.svg'), maskable)

const png = (svg, size, out) =>
  sharp(Buffer.from(svg), { density: 384 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(join(PUB, out))
    .then(() => console.log(`  ${out.padEnd(22)} ${size}x${size}`))

await Promise.all([
  png(rounded, 512, 'logo.png'),
  png(rounded, 64, 'favicon-64.png'),
  png(maskable, 192, 'pwa-192x192.png'),
  png(maskable, 512, 'pwa-512x512.png'),
  png(maskable, 180, 'apple-touch-icon.png'),
])

console.log('logo assets ban gaye')

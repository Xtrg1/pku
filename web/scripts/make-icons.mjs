// Renders the PNG icons from public/icon.svg. Run: npm run icons
import { readFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const svg = await readFile('public/icon.svg', 'utf8')
const browser = await chromium.launch({ executablePath: process.env.PKU_CHROMIUM || undefined })
const page = await browser.newPage()

async function render(file, size, art) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${art}`)
  await page.screenshot({ path: `public/${file}`, omitBackground: true })
}

await render('icon-192.png', 192, svg)
await render('icon-512.png', 512, svg)
// Maskable icons are cropped by the system, so they need a full-bleed background.
await render('icon-maskable-512.png', 512, svg.replace(' rx="104"', '').replace('viewBox="0 0 512 512"', 'viewBox="-64 -64 640 640" style="background:#17191d"'))
await browser.close()

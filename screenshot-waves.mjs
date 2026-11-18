import { chromium } from '@playwright/test'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const shots = [['/', 'waves-landing-desktop'], ['/jelajah', 'waves-explore-desktop'], ['/tentang-kami', 'waves-about-desktop']]
for (const [route, name] of shots) {
  await page.goto('http://localhost:5180' + route)
  await page.waitForTimeout(900)
  await page.screenshot({ path: `docs/screenshots/${name}.png` })
}
await page.setViewportSize({ width: 390, height: 844 })
await page.goto('http://localhost:5180/')
await page.waitForTimeout(900)
await page.screenshot({ path: 'docs/screenshots/waves-landing-mobile.png' })
console.log('done', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
await browser.close()

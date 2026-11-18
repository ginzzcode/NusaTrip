import { expect, test } from '@playwright/test'

test('secondary pages load on demand and still support direct navigation', async ({ page }) => {
  const scripts = []
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url())
  })
  await page.goto('/')
  await expect(page.locator('h1')).toBeVisible()
  expect(scripts.some((url) => /AboutPage|ItineraryPage|AdaptiveOnboardingPage/.test(url))).toBe(false)
  await page.getByRole('link', { name: 'Kenali tim pembuat' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Di balik setiap rencana perjalanan.')
  expect(scripts.some((url) => url.includes('AboutPage'))).toBe(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Di balik setiap rencana perjalanan.')
})

test('carousel images offer responsive sources and only used font families are requested', async ({ page }) => {
  await page.goto('/')
  const image = page.locator('.postcard-photo').first()
  await expect(image).toHaveAttribute('srcset', /w=320.*320w.*w=480.*480w.*w=640.*640w.*w=900.*900w/)
  await expect(image).toHaveAttribute('sizes', /286px/)
  await expect(image).toHaveAttribute('width', '286')
  await expect(image).toHaveAttribute('height', '350')
  await expect(page.locator('.destination-group').first().locator('img[loading="eager"]')).toHaveCount(2)
  await expect(page.locator('.destination-group').nth(1).locator('img[loading="eager"]')).toHaveCount(0)
  const fontUrl = await page.locator('link[href*="fonts.googleapis.com/css2"]').getAttribute('href')
  expect(fontUrl).toContain('DM+Sans')
  expect(fontUrl).toContain('DM+Serif+Display')
  expect(fontUrl).not.toMatch(/Fraunces|Karla/)
})

test('carousel stops scheduling frames outside the viewport and resumes when visible', async ({ page }) => {
  await page.addInitScript(() => {
    const requestFrame = window.requestAnimationFrame.bind(window)
    window.carouselFrames = 0
    window.requestAnimationFrame = (callback) => requestFrame((time) => {
      if (callback.name === 'advance') window.carouselFrames += 1
      callback(time)
    })
  })
  await page.goto('/')
  const viewport = page.locator('.destination-viewport')
  await viewport.scrollIntoViewIfNeeded()
  await expect.poll(() => page.evaluate(() => window.carouselFrames)).toBeGreaterThan(3)
  await viewport.evaluate((element) => { element.style.display = 'none' })
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const paused = await page.evaluate(() => window.carouselFrames)
  await page.waitForTimeout(150)
  expect(await page.evaluate(() => window.carouselFrames)).toBe(paused)
  await viewport.evaluate((element) => { element.style.display = '' })
  await viewport.scrollIntoViewIfNeeded()
  await expect.poll(() => page.evaluate(() => window.carouselFrames)).toBeGreaterThan(paused + 3)
})

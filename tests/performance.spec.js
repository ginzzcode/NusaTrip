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
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Menghubungkan Teknologi AI dengan Keindahan Indonesia')
  expect(scripts.some((url) => url.includes('AboutPage'))).toBe(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Menghubungkan Teknologi AI dengan Keindahan Indonesia')
})

test('landing images offer responsive sources and only used Outfit font family is requested', async ({ page }) => {
  await page.goto('/')
  const featuredImage = page.locator('.featured-city-card img').first()
  await expect(featuredImage).toHaveAttribute('srcset', /w=320.*320w.*w=480.*480w.*w=640.*640w.*w=900.*900w/)
  const popularImages = page.locator('.dest-photo img')
  await expect(popularImages).toHaveCount(4)
  await expect(popularImages.first()).toHaveAttribute('loading', 'lazy')
  const fontUrl = await page.locator('link[href*="fonts.googleapis.com/css2"]').getAttribute('href')
  expect(fontUrl).toContain('Outfit')
  expect(fontUrl).not.toMatch(/DM\+Sans|DM\+Serif\+Display|Fraunces|Karla/)
})

test('3D Monas loads lazily on landing and respects reduced motion', async ({ page }) => {
  const scripts = []
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url())
  })
  await page.goto('/tentang-kami')
  await expect(page.locator('h1')).toBeVisible()
  expect(scripts.some((url) => url.includes('Monas3D'))).toBe(false)

  await page.goto('/')
  await expect(page.locator('[data-ai-asset="monas-pure-code-3d"]')).toBeVisible()
  expect(scripts.some((url) => url.includes('Monas3D'))).toBe(true)
  await expect(page.locator('#monasStage')).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'paused')
})

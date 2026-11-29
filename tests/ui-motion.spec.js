import { expect, test } from '@playwright/test'

test('hero visual layers keep decorative blobs non-interactive and layout overflow-free', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await page.goto('/')
  await expect(page.locator('h1')).toContainText('Pesona Alam &')
  await expect(page.locator('.hero-blobs')).toHaveCSS('pointer-events', 'none')
  await expect(page.locator('.hero-blobs')).toHaveAttribute('aria-hidden', 'true')
  const heroBgAnimations = await page.evaluate(() => ({
    centerBlob: getComputedStyle(document.querySelector('.hero-blob--center')).animationName,
    leftBlob: getComputedStyle(document.querySelector('.hero-blob--left')).animationName,
    rightBlob: getComputedStyle(document.querySelector('.hero-blob--right')).animationName,
    auraBefore: getComputedStyle(document.querySelector('.hero-blobs'), '::before').animationName,
    monasGlow: getComputedStyle(document.querySelector('.monas-back-glow')).animationName,
  }))
  expect(heroBgAnimations.centerBlob).toBe('heroBlobFloatCenter')
  expect(heroBgAnimations.leftBlob).toBe('heroBlobFloatLeft')
  expect(heroBgAnimations.rightBlob).toBe('heroBlobFloatRight')
  expect(heroBgAnimations.auraBefore).toBe('heroAuraDriftA')
  expect(heroBgAnimations.monasGlow).toBe('monasGlowPulse')
  await expect(page.locator('[data-depth-card]').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

  await page.goto('/tentang-kami')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Menghubungkan Teknologi AI dengan Keindahan Indonesia')
  await expect(page.locator('[data-depth-card]').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  expect(errors).toEqual([])
})

test('3D Monas drag zone rotates interactively without blocking CTAs or navigating', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')

  const stage = page.locator('#monasStage')
  await expect(stage).toBeVisible()
  const dragZone = page.locator('#monasDragZone')
  await expect(dragZone).toBeVisible()

  const box = await dragZone.boundingBox()
  expect(box).toBeTruthy()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 80, y, { steps: 10 })
  await page.mouse.up()

  await expect(page).toHaveURL('/')
  await expect(page.getByRole('button', { name: /Jelajahi Sekarang/ })).toBeEnabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  expect(errors).toEqual([])
})

test('depth cards respond gracefully and destination grid avoids broken carousel controls', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: /Geser ke|Jeda carousel|Putar carousel/ })).toHaveCount(0)
  const cards = page.locator('[data-ai-component="PopularDestinationsCarousel"] article[data-depth-card]')
  await expect(cards).toHaveCount(4)

  const firstCard = cards.first()
  await firstCard.scrollIntoViewIfNeeded()
  const box = await firstCard.boundingBox()
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.35)
  const cardTransform = await firstCard.evaluate((el) => getComputedStyle(el).transform)
  expect(typeof cardTransform).toBe('string')
  await expect(page).toHaveURL('/')
})

test('motion follows device settings without header controls or stale pause preferences', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('nusatrip:motion-paused', 'true'))
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'playing')
  const sparkle = page.locator('.hero-sparkle')
  expect(await sparkle.evaluate((element) => getComputedStyle(element).animationName)).toBe('sparkleFloat')

  await expect(page.locator('header').getByRole('button', { name: /Jeda animasi|Aktifkan animasi|Animasi dinonaktifkan/ })).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'paused')
  expect(await sparkle.evaluate((element) => getComputedStyle(element).animationName)).toBe('none')

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'paused')
  await page.getByRole('button', { name: /menu/i }).isVisible().then(async (visible) => {
    if (visible) await page.getByRole('button', { name: 'Buka menu' }).click()
  })
  await page.getByRole('link', { name: 'Jelajah Indonesia', exact: true }).filter({ visible: true }).first().click()
  await expect(page.locator('#isi-utama > div')).toHaveCSS('opacity', '1')
  await expect(page.locator('h1')).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'playing')
})

test('reduced motion keeps content visible and pauses decorative animations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'paused')
  await expect(page.locator('h1')).toBeVisible()
  await expect(page.locator('.motion-toggle')).toHaveCount(0)
  expect(await page.locator('.hero-sparkle').evaluate((element) => getComputedStyle(element).animationName)).toBe('none')
  expect(await page.locator('.hero-blob--center').evaluate((element) => getComputedStyle(element).animationName)).toBe('none')
  expect(await page.locator('.monas-back-glow').evaluate((element) => getComputedStyle(element).animationName)).toBe('none')
  await expect(page.getByLabel(/Tanya Asisten AI NusaTrip/)).toBeVisible()
})

test('homepage prompt and clear control preserve the planning flow', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  const input = page.getByLabel(/Tanya Asisten AI NusaTrip/)
  await input.fill('Liburan 3 hari ke Bali')
  await page.getByRole('button', { name: 'Bersihkan input' }).click()
  await expect(input).toHaveValue('')
  await input.fill('Liburan 3 hari ke Bali')
  await page.getByRole('button', { name: 'Buat Rencana', exact: true }).click()
  await expect(page).toHaveURL(/\/login\?returnTo=/)
  await expect(page.getByRole('heading', { name: /Mulai Petualangan Nusantara Bersama AI/ })).toBeVisible()
  expect(errors).toEqual([])
})

test('scroll-reveal animates cards & footer in smoothly when scrolling across desktop and mobile', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')

  const firstPopularCard = page.locator('[data-ai-component="PopularDestinationsCarousel"] [data-scroll-reveal]').first()
  const footer = page.locator('footer[data-scroll-reveal]')
  await expect(firstPopularCard).toBeAttached()
  await expect(footer).toBeAttached()

  // Before scrolling, native scroll-driven animation name is wired up cleanly
  const animName = await firstPopularCard.evaluate((el) => getComputedStyle(el).animationName)
  expect(animName).toBe('scroll-reveal-in')

  // Scroll all the way down so every card row and footer reach 100% visibility
  await firstPopularCard.scrollIntoViewIfNeeded()
  await expect.poll(() => firstPopularCard.evaluate((el) => Number.parseFloat(getComputedStyle(el).opacity))).toBe(1)

  await footer.scrollIntoViewIfNeeded()
  await expect.poll(() => footer.evaluate((el) => Number.parseFloat(getComputedStyle(el).opacity))).toBe(1)

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  expect(errors).toEqual([])
})

test('IntersectionObserver fallback marks data-sr-shown on scroll for older browsers and dynamic Explore results', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))

  // Emulate device without native (animation-timeline: view()) support
  await page.addInitScript(() => {
    const origSupports = window.CSS?.supports?.bind(window.CSS)
    if (window.CSS && origSupports) {
      window.CSS.supports = (...args) => {
        if (args.join(' ').includes('animation-timeline')) return false
        return origSupports(...args)
      }
    }
  })

  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-sr-fallback', 'ready')

  const footer = page.locator('footer[data-scroll-reveal]')
  await expect(footer).not.toHaveAttribute('data-sr-shown', 'true')
  await footer.scrollIntoViewIfNeeded()
  await expect(footer).toHaveAttribute('data-sr-shown', 'true')

  // Verify dynamically filtered results in /jelajah also become shown automatically
  await page.goto('/jelajah')
  await page.getByLabel('Kategori').selectOption('gunung')
  const visibleExploreCard = page.locator('main article[data-scroll-reveal]').first()
  await expect(visibleExploreCard).toHaveAttribute('data-sr-shown', 'true')
  expect(errors).toEqual([])
})

test('reduced motion immediately displays all scroll-reveal elements at opacity 1 without scroll animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'paused')
  const popularCard = page.locator('[data-ai-component="PopularDestinationsCarousel"] [data-scroll-reveal]').first()
  const footer = page.locator('footer[data-scroll-reveal]')
  expect(await popularCard.evaluate((el) => getComputedStyle(el).animationName)).toBe('none')
  expect(await popularCard.evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
  expect(await footer.evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
})


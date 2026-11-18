import { expect, test } from '@playwright/test'

async function dragCarousel(page, distance) {
  const viewport = page.locator('.destination-viewport')
  await viewport.scrollIntoViewIfNeeded()
  const box = await viewport.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + 100
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + distance, y, { steps: 14 })
  await page.mouse.up()
}

test('gradient waves animate behind content and respect reduced motion', async ({ page }) => {
  await page.goto('/tentang-kami')
  const wave = page.locator('.ambient-wave-front')
  await expect(wave).toHaveCSS('animation-name', 'wave-flow-front')
  await expect(page.locator('.ambient-background')).toHaveCSS('pointer-events', 'none')
  const initialTransform = await wave.evaluate((element) => getComputedStyle(element).transform)
  await expect.poll(() => wave.evaluate((element) => getComputedStyle(element).transform)).not.toBe(initialTransform)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(wave).toHaveCSS('animation-name', 'none')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('Indonesian landmarks float independently within waves without stretching or capturing input', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto('/')
  const landmarks = page.locator('.ambient-landmark')
  await expect(landmarks).toHaveCount(5)
  await expect(page.locator('.ambient-wave-back > .ambient-landmark')).toHaveCount(2)
  await expect(page.locator('.ambient-wave-front > .ambient-landmark')).toHaveCount(3)
  await expect(page.locator('.ambient-background')).toHaveAttribute('aria-hidden', 'true')

  const geometry = await landmarks.evaluateAll((elements) => elements.map((element) => {
    const style = getComputedStyle(element)
    return {
      ratio: parseFloat(style.width) / parseFloat(style.height),
      animation: style.animationName,
      pointerEvents: style.pointerEvents,
      gradient: Boolean(document.getElementById(element.querySelector('linearGradient').id)),
    }
  }))
  for (const landmark of geometry) {
    expect(landmark.ratio).toBeCloseTo(120 / 140, 2)
    expect(landmark.animation).toBe('none')
    expect(landmark.pointerEvents).toBe('none')
    expect(landmark.gradient).toBe(true)
  }
  const widths = await landmarks.evaluateAll((elements) => elements.map((element) => parseFloat(getComputedStyle(element).width)))
  expect(widths[0]).toBeGreaterThan(widths[1])
  expect(widths[4]).toBeGreaterThan(widths[0])

  const floats = page.locator('.ambient-landmark-float')
  await expect(floats.first()).toHaveCSS('animation-name', 'landmark-float')
  const rhythms = await floats.evaluateAll((elements) => elements.map((element) => getComputedStyle(element).animationDuration))
  expect(new Set(rhythms).size).toBe(5)
  const float = floats.first()
  const initialFloat = await float.evaluate((element) => getComputedStyle(element).transform)
  await expect.poll(() => float.evaluate((element) => getComputedStyle(element).transform)).not.toBe(initialFloat)

  await page.locator('.ambient-background').evaluate((element) => element.dataset.hidden = 'true')
  await expect(float).toHaveCSS('animation-play-state', 'paused')
  await expect(page.locator('.ambient-wave-back')).toHaveCSS('animation-play-state', 'paused')
  await page.locator('.ambient-background').evaluate((element) => element.dataset.hidden = 'false')

  const monas = page.locator('[data-landmark="monas"]')
  const initialPosition = await monas.evaluate((element) => element.getBoundingClientRect().x)
  await expect.poll(() => monas.evaluate((element) => element.getBoundingClientRect().x)).not.toBe(initialPosition)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.ambient-wave-back')).toHaveCSS('animation-name', 'none')
  await expect(float).toHaveCSS('animation-name', 'none')
  const position = await monas.boundingBox()
  expect(await monas.boundingBox()).toEqual(position)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await expect(page.getByLabel('Tuliskan rencana perjalanan yang kamu impikan')).toBeVisible()
  expect(errors).toEqual([])
})

test('motion follows device settings without header controls or stale pause preferences', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('nusatrip:motion-paused', 'true'))
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'playing')
  const ambient = page.locator('.ambient-light-warm')
  expect(await ambient.evaluate((element) => getComputedStyle(element).animationName)).toBe('ambient-tide')

  await expect(page.locator('header').getByRole('button', { name: /Jeda animasi|Aktifkan animasi|Animasi dinonaktifkan/ })).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'paused')
  expect(await ambient.evaluate((element) => getComputedStyle(element).animationName)).toBe('none')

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

test('carousel drags both ways without navigation or arrow controls', async ({ page }) => {
  await page.goto('/')
  const viewport = page.locator('.destination-viewport')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const start = await viewport.evaluate((element) => element.scrollLeft)
  await dragCarousel(page, -140)
  await expect.poll(() => viewport.evaluate((element) => element.scrollLeft)).toBeGreaterThan(start + 100)
  await dragCarousel(page, 140)
  await expect.poll(() => viewport.evaluate((element) => element.scrollLeft)).toBeLessThan(start + 50)

  await expect(page).toHaveURL('/')
  await expect(page.getByRole('button', { name: /Geser ke|Jeda carousel|Putar carousel/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Rencanakan liburan ke/ })).toHaveCount(7)
  await expect(page.locator('.destination-group[aria-hidden="true"] a:not([tabindex="-1"])')).toHaveCount(0)
})

test('carousel keeps moving under the cursor and renders fractional positions', async ({ page }) => {
  await page.goto('/')
  const viewport = page.locator('.destination-viewport')
  await viewport.scrollIntoViewIfNeeded()
  const box = await viewport.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + 100)
  const start = await viewport.evaluate((element) => element.scrollLeft)
  await expect.poll(() => viewport.evaluate((element) => element.scrollLeft)).toBeGreaterThan(start + 12)
  const samples = await page.locator('.destination-track').evaluate(async (element) => {
    const positions = []
    for (let index = 0; index < 20; index += 1) {
      await new Promise(requestAnimationFrame)
      positions.push(element.getBoundingClientRect().left)
    }
    return positions
  })
  expect(new Set(samples.map((value) => value.toFixed(2))).size).toBeGreaterThan(8)
})

test('touch swipe moves the gallery without opening a destination', async ({ page, context }) => {
  await page.goto('/')
  const viewport = page.locator('.destination-viewport')
  await viewport.scrollIntoViewIfNeeded()
  const box = await viewport.boundingBox()
  const session = await context.newCDPSession(page)
  const x = Math.round(box.x + box.width * 0.7)
  const y = Math.round(box.y + 100)
  const start = await viewport.evaluate((element) => element.scrollLeft)
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let step = 1; step <= 10; step += 1) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - step * 12, y }] })
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect.poll(() => viewport.evaluate((element) => element.scrollLeft)).toBeGreaterThan(start + 80)
  await expect(viewport).not.toHaveAttribute('data-dragging', 'true')
  await expect(page).toHaveURL('/')
  const resumedDistance = await viewport.evaluate(async (element) => {
    const start = element.scrollLeft
    const startTime = performance.now()
    while (performance.now() - startTime < 300) await new Promise(requestAnimationFrame)
    return element.scrollLeft - start
  })
  expect(resumedDistance).toBeGreaterThanOrEqual(5)
  expect(resumedDistance).toBeLessThan(15)
  await session.detach()
})

test('carousel resumes after drag and respects keyboard focus', async ({ page }) => {
  await page.goto('/')
  const viewport = page.locator('.destination-viewport')
  await dragCarousel(page, -140)
  const resumedDistance = await viewport.evaluate(async (element) => {
    const start = element.scrollLeft
    const startTime = performance.now()
    while (performance.now() - startTime < 300) await new Promise(requestAnimationFrame)
    return element.scrollLeft - start
  })
  expect(resumedDistance).toBeGreaterThanOrEqual(5)
  expect(resumedDistance).toBeLessThan(15)
  const manuallyScrolled = await viewport.evaluate((element) => element.scrollLeft)
  await expect.poll(() => viewport.evaluate((element) => element.scrollLeft), { timeout: 5000 }).toBeGreaterThan(manuallyScrolled + 15)

  await viewport.focus()
  await page.keyboard.press('Tab')
  const firstCard = page.getByRole('link', { name: 'Rencanakan liburan ke Raja Ampat', exact: true })
  await expect(firstCard).toBeFocused()
  const focusedPosition = await viewport.evaluate((element) => element.scrollLeft)
  await page.waitForTimeout(400)
  expect(await viewport.evaluate((element) => element.scrollLeft)).toBe(focusedPosition)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/login\?returnTo=/)
})

test('right click does not stop automatic carousel motion', async ({ page }) => {
  await page.goto('/')
  const viewport = page.locator('.destination-viewport')
  await viewport.scrollIntoViewIfNeeded()
  const box = await viewport.boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + 100, { button: 'right' })
  await page.keyboard.press('Escape')
  const start = await viewport.evaluate((element) => element.scrollLeft)
  await expect.poll(() => viewport.evaluate((element) => element.scrollLeft), { timeout: 1000, intervals: [100] }).toBeGreaterThan(start + 5)
})

test('reduced motion keeps content visible and stops decorative motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'paused')
  await expect(page.locator('h1')).toBeVisible()
  await expect(page.locator('.motion-toggle')).toHaveCount(0)
  expect(await page.locator('.ambient-light-warm').evaluate((element) => getComputedStyle(element).animationName)).toBe('none')
  const viewport = page.locator('.destination-viewport')
  const start = await viewport.evaluate((element) => element.scrollLeft)
  await page.waitForTimeout(350)
  expect(await viewport.evaluate((element) => element.scrollLeft)).toBe(start)
  await viewport.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => viewport.evaluate((element) => element.scrollLeft)).toBeGreaterThan(start + 100)
})

test('homepage prompt and clear control preserve the planning flow', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  const input = page.getByLabel('Tuliskan rencana perjalanan yang kamu impikan')
  await input.fill('Liburan 3 hari ke Bali')
  await page.getByRole('button', { name: 'Bersihkan input' }).click()
  await expect(input).toHaveValue('')
  await input.fill('Liburan 3 hari ke Bali')
  await page.getByRole('button', { name: 'Login terlebih dahulu', exact: true }).click()
  await expect(page).toHaveURL(/\/login\?returnTo=/)
  await expect(page.getByRole('heading', { name: 'Mulai perjalananmu.' })).toBeVisible()
  expect(errors).toEqual([])
})

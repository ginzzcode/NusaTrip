import { expect, test } from '@playwright/test'

const evidence = 'docs/screenshots'

async function assertLayout(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(22, 21, 19)')
  // Soft slate/linen/sandstone: at most one primary accent CTA per screen.
  const amberActions = await page.locator('button, a').evaluateAll((elements) => elements.filter((element) => {
    const box = element.getBoundingClientRect()
    return box.width > 0 && box.height > 0 && box.top < innerHeight && box.bottom > 0 && getComputedStyle(element).backgroundColor === 'rgb(214, 173, 120)'
  }).length)
  expect(amberActions).toBeLessThanOrEqual(1)
}

test('identity across public routes, keyboard focus, and responsive navigation', async ({ page }, testInfo) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  for (const [name, route] of [['landing', '/'], ['explore', '/jelajah'], ['login', '/login'], ['about', '/tentang-kami'], ['not-found', '/missing-page']]) {
    await page.goto(route)
    await expect(page.locator('h1')).toBeVisible()
    if (name === 'explore') await expect(page.locator('main article').first()).toBeVisible()
    await assertLayout(page)
    if (['explore', 'login'].includes(name)) await page.screenshot({ path: `${evidence}/identity-${name}-${testInfo.project.name}.png`, fullPage: true })
  }
  await page.goto('/login')
  await page.getByLabel('Alamat email', { exact: true }).focus()
  expect(await page.getByLabel('Alamat email', { exact: true }).evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe('none')
  await page.getByLabel('Alamat email', { exact: true }).fill('invalid-email')
  await page.locator('form button[type="submit"]').click()
  expect(await page.getByLabel('Alamat email', { exact: true }).evaluate((element) => element.validity.valid)).toBe(false)
  await page.goto('/')
  if (testInfo.project.name === 'mobile') {
    await page.getByRole('button', { name: 'Buka menu' }).click()
    await expect(page.getByRole('navigation', { name: 'Navigasi ponsel' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('navigation', { name: 'Navigasi ponsel' })).toHaveCount(0)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.ambient-wave-front')).toHaveCSS('animation-name', 'none')
  expect(errors).toEqual([])
})

test('planning, review, map selection and zoom retain the identity', async ({ page }, testInfo) => {
  test.setTimeout(90000)
  await page.addInitScript(() => sessionStorage.setItem('nusatrip:test-session', JSON.stringify({ user: { id: 'identity-test', email: 'identity@example.test' }, access_token: 'browser-demo-only' })))
  await page.goto('/onboarding')
  await expect(page.getByRole('heading', { name: 'Ceritakan rencana liburanmu terlebih dahulu' })).toBeVisible()
  await assertLayout(page)
  await page.getByLabel(/Prompt rencana perjalanan/i).fill('Liburan 4 hari budaya dari Jakarta berdua budget 6 juta')
  await page.getByRole('button', { name: 'Susun Pertanyaan & Rencana' }).click()
  await expect(page.getByText('Sedang membuat rencana sesuai ceritamu...')).toBeVisible()
  await assertLayout(page)
  await expect(page.getByText('Adaptif')).toBeVisible({ timeout: 10000 })
  await assertLayout(page)
  await page.screenshot({ path: `${evidence}/identity-onboarding-${testInfo.project.name}.png`, fullPage: true })
  for (let i = 0; i < 10; i++) {
    if (await page.getByRole('button', { name: 'Susun timeline lengkap', exact: true }).isVisible()) break
    const openDest = page.getByRole('button', { name: /Belum menentukan, carikan rekomendasi AI/ })
    if (await openDest.isVisible().catch(() => false)) await openDest.click()
    const transportBtn = page.getByRole('button', { name: /Sewa kendaraan|Pesawat/i }).first()
    if (await transportBtn.isVisible().catch(() => false)) await transportBtn.click()
    await page.getByRole('button', { name: /Lanjut|Lihat ringkasan/ }).click()
  }
  await expect(page.getByRole('button', { name: 'Susun timeline lengkap', exact: true })).toBeVisible()
  await assertLayout(page)
  await page.screenshot({ path: `${evidence}/identity-review-${testInfo.project.name}.png`, fullPage: true })
  // Uji halaman rekomendasi manual untuk visual token, lalu kembali menyusun timeline lengkap ke /itinerary/:id
  await page.getByRole('button', { name: 'Atau pilih destinasi manual di /rekomendasi', exact: true }).click()
  await expect(page.getByText('Peringkat 1', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Pilih tiga teratas' }).click()
  await assertLayout(page)
  await page.screenshot({ path: `${evidence}/identity-recommendations-${testInfo.project.name}.png`, fullPage: true })
  await page.getByRole('button', { name: 'Susun itinerary', exact: true }).click()
  const map = page.getByRole('region', { name: 'Peta rute' })
  await expect(map).toBeVisible()
  await assertLayout(page)
  const marker = map.getByRole('button', { name: /^Pilih 1\./ })
  await marker.click()
  await expect(marker).toHaveAttribute('aria-pressed', 'true')
  await expect(marker.locator('span').first()).toHaveCSS('background-color', 'rgb(214, 173, 120)')
  await expect(map.getByRole('status')).toContainText('Dipilih: 1.')
  await expect(map.getByRole('article', { name: 'Overlay detail titik terpilih' })).toBeVisible()
  await expect(map.getByRole('heading', { name: /Petunjuk jalan & segmen rute/ })).toBeVisible()
  await map.getByRole('button', { name: 'Perbesar peta' }).click()
  await expect(map.getByText(/Zoom 125%/)).toBeVisible()
  await map.getByRole('button', { name: 'Perkecil peta' }).click()
  await expect(map.getByText(/Zoom 100%/)).toBeVisible()
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  expect(await page.locator('.site-header').evaluate((element) => element.getBoundingClientRect().top)).toBe(0)
  await page.screenshot({ path: `${evidence}/identity-itinerary-${testInfo.project.name}.png`, fullPage: true })
  await map.screenshot({ path: `${evidence}/identity-map-${testInfo.project.name}.png` })
  await page.getByRole('button', { name: 'Simpan perubahan', exact: true }).click()
  await page.getByRole('link', { name: 'Semua perjalanan' }).click()
  await expect(page.getByRole('heading', { name: 'Perjalanan tersimpan' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Masih berupa draf' })).toHaveCount(0)
  await assertLayout(page)
  await page.screenshot({ path: `${evidence}/identity-trips-${testInfo.project.name}.png`, fullPage: true })
  for (const width of [768, 1024]) {
    await page.setViewportSize({ width, height: 1024 })
    await assertLayout(page)
    await page.goto('/rencana')
    await expect(page.locator('h1')).toBeVisible()
    await assertLayout(page)
    const navigation = page.getByRole('navigation', { name: 'Navigasi utama' })
    if (width === 768) {
      await expect(navigation).toBeHidden()
      await page.getByRole('button', { name: 'Buka menu' }).click()
      await expect(page.getByRole('navigation', { name: 'Navigasi ponsel' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('navigation', { name: 'Navigasi ponsel' })).toHaveCount(0)
    } else {
      await expect(navigation).toBeVisible()
      const heights = await navigation.locator('a').evaluateAll((links) => links.map((link) => link.getBoundingClientRect().height))
      for (const height of heights) expect(height).toBe(44)
    }
    await page.screenshot({ path: `${evidence}/identity-builder-${width}-${testInfo.project.name}.png`, fullPage: true })
  }
})

test('text token pairs meet WCAG AA contrast', async ({ page }) => {
  await page.goto('/')
  const ratios = await page.evaluate(() => {
    const css = getComputedStyle(document.documentElement)
    const rgb = (name) => css.getPropertyValue(`--color-${name}`).trim().split(/\s+/).map(Number)
    const luminance = (color) => color.map((value) => {
      const channel = value / 255
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0)
    return [['navy', 'paper'], ['navy', 'canvas'], ['navy', 'ice'], ['body', 'paper'], ['body', 'ice'], ['muted', 'paper'], ['ocean', 'paper'], ['ocean', 'ice'], ['canvas', 'action'], ['canvas', 'ocean'], ['danger', 'danger-soft'], ['success', 'success-soft']].map(([text, background]) => {
      const values = [luminance(rgb(text)), luminance(rgb(background))].sort((a, b) => b - a)
      return { pair: `${text}/${background}`, ratio: (values[0] + 0.05) / (values[1] + 0.05) }
    })
  })
  for (const result of ratios) expect(result.ratio, result.pair).toBeGreaterThanOrEqual(4.5)
})

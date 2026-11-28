import { expect, test } from '@playwright/test'

const VIEWPORTS = [
  { name: 'small-mobile-360', width: 360, height: 800 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-portrait-768', width: 768, height: 1024 },
  { name: 'tablet-landscape-1024', width: 1024, height: 768 },
  { name: 'laptop-1280', width: 1280, height: 800 },
  { name: 'desktop-1440', width: 1440, height: 900 },
]

function isIgnorableExternalConsoleError(message) {
  const url = message.location()?.url || ''
  const text = message.text() || ''
  if (/Maps Demo Key limit reached/i.test(text)) return true
  if (
    (url.includes('routes.googleapis.com') || url.includes('router.project-osrm.org')) &&
    /status of (403|429)/i.test(text)
  ) {
    return true
  }
  return false
}

async function injectAdminSession(page) {
  await page.addInitScript(() => {
    window.sessionStorage.setItem(
      'nusatrip:test-session',
      JSON.stringify({
        user: {
          id: 'usr-admin-preview',
          email: 'admin-preview@example.test',
          app_metadata: { role: 'admin' },
          user_metadata: { full_name: 'Admin Pratinjau', role: 'admin' },
        },
        access_token: 'admin-preview-token',
      }),
    )
  })
}

test('admin panel: auth gate, AI/user charts, dan live About Me round-trip', async ({ page }, testInfo) => {
  test.setTimeout(60000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !isIgnorableExternalConsoleError(msg)) errors.push(msg.text())
  })

  // 1. Anon mengakses /admin diarahkan ke /login?returnTo=%2Fadmin
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fadmin/)

  // 2. Masuk sebagai Admin Preview
  await injectAdminSession(page)
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: /Dashboard Administrator/ })).toBeVisible()
  await expect(page.getByText('Total Pengguna', { exact: true })).toBeVisible()
  await expect(page.getByText('Permintaan AI', { exact: true })).toBeVisible()
  await expect(page.getByRole('img', { name: /Grafik perkembangan jumlah pengguna/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /Grafik batang penggunaan AI/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await page.screenshot({ path: `docs/screenshots/responsive-admin-${testInfo.project.name}.png`, fullPage: true })

  // Uji toggle tabel data grafik user
  await page.getByRole('button', { name: 'Lihat tabel data' }).click()
  await expect(page.getByRole('table', { name: /Perkembangan pengguna/ })).toBeVisible()
  await page.getByRole('button', { name: 'Tampilkan grafik' }).click()

  // Uji tab Log Aktivitas AI
  await page.getByRole('tab', { name: /Log Aktivitas AI/ }).click()
  await expect(page.getByText('Log Aktivitas AI Terbaru')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

  // Uji tab Edit About Me -> /tentang-kami -> Reset
  await page.getByRole('tab', { name: 'Edit About Me' }).click()
  await page.getByLabel('Nama pembuat / tim').fill('Studio Uji NusaTrip')
  await page.getByLabel('Email kontak publik').fill('studio@nusatrip.example')
  await page.getByLabel('Perkenalan utama').fill('Dikembangkan untuk membantu penyusunan liburan Nusantara.')
  await page.getByLabel('Nama lengkap').first().fill('Dimas Pratama')
  await page.getByRole('button', { name: 'Simpan Perubahan About Us' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'berhasil disimpan' })).toBeVisible()

  await page.getByRole('link', { name: /Lihat halaman publik/ }).click()
  await expect(page).toHaveURL('/tentang-kami')
  await expect(page.getByText('Studio Uji NusaTrip')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Dimas Pratama' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'studio@nusatrip.example' })).toBeVisible()

  // Kembalikan ke template awal agar kondisi repositori bersih
  await page.goto('/admin')
  await page.getByRole('tab', { name: 'Edit About Me' }).click()
  await page.getByRole('button', { name: 'Reset ke template awal' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'dikembalikan ke template awal' })).toBeVisible()

  expect(errors).toEqual([])
})

test('multi-viewport UI/UX sweep: 360px hingga 1440px bebas overflow dan responsif', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Sweep multi-resolusi dijalankan penuh dari project desktop.')
  test.setTimeout(120000)

  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !isIgnorableExternalConsoleError(msg)) errors.push(msg.text())
  })

  await injectAdminSession(page)

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height })

    for (const route of ['/', '/jelajah', '/rencana', '/perjalanan', '/tentang-kami', '/admin']) {
      await page.goto(route)
      await expect(page.locator('h1')).toBeVisible()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
      expect(overflow, `${vp.name} overflow on ${route}`).toBe(false)

      if (route === '/' && [360, 768, 1440].includes(vp.width)) {
        await page.screenshot({ path: `docs/screenshots/responsive-home-${vp.width}.png` })
      }
    }
  }

  expect(errors).toEqual([])
})

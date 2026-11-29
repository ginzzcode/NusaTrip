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

test.beforeEach(async ({ page }) => {
  // Tabel site_destinations belum ada di lingkungan demo, layani respons kosong agar tidak ada 404.
  await page.route('**/rest/v1/site_destinations*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, OPTIONS',
        'access-control-allow-headers': '*',
      },
      body: '[]',
    })
  })
})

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
  await page.getByRole('button', { name: 'Edit' }).first().click()
  await page.getByLabel('Nama lengkap').first().fill('Dimas Pratama')

  await page.getByRole('button', { name: /Tambah tombol/ }).first().click()
  await page.getByLabel(/Label tombol 1/).fill('Instagram')
  await page.getByLabel(/Link direct 1/).fill('https://instagram.com/dimas.travel')

  await page.getByRole('button', { name: /Tambah tombol/ }).first().click()
  await page.getByLabel(/Label tombol 2/).fill('Portofolio Web')
  await page.getByLabel(/Link direct 2/).fill('https://dimas.dev')

  await page.getByRole('button', { name: 'Simpan Perubahan About Us' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'berhasil disimpan' })).toBeVisible()

  await page.getByRole('link', { name: /Lihat halaman publik/ }).click()
  await expect(page).toHaveURL('/tentang-kami')
  await expect(page.getByText('Studio Uji NusaTrip')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Dimas Pratama' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'studio@nusatrip.example' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Instagram/ })).toHaveAttribute('href', 'https://instagram.com/dimas.travel')
  await expect(page.getByRole('link', { name: /Portofolio Web/ })).toHaveAttribute('href', 'https://dimas.dev/')

  // Kembalikan ke template awal agar kondisi repositori bersih
  await page.goto('/admin')
  await page.getByRole('tab', { name: 'Edit About Me' }).click()
  await page.getByRole('button', { name: 'Reset ke template awal' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'dikembalikan ke template awal' })).toBeVisible()

  expect(errors).toEqual([])
})

test('admin panel: katalog destinasi massal, pratinjau publik, dan hapus', async ({ page }) => {
  test.setTimeout(60000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !isIgnorableExternalConsoleError(msg)) errors.push(msg.text())
  })

  await injectAdminSession(page)
  await page.goto('/admin')
  await page.getByRole('tab', { name: 'Katalog Destinasi' }).click()
  await expect(page.getByRole('heading', { name: 'Tambah destinasi secara massal' })).toBeVisible()
  await expect(page.getByText('Belum ada destinasi tambahan.')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

  await page.getByRole('button', { name: 'Muat ulang' }).click()
  await expect(page.getByText('Belum ada destinasi tambahan.')).toBeVisible()

  await page.getByLabel('Daftar destinasi').fill(' , ')
  await page.getByRole('button', { name: 'Buat draf dengan AI' }).click()
  await expect(page.getByRole('alert')).toContainText('Tulis minimal satu nama destinasi.')

  const name = 'Pantai Uji Coba NusaTrip'
  await page.getByLabel('Daftar destinasi').fill(name)
  await page.getByRole('button', { name: 'Buat draf dengan AI' }).click()
  await expect(page.getByRole('status').filter({ hasText: '1 draf dibuat.' })).toBeVisible()
  await expect(page.getByLabel('Nama destinasi')).toHaveValue(name)

  await page.getByRole('button', { name: 'Tambah baris kosong' }).click()
  await expect(page.getByRole('heading', { name: 'Draf siap ditinjau (2)' })).toBeVisible()
  await page.getByRole('button', { name: 'Hapus draf 2' }).click()
  await expect(page.getByRole('heading', { name: 'Draf siap ditinjau (1)' })).toBeVisible()

  await page.getByRole('button', { name: 'Simpan semua draf' }).click()
  await expect(page.getByRole('alert')).toContainText('belum lengkap')

  await page.getByLabel('Provinsi').selectOption('Bali')
  await page.getByLabel('Ringkasan').fill('Destinasi uji untuk memeriksa alur katalog massal.')
  await page.getByRole('button', { name: 'Simpan semua draf' }).click()
  await expect(page.getByRole('status').filter({ hasText: '1 destinasi tersimpan di katalog publik.' })).toBeVisible()

  const row = page.getByRole('row', { name: new RegExp(name) })
  await expect(row).toBeVisible()
  await expect(row).toContainText('Gambar belum tersedia')

  await page.getByRole('link', { name: 'Jelajah Indonesia' }).first().click()
  await expect(page).toHaveURL(/\/jelajah/)
  await expect(page.getByRole('heading', { name })).toBeVisible()
  await expect(page.getByRole('img', { name: `${name}: gambar belum tersedia` })).toBeVisible()

  const adminLink = page.getByRole('link', { name: 'Admin' })
  if (!(await adminLink.isVisible())) await page.getByRole('button', { name: 'Buka menu' }).click()
  await adminLink.click()
  await expect(page).toHaveURL(/\/admin/)
  await page.getByRole('tab', { name: 'Katalog Destinasi' }).click()
  const savedRow = page.getByRole('row', { name: new RegExp(name) })
  await savedRow.getByRole('button', { name: 'Hapus' }).click()
  await savedRow.getByRole('button', { name: 'Yakin hapus?' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Destinasi dihapus dari katalog publik.' })).toBeVisible()
  await expect(page.getByText('Belum ada destinasi tambahan.')).toBeVisible()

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

  // Verifikasi responsivitas container adaptif saat jendela diperbesar ke 1920px vs 768px vs 390px
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('/')
  const wideShellWidth = await page.locator('.app-shell').evaluate((el) => el.getBoundingClientRect().width)
  expect(wideShellWidth).toBeGreaterThan(1750)
  const monasRect = await page.locator('#monasStage').evaluate((el) => el.getBoundingClientRect())
  const navRect = await page.locator('.navbar').evaluate((el) => el.getBoundingClientRect())
  expect(monasRect.top).toBeGreaterThanOrEqual(navRect.bottom - 2)
  const wideOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  expect(wideOverflow).toBe(false)

  await page.setViewportSize({ width: 768, height: 1024 })
  await page.goto('/')
  const tabletCols = await page.locator('.hero-banner').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
  expect(tabletCols).toBeGreaterThanOrEqual(2)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const mobileHeroHeight = await page.locator('.hero-banner').evaluate((el) => el.getBoundingClientRect().height)
  expect(mobileHeroHeight).toBeLessThan(820)

  expect(errors).toEqual([])
})

test('non-admin signed-in user visiting /admin receives 404 NotFoundPage without explanation', async ({ page }) => {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !isIgnorableExternalConsoleError(msg)) errors.push(msg.text())
  })

  await page.addInitScript(() => {
    window.sessionStorage.setItem(
      'nusatrip:test-session',
      JSON.stringify({
        user: {
          id: 'usr-regular-user',
          email: 'regular@example.test',
          user_metadata: { full_name: 'Traveler Biasa' },
        },
        access_token: 'regular-token',
      }),
    )
  })

  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Rute Tidak Ditemukan di Peta' })).toBeVisible()
  await expect(page.getByText('Akses Khusus Panel Admin')).toHaveCount(0)
  await expect(page.getByText('ADMIN_EMAILS')).toHaveCount(0)
  expect(errors).toEqual([])
})

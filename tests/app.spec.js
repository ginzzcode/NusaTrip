import { expect, test } from '@playwright/test'

const collectErrors = (page) => {
  const errors = []
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const locUrl = message.location()?.url || ''
    const text = message.text() || ''
    const isExternalQuota =
      ((locUrl.includes('routes.googleapis.com') || locUrl.includes('router.project-osrm.org')) &&
        /429/.test(text)) ||
      /Maps Demo Key limit reached/i.test(text)
    if (!isExternalQuota) errors.push(text)
  })
  page.on('pageerror', (error) => errors.push(error.message))
  return errors
}

const injectAuthSession = async (page) => {
  await page.addInitScript(() => {
    window.sessionStorage.setItem(
      'nusatrip:test-session',
      JSON.stringify({
        user: { id: 'usr-auth-runner', email: 'traveler@nusatrip.ai', user_metadata: { full_name: 'Budi Santoso' } },
        access_token: 'valid-test-token',
      })
    )
  })
}

test('landing page lengkap dan tanpa galat konsol', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/')

  await expect(page.locator('h1')).toBeVisible()
  const jelajahLink = page.getByRole('link', { name: /Jelajah/ }).filter({ visible: true }).first()
  if (await jelajahLink.isVisible().catch(() => false)) {
    await expect(jelajahLink).toBeVisible()
  } else {
    await expect(page.getByRole('button', { name: /menu/i })).toBeVisible()
  }

  const imgs = page.locator('img')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const count = await imgs.count()
  expect(count).toBeGreaterThan(4)
  for (let index = 0; index < count; index += 1) {
    await imgs.nth(index).scrollIntoViewIfNeeded()
  }
  await page.waitForTimeout(1500)
  const broken = await page.evaluate(() =>
    [...document.images]
      .filter((img) => img.complete && img.naturalWidth === 0)
      .map((img) => img.currentSrc || img.src),
  )
  expect(broken).toEqual([])
  expect(errors).toEqual([])
})

test('alur utama tanpa destinasi: rencana, rekomendasi, itinerary, simpan', async ({ page }) => {
  test.setTimeout(90000)
  const errors = collectErrors(page)
  await injectAuthSession(page)
  await page.goto('/rencana')

  // Wajib mengisi prompt awal terlebih dahulu
  await expect(page.getByRole('heading', { name: 'Ceritakan rencana liburanmu terlebih dahulu' })).toBeVisible()
  await page.getByRole('button', { name: 'Susun Pertanyaan & Rencana' }).click()
  await expect(page.getByText('Isi prompt rencana perjalananmu terlebih dahulu')).toBeVisible()

  await page.getByLabel(/Prompt rencana perjalanan/i).fill('Liburan 5 hari bersama 3 orang')
  await page.getByRole('button', { name: 'Susun Pertanyaan & Rencana' }).click()
  await expect(page.getByText('Sedang membuat rencana sesuai ceritamu...')).toBeVisible()

  // Menjawab pertanyaan yang disusun sesuai prompt (destinasi, asal, anggaran, minat)
  await expect(page.getByRole('heading', { level: 1, name: /Pertanyaan lanjutan/ })).toBeVisible({ timeout: 10000 })

  for (let i = 0; i < 10; i++) {
    const nextBtn = page.getByRole('button', { name: /Lanjut|Susun timeline lengkap/ })
    const btnText = await nextBtn.innerText()
    const openDest = page.getByRole('button', { name: /Belum menentukan, carikan rekomendasi AI/ })
    if (await openDest.isVisible().catch(() => false)) await openDest.click()
    const jakartaBtn = page.getByRole('button', { name: 'Jakarta', exact: true })
    if (await jakartaBtn.isVisible().catch(() => false)) await jakartaBtn.click()
    const budgetBtn = page.getByRole('button', { name: /Rp 7 – 12 Juta/ })
    if (await budgetBtn.isVisible().catch(() => false)) await budgetBtn.click()
    const temanBtn = page.getByRole('button', { name: /Teman \/ Sahabat/ })
    if (await temanBtn.isVisible().catch(() => false)) await temanBtn.click()
    const bahariBtn = page.getByRole('button', { name: /Menyelam dan bahari/ })
    if (await bahariBtn.isVisible().catch(() => false)) {
      await bahariBtn.click()
      await page.getByRole('button', { name: /^Gunung/ }).click()
    }
    const transportBtn = page.getByRole('button', { name: /Sewa kendaraan|Pesawat/i }).first()
    if (await transportBtn.isVisible().catch(() => false)) await transportBtn.click()
    await nextBtn.click()
    if (btnText.includes('Susun timeline lengkap')) break
  }

  // Langsung diarahkan ke timeline lengkap (/itinerary/:id), bukan berhenti di rekomendasi saja
  await expect(page).toHaveURL(/\/itinerary\//, { timeout: 15000 })
  await expect(page.getByRole('heading', { name: 'Linimasa hari' })).toBeVisible()
  await expect(page.locator('time').first()).toBeVisible()
  await expect(page.getByRole('region', { name: 'Peta rute' })).toBeVisible()
  await expect(page.getByRole('article', { name: 'Overlay detail titik terpilih' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Petunjuk jalan & segmen rute/ })).toBeVisible({ timeout: 10000 })

  const panel = page.locator('section').filter({ hasText: 'Ubah dengan bahasa sehari-hari' })
  await panel.getByRole('button', { name: 'Turunkan biaya sekitar 15 persen' }).click()
  // A browser-only demo session must never produce a fake provider success.
  await expect(panel.getByText('Silakan masuk ke Supabase untuk menggunakan AI.')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Terapkan', exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'Simpan perubahan' }).click()
  await expect(page.getByText(/Itinerary disimpan/)).toBeVisible()

  await page.getByRole('link', { name: 'Semua perjalanan' }).click()
  await expect(page).toHaveURL(/\/perjalanan/)
  await expect(page.getByRole('heading', { name: 'Perjalanan tersimpan' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Masih berupa draf' })).toHaveCount(0)

  expect(errors).toEqual([])
})

test('itinerary bisa disunting: urutan diubah dan destinasi dihapus', async ({ page }) => {
  const errors = collectErrors(page)
  await injectAuthSession(page)
  await page.goto('/rencana')
  await page.getByLabel(/Prompt rencana perjalanan/i).fill('Liburan 5 hari gunung dan pantai dari Jakarta, budget 12 juta berdua')
  await page.getByRole('button', { name: 'Susun Pertanyaan & Rencana' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /Pertanyaan lanjutan/ })).toBeVisible({ timeout: 10000 })

  for (let i = 0; i < 8; i++) {
    const nextBtn = page.getByRole('button', { name: /Lanjut|Susun timeline lengkap/ })
    const btnText = await nextBtn.innerText()
    const openDest = page.getByRole('button', { name: /Belum menentukan, carikan rekomendasi AI/ })
    if (await openDest.isVisible().catch(() => false)) await openDest.click()
    const transportBtn = page.getByRole('button', { name: /Sewa kendaraan|Pesawat/i }).first()
    if (await transportBtn.isVisible().catch(() => false)) await transportBtn.click()
    await nextBtn.click()
    if (btnText.includes('Susun timeline lengkap')) break
  }

  await expect(page).toHaveURL(/\/itinerary\//, { timeout: 15000 })

  const order = page.locator('ol > li h3')
  const firstBefore = await order.first().innerText()
  const countBefore = await order.count()
  expect(countBefore).toBeGreaterThan(1)

  // Turunkan urutan destinasi pertama, lalu pastikan urutan berubah.
  await page.getByRole('button', { name: new RegExp(`^Turunkan ${firstBefore}`) }).click()
  await expect(order.first()).not.toHaveText(firstBefore)

  // Hapus satu destinasi dari rute.
  await page.getByRole('button', { name: /^Hapus / }).first().click()
  await expect(order).toHaveCount(countBefore - 1)

  // Total biaya tetap angka rupiah yang masuk akal, bukan kosong.
  await expect(page.getByText(/^Rp [\d.]+$/).first()).toBeVisible()

  expect(errors).toEqual([])
})

test('input berbeda menghasilkan rekomendasi berbeda', async ({ page }) => {
  test.setTimeout(90000)
  const run = async (promptText) => {
    await injectAuthSession(page)
    await page.goto('/')
    await page.getByLabel('Tuliskan rencana perjalanan yang kamu impikan').fill(promptText)
    await page.getByRole('button', { name: 'Mulai susun rencana' }).click()
    await expect(page).toHaveURL(/\/rencana\?prompt=/)
    await expect(page.getByRole('heading', { level: 1, name: /Pertanyaan lanjutan/ })).toBeVisible({ timeout: 10000 })
    for (let i = 0; i < 8; i++) {
      const nextBtn = page.getByRole('button', { name: /Lanjut|Susun timeline lengkap/ })
      const btnText = await nextBtn.innerText()
      const openDest = page.getByRole('button', { name: /Belum menentukan, carikan rekomendasi AI/ })
      if (await openDest.isVisible().catch(() => false)) await openDest.click()
      const transportBtn = page.getByRole('button', { name: /Sewa kendaraan|Pesawat|Kapal dan feri|Kereta dan darat/i }).first()
      if (await transportBtn.isVisible().catch(() => false)) await transportBtn.click()
      if (btnText.includes('Susun timeline lengkap')) {
        await page.getByRole('button', { name: /Atau pilih destinasi manual dulu/ }).click()
        break
      }
      await nextBtn.click()
    }
    await expect(page.getByText(/^Peringkat 1$/)).toBeVisible()
    return page.getByText(/^Peringkat \d+$/).count().then(async (total) => {
      const names = []
      for (let index = 1; index <= Math.min(total, 5); index += 1) {
        names.push(await page.locator('li h2').nth(index - 1).innerText())
      }
      return names
    })
  }

  const bahari = await run('Trip bahari dan menyelam 5 hari berdua dari Denpasar budget 12 juta')
  const budaya = await run('Wisata budaya dan candi 3 hari berdua dari Yogyakarta budget 3 juta')
  expect(bahari.join('|')).not.toEqual(budaya.join('|'))
})

test('jelajah: pencarian, filter kategori, dan keadaan kosong', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/jelajah')

  await expect(page.getByRole('heading', { name: /Cari tempat berdasarkan/ })).toBeVisible()

  // Di layar kecil, panel filter tersembunyi di balik tombol Filter.
  const filterToggle = page.getByRole('button', { name: 'Filter', exact: true })
  if (await filterToggle.isVisible().catch(() => false)) {
    await filterToggle.click()
  }

  await expect(page.getByLabel('Kata kunci')).toBeVisible()
  await expect(page.getByText(/17 destinasi/).first()).toBeAttached()

  const search = page.getByLabel('Kata kunci')
  await search.fill('komodo')
  await expect(page.getByRole('heading', { name: 'Labuan Bajo dan Pulau Komodo' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Bukit Padar' })).toHaveCount(0)

  await search.fill('')
  await page.getByRole('button', { name: 'Gunung', exact: true }).first().click()
  await expect(page.getByRole('heading', { name: 'Bromo dan Tengger' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Ubud dan Terasering Tegallalang' })).toHaveCount(0)

  await search.fill('zzzz')
  await expect(page.getByText('Tidak ada destinasi yang cocok')).toBeVisible()
  await page.getByRole('button', { name: 'Setel ulang filter' }).first().click()
  await expect(page.getByRole('heading', { name: 'Ubud dan Terasering Tegallalang' })).toBeVisible()

  await page.getByRole('button', { name: 'Lihat detail' }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  expect(errors).toEqual([])
})

test('tanpa overflow horizontal di semua halaman utama', async ({ page }) => {
  await injectAuthSession(page)
  for (const path of ['/', '/jelajah', '/rencana', '/perjalanan', '/rekomendasi']) {
    await page.goto(path)
    await page.waitForTimeout(500)
    const metrics = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }))
    expect(metrics.scroll, `overflow horizontal di ${path}`).toBeLessThanOrEqual(metrics.client + 1)
  }
})

test('menu ponsel membuka, menutup, dan menavigasi', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  const toggle = page.getByRole('button', { name: 'Buka menu' })
  await expect(toggle).toBeVisible()
  await toggle.click()
  const nav = page.getByLabel('Navigasi ponsel')
  await expect(nav).toBeVisible()
  await nav.getByRole('link', { name: 'Jelajah Indonesia' }).click()
  await expect(page).toHaveURL(/\/jelajah/)
  await expect(page.getByLabel('Navigasi ponsel')).toHaveCount(0)
})

test('keadaan kosong perjalanan dan lompat ke isi utama', async ({ page }) => {
  await injectAuthSession(page)
  await page.goto('/perjalanan')
  await page.evaluate(() => window.localStorage.clear())
  await page.reload()
  await expect(page.getByText('Belum ada perjalanan tersimpan')).toBeVisible()
  await expect(page.locator('#isi-utama').getByRole('link', { name: 'Mulai susun rencana' })).toBeVisible()

  await page.goto('/')
  await page.keyboard.press('Tab')
  const focused = await page.evaluate(() => document.activeElement.textContent?.trim())
  expect(focused).toContain('Lompat ke isi utama')
})

test('ukuran target sentuh memadai di ponsel', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/jelajah')
  await page.waitForTimeout(600)
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('a, button, input, select')]
      .filter((el) => {
        const rect = el.getBoundingClientRect()
        const hidden = el.classList.contains('sr-only') || rect.width <= 1
        return !hidden && rect.height > 0 && rect.height < 36 && !el.closest('footer')
      })
      .map((el) => `${el.tagName}:${(el.textContent || el.id || '').trim().slice(0, 24)}:${Math.round(el.getBoundingClientRect().height)}`),
  )
  expect(small).toEqual([])
})

test('CTA utama homepage mengarahkan pengguna belum login ke login page', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/')

  const cta = page.getByRole('button', { name: /Login terlebih dahulu|Mulai (rencanakan|susun rencana)/ }).first()
  await expect(cta).toBeVisible()
  await cta.click()

  await expect(page).toHaveURL(/\/login\?returnTo=/)
  await expect(page.getByRole('heading', { name: 'Mulai perjalananmu.' })).toBeVisible()
  expect(errors).toEqual([])
})

test('prompt preview meneruskan input dan mengisi preferensi di Trip Builder', async ({ page }) => {
  const errors = collectErrors(page)
  await injectAuthSession(page)
  await page.goto('/rencana?prompt=Liburan%20santai%203%20hari%20di%20Bali%2C%20budget%20Rp2%2C5%20juta')

  await expect(page.getByText('Preferensi terisi dari cerita Anda:')).toBeVisible()
  await expect(page.getByText('3 hari', { exact: true })).toBeVisible()

  expect(errors).toEqual([])
})

test('destination carousel interaktif: navigasi keyboard dan aksi rencanakan', async ({ page }) => {
  const errors = collectErrors(page)
  await injectAuthSession(page)
  await page.goto('/')

  const carousel = page.getByLabel('Koleksi destinasi unggulan Indonesia')
  await expect(carousel).toBeVisible()

  // Kartu destinasi di dalam carousel
  const carouselCards = carousel.locator('article')
  const count = await carouselCards.count()
  expect(count).toBeGreaterThanOrEqual(6)

  const viewport = carousel.locator('.destination-viewport')
  await viewport.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => viewport.evaluate((element) => element.scrollLeft)).toBeGreaterThan(100)

  // Klik kartu destinasi untuk memulai perencanaan
  const planBtn = carouselCards.first().getByRole('link', { name: /Rencanakan/ })
  await expect(planBtn).toBeVisible()
  await carousel.locator('.destination-viewport').evaluate((element) => { element.scrollLeft = 0 })
  await planBtn.click()

  await expect(page).toHaveURL(/\/rencana\?destinasi=/)
  await expect(page.getByRole('heading', { name: 'Ceritakan rencana liburanmu terlebih dahulu' })).toBeVisible()
  await expect(page.getByText(/Destinasi pilihan:/)).toBeVisible()

  expect(errors).toEqual([])
})

test('menghormati prefers-reduced-motion pada carousel dan animasi glow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')

  const marqueeTrack = page.locator('.destination-track')
  await expect(marqueeTrack).toBeVisible()

  // Pastikan durasi animasi disetel ke nilai minimal untuk reduced motion
  const duration = await marqueeTrack.evaluate((el) => {
    return window.getComputedStyle(el).getPropertyValue('animation-duration')
  })
  expect(parseFloat(duration)).toBeLessThanOrEqual(0.01)
})

test('auth: protected routes tidak bisa diakses tanpa autentikasi', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/onboarding')

  await expect(page).toHaveURL(/\/login\?returnTo=/)
  await expect(page.getByRole('heading', { name: 'Mulai perjalananmu.' })).toBeVisible()
  expect(errors).toEqual([])
})

test('auth: pengguna yang sudah login langsung masuk Trip Builder dari CTA homepage', async ({ page }) => {
  const errors = collectErrors(page)
  await injectAuthSession(page)
  await page.goto('/')

  const cta = page.getByRole('button', { name: 'Mulai susun rencana' }).first()
  await expect(cta).toBeVisible()
  await cta.click()

  await expect(page).toHaveURL(/\/rencana/)
  await expect(page.getByRole('heading', { name: 'Ceritakan rencana liburanmu terlebih dahulu' })).toBeVisible()
  expect(errors).toEqual([])
})

test('auth: login page menangani error validasi form', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/login')

  await page.locator('#email').fill('email-tidak-valid')
  await page.locator('#password').fill('123')
  await page.getByRole('button', { name: 'Masuk sekarang' }).click()

  // Validasi HTML5 atau inline alert
  const hasError = await page.evaluate(() => {
    const emailInput = document.querySelector('#email')
    return !emailInput.checkValidity() || document.querySelector('[role="alert"]') !== null
  })
  expect(hasError).toBe(true)
  expect(errors).toEqual([])
})

test('auth: login demo berhasil dan meneruskan prompt yang tersimpan ke Trip Builder', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/')

  const input = page.getByPlaceholder(/Aku ingin liburan/)
  await input.fill('Liburan 3 hari ke Raja Ampat')

  const submit = page.getByRole('button', { name: /Login terlebih dahulu|Mulai susun rencana/ }).first()
  await submit.click()

  // Terarah ke halaman login dengan returnTo
  await expect(page).toHaveURL(/\/login\?returnTo=/)

  // Klik login demo
  await page.getByRole('button', { name: 'Gunakan Akun Demo Pengujian Cepat' }).click()

  // Otomatis terarah ke trip builder dengan prompt yang dipertahankan
  await expect(page).toHaveURL(/\/rencana\?prompt=/)
  await expect(page.getByText('Preferensi terisi dari cerita Anda:')).toBeVisible()
  await expect(page.getByText('3 hari', { exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('adaptive onboarding: melewati pertanyaan destinasi dan durasi yang sudah ada di chat', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/')

  // Pasang sesi
  await page.evaluate(() => {
    window.sessionStorage.setItem(
      'nusatrip:test-session',
      JSON.stringify({
        user: { id: 'usr-onboard-test', email: 'traveler@nusatrip.ai' },
        access_token: 'valid-token',
      })
    )
  })

  // Buka onboarding dengan prompt yang mengandung destinasi (Bali), durasi (3 hari), budget (Rp2 juta), rekan (keluarga)
  await page.goto(
    '/onboarding?prompt=Aku%20ingin%20liburan%203%20hari%20ke%20Bali%20dengan%20budget%20Rp2%20juta%20bersama%20keluarga'
  )

  // Banner adaptif mendeteksi prompt awal
  await expect(page.getByText('Adaptif')).toBeVisible()

  // Pertanyaan yang muncul BUKAN 'Sudah punya tujuan perjalanan?' atau 'Berapa lama kamu ingin bepergian?'
  // Melainkan pertanyaan yang masih belum diketahui: asal atau jumlah peserta keluarga
  const headingText = await page.locator('h1').innerText()
  expect(headingText).not.toContain('Sudah punya tujuan perjalanan')
  expect(headingText).not.toContain('Berapa lama kamu ingin bepergian')

  expect(errors).toEqual([])
})

test('adaptive onboarding: bisa memilih jawaban, lanjut hingga review, dan teruskan ke rekomendasi', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/')

  // Pasang sesi
  await page.evaluate(() => {
    window.sessionStorage.setItem(
      'nusatrip:test-session',
      JSON.stringify({
        user: { id: 'usr-review-test', email: 'traveler@nusatrip.ai' },
        access_token: 'valid-token',
      })
    )
  })

  await page.goto('/onboarding')

  // Wajib isi prompt awal terlebih dahulu
  await expect(page.getByRole('heading', { name: 'Ceritakan rencana liburanmu terlebih dahulu' })).toBeVisible()
  await page.getByLabel(/Prompt rencana perjalanan/i).fill('Liburan 3 hari berdua ke Bali dari Jakarta budget 6 juta suka pantai')
  await page.getByRole('button', { name: 'Susun Pertanyaan & Rencana' }).click()
  await expect(page.getByText('Sedang membuat rencana sesuai ceritamu...')).toBeVisible()
  await expect(page.getByText('Adaptif')).toBeVisible({ timeout: 10000 })

  // Klik Lanjut / Lewati beberapa kali hingga mencapai layar Review
  for (let i = 0; i < 10; i++) {
    const submitCta = page.getByRole('button', { name: 'Susun timeline lengkap' })
    if (await submitCta.isVisible().catch(() => false)) break
    const transportBtn = page.getByRole('button', { name: /Sewa kendaraan|Pesawat/i }).first()
    if (await transportBtn.isVisible().catch(() => false)) await transportBtn.click()
    const nextBtn = page.getByRole('button', { name: /Lanjut|Lihat ringkasan/ })
    if (await nextBtn.isVisible().catch(() => false)) {
      await nextBtn.click()
      await page.waitForTimeout(150)
    } else {
      break
    }
  }

  // Pada ringkasan akhir (Review Screen), langsung susun timeline lengkap ke /itinerary/:id
  const submitCta = page.getByRole('button', { name: 'Susun timeline lengkap' })
  await expect(submitCta).toBeVisible()
  await submitCta.click()

  await expect(page).toHaveURL(/\/itinerary\//, { timeout: 15000 })
  await expect(page.getByRole('heading', { name: 'Linimasa hari' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Petunjuk jalan & segmen rute/ })).toBeVisible()
  expect(errors).toEqual([])
})

test('visual consistency: seluruh halaman menggunakan charcoal travel canvas', async ({ page }) => {
  await injectAuthSession(page)
  const routes = ['/', '/login', '/jelajah', '/rencana', '/perjalanan']
  for (const route of routes) {
    await page.goto(route)
    const bgColor = await page.evaluate(() => {
      return window.getComputedStyle(document.body).backgroundColor
    })
    expect(bgColor).toBe('rgb(22, 21, 19)')
  }
})

/* ========================================================================= */
/* 9. GLOBAL AUTHENTICATION GATE & PROTECTED ROUTES SUITE                   */
/* ========================================================================= */

test.describe('ANONYMOUS USER ACCESS RULES', () => {
  test('1. Landing dapat dibuka secara publik', async ({ page }) => {
    const errors = collectErrors(page)
    await page.goto('/')
    await expect(page).toHaveURL('/')
    await expect(page.locator('h1')).toHaveText(/Ke mana perjalananmu/i)
    expect(errors).toEqual([])
  })

  test('2. Explore dapat dibuka secara publik', async ({ page }) => {
    const errors = collectErrors(page)
    await page.goto('/jelajah')
    await expect(page).toHaveURL(/\/jelajah/)
    await expect(page.locator('h1')).toHaveText(/Cari tempat berdasarkan suasana/i)
    expect(errors).toEqual([])
  })

  test('3. Perjalanan Saya diarahkan ke login', async ({ page }) => {
    const errors = collectErrors(page)
    await page.goto('/perjalanan')
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fperjalanan/)
    await expect(page.getByRole('heading', { name: 'Mulai perjalananmu.' })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('4. Direct URL onboarding diarahkan ke login', async ({ page }) => {
    const errors = collectErrors(page)
    await page.goto('/onboarding')
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fonboarding/)
    await expect(page.getByRole('heading', { name: 'Mulai perjalananmu.' })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('5. Direct URL Trip Builder diarahkan ke login', async ({ page }) => {
    const errors = collectErrors(page)
    await page.goto('/rencana')
    await expect(page).toHaveURL(/\/login\?returnTo=%2Frencana/)
    await expect(page.getByRole('heading', { name: 'Mulai perjalananmu.' })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('6. Direct URL Recommendations diarahkan ke login', async ({ page }) => {
    const errors = collectErrors(page)
    await page.goto('/rekomendasi')
    await expect(page).toHaveURL(/\/login\?returnTo=%2Frekomendasi/)
    await expect(page.getByRole('heading', { name: 'Mulai perjalananmu.' })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('7. Direct URL Itinerary personal diarahkan ke login', async ({ page }) => {
    const errors = collectErrors(page)
    await page.goto('/itinerary/trip-protected-test')
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fitinerary%2Ftrip-protected-test/)
    await expect(page.getByRole('heading', { name: 'Mulai perjalananmu.' })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('8. CTA landing menampilkan "Login terlebih dahulu"', async ({ page }) => {
    const errors = collectErrors(page)
    await page.goto('/')
    const cta = page.getByRole('button', { name: 'Login terlebih dahulu' })
    await expect(cta).toBeVisible()
    expect(errors).toEqual([])
  })

  test('9. Tidak ada pertanyaan yang tampil sebelum login', async ({ page }) => {
    const errors = collectErrors(page)
    await page.goto('/')
    await expect(page.getByText(/Langkah \d+ dari \d+/)).not.toBeVisible()
    await expect(page.getByText('Kamu akan berangkat dari mana?')).not.toBeVisible()
    await expect(page.getByText('Berapa lama kamu ingin bepergian?')).not.toBeVisible()
    expect(errors).toEqual([])
  })

  test('10. Tidak ada personal planning request yang berjalan sebelum login', async ({ page }) => {
    const errors = collectErrors(page)
    await page.goto('/')
    const hasPersonalTrips = await page.evaluate(() => {
      return window.localStorage.getItem('nusatrip-ai:trips')
    })
    expect(hasPersonalTrips).toBeNull()
    expect(errors).toEqual([])
  })
})

test.describe('AUTHENTICATED USER ACCESS RULES', () => {
  test('11. Landing CTA menampilkan "Mulai susun rencana"', async ({ page }) => {
    const errors = collectErrors(page)
    await injectAuthSession(page)
    await page.goto('/')
    const cta = page.getByRole('button', { name: 'Mulai susun rencana' })
    await expect(cta).toBeVisible()
    expect(errors).toEqual([])
  })

  test('12. Perjalanan Saya dapat dibuka', async ({ page }) => {
    const errors = collectErrors(page)
    await injectAuthSession(page)
    await page.goto('/perjalanan')
    await expect(page).toHaveURL('/perjalanan')
    await expect(page.getByRole('heading', { name: 'Semua rencana tersimpan di peramban ini' })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('13. Onboarding dapat dibuka', async ({ page }) => {
    const errors = collectErrors(page)
    await injectAuthSession(page)
    await page.goto('/onboarding')
    await expect(page).toHaveURL('/onboarding')
    await expect(page.getByText('Prompt Awal Wajib')).toBeVisible()
    expect(errors).toEqual([])
  })

  test('14. Refresh tidak menghilangkan session', async ({ page }) => {
    const errors = collectErrors(page)
    await injectAuthSession(page)
    await page.goto('/perjalanan')
    await expect(page).toHaveURL('/perjalanan')
    await page.reload()
    await expect(page).toHaveURL('/perjalanan')
    await expect(page.getByRole('heading', { name: 'Semua rencana tersimpan di peramban ini' })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('15. Login redirect kembali ke halaman yang benar', async ({ page }) => {
    const errors = collectErrors(page)
    await page.goto('/perjalanan')
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fperjalanan/)
    await page.getByRole('button', { name: 'Gunakan Akun Demo Pengujian Cepat' }).click()
    await expect(page).toHaveURL('/perjalanan')
    expect(errors).toEqual([])
  })

  test('16. Logout membuat halaman personal terkunci kembali', async ({ page }) => {
    const errors = collectErrors(page)
    // 1. Login menggunakan akun demo dari halaman login
    await page.goto('/login?returnTo=%2Fperjalanan')
    await page.getByRole('button', { name: 'Gunakan Akun Demo Pengujian Cepat' }).click()
    await expect(page).toHaveURL('/perjalanan')

    // 2. Klik logout: periksa apakah di mobile (melalui drawer) atau desktop
    const mobileToggle = page.locator('#tombol-nav')
    if (await mobileToggle.isVisible().catch(() => false)) {
      await mobileToggle.click()
      await page.getByRole('button', { name: 'Keluar' }).click()
    } else {
      const logoutBtn = page.getByRole('button', { name: 'Keluar dari akun' })
      await logoutBtn.click()
    }

    // 3. Setelah logout, buka kembali /perjalanan -> wajib redirect ke login
    await page.goto('/perjalanan')
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fperjalanan/)
    expect(errors).toEqual([])
  })
})

test.describe('STATE PRESERVATION', () => {
  test('17. Prompt awal tetap ada setelah login', async ({ page }) => {
    const errors = collectErrors(page)
    await page.goto('/')

    const input = page.getByPlaceholder(/Aku ingin liburan/)
    await input.fill('Liburan 3 hari ke Raja Ampat')

    await page.getByRole('button', { name: 'Login terlebih dahulu' }).click()
    await expect(page).toHaveURL(/\/login\?returnTo=/)

    await page.getByRole('button', { name: 'Gunakan Akun Demo Pengujian Cepat' }).click()
    await expect(page).toHaveURL(/\/rencana\?prompt=/)
    await expect(page.getByText('Preferensi terisi dari cerita Anda:')).toBeVisible()
    expect(errors).toEqual([])
  })

  test('18. Onboarding state dipulihkan setelah login ulang jika masih valid', async ({ page }) => {
    const errors = collectErrors(page)
    await injectAuthSession(page)
    await page.goto('/onboarding')

    await page.getByLabel(/Prompt rencana perjalanan/i).fill('Liburan 4 hari ke Bali dari Jakarta')
    await page.getByRole('button', { name: 'Susun Pertanyaan & Rencana' }).click()
    await expect(page.getByText('Adaptif')).toBeVisible({ timeout: 10000 })

    // Verifikasi tersimpan di sessionStorage
    await expect.poll(() => page.evaluate(() => window.sessionStorage.getItem('nusatrip:onboarding-prefs'))).toContain('ubud-sawah')

    // Refresh halaman
    await page.reload()
    await expect(page.getByText(/Pertanyaan \d+ dari \d+|Tinjauan Akhir/)).toBeVisible()
    expect(errors).toEqual([])
  })

  test('19. Google OAuth: inisiasi PKCE ke /auth/callback dan penanganan pembatalan', async ({ page }) => {
    const errors = collectErrors(page)
    let capturedAuthorizeUrl = null

    await page.route('**/auth/v1/authorize**', async (route) => {
      capturedAuthorizeUrl = new URL(route.request().url())
      await route.fulfill({
        status: 302,
        headers: {
          Location: `${new URL(route.request().headers().referer || 'http://localhost:5180').origin}/auth/callback?error=access_denied&error_description=User+cancelled`,
        },
      })
    })

    await page.goto('/login?returnTo=%2Frencana%3Fprompt%3DLiburan%20Bali')
    await page.getByRole('button', { name: /Lanjutkan dengan Google/i }).click()

    await expect(page).toHaveURL(/\/login\?returnTo=%2Frencana/)
    await expect(page.getByRole('alert')).toContainText('Proses masuk dengan Google dibatalkan')

    expect(capturedAuthorizeUrl).not.toBeNull()
    expect(capturedAuthorizeUrl.searchParams.get('provider')).toBe('google')
    expect(capturedAuthorizeUrl.searchParams.get('code_challenge_method')).toBe('s256')
    expect(capturedAuthorizeUrl.searchParams.get('prompt')).toBe('select_account')
    expect(capturedAuthorizeUrl.searchParams.get('redirect_to')).toMatch(/\/auth\/callback$/)
    expect(errors).toEqual([])
  })

  test('20. Google OAuth: /auth/callback menyelesaikan PKCE, menjaga tujuan aman, dan memblokir open redirect', async ({ page }) => {
    const errors = collectErrors(page)

    await page.route('https://lh3.googleusercontent.com/**', async (route) => {
      const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: Buffer.from(pngBase64, 'base64'),
      })
    })

    await page.route('**/functions/v1/ai**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          data: {
            promptSummary: 'Snorkeling Raja Ampat 4 hari.',
            detectedHighlights: ['Tujuan: Raja Ampat', 'Durasi: 4 hari'],
            preferences: {
              destination: { value: 'raja-ampat', status: 'known' },
              origin: { value: null, status: 'unknown' },
              dates: { value: null, status: 'unknown' },
              duration: { value: 4, status: 'known' },
              budget: { value: null, status: 'unknown' },
              budgetType: { value: null, status: 'unknown' },
              travellers: { value: null, status: 'unknown' },
              companions: { value: null, status: 'unknown' },
              interests: { value: ['bahari'], status: 'known' },
              transport: { value: null, status: 'unknown' },
              travelStyle: { value: null, status: 'unknown' },
              accommodation: { value: null, status: 'unknown' },
            },
            questions: [],
          },
        }),
      })
    })

    await page.route('**/auth/v1/authorize**', async (route) => {
      const reqUrl = new URL(route.request().url())
      const redirectTo = reqUrl.searchParams.get('redirect_to') || 'http://localhost:5180/auth/callback'
      const callbackUrl = new URL(redirectTo)
      callbackUrl.searchParams.set('code', 'mock-pkce-code')
      await route.fulfill({
        status: 302,
        headers: { Location: callbackUrl.toString() },
      })
    })

    await page.route('**/auth/v1/token?grant_type=pkce', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'mock-google-jwt-access-token',
          token_type: 'bearer',
          expires_in: 3600,
          refresh_token: 'mock-google-refresh-token',
          user: {
            id: '00000000-0000-0000-0000-000000000999',
            aud: 'authenticated',
            role: 'authenticated',
            email: 'sari@gmail.com',
            app_metadata: { provider: 'google', providers: ['google'] },
            user_metadata: {
              full_name: 'Sari Dewi',
              avatar_url: 'https://lh3.googleusercontent.com/a/sari-avatar=s96-c',
            },
          },
        }),
      })
    })

    await page.goto('/login?returnTo=%2Frencana%3Fprompt%3DSnorkeling%2520Raja%2520Ampat%25204%2520hari')
    await page.getByRole('button', { name: /Lanjutkan dengan Google/i }).click()

    await expect(page).toHaveURL(/\/rencana\?prompt=Snorkeling%20Raja%20Ampat%204%20hari/)
    const mobileMenu = page.locator('#tombol-nav')
    if (await mobileMenu.isVisible().catch(() => false)) {
      await mobileMenu.click()
    }
    await expect(page.getByText('Sari Dewi').filter({ visible: true })).toBeVisible()

    // Uji perlindungan open redirect: //evil.com harus jatuh ke /rencana
    if (await mobileMenu.isVisible().catch(() => false)) {
      await page.getByRole('button', { name: 'Keluar' }).click()
    } else {
      await page.getByRole('button', { name: 'Keluar dari akun' }).click().catch(() => {})
    }
    await page.evaluate(() => {
      window.localStorage.clear()
      window.sessionStorage.clear()
    })
    await page.goto('/login?returnTo=%2F%2Fevil.com')
    await page.getByRole('button', { name: 'Gunakan Akun Demo Pengujian Cepat' }).click()
    await expect(page).toHaveURL(/\/rencana/)
    expect(errors).toEqual([])
  })
})

test('user-alignment: prompt tanpa tujuan/asal menanyakan keduanya, custom kota Bandung dan budget Rp 1.500.000 diterapkan ke timeline & peta', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/')
  await page.evaluate(() => {
    window.sessionStorage.setItem(
      'nusatrip:test-session',
      JSON.stringify({
        user: { id: 'usr-user-align-test', email: 'traveler@nusatrip.ai' },
        access_token: 'valid-token',
      }),
    )
  })

  await page.goto('/rencana')
  await page.getByLabel(/Prompt rencana perjalanan/i).fill('Liburan kuliner 2 hari santai')
  await page.getByRole('button', { name: 'Susun Pertanyaan & Rencana' }).click()
  await expect(page.getByText('Sedang membuat rencana sesuai ceritamu...')).toBeVisible()

  // 1. Kota asal belum disebut -> WAJIB menanyakan asal ("Surabaya")
  await expect(page.getByRole('heading', { name: /kota mana kamu berangkat/i })).toBeVisible({ timeout: 10000 })
  await page.getByRole('button', { name: 'Surabaya', exact: true }).click()
  await page.getByRole('button', { name: 'Lanjut' }).click()

  // 2. Destinasi belum disebut -> WAJIB menanyakan destinasi & bisa ketik kota custom "Bandung"
  await expect(page.getByRole('heading', { name: /destinasi/i })).toBeVisible()
  await page.getByLabel(/Atau tulis kota \/ destinasi keinginanmu/i).fill('Bandung')
  await page.getByRole('button', { name: 'Lanjut' }).click()

  // 3. Anggaran belum disebut -> ketik budget khusus 1500000
  await expect(page.getByRole('heading', { name: /anggaran/i })).toBeVisible()
  await page.getByLabel(/Atau tulis nominal anggaran persis/i).fill('1500000')
  await page.getByRole('button', { name: 'Total Perjalanan', exact: true }).click()

  // Lanjut / selesaikan pertanyaan tersisa hingga Susun timeline lengkap
  let sawTransportQuestion = false
  for (let i = 0; i < 8; i++) {
    const partnerBtn = page.getByRole('button', { name: /Pasangan/i })
    if (await partnerBtn.isVisible().catch(() => false)) {
      await partnerBtn.click()
    }
    const transportBtn = page.getByRole('button', { name: /Kereta dan darat|Sewa kendaraan|Pesawat/i }).first()
    if (await transportBtn.isVisible().catch(() => false)) {
      sawTransportQuestion = true
      await transportBtn.click()
    }
    const finishBtn = page.getByRole('button', { name: 'Susun timeline lengkap' })
    if (await finishBtn.isVisible().catch(() => false)) {
      await finishBtn.click()
      break
    }
    const skipBtn = page.getByRole('button', { name: 'Lewati' })
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click()
    } else {
      await page.getByRole('button', { name: 'Lanjut' }).click()
    }
  }
  expect(sawTransportQuestion).toBe(true)

  await expect(page).toHaveURL(/\/itinerary\//, { timeout: 15000 })
  await expect(page.getByRole('heading', { level: 1, name: /Perjalanan ke Bandung/i })).toBeVisible()
  await expect(page.getByText(/berangkat dari Surabaya/i)).toBeVisible()
  await expect(page.getByText('Rp 1.500.000').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: /Petunjuk jalan & segmen rute/ })).toBeVisible({ timeout: 10000 })

  // User tetap bisa mengedit aktivitas langsung & tambah aktivitas di jadwal hari
  await page.locator('ol > li').first().getByRole('button', { name: /^Sunting / }).first().click()
  await page.getByLabel('Nama aktivitas').fill('Sarapan Kopi Aroma Bandung')
  await page.getByRole('button', { name: 'Simpan aktivitas' }).click()
  await expect(page.getByText('Sarapan Kopi Aroma Bandung').first()).toBeVisible()

  await page.getByRole('button', { name: /Tambah aktivitas/i }).first().click()
  await page.getByLabel(/Nama kegiatan/i).fill('Santai Malam Jalan Braga')
  await page.getByRole('button', { name: 'Tambahkan ke jadwal' }).click()
  await expect(page.getByText('Santai Malam Jalan Braga')).toBeVisible()

  // User tetap bisa mengedit detail rencana (asal & budget)
  await page.getByRole('button', { name: /Sunting detail rencana/i }).click()
  await page.getByLabel('Kota keberangkatan').fill('Jakarta')
  await page.getByLabel(/Target anggaran total/i).fill('2000000')
  await page.getByRole('button', { name: 'Terapkan detail rencana' }).click()
  await expect(page.getByText(/berangkat dari Jakarta/i)).toBeVisible()
  await expect(page.getByText('Rp 2.000.000').first()).toBeVisible()

  // Petunjuk jalan memiliki toggle Ringkas / Lihat langkah agar tetap rapi dan tidak kepanjangan ke bawah
  const toggleSteps = page.getByRole('button', { name: /Ringkas|Lihat langkah/i })
  await expect(toggleSteps).toBeVisible()
  await toggleSteps.click()
  await expect(page.getByRole('button', { name: /Lihat langkah/i })).toBeVisible()

  expect(errors).toEqual([])
})

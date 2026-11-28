import { expect, test } from '@playwright/test'

test('about page is public and shows honest editorial team cards', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/tentang-kami')
  await expect(page).toHaveURL('/tentang-kami')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Menghubungkan Teknologi AI dengan Keindahan Indonesia')
  await expect(page.getByRole('heading', { name: /Tim Pengembang NusaTrip/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Lead Product & Frontend', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'AI & Backend Architect', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Data & Curated Travel', exact: true })).toBeVisible()
  await expect(page.locator('#isi-utama img')).toHaveCount(0)
  await expect(page.locator('#isi-utama a[href="#"], #isi-utama a[href=""]')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await page.getByRole('link', { name: 'Lihat destinasi Indonesia' }).click()
  await expect(page).toHaveURL('/jelajah')
  expect(errors).toEqual([])
})

test('header and footer navigate to the team page', async ({ page }) => {
  await page.goto('/')
  const toggle = page.getByRole('button', { name: 'Buka menu' })
  if (await toggle.isVisible()) await toggle.click()
  await page.locator('header').getByRole('link', { name: 'Tentang Kami', exact: true }).filter({ visible: true }).click()
  await expect(page).toHaveURL('/tentang-kami')
  await expect(page.getByLabel('Navigasi ponsel')).toHaveCount(0)
  await page.locator('header').getByRole('link', { name: 'NusaTrip AI, kembali ke beranda' }).click()
  await expect(page).toHaveURL('/')
  await page.getByRole('link', { name: 'Kenali tim pembuat' }).click()
  await expect(page).toHaveURL('/tentang-kami')
})

test('about page works with reduced motion and keyboard navigation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/tentang-kami')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'paused')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Lompat ke isi utama' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#isi-utama')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Lihat destinasi Indonesia' })).toBeFocused()
})

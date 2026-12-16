import { expect, test, type Page } from '@playwright/test';
import { buatPdfHalaman, catatRequestLuar } from './bantu';

async function muatPdf(page: Page, buffer: Buffer) {
  await page.locator('input[type="file"]').setInputFiles({ name: 'contoh.pdf', mimeType: 'application/pdf', buffer });
  await expect(page.getByRole('heading', { name: 'Opsi PDF' })).toBeVisible({ timeout: 30_000 });
}

const tanya = (page: Page, judul: string) => page.getByRole('button', { name: `Penjelasan ${judul}` });
/** Paling banyak satu pelat terbuka; isinya dibedakan lewat teks. */
const pelat = (page: Page, teks: string) => page.locator('.pelat-bantuan', { hasText: teks });

test('"?" membuka satu pelat, Esc menutup, Selengkapnya membuka panduan yang menyorot istilah', async ({ page, context, baseURL }) => {
  const luar = catatRequestLuar(context, baseURL ?? '');
  await page.goto('/');
  await muatPdf(page, await buatPdfHalaman(context, 1));

  await tanya(page, 'Resolusi (DPI)').click();
  const pelatDpi = pelat(page, '150 sudah cukup');
  await expect(pelatDpi).toBeVisible();
  await expect(pelatDpi).toContainText('150 sudah cukup untuk WhatsApp');

  await tanya(page, 'Ubah ke').click();
  await expect(pelatDpi).toHaveCount(0);
  await expect(pelat(page, 'Bentuk file hasilnya')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.locator('.pelat-bantuan')).toHaveCount(0);
  await expect(tanya(page, 'Ubah ke')).toBeFocused();

  await tanya(page, 'Resolusi (DPI)').click();
  await page.getByRole('button', { name: 'Selengkapnya di panduan' }).click();
  const laci = page.getByRole('dialog', { name: 'Panduan' });
  await expect(laci).toBeVisible();
  await expect(page.locator('#istilah-dpi')).toHaveClass(/sorot/);
  await expect(page.locator('#istilah-dpi')).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(laci).toBeHidden();

  await page.getByRole('button', { name: 'Bantuan' }).click();
  await expect(laci).toBeVisible();
  await expect(page.locator('.istilah.sorot')).toHaveCount(0);
  await laci.getByRole('button', { name: 'Tutup' }).click();
  await expect(laci).toBeHidden();
  expect(luar).toEqual([]);
});

test('"?" tetap bisa ditekan saat proses berjalan', async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await muatPdf(page, await buatPdfHalaman(context, 10));
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByRole('radio', { name: '300' })).toBeDisabled();
  await tanya(page, 'Resolusi (DPI)').click();
  await expect(pelat(page, '150 sudah cukup')).toBeVisible();
  await page.getByRole('button', { name: 'Selengkapnya di panduan' }).click();
  await expect(page.getByRole('dialog', { name: 'Panduan' })).toBeVisible();
});

test('pelat yang pilihannya hilang tidak muncul lagi sendiri', async ({ page, context }) => {
  await page.goto('/');
  await muatPdf(page, await buatPdfHalaman(context, 1));
  await page.getByRole('radio', { name: 'PDF', exact: true }).check({ force: true });
  await page.getByRole('radio', { name: 'Pasti di bawah target' }).check({ force: true });
  await tanya(page, 'Warna').click();
  await expect(pelat(page, 'Warna hasil PDF')).toBeVisible();
  await page.getByRole('radio', { name: 'Teks tetap bisa dipilih' }).check({ force: true });
  await page.getByRole('radio', { name: 'Pasti di bawah target' }).check({ force: true });
  await expect(tanya(page, 'Warna')).toBeVisible();
  await expect(page.locator('.pelat-bantuan')).toHaveCount(0);
});

test('HP 375 px: Selengkapnya menggulir istilah ke layar', async ({ page, context }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await muatPdf(page, await buatPdfHalaman(context, 1));
  await page.getByRole('radio', { name: 'PDF', exact: true }).check({ force: true });
  await tanya(page, 'Cara kompres').click();
  await page.getByRole('button', { name: 'Selengkapnya di panduan' }).click();
  await expect(page.locator('#istilah-caraKompres')).toHaveClass(/sorot/);
  await expect(page.locator('#istilah-caraKompres')).toBeInViewport();
  const lebar = await page.getByRole('dialog', { name: 'Panduan' }).evaluate((d) => d.getBoundingClientRect().width);
  expect(lebar).toBeLessThanOrEqual(375);
});

test('reduced motion: pelat dan laci tanpa animasi', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await muatPdf(page, await buatPdfHalaman(context, 1));
  await tanya(page, 'Resolusi (DPI)').click();
  await page.getByRole('button', { name: 'Bantuan' }).click();
  await expect(page.getByRole('dialog', { name: 'Panduan' })).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('Esc dari pilihan mana pun di panel menutup pelat dan mengembalikan fokus ke "?"', async ({ page, context }) => {
  await page.goto('/');
  await muatPdf(page, await buatPdfHalaman(context, 1));
  await tanya(page, 'Resolusi (DPI)').click();
  await page.getByRole('radio', { name: '300' }).focus();
  await page.keyboard.press('Escape');
  await expect(page.locator('.pelat-bantuan')).toHaveCount(0);
  await expect(tanya(page, 'Resolusi (DPI)')).toBeFocused();
});

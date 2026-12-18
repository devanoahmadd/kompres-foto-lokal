import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { buatGambarNoise, buatGambarUji, catatRequestLuar, periksaStorageKosong, tungguSwMengontrol } from './bantu';

/** Mencatat apakah layar progres sempat muncul (proses bisa selesai sebelum sempat dicek). */
async function pantauLayarProses(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { layarTampil: boolean };
    w.layarTampil = false;
    new MutationObserver(() => {
      if (document.querySelector('.layar-proses [role="progressbar"]')) w.layarTampil = true;
    }).observe(document.body, { childList: true, subtree: true });
  });
}

async function unduhUkuran(page: Page): Promise<number> {
  const unduh = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Unduh' }).click();
  return (await readFile(await (await unduh).path())).length;
}

async function alurTarget200(page: Page, jpg: Buffer) {
  await page.locator('input[type="file"]').setInputFiles({ name: 'noise.jpg', mimeType: 'image/jpeg', buffer: jpg });
  await page.getByRole('radio', { name: 'Batasi ukuran' }).check();
  await page.locator('label', { hasText: /^200 KB$/ }).click();
  await expect(page.getByRole('slider', { name: 'Kualitas' })).toHaveCount(0);
  await pantauLayarProses(page);
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai:.*\(kualitas \d,\d\d, \d+ langkah\)$/)).toBeVisible({ timeout: 60_000 });
  expect(await page.evaluate(() => (window as unknown as { layarTampil: boolean }).layarTampil)).toBe(true);
  expect(await unduhUkuran(page)).toBeLessThan(200 * 1024);
  await page.getByRole('button', { name: 'Mulai lagi' }).click();
}

test('target 200 KB: JPG noise > 3 MB jadi di bawah 200 KB — online lalu offline', async ({ page, context, baseURL }) => {
  test.setTimeout(180_000);
  const luar = catatRequestLuar(context, baseURL ?? '');
  await page.goto('/');
  await tungguSwMengontrol(page);
  const jpg = await buatGambarNoise(page, 4000, 3000, 'image/jpeg', 0.92);
  expect(jpg.length).toBeGreaterThan(3 * 1024 * 1024);

  await alurTarget200(page, jpg);
  await context.setOffline(true);
  await page.reload();
  await alurTarget200(page, jpg);

  expect(luar).toEqual([]);
  expect(await periksaStorageKosong(page)).toEqual({ local: 0, session: 0, idb: 0, cookie: '' });
});

test('nilai bebas 350 KB dari slider: hasil di bawah 350 KB', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const jpg = await buatGambarNoise(page, 3000, 2000, 'image/jpeg', 0.92);
  await page.locator('input[type="file"]').setInputFiles({ name: 'noise.jpg', mimeType: 'image/jpeg', buffer: jpg });
  await page.getByRole('radio', { name: 'Batasi ukuran' }).check();
  await page.getByLabel('Target maksimum').fill('350');
  await expect(page.getByRole('slider', { name: 'Target maksimum' })).toHaveAttribute('aria-valuetext', '350 KB');
  await expect(page.locator('.layar-digital-nilai')).toHaveText('350');
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai:/)).toBeVisible({ timeout: 60_000 });
  expect(await unduhUkuran(page)).toBeLessThan(350 * 1024);
});

test('PNG noise ke 100 KB: dimensi diperkecil sampai di bawah target, dalam 30 detik', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const png = await buatGambarNoise(page, 1500, 1000, 'image/png');
  await page.locator('input[type="file"]').setInputFiles({ name: 'noise.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('radio', { name: 'Batasi ukuran' }).check();
  await page.locator('label', { hasText: /^100 KB$/ }).click();
  const t0 = Date.now();
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai:/)).toBeVisible({ timeout: 30_000 });
  expect(Date.now() - t0).toBeLessThan(30_000);
  expect(await unduhUkuran(page)).toBeLessThan(100 * 1024);
  const [lebar] = await page.getByAltText('Foto hasil').evaluate((img: HTMLImageElement) => [img.naturalWidth]);
  expect(lebar).toBeLessThan(1500);
});

test('"Mulai lagi" di tengah pencarian target: progres berhenti, tidak ada progres basi', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const jpg = await buatGambarNoise(page, 6000, 4000, 'image/jpeg', 0.9);
  await page.locator('input[type="file"]').setInputFiles({ name: 'besar.jpg', mimeType: 'image/jpeg', buffer: jpg });
  await page.getByRole('radio', { name: 'Batasi ukuran' }).check();
  await page.locator('label', { hasText: /^100 KB$/ }).click();
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.locator('.layar-proses-log li').first()).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Mulai lagi' }).click();
  await expect(page.getByRole('heading', { name: 'Taruh foto atau PDF di sini' })).toBeVisible();
  await page.waitForTimeout(3000);
  await expect(page.locator('.layar-proses')).toHaveCount(0);
  await expect(page.locator('.status')).toHaveText('');
});

test('bawaan ukuran file: JPG langsung "Batasi ukuran" 200 KB; tuas pindah ke "Atur kualitas"; PNG bawaan "Ukuran asli"', async ({ page }) => {
  await page.goto('/');
  const jpg = await buatGambarNoise(page, 800, 600, 'image/jpeg', 0.9);
  await page.locator('input[type="file"]').setInputFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: jpg });
  await expect(page.getByRole('radio', { name: 'Batasi ukuran' })).toBeChecked();
  await expect(page.getByRole('radio', { name: '200 KB' })).toBeChecked();
  await expect(page.getByRole('slider', { name: 'Kualitas' })).toHaveCount(0);
  // Pindah cara cukup satu ketukan pada label tuas.
  await page.getByText('Atur kualitas', { exact: true }).click();
  await expect(page.getByRole('slider', { name: 'Kualitas' })).toBeVisible();
  await expect(page.getByText('Pilih target:')).toHaveCount(0);
  await page.getByText('Batasi ukuran', { exact: true }).click();
  await expect(page.getByRole('radio', { name: '200 KB' })).toBeChecked();

  await page.getByRole('button', { name: 'Mulai lagi' }).click();
  const png = await buatGambarUji(page, 800, 600);
  await page.locator('input[type="file"]').setInputFiles({ name: 'gambar.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByRole('radio', { name: 'Ukuran asli' })).toBeChecked();
  await expect(page.getByText('Pilih target:')).toHaveCount(0);
});

/** Nama animasi CSS yang sedang/baru berjalan di dalam panel opsi. */
const animasiOpsi = (page: Page) =>
  page.evaluate(() =>
    (document.querySelector('.opsi')?.getAnimations({ subtree: true }) ?? [])
      .filter((a) => a.playState === 'running')
      .map((a) => (a as CSSAnimation).animationName ?? '?'),
  );

test('tuas ukuran: isi baru masuk, jarum kenop berayun, bar meter menyala berurutan — hanya saat tuas dipindah', async ({ page }) => {
  await page.goto('/');
  const jpg = await buatGambarNoise(page, 800, 600, 'image/jpeg', 0.9);
  await page.locator('input[type="file"]').setInputFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: jpg });
  await expect(page.getByRole('radio', { name: 'Batasi ukuran' })).toBeChecked();
  // File baru dimuat: hanya animasi "naik" panel, tanpa animasi ganti isi.
  expect(await page.locator('.isi-masuk').count()).toBe(0);
  await page.waitForFunction(() =>
    (document.querySelector('.opsi')?.getAnimations({ subtree: true }) ?? []).every((a) => a.playState !== 'running'),
  );

  await page.getByText('Atur kualitas', { exact: true }).click();
  await expect(page.locator('.baris-kenop.isi-masuk')).toBeVisible();
  expect(await animasiOpsi(page)).toContain('pudar-masuk');

  await page.getByText('Batasi ukuran', { exact: true }).click();
  await expect(page.locator('.blok-target.isi-masuk')).toBeVisible();
  const nama = await animasiOpsi(page);
  expect(nama).toEqual(expect.arrayContaining(['isi-masuk', 'ayun-kenop', 'bar-nyala']));
  // Interaksi tidak menunggu animasi: preset langsung bisa dipilih.
  await page.getByRole('radio', { name: '500 KB' }).check();
  await expect(page.getByRole('slider', { name: 'Target maksimum' })).toHaveAttribute('aria-valuetext', '500 KB');
  // Setelah animasi muncul selesai, mengubah target tidak memutar ulang bar meter (bar mengikuti langsung).
  await page.waitForFunction(() =>
    (document.querySelector('.opsi')?.getAnimations({ subtree: true }) ?? []).every((a) => a.playState !== 'running'),
  );
  await page.getByRole('radio', { name: '100 KB' }).check();
  await page.waitForFunction(() =>
    (document.querySelector('.opsi')?.getAnimations({ subtree: true }) ?? []).every((a) => a.playState !== 'running'),
  );
  const nyalaSebelum = await page.locator('.meter-bar.nyala').count();
  await page.getByRole('radio', { name: '200 KB' }).check();
  // Ada bar yang baru menyala (file asli > 200 KB), tetapi tidak ada animasi bar berurutan yang diputar ulang.
  expect(await page.locator('.meter-bar.nyala').count()).toBeGreaterThan(nyalaSebelum);
  expect(await animasiOpsi(page)).not.toContain('bar-nyala');
});

test.describe('tuas ukuran + prefers-reduced-motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('pindah tuas tanpa animasi berjalan', async ({ page }) => {
    await page.goto('/');
    const jpg = await buatGambarNoise(page, 800, 600, 'image/jpeg', 0.9);
    await page.locator('input[type="file"]').setInputFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: jpg });
    await page.getByText('Atur kualitas', { exact: true }).click();
    expect(await animasiOpsi(page)).toEqual([]);
    await page.getByText('Batasi ukuran', { exact: true }).click();
    expect(await animasiOpsi(page)).toEqual([]);
  });
});

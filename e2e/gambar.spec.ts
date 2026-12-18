import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import {
  buatGambarDuaWarna,
  buatGambarUji,
  catatRequestLuar,
  periksaStorageKosong,
  pngHeaderSaja,
  sisipExifPng,
  sisipOrientasiExif,
  tungguSwMengontrol,
  warnaHasil,
} from './bantu';

async function alurKompres(page: Page, png: Buffer) {
  await page.locator('input[type="file"]').setInputFiles({ name: 'uji.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByRole('heading', { name: 'Opsi gambar' })).toBeVisible();
  await expect(page.getByText('4000 × 3000').first()).toBeVisible();

  await page.getByText('JPG', { exact: true }).click();
  await page.getByRole('slider', { name: 'Kualitas' }).fill('70');
  await page.getByLabel('Skala').fill('50');
  await expect(page.getByText('2000 × 1500').first()).toBeVisible();

  await page.getByRole('button', { name: 'Proses' }).click();
  // Main thread tetap responsif selama proses berjalan di worker.
  const t0 = Date.now();
  await page.evaluate(() => 1);
  expect(Date.now() - t0).toBeLessThan(1000);

  await expect(page.getByText(/^Selesai:/)).toBeVisible({ timeout: 20_000 });
  const hasil = page.getByAltText('Foto hasil');
  await expect(hasil).toBeVisible();
  const dimensi = await hasil.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]);
  expect(dimensi).toEqual([2000, 1500]);

  const unduh = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Unduh' }).click();
  const d = await unduh;
  expect(d.suggestedFilename()).toBe('uji-konversi.jpg');
  const isi = await readFile(await d.path());
  expect([...isi.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);

  // Ubah opsi setelah selesai: hasil lama tetap, tidak diproses ulang otomatis.
  await page.getByText('WebP', { exact: true }).click();
  await expect(page.getByText(/^Selesai:/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Unduh' })).toHaveAttribute('download', 'uji-konversi.jpg');

  // Mulai lagi → kembali ke DropZone, preview hilang.
  await page.getByRole('button', { name: 'Mulai lagi' }).click();
  await expect(page.getByRole('heading', { name: 'Taruh foto atau PDF di sini' })).toBeVisible();
  await expect(page.getByAltText('Foto hasil')).toHaveCount(0);
  await expect(page.getByAltText('Foto asli')).toHaveCount(0);
}

test('alur kompres JPG: unggah, opsi, proses, unduh, mulai lagi — online lalu offline', async ({
  page,
  context,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const luar = catatRequestLuar(context, baseURL ?? '');
  await page.goto('/');
  await tungguSwMengontrol(page);
  const png = await buatGambarUji(page, 4000, 3000);

  await alurKompres(page, png);

  await context.setOffline(true);
  await page.reload();
  await alurKompres(page, png);

  expect(luar).toEqual([]);
  expect(await periksaStorageKosong(page)).toEqual({ local: 0, session: 0, idb: 0, cookie: '' });
});

test('file teks berekstensi .jpg ditolak dengan pesan jelas', async ({ page }) => {
  await page.goto('/');
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: 'palsu.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('ini bukan gambar') });
  await expect(page.getByRole('alert')).toHaveText('Hanya JPG, PNG, atau PDF');
});

test('file worker dilindungi header CSP, online maupun dari cache service worker', async ({ page, request }) => {
  await page.goto('/');
  await tungguSwMengontrol(page);
  const urlWorker = await page.waitForFunction(() =>
    performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .find((n) => n.includes('image.worker')),
  );
  const url = (await urlWorker.jsonValue()) as string;

  const online = await request.get(url);
  expect(online.headers()['content-security-policy']).toContain("connect-src 'none'");

  const dariCache = await page.evaluate(async (u) => (await caches.match(u))?.headers.get('content-security-policy'), url);
  expect(dariCache).toContain("connect-src 'none'");
});

test('"Mulai lagi" saat memproses membatalkan job; file berikutnya diproses dengan benar', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  const besar = await buatGambarUji(page, 6000, 4000);
  const kecil = await buatGambarUji(page, 300, 200);
  const input = page.locator('input[type="file"]');

  await input.setInputFiles({ name: 'besar.png', mimeType: 'image/png', buffer: besar });
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByRole('button', { name: 'Proses' })).toBeDisabled();
  await page.getByRole('button', { name: 'Mulai lagi' }).click();

  await input.setInputFiles({ name: 'kecil.png', mimeType: 'image/png', buffer: kecil });
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai:/)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('link', { name: 'Unduh' })).toHaveAttribute('download', 'kecil-kompres.png');
  const dimensi = await page.getByAltText('Foto hasil').evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]);
  expect(dimensi).toEqual([300, 200]);
});

/** Merah di atas, biru di bawah, disimpan lanskap; orientasi 6 (putar 90° searah jarum jam) → biru kiri, merah kanan. */
async function ujiOrientasi(page: Page, nama: string, mime: string, file: Buffer) {
  await page.locator('input[type="file"]').setInputFiles({ name: nama, mimeType: mime, buffer: file });
  await expect(page.getByText('200 × 400').first()).toBeVisible();
  await page.getByLabel('Skala').fill('50');
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai:/)).toBeVisible({ timeout: 20_000 });
  const dimensi = await page.getByAltText('Foto hasil').evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]);
  expect(dimensi).toEqual([100, 200]);
  const [kr, , kb] = await warnaHasil(page, 0.25, 0.5);
  const [nr, , nb] = await warnaHasil(page, 0.75, 0.5);
  expect(kb).toBeGreaterThan(200);
  expect(kr).toBeLessThan(60);
  expect(nr).toBeGreaterThan(200);
  expect(nb).toBeLessThan(60);
  await page.getByRole('button', { name: 'Mulai lagi' }).click();
}

test('foto potret ber-EXIF (JPEG dan PNG eXIf): ukuran dan isi piksel tegak', async ({ page }) => {
  await page.goto('/');
  const jpeg = sisipOrientasiExif(await buatGambarDuaWarna(page, 400, 200, 'image/jpeg'), 6);
  await ujiOrientasi(page, 'potret.jpg', 'image/jpeg', jpeg);
  const png = sisipExifPng(await buatGambarDuaWarna(page, 400, 200, 'image/png'), 6);
  await ujiOrientasi(page, 'potret.png', 'image/png', png);
});

test('foto di atas 200 MP ditolak dari header, tanpa decode', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type="file"]').setInputFiles({ name: 'raksasa.png', mimeType: 'image/png', buffer: pngHeaderSaja(15000, 15000) });
  await expect(page.getByRole('alert')).toHaveText('Foto terlalu besar (maks 200 MP)');
});

import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import {
  buatGambarNoise,
  buatPdfHalaman,
  catatRequestLuar,
  hitungPikselGelap,
  pdfHelvetica,
  periksaStorageKosong,
  tungguSwMengontrol,
} from './bantu';

async function unduh(page: Page): Promise<{ nama: string; isi: Buffer }> {
  const tunggu = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Unduh' }).click();
  const d = await tunggu;
  return { nama: d.suggestedFilename(), isi: await readFile(await d.path()) };
}

/** Pelanggaran CSP (termasuk dari worker) muncul sebagai pesan konsol. */
function pantauCsp(page: Page): string[] {
  const langgar: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy|Refused to/i.test(m.text())) langgar.push(m.text());
  });
  return langgar;
}

async function muatPdf(page: Page, nama: string, buffer: Buffer) {
  await page.locator('input[type="file"]').setInputFiles({ name: nama, mimeType: 'application/pdf', buffer });
  await expect(page.getByRole('heading', { name: 'Opsi PDF' })).toBeVisible({ timeout: 30_000 });
}

test('PDF 1 halaman → JPG 150 DPI (lebar = lebar halaman × 150/72), preview halaman 1', async ({ page, context }) => {
  const csp = pantauCsp(page);
  await page.goto('/');
  const pdf = await buatPdfHalaman(context, 1);
  const lebarPt = (await PDFDocument.load(pdf)).getPage(0).getWidth();
  await muatPdf(page, 'satu.pdf', pdf);
  await expect(page.getByText('1 halaman → 1 file')).toBeVisible();
  await expect(page.getByAltText('Halaman 1 PDF asli')).toBeVisible();
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai: 1 halaman → satu-hal-1\.jpg/)).toBeVisible({ timeout: 60_000 });
  const { nama, isi } = await unduh(page);
  expect(nama).toBe('satu-hal-1.jpg');
  expect([...isi.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
  const px = await hitungPikselGelap(page, isi, 'image/jpeg');
  expect(px.lebar).toBe(Math.round((lebarPt * 150) / 72));
  expect(px.gelap).toBeGreaterThan(1000);
  expect(csp).toEqual([]);
});

test('PDF 10 halaman → ZIP berisi 10 JPEG berurutan; online lalu offline', async ({ page, context, baseURL }) => {
  test.setTimeout(180_000);
  const luar = catatRequestLuar(context, baseURL ?? '');
  const csp = pantauCsp(page);
  await page.goto('/');
  await tungguSwMengontrol(page);
  const pdf = await buatPdfHalaman(context, 10);

  const alur = async () => {
    await muatPdf(page, 'buku.pdf', pdf);
    await expect(page.getByText('10 halaman → ZIP berisi 10 file')).toBeVisible();
    await page.getByRole('button', { name: 'Proses' }).click();
    await expect(page.getByText(/^Selesai: 10 halaman → buku-gambar\.zip/)).toBeVisible({ timeout: 90_000 });
    const { nama, isi } = await unduh(page);
    expect(nama).toBe('buku-gambar.zip');
    const zip = await JSZip.loadAsync(isi);
    const nama10 = Array.from({ length: 10 }, (_, i) => `buku-hal-${String(i + 1).padStart(2, '0')}.jpg`);
    expect(Object.keys(zip.files)).toEqual(nama10);
    for (const n of nama10) {
      const b = await zip.file(n)!.async('nodebuffer');
      expect([...b.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
    }
    await page.getByRole('button', { name: 'Mulai lagi' }).click();
  };

  await alur();
  await context.setOffline(true);
  await page.reload();
  await alur();

  expect(luar).toEqual([]);
  expect(csp).toEqual([]);
  expect(await periksaStorageKosong(page)).toEqual({ local: 0, session: 0, idb: 0, cookie: '' });
});

test('PDF dengan Helvetica tidak tertanam: teks tetap dirender (font lokal), tanpa pelanggaran CSP', async ({ page }) => {
  const csp = pantauCsp(page);
  await page.goto('/');
  await muatPdf(page, 'helvetica.pdf', pdfHelvetica());
  await page.locator('label', { hasText: /^PNG$/ }).click();
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai: 1 halaman/)).toBeVisible({ timeout: 60_000 });
  const { nama, isi } = await unduh(page);
  expect(nama).toBe('helvetica-hal-1.png');
  const px = await hitungPikselGelap(page, isi, 'image/png');
  expect(px.lebar).toBe(1275);
  expect(px.gelap).toBeGreaterThan(2000);
  expect(csp).toEqual([]);
});

test('foto → PDF dengan target 200 KB: file PDF valid satu halaman di bawah 200 KB', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const jpg = await buatGambarNoise(page, 3000, 2000, 'image/jpeg', 0.92);
  await page.locator('input[type="file"]').setInputFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: jpg });
  await page.locator('label', { hasText: /^PDF$/ }).click();
  await page.getByRole('radio', { name: 'Batasi ukuran' }).check();
  await page.locator('label', { hasText: /^200 KB$/ }).click();
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai:/)).toBeVisible({ timeout: 90_000 });
  await expect(page.getByAltText('Foto hasil')).toBeVisible();
  const { nama, isi } = await unduh(page);
  expect(nama).toBe('foto-kompres-200kb.pdf');
  expect(isi.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  expect(isi.length).toBeLessThan(200 * 1024);
  const doc = await PDFDocument.load(isi);
  expect(doc.getPageCount()).toBe(1);
  expect(doc.getPage(0).getWidth() / doc.getPage(0).getHeight()).toBeCloseTo(1.5, 2);
});

test('Mulai lagi di tengah PDF 10 halaman: proses berhenti, tidak ada status basi', async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const pdf = await buatPdfHalaman(context, 10);
  await muatPdf(page, 'buku.pdf', pdf);
  await page.getByRole('radio', { name: '300' }).check();
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Halaman \d+ dari 10$/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Mulai lagi' }).click();
  await expect(page.getByRole('heading', { name: 'Taruh foto atau PDF di sini' })).toBeVisible();
  await page.waitForTimeout(3000);
  await expect(page.locator('.status')).toHaveText('');

  // Worker PDF pulih: PDF berikutnya tetap bisa diproses.
  await muatPdf(page, 'buku.pdf', pdf);
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai: 10 halaman/)).toBeVisible({ timeout: 90_000 });
});

test('file bukan PDF valid → pesan jelas', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'rusak.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\nini bukan pdf sungguhan'),
  });
  await expect(page.getByRole('alert')).toHaveText('PDF rusak atau tidak bisa dibaca', { timeout: 30_000 });
});

test('PDF tanpa halaman → pesan jelas dalam Bahasa Indonesia', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type="file"]').setInputFiles({ name: 'kosong.pdf', mimeType: 'application/pdf', buffer: pdfHelvetica(true) });
  await expect(page.getByRole('alert')).toHaveText(/^PDF (tidak punya halaman|rusak atau tidak bisa dibaca)$/, { timeout: 30_000 });
});

test('dekoder JBIG2/JPX cadangan pdf.js termuat dari origin sendiri, juga offline, tanpa pelanggaran CSP', async ({ page, context }) => {
  const csp = pantauCsp(page);
  await page.goto('/');
  await tungguSwMengontrol(page);
  await context.setOffline(true);
  await page.reload();
  const jenis = await page.evaluate(async () =>
    Promise.all(
      ['jbig2', 'openjpeg'].map(async (n) => typeof (await import(/* @vite-ignore */ `/pdfjs/${n}_nowasm_fallback.js`)).default),
    ),
  );
  expect(jenis).toEqual(['function', 'function']);
  expect(csp).toEqual([]);
});

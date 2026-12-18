import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument, PDFName, PDFRawStream, StandardFonts } from 'pdf-lib';
import { buatGambarNoise, catatRequestLuar, periksaStorageKosong, tungguSwMengontrol } from './bantu';

async function unduh(page: Page): Promise<{ nama: string; isi: Buffer }> {
  const tunggu = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Unduh' }).click();
  const d = await tunggu;
  return { nama: d.suggestedFilename(), isi: await readFile(await d.path()) };
}

/** PDF "scan": setiap halaman A4 berisi satu foto noise (JPEG atau PNG/Flate) + sebaris teks. */
async function pdfScan(page: Page, jenis: ('jpg' | 'png')[]): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const j of jenis) {
    const hal = pdf.addPage([595, 842]);
    const gambar =
      j === 'jpg'
        ? await pdf.embedJpg(await buatGambarNoise(page, 1240, 1754, 'image/jpeg', 0.9))
        : await pdf.embedPng(await buatGambarNoise(page, 600, 800, 'image/png'));
    hal.drawImage(gambar, { x: 0, y: 0, width: 595, height: 842 });
    hal.drawText('Dokumen uji', { x: 40, y: 40, size: 14, font });
  }
  return Buffer.from(await pdf.save());
}

async function siapkanKompres(page: Page, nama: string, buffer: Buffer) {
  await page.locator('input[type="file"]').setInputFiles({ name: nama, mimeType: 'application/pdf', buffer });
  await expect(page.getByRole('heading', { name: 'Opsi PDF' })).toBeVisible({ timeout: 30_000 });
  await page.getByText('PDF', { exact: true }).click();
  await expect(page.getByText(/halaman → 1 PDF lebih kecil/)).toBeVisible();
}

async function pilihTarget(page: Page, kb: string) {
  await page.getByRole('radio', { name: 'Batasi ukuran' }).check();
  await page.getByLabel('Target maksimum file').fill(kb);
}

const gambarPdf = (pdf: PDFDocument) =>
  pdf.context
    .enumerateIndirectObjects()
    .map(([, o]) => o)
    .filter((o): o is PDFRawStream => o instanceof PDFRawStream && o.dict.get(PDFName.of('Subtype'))?.toString() === '/Image');

test('mode "Pasti di bawah target" + Abu-abu: 2 halaman scan → PDF < 100 KB, ukuran halaman tetap', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  const asli = await pdfScan(page, ['jpg', 'jpg']);
  await siapkanKompres(page, 'scan.pdf', asli);
  await page.getByText('Pasti di bawah target').click();
  await page.getByLabel('Abu-abu', { exact: true }).check();
  await pilihTarget(page, '100');
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai: .* \(scan-kompres-100kb\.pdf\)$/)).toBeVisible({ timeout: 150_000 });
  await expect(page.getByAltText('Halaman 1 hasil')).toBeVisible();
  const { nama, isi } = await unduh(page);
  expect(nama).toBe('scan-kompres-100kb.pdf');
  expect(isi.length).toBeLessThan(100 * 1024);
  const pdf = await PDFDocument.load(isi);
  expect(pdf.getPageCount()).toBe(2);
  expect(pdf.getPages().map((p) => [Math.round(p.getWidth()), Math.round(p.getHeight())])).toEqual([
    [595, 842],
    [595, 842],
  ]);
});

test('mode "Teks tetap bisa dipilih": JPEG dan PNG (Flate) di dalam PDF dikompres ulang, teks tetap', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  const asli = await pdfScan(page, ['jpg', 'png']);
  await siapkanKompres(page, 'campur.pdf', asli);
  await pilihTarget(page, '1024');
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai: .* \(campur-kompres-1mb\.pdf\)$/)).toBeVisible({ timeout: 150_000 });
  const { isi } = await unduh(page);
  expect(isi.length).toBeLessThan(asli.length);
  const pdf = await PDFDocument.load(isi);
  const filter = gambarPdf(pdf).map((g) => g.dict.get(PDFName.of('Filter'))?.toString());
  // Kedua foto jadi JPEG (PNG dari kanvas berkanal alfa: SMask-nya tetap Flate dan tidak dihitung di sini).
  expect(filter.filter((f) => f === '/DCTDecode').length).toBeGreaterThanOrEqual(2);
  expect(pdf.getPage(0).node.Resources()?.get(PDFName.of('Font'))).toBeDefined();
});

test('target tak tercapai di mode teks → peringatan + tombol; klik → mode pasti, hasil < target', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/');
  const asli = await pdfScan(page, ['jpg', 'jpg']);
  await siapkanKompres(page, 'berat.pdf', asli);
  await pilihTarget(page, '100');
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/masih di atas 100 KB\. Teks tetap bisa dipilih\./).first()).toBeVisible({ timeout: 150_000 });
  // Hasil tetap bisa diunduh; mode belum berubah sendiri.
  await expect(page.getByRole('link', { name: 'Unduh' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Teks tetap bisa dipilih' })).toBeChecked();
  await page.getByRole('button', { name: 'Coba dengan "Pasti di bawah target"' }).click();
  await expect(page.getByRole('radio', { name: 'Pasti di bawah target' })).toBeChecked();
  await expect(page.getByText(/^Selesai: .* \(berat-kompres-100kb\.pdf\)$/)).toBeVisible({ timeout: 150_000 });
  const { isi } = await unduh(page);
  expect(isi.length).toBeLessThan(100 * 1024);
});

test('offline: kompres PDF kedua mode tanpa request keluar, storage kosong; Mulai lagi di tengah proses menghentikannya', async ({
  page,
  context,
  baseURL,
}) => {
  test.setTimeout(240_000);
  const luar = catatRequestLuar(context, baseURL ?? '');
  await page.goto('/');
  await tungguSwMengontrol(page);
  const asli = await pdfScan(page, ['jpg', 'png']);
  await context.setOffline(true);

  await siapkanKompres(page, 'offline.pdf', asli);
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai: .* \(offline-kompres(-\d+[km]b)?\.pdf\)$/)).toBeVisible({ timeout: 150_000 });

  await page.getByText('Pasti di bawah target').click();
  await pilihTarget(page, '200');
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai: .* \(offline-kompres-200kb\.pdf\)$/)).toBeVisible({ timeout: 150_000 });
  expect((await unduh(page)).isi.length).toBeLessThan(200 * 1024);

  // Mulai lagi saat memproses: kembali ke area drop, tidak ada status basi yang muncul kemudian.
  await page.getByRole('button', { name: 'Mulai lagi' }).click();
  await siapkanKompres(page, 'batal.pdf', asli);
  await page.getByText('Pasti di bawah target').click();
  await page.getByRole('button', { name: 'Proses' }).click();
  await page.getByRole('button', { name: 'Mulai lagi' }).click();
  await expect(page.getByText('Taruh foto atau PDF di sini')).toBeVisible();
  await page.waitForTimeout(3000);
  await expect(page.getByText(/^Selesai:/)).toHaveCount(0);

  expect(luar).toEqual([]);
  expect(await periksaStorageKosong(page)).toEqual({ local: 0, session: 0, idb: 0, cookie: '' });
  await context.setOffline(false);
});

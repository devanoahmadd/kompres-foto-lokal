import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFString } from 'pdf-lib';
import { buatGambarDuaWarna, buatGambarNoise, buatPdfHalaman, catatGulir, catatRequestLuar, sisipOrientasiExif, tungguSwMengontrol } from './bantu';

async function unduh(page: Page): Promise<{ nama: string; isi: Buffer }> {
  const tunggu = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Unduh' }).click();
  const d = await tunggu;
  return { nama: d.suggestedFilename(), isi: await readFile(await d.path()) };
}

const ukuranHalaman = (pdf: PDFDocument) => pdf.getPages().map((p) => [Math.round(p.getWidth()), Math.round(p.getHeight())]);

test('3 file (PDF 2 hal, JPG, PNG) → urutan diubah dengan keyboard → dok-gabung.pdf 4 halaman berurutan', async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const pdf = await buatPdfHalaman(context, 2);
  const jpg = await buatGambarNoise(page, 400, 300, 'image/jpeg', 0.8);
  const png = await buatGambarNoise(page, 200, 100, 'image/png');
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'dok.pdf', mimeType: 'application/pdf', buffer: pdf },
    { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: jpg },
    { name: 'gambar.png', mimeType: 'image/png', buffer: png },
  ]);
  await expect(page.getByRole('heading', { name: 'Opsi gabung' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('3 file → 1 PDF, 4 halaman')).toBeVisible();
  await expect(page.getByText('3 file siap digabung (4 halaman). Atur urutan lalu tekan Proses.')).toBeVisible();

  // Keyboard: fokus ke "Naikkan gambar.png" lalu Enter → gambar.png ke posisi 2.
  await page.getByRole('button', { name: 'Naikkan gambar.png' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.kartu-nama')).toHaveText(['dok.pdf', 'gambar.png', 'foto.jpg']);

  await page.getByLabel('Ikuti asli').check();
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai: 3 file → .+-gabung.*\.pdf/)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByAltText('Halaman 1 hasil')).toBeVisible();
  const { nama, isi } = await unduh(page);
  expect(nama).toBe('dok-gabung.pdf');
  const hasil = await PDFDocument.load(isi);
  const asli = await PDFDocument.load(pdf);
  expect(ukuranHalaman(hasil)).toEqual([...ukuranHalaman(asli), [150, 75], [300, 225]]);
});

// Regresi: menutup satu dokumen pernah membongkar worker pdf.js bersama tepat saat file berikutnya
// dibuka, sehingga PDF yang baik ditolak sebagai "rusak". Balapannya bergantung waktu, maka file-nya banyak.
test('20 PDF sekaligus → semuanya terbaca, tidak ada yang ditolak', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const files = [];
  for (let i = 0; i < 20; i++) {
    const pdf = await PDFDocument.create();
    pdf.addPage([595, 842]).drawText(`File ${i}`, { x: 60, y: 700, size: 40 });
    files.push({ name: `f${i}.pdf`, mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) });
  }
  await page.locator('input[type="file"]').setInputFiles(files);
  await expect(page.getByRole('heading', { name: 'Opsi gabung' })).toBeVisible({ timeout: 60_000 });
  // Tombol Proses baru aktif setelah semua file selesai dibaca.
  await expect(page.getByRole('button', { name: 'Proses' })).toBeEnabled({ timeout: 60_000 });
  await expect(page.locator('.kartu-nama')).toHaveCount(20);
});

test('hapus sampai tersisa 1 file → Proses mati dan diminta tambah file; Mulai lagi → kosong', async ({ page }) => {
  await page.goto('/');
  const a = await buatGambarNoise(page, 100, 100, 'image/png');
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'a.png', mimeType: 'image/png', buffer: a },
    { name: 'b.png', mimeType: 'image/png', buffer: a },
  ]);
  await expect(page.getByRole('heading', { name: 'Opsi gabung' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Hapus b.png' }).click();
  await expect(page.getByRole('button', { name: 'Proses' })).toBeDisabled();
  await expect(page.getByText('Tambahkan minimal 2 file')).toBeVisible();
  // Tambah file lagi lewat tombol "Tambah file".
  await page.locator('.daftar-gabung input[type="file"]').setInputFiles({ name: 'c.png', mimeType: 'image/png', buffer: a });
  await expect(page.locator('.kartu-nama')).toHaveText(['a.png', 'c.png']);
  await expect(page.getByRole('button', { name: 'Proses' })).toBeEnabled();
  await page.getByRole('button', { name: 'Mulai lagi' }).click();
  await expect(page.getByText('Taruh foto atau PDF di sini')).toBeVisible();
});

test('21 file → ditolak dengan pesan batas', async ({ page }) => {
  await page.goto('/');
  const a = await buatGambarNoise(page, 20, 20, 'image/png');
  await page.locator('input[type="file"]').setInputFiles(
    Array.from({ length: 21 }, (_, i) => ({ name: `f${i}.png`, mimeType: 'image/png', buffer: a })),
  );
  await expect(page.getByRole('alert')).toHaveText('Maksimal 20 file', { timeout: 30_000 });
});

test('foto JPEG dengan orientasi EXIF 6 → halaman tegak (potret), bukan miring', async ({ page }) => {
  await page.goto('/');
  // Gambar landscape 400×200 dengan Orientation 6 = tampil potret 200×400.
  const jpg = sisipOrientasiExif(await buatGambarDuaWarna(page, 400, 200, 'image/jpeg'), 6);
  const lain = await buatGambarNoise(page, 100, 100, 'image/png');
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'ktp.jpg', mimeType: 'image/jpeg', buffer: jpg },
    { name: 'lain.png', mimeType: 'image/png', buffer: lain },
  ]);
  await expect(page.getByRole('heading', { name: 'Opsi gabung' })).toBeVisible({ timeout: 30_000 });
  await page.getByLabel('Ikuti asli').check();
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai: 2 file/)).toBeVisible({ timeout: 60_000 });
  const { isi } = await unduh(page);
  expect(ukuranHalaman(await PDFDocument.load(isi))[0]).toEqual([150, 300]);
});

test('gabung + batasi 100 KB mode pasti → hasil < 100 KB; offline tanpa request keluar', async ({ page, context, baseURL }) => {
  test.setTimeout(180_000);
  const luar = catatRequestLuar(context, baseURL ?? '');
  await page.goto('/');
  // Offline hanya bisa setelah service worker mengontrol halaman (aset worker dan pdf-lib sudah di-cache).
  await tungguSwMengontrol(page);
  // Noise murni adalah kasus terburuk (tidak bisa dikompres); ukurannya dipilih agar total ±300 KB tetapi
  // masih muat 100 KB di kualitas yang terbaca. Foto 1200×1600 noise penuh memang ditolak sebagai tak terbaca.
  const a = await buatGambarNoise(page, 400, 500, 'image/jpeg', 0.9);
  const b = await buatGambarNoise(page, 400, 500, 'image/jpeg', 0.9);
  expect(a.length + b.length).toBeGreaterThan(150 * 1024);
  await context.setOffline(true);
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'depan.jpg', mimeType: 'image/jpeg', buffer: a },
    { name: 'belakang.jpg', mimeType: 'image/jpeg', buffer: b },
  ]);
  await expect(page.getByRole('heading', { name: 'Opsi gabung' })).toBeVisible({ timeout: 30_000 });
  // Halaman seukuran foto (perilaku M6): foto noise yang diperbesar ke A4 memang tak terbaca di 100 KB.
  await page.getByLabel('Ikuti asli').check();
  await page.getByRole('radio', { name: 'Batasi ukuran' }).check();
  await page.getByText('Utamakan ukuran').click();
  await page.getByLabel('Target maksimum file').fill('100');
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai: 2 file → .+-gabung.*\.pdf/)).toBeVisible({ timeout: 150_000 });
  const { nama, isi } = await unduh(page);
  expect(nama).toBe('depan-gabung-kompres-100kb.pdf');
  expect(isi.length).toBeLessThan(100 * 1024);
  expect((await PDFDocument.load(isi)).getPageCount()).toBe(2);
  expect(luar).toEqual([]);
  await context.setOffline(false);
});

test('keyboard: fokus tetap di kartu setelah pindah/hapus; file dari folder bisa dilepas ke daftar; thumbnail kecil', async ({ page }) => {
  await page.goto('/');
  const kecil = await buatGambarNoise(page, 100, 100, 'image/png');
  const besar = await buatGambarNoise(page, 1600, 1200, 'image/jpeg', 0.9);
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'a.png', mimeType: 'image/png', buffer: kecil },
    { name: 'b.jpg', mimeType: 'image/jpeg', buffer: besar },
    { name: 'c.png', mimeType: 'image/png', buffer: kecil },
  ]);
  await expect(page.locator('.kartu-nama')).toHaveText(['a.png', 'b.jpg', 'c.png'], { timeout: 30_000 });

  // Thumbnail foto 1600×1200 dibuat kecil di worker (tinggi 112 px), bukan file aslinya.
  const thumb = page.locator('.kartu-gabung', { hasText: 'b.jpg' }).locator('img');
  await expect.poll(() => thumb.evaluate((img: HTMLImageElement) => img.naturalHeight)).toBe(112);

  // ↑ membawa b.jpg ke nomor 1: tombol ↑ jadi mati, fokus pindah ke ↓ kartu yang sama, posisi diumumkan.
  await page.getByRole('button', { name: 'Naikkan b.jpg' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.kartu-nama')).toHaveText(['b.jpg', 'a.png', 'c.png']);
  await expect(page.getByRole('button', { name: 'Turunkan b.jpg' })).toBeFocused();
  await expect(page.locator('[aria-live="polite"]', { hasText: 'b.jpg sekarang nomor 1' })).toHaveCount(1);

  // Hapus a.png: fokus ke tombol Hapus kartu sesudahnya.
  await page.getByRole('button', { name: 'Hapus a.png' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.kartu-nama')).toHaveText(['b.jpg', 'c.png']);
  await expect(page.getByRole('button', { name: 'Hapus c.png' })).toBeFocused();

  // File dari folder dilepas di area daftar (di luar kartu) → ditambahkan, halaman tidak berpindah.
  const url = page.url();
  await page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], 'd.png', { type: 'image/png' }));
    const target = document.querySelector('.daftar-gabung h2') as HTMLElement;
    for (const type of ['dragenter', 'dragover', 'drop']) {
      target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
    }
  }, kecil.toString('base64'));
  await expect(page.locator('.kartu-nama')).toHaveText(['b.jpg', 'c.png', 'd.png']);
  expect(page.url()).toBe(url);
});

/** Judul bookmark tingkat atas hasil, berurutan; [] bila tidak ada. */
function judulBookmark(pdf: PDFDocument): string[] {
  const outlines = pdf.catalog.lookup(PDFName.of('Outlines'));
  const judul: string[] = [];
  let item = outlines instanceof PDFDict ? outlines.lookup(PDFName.of('First')) : undefined;
  while (item instanceof PDFDict) {
    const t = item.lookup(PDFName.of('Title'));
    judul.push(t instanceof PDFHexString || t instanceof PDFString ? t.decodeText() : '?');
    item = item.lookup(PDFName.of('Next'));
  }
  return judul;
}

test('ukuran A4: PDF Letter + foto mendatar → 595×842 dan 842×595; bookmark per file; isian formulir tetap', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const form = await PDFDocument.create();
  const hal = form.addPage([612, 792]);
  const f = form.getForm().createTextField('nama');
  f.setText('Budi');
  f.addToPage(hal, { x: 50, y: 700, width: 200, height: 24 });
  const pdfForm = Buffer.from(await form.save());
  const foto = await buatGambarDuaWarna(page, 4000, 3000, 'image/jpeg');
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'Formulir pendaftaran.pdf', mimeType: 'application/pdf', buffer: pdfForm },
    { name: 'KTP–depan.jpg', mimeType: 'image/jpeg', buffer: foto },
  ]);
  await expect(page.getByRole('heading', { name: 'Opsi gabung' })).toBeVisible({ timeout: 30_000 });
  await page.getByLabel('A4', { exact: true }).check();
  await expect(page.getByText('Semua halaman dijadikan A4; isi diperkecil supaya pas, tidak terpotong.')).toBeVisible();
  await expect(page.getByLabel('Bookmark per file', { exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai: 2 file → .+-gabung.*\.pdf/)).toBeVisible({ timeout: 60_000 });
  const { isi } = await unduh(page);
  const hasil = await PDFDocument.load(isi);
  expect(ukuranHalaman(hasil)).toEqual([
    [595, 842],
    [842, 595],
  ]);
  expect(judulBookmark(hasil)).toEqual(['Formulir pendaftaran', 'KTP–depan']);
  expect(hasil.getForm().getFields()).toHaveLength(0);
});

test('Ikuti asli menonaktifkan Arah dan Tepi foto; bookmark bisa dimatikan', async ({ page }) => {
  await page.goto('/');
  const a = await buatGambarNoise(page, 100, 100, 'image/png');
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'a.png', mimeType: 'image/png', buffer: a },
    { name: 'b.png', mimeType: 'image/png', buffer: a },
  ]);
  await expect(page.getByRole('heading', { name: 'Opsi gabung' })).toBeVisible({ timeout: 30_000 });
  await page.getByLabel('Ikuti asli').check();
  await expect(page.getByLabel('Mendatar')).toBeDisabled();
  await expect(page.getByLabel('1 cm')).toBeDisabled();
  await page.getByLabel('Bookmark per file', { exact: true }).uncheck();
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai: 2 file/)).toBeVisible({ timeout: 60_000 });
  const { isi } = await unduh(page);
  expect(judulBookmark(await PDFDocument.load(isi))).toEqual([]);
});

/** "Scan" kertas abu gelap dengan baris teks hitam dan bintik derau, seperti foto KTP/ijazah yang kurang cahaya. */
async function buatScanGelap(page: Page, lebar: number, tinggi: number): Promise<Buffer> {
  const dataUrl = await page.evaluate(
    ({ lebar, tinggi }) => {
      const c = document.createElement('canvas');
      c.width = lebar;
      c.height = tinggi;
      const g = c.getContext('2d');
      if (!g) throw new Error('canvas');
      g.fillStyle = 'rgb(95,95,95)';
      g.fillRect(0, 0, lebar, tinggi);
      g.fillStyle = 'rgb(15,15,15)';
      g.font = '28px serif';
      for (let y = 60; y < tinggi - 40; y += 44) g.fillText('Nama: Budi Santoso  NIK 3201234567890001  Jl. Merdeka No. 17', 40, y);
      const d = g.getImageData(0, 0, lebar, tinggi);
      for (let i = 0; i < d.data.length; i += 4) {
        const n = (Math.random() - 0.5) * 24;
        for (let k = 0; k < 3; k++) d.data[i + k] = (d.data[i + k] ?? 0) + n;
      }
      g.putImageData(d, 0, 0);
      return c.toDataURL('image/jpeg', 0.9);
    },
    { lebar, tinggi },
  );
  return Buffer.from(dataUrl.split(',')[1] ?? '', 'base64');
}

test('Dokumen hitam-putih: scan gelap 2 halaman → di bawah 100 KB dan lebih kecil dari Abu-abu', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/');
  const a = await buatScanGelap(page, 1240, 1754);
  const b = await buatScanGelap(page, 1240, 1754);
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'ijazah.jpg', mimeType: 'image/jpeg', buffer: a },
    { name: 'transkrip.jpg', mimeType: 'image/jpeg', buffer: b },
  ]);
  await expect(page.getByRole('heading', { name: 'Opsi gabung' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('radio', { name: 'Batasi ukuran' }).check();
  await page.getByText('Utamakan ukuran').click();
  await page.getByLabel('Target maksimum file').fill('100');

  await page.getByLabel('Abu-abu', { exact: true }).check();
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai: 2 file → .+-gabung.*\.pdf/)).toBeVisible({ timeout: 150_000 });
  const abu = (await unduh(page)).isi;

  await page.getByLabel('Dokumen hitam-putih').check();
  await expect(page.getByText('Teks paling tajam dan file paling kecil.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Proses' }).click();
  await expect(page.getByText(/^Selesai: 2 file → .+-gabung.*\.pdf/)).toBeVisible({ timeout: 150_000 });
  const { nama: namaDokumen, isi: dokumen } = await unduh(page);
  expect(namaDokumen).toBe('ijazah-gabung-kompres-100kb.pdf');

  expect(dokumen.length).toBeLessThan(100 * 1024);
  expect(dokumen.length).toBeLessThan(abu.length);
  const pdf = await PDFDocument.load(dokumen);
  expect(pdf.getPageCount()).toBe(2);
  // Hasil raster dirakit ulang, bookmark per file tetap dipasang.
  expect(judulBookmark(pdf)).toEqual(['ijazah', 'transkrip']);
  expect(pdf.context.enumerateIndirectObjects().some(([, o]) => o instanceof PDFRawStream && o.dict.lookup(PDFName.of('BitsPerComponent'))?.toString() === '1')).toBe(true);
});

test.describe('HP 375 px', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('HP 375 px: Gabung menggulir ke hasil dan menampilkan ✓ Selesai', async ({ page }) => {
    await page.goto('/');
    const jpg = await buatGambarNoise(page, 400, 300, 'image/jpeg', 0.8);
    const png = await buatGambarNoise(page, 200, 100, 'image/png');
    await page.locator('input[type="file"]').setInputFiles([
      { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: jpg },
      { name: 'gambar.png', mimeType: 'image/png', buffer: png },
    ]);
    await expect(page.getByRole('heading', { name: 'Opsi gabung' })).toBeVisible({ timeout: 30_000 });
    const proses = page.getByRole('button', { name: 'Proses' });
    await proses.scrollIntoViewIfNeeded();
    const kerja = page.getByRole('region', { name: 'Area kerja' });
    const gulirArea = await catatGulir(page);
    await proses.click();
    await expect(page.getByText('✓ Selesai')).toBeVisible({ timeout: 60_000 });
    // Saat Proses ditekan layar dibawa ke awal area hasil; setelah selesai tombol Unduh harus terlihat.
    expect((await gulirArea())[0]).toBe('start');
    await expect(kerja).toBeFocused();
    await expect(page.getByRole('link', { name: 'Unduh' })).toBeInViewport({ ratio: 1 });
  });
});

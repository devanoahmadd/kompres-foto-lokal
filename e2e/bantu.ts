import { crc32 } from 'node:zlib';
import type { BrowserContext, Page } from '@playwright/test';

/** Gambar uji buatan (pola warna + area transparan), tanpa foto pribadi. */
export async function buatGambarUji(page: Page, lebar: number, tinggi: number, mime = 'image/png'): Promise<Buffer> {
  const dataUrl = await page.evaluate(
    ({ lebar, tinggi, mime }) => {
      const c = document.createElement('canvas');
      c.width = lebar;
      c.height = tinggi;
      const g = c.getContext('2d');
      if (!g) throw new Error('canvas');
      for (let i = 0; i < 12; i++) {
        g.fillStyle = `hsl(${i * 30} 70% 50%)`;
        g.fillRect((i * lebar) / 12, 0, lebar / 12, tinggi * 0.8);
      }
      return c.toDataURL(mime);
    },
    { lebar, tinggi, mime },
  );
  return Buffer.from(dataUrl.split(',')[1] ?? '', 'base64');
}

/**
 * Mencatat perataan setiap gulir ke area kerja. Posisi layar berubah lagi begitu proses selesai, jadi
 * gulir saat Proses ditekan tidak bisa diperiksa dari posisi: hasilnya bergantung secepat apa proses.
 */
export async function catatGulir(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate(() => {
    const w = window as unknown as { gulirArea: string[] };
    w.gulirArea = [];
    const asli = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (arg) {
      if (this.matches('.panel-layar') && typeof arg === 'object') w.gulirArea.push(String(arg.block));
      asli.call(this, arg);
    };
  });
  return () => page.evaluate(() => (window as unknown as { gulirArea: string[] }).gulirArea);
}

/** Mencatat semua request yang keluar dari origin uji. */
export function catatRequestLuar(context: BrowserContext, origin: string): string[] {
  const luar: string[] = [];
  context.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith(origin) && !u.startsWith('blob:') && !u.startsWith('data:')) luar.push(u);
  });
  return luar;
}

export async function tungguSwMengontrol(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready);
  if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
}

export async function periksaStorageKosong(page: Page) {
  return page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    idb: (await indexedDB.databases()).length,
    cookie: document.cookie,
  }));
}

/** Menyisipkan segmen APP1 Exif berisi tag Orientation tepat setelah SOI JPEG. */
export function sisipOrientasiExif(jpeg: Buffer, orientasi: number): Buffer {
  const tiff = Buffer.from([
    0x4d, 0x4d, 0, 42, 0, 0, 0, 8, // header TIFF big-endian, IFD di offset 8
    0, 1, // satu entri
    0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientasi, 0, 0, // Orientation, SHORT, 1 nilai
    0, 0, 0, 0, // tidak ada IFD berikutnya
  ]);
  const isi = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
  const panjang = Buffer.from([(isi.length + 2) >> 8, (isi.length + 2) & 0xff]);
  return Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xe1]), panjang, isi, jpeg.subarray(2)]);
}

/** PNG minimal yang hanya punya tanda + IHDR, untuk menguji batas dimensi dari header. */
export function pngHeaderSaja(lebar: number, tinggi: number): Buffer {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.writeUInt32BE(13, 8);
  b.write('IHDR', 12, 'latin1');
  b.writeUInt32BE(lebar, 16);
  b.writeUInt32BE(tinggi, 20);
  b.set([8, 6, 0, 0, 0], 24);
  return b;
}

/** Gambar noise acak: sulit dikompres, cocok untuk menguji target ukuran. */
export async function buatGambarNoise(page: Page, lebar: number, tinggi: number, mime: string, kualitas?: number): Promise<Buffer> {
  const dataUrl = await page.evaluate(
    ({ lebar, tinggi, mime, kualitas }) => {
      const c = document.createElement('canvas');
      c.width = lebar;
      c.height = tinggi;
      const g = c.getContext('2d');
      if (!g) throw new Error('canvas');
      const d = g.createImageData(lebar, tinggi);
      for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : (Math.random() * 256) | 0;
      g.putImageData(d, 0, 0);
      return c.toDataURL(mime, kualitas);
    },
    { lebar, tinggi, mime, kualitas },
  );
  return Buffer.from(dataUrl.split(',')[1] ?? '', 'base64');
}

/** Gambar dua warna: separuh atas merah, separuh bawah biru. Untuk memeriksa orientasi hasil. */
export async function buatGambarDuaWarna(page: Page, lebar: number, tinggi: number, mime: string): Promise<Buffer> {
  const dataUrl = await page.evaluate(
    ({ lebar, tinggi, mime }) => {
      const c = document.createElement('canvas');
      c.width = lebar;
      c.height = tinggi;
      const g = c.getContext('2d');
      if (!g) throw new Error('canvas');
      g.fillStyle = '#ff0000';
      g.fillRect(0, 0, lebar, tinggi / 2);
      g.fillStyle = '#0000ff';
      g.fillRect(0, tinggi / 2, lebar, tinggi / 2);
      return c.toDataURL(mime, 0.95);
    },
    { lebar, tinggi, mime },
  );
  return Buffer.from(dataUrl.split(',')[1] ?? '', 'base64');
}

/** Menyisipkan chunk eXIf (Orientation) tepat setelah IHDR sebuah PNG. */
export function sisipExifPng(png: Buffer, orientasi: number): Buffer {
  const tiff = Buffer.from([0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientasi, 0, 0, 0, 0, 0, 0]);
  const jenis = Buffer.from('eXIf', 'latin1');
  const panjang = Buffer.alloc(4);
  panjang.writeUInt32BE(tiff.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([jenis, tiff])));
  return Buffer.concat([png.subarray(0, 33), panjang, jenis, tiff, crc, png.subarray(33)]);
}

/** Warna piksel (r,g,b) pada titik relatif (fx, fy) dari gambar hasil. */
export async function warnaHasil(page: Page, fx: number, fy: number): Promise<number[]> {
  return page.getByAltText('Foto hasil').evaluate(
    (img: HTMLImageElement, [fx, fy]) => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const g = c.getContext('2d');
      if (!g) throw new Error('canvas');
      g.drawImage(img, 0, 0);
      const d = g.getImageData(Math.floor(c.width * (fx ?? 0)), Math.floor(c.height * (fy ?? 0)), 1, 1).data;
      return [d[0] ?? 0, d[1] ?? 0, d[2] ?? 0];
    },
    [fx, fy],
  );
}

/** PDF uji A4 berisi n halaman bertuliskan "Halaman k" (dibuat Chromium; font tertanam). */
export async function buatPdfHalaman(context: BrowserContext, n: number): Promise<Buffer> {
  const p = await context.newPage();
  const isi = Array.from(
    { length: n },
    (_, i) => `<section style="break-after:page;font:bold 64px sans-serif;padding:80px">Halaman ${i + 1}</section>`,
  ).join('');
  await p.setContent(`<!doctype html><body style="margin:0">${isi}</body>`);
  const pdf = await p.pdf({ format: 'A4', printBackground: true });
  await p.close();
  return pdf;
}

/** PDF mentah satu halaman Letter dengan font standar Helvetica yang TIDAK tertanam. */
export function pdfHelvetica(tanpaHalaman = false): Buffer {
  const isi = 'BT /F1 48 Tf 72 700 Td (Halo Helvetica) Tj ET';
  const obj = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    tanpaHalaman ? '<< /Type /Pages /Kids [] /Count 0 >>' : '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${isi.length} >>\nstream\n${isi}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let t = '%PDF-1.4\n';
  const off: number[] = [];
  obj.forEach((o, i) => {
    off.push(t.length);
    t += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = t.length;
  t += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${off.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  t += `trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(t, 'latin1');
}

/** Jumlah piksel gelap (luma < 100) pada gambar hasil, didekode di browser. */
export async function hitungPikselGelap(page: Page, gambar: Buffer, mime: string): Promise<{ lebar: number; tinggi: number; gelap: number }> {
  return page.evaluate(
    async ({ b64, mime }) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([bytes], { type: mime }));
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      const g = c.getContext('2d');
      if (!g) throw new Error('canvas');
      g.drawImage(bmp, 0, 0);
      const d = g.getImageData(0, 0, bmp.width, bmp.height).data;
      let gelap = 0;
      for (let i = 0; i < d.length; i += 4) if ((d[i]! + d[i + 1]! + d[i + 2]!) / 3 < 100) gelap++;
      return { lebar: bmp.width, tinggi: bmp.height, gelap };
    },
    { b64: gambar.toString('base64'), mime },
  );
}

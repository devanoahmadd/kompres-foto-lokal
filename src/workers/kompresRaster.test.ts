import { PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { Dimensi } from '../lib/dimensi';
import { pesanTakTerbaca } from '../lib/kompresPdf';
import { jpegPalsu } from '../test/jpegPalsu';
import { rakitPdf } from './bungkusPdf';
import { kompresRaster, type AlatRaster } from './kompresRaster';
import type { DokumenPdf } from './prosesPdf';

const A4: Dimensi = { lebar: 595, tinggi: 842 };
const SURAT: Dimensi = { lebar: 612, tinggi: 792 };

function dokumen(ukuran: Dimensi[]): DokumenPdf & { dpi: number[] } {
  const dpi: number[] = [];
  return {
    jumlahHalaman: ukuran.length,
    dpi,
    ukuranHalaman: async (n) => ukuran[n - 1] ?? A4,
    render: async (n, s) => {
      dpi.push(s.dpiNyata);
      return { n, width: s.dimensi.lebar, height: s.dimensi.tinggi, close() {} } as unknown as ImageBitmap;
    },
  };
}

/** Ukuran JPEG palsu = piksel × kualitas / pembagi (pembagi kecil = halaman "berat"). */
function alat(pembagi: number, catat: { progres: [number, number][]; abu: boolean[] } = { progres: [], abu: [] }): AlatRaster {
  return {
    encodeHalaman: async (_b, d, kualitas, hitamPutih) => {
      catat.abu.push(hitamPutih);
      const ukuran = Math.round((d.lebar * d.tinggi * kualitas) / pembagi);
      return new Blob([jpegPalsu(d.lebar, d.tinggi, ukuran) as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' });
    },
    /** Data 1 bit palsu: piksel ÷ 8 ÷ 4 (anggap deflate memadatkan 4×). */
    encodeDokumen: async (_b, d) => ({ data: new Uint8Array(Math.round((d.lebar * d.tinggi) / 32)), lebar: d.lebar, tinggi: d.tinggi }),
    onProgres: (h, total) => catat.progres.push([h, total]),
  };
}

async function halamanPdf(blob: Blob): Promise<Dimensi[]> {
  const pdf = await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()));
  return pdf.getPages().map((p) => {
    const { width, height } = p.getSize();
    return { lebar: Math.round(width), tinggi: Math.round(height) };
  });
}

describe('rakitPdf', () => {
  it('menyusun halaman dengan ukuran pt masing-masing, tanpa metadata aplikasi', async () => {
    const blob = await rakitPdf([
      { jpeg: new Blob([jpegPalsu(100, 140, 500) as Uint8Array<ArrayBuffer>]), lebarPt: 595, tinggiPt: 842 },
      { jpeg: new Blob([jpegPalsu(120, 100, 500) as Uint8Array<ArrayBuffer>]), lebarPt: 612, tinggiPt: 792 },
    ]);
    expect(blob.type).toBe('application/pdf');
    expect(await halamanPdf(blob)).toEqual([A4, SURAT]);
    const pdf = await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()), { updateMetadata: false });
    expect(pdf.getProducer()).toBeUndefined();
    expect(pdf.getCreator()).toBeUndefined();
  });
});

describe('kompresRaster', () => {
  it('3 halaman berat, target 100 KB → hasil di bawah target, DPI turun, ukuran fisik tetap', async () => {
    const dok = dokumen([A4, A4, SURAT]);
    // Pembagi 4: di 72 DPI kualitas 0,25 satu halaman A4 ≈ 31 KB, muat di anggaran ±33 KB per halaman.
    const r = await kompresRaster(dok, { targetByte: 100 * 1024, kualitas: 0.85, warna: 'warna', dpi: 150 }, alat(4));
    expect(r.blob.size).toBeLessThan(100 * 1024);
    expect(r.dpiNyata).toBeLessThan(150);
    expect(r.dpiNyata).toBeGreaterThanOrEqual(72);
    expect(await halamanPdf(r.blob)).toEqual([A4, A4, SURAT]);
  });

  it('target mustahil → galat keterbacaan, bukan hasil buram', async () => {
    const dok = dokumen([A4, A4, A4, A4, A4]);
    await expect(
      kompresRaster(dok, { targetByte: 10 * 1024, kualitas: 0.85, warna: 'warna', dpi: 150 }, alat(0.01)),
    ).rejects.toThrow(pesanTakTerbaca(10 * 1024));
    expect(dok.dpi).toContain(72);
    expect(Math.min(...dok.dpi.filter((d) => d > 36))).toBe(72);
  });

  it('tanpa target → satu render per halaman pada DPI dan kualitas pilihan', async () => {
    const dok = dokumen([A4, A4]);
    const kualitas: number[] = [];
    const a = alat(10);
    const r = await kompresRaster(
      dok,
      { targetByte: null, kualitas: 0.6, warna: 'abu', dpi: 200 },
      { ...a, encodeHalaman: (b, d, q, hp) => (kualitas.push(q), a.encodeHalaman(b, d, q, hp)) },
    );
    expect(dok.dpi).toEqual([200, 200]);
    expect(kualitas).toEqual([0.6, 0.6]);
    expect(r.dpiNyata).toBe(200);
    expect(await halamanPdf(r.blob)).toEqual([A4, A4]);
  });

  it('meneruskan hitam-putih dan melaporkan progres per halaman', async () => {
    const catat = { progres: [] as [number, number][], abu: [] as boolean[] };
    await kompresRaster(dokumen([A4, A4]), { targetByte: 500 * 1024, kualitas: 0.85, warna: 'abu', dpi: 150 }, alat(10, catat));
    expect(catat.abu.every(Boolean)).toBe(true);
    expect(catat.progres).toContainEqual([1, 2]);
    expect(catat.progres).toContainEqual([2, 2]);
  });

  it('lebih baik DPI turun daripada kualitas hancur: di atas 72 DPI kualitas ≥ 0,4, di 72 DPI ≥ 0,25', async () => {
    const dok = dokumen([A4, A4, A4]);
    const dicoba: { dpi: number; q: number }[] = [];
    const a = alat(4);
    await kompresRaster(
      dok,
      { targetByte: 100 * 1024, kualitas: 0.85, warna: 'warna', dpi: 150 },
      { ...a, encodeHalaman: (b, d, q, hp) => (dicoba.push({ dpi: Math.round((d.lebar / A4.lebar) * 72), q }), a.encodeHalaman(b, d, q, hp)) },
    );
    for (const c of dicoba) expect(c.q).toBeGreaterThanOrEqual(c.dpi > 72 ? 0.4 : 0.25);
  });

  it('halaman berat + halaman ringan: sisa jatah halaman ringan dipakai halaman berat', async () => {
    // Halaman 1 foto (pembagi 1,6: 72 DPI kualitas 0,25 ≈ 78 KB), halaman 2 teks (hampir 0 B).
    // Jatah rata ±49 KB per halaman akan gagal; total 100 KB sebenarnya muat.
    const dok = dokumen([A4, A4]);
    const berat: AlatRaster = {
      ...alat(10),
      encodeHalaman: async (b, d, q) => {
        const pembagi = (b as unknown as { n: number }).n === 1 ? 1.6 : 1000;
        return new Blob([jpegPalsu(d.lebar, d.tinggi, Math.round((d.lebar * d.tinggi * q) / pembagi)) as Uint8Array<ArrayBuffer>]);
      },
      onProgres: () => {},
    };
    const r = await kompresRaster(dok, { targetByte: 100 * 1024, kualitas: 0.85, warna: 'warna', dpi: 150 }, berat);
    expect(r.blob.size).toBeLessThan(100 * 1024);
    expect(await halamanPdf(r.blob)).toEqual([A4, A4]);
  });

  it('dengan target: DPI awal selalu 150, pilihan DPI lama (mis. 72 untuk ubah ke JPG) tidak terbawa', async () => {
    const dok = dokumen([A4]);
    await kompresRaster(dok, { targetByte: 500 * 1024, kualitas: 0.85, warna: 'warna', dpi: 72 }, alat(10));
    expect(dok.dpi[0]).toBe(150);
  });
});

describe('rakitPdf: halaman 1 bit', () => {
  it('ditanam sebagai DeviceGray 1 bit Flate, memenuhi halaman, bit utuh', async () => {
    const bit = new Uint8Array([0b1010_0000, 0b0101_0000]); // 4×2 piksel
    const blob = await rakitPdf([{ satuBit: { data: deflateSync(bit), lebarPx: 4, tinggiPx: 2 }, lebarPt: 595, tinggiPt: 842 }]);
    expect(await halamanPdf(blob)).toEqual([A4]);
    const pdf = await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()));
    const xo = pdf.getPage(0).node.Resources()?.lookup(PDFName.of('XObject'));
    const [nama] = (xo as unknown as { keys(): PDFName[] }).keys();
    const img = (xo as unknown as { lookup(n: PDFName): PDFRawStream }).lookup(nama as PDFName);
    const dict = img.dict;
    const ambil = (k: string) => dict.lookup(PDFName.of(k))?.toString();
    expect([ambil('Subtype'), ambil('ColorSpace'), ambil('BitsPerComponent'), ambil('Filter'), ambil('Width'), ambil('Height')]).toEqual(['/Image', '/DeviceGray', '1', '/FlateDecode', '4', '2']);
    expect(Array.from(decodePDFRawStream(img).decode())).toEqual(Array.from(bit));
  });
});

/** Mode dokumen tidak boleh memakai JPEG sama sekali. */
const alatDokumen = (): AlatRaster => ({ ...alat(10), encodeHalaman: () => Promise.reject(new Error('JPEG dipakai di mode dokumen')) });

describe('kompresRaster: dokumen hitam-putih', () => {
  it('dengan target: mulai 200 DPI, tanpa JPEG, hasil di bawah target', async () => {
    const dok = dokumen([A4, A4]);
    const a = alat(10);
    let jpeg = 0;
    const r = await kompresRaster(dok, { targetByte: 100 * 1024, kualitas: 0.85, warna: 'dokumen', dpi: 150 }, { ...a, encodeHalaman: (...x) => (jpeg++, a.encodeHalaman(...x)) });
    expect(jpeg).toBe(0);
    expect(dok.dpi.filter((d) => d > 36)[0]).toBe(200);
    expect(r.blob.size).toBeLessThan(100 * 1024);
    expect(await halamanPdf(r.blob)).toEqual([A4, A4]);
  });

  it('halaman berat turun DPI mengikuti tangga, tidak pernah di bawah 100', async () => {
    const dok = dokumen([A4, A4, A4]);
    // A4 di 200 DPI ≈ 1654×2339 px → 121 KB palsu per halaman; di 100 DPI ≈ 30 KB.
    const r = await kompresRaster(dok, { targetByte: 150 * 1024, kualitas: 0.85, warna: 'dokumen', dpi: 150 }, alatDokumen());
    expect(r.blob.size).toBeLessThan(150 * 1024);
    expect(Math.min(...dok.dpi.filter((d) => d > 36))).toBeGreaterThanOrEqual(100);
    expect(r.dpiNyata).toBeLessThan(200);
  });

  it('target mustahil → galat menyarankan naikkan target, DPI terendah 100', async () => {
    const dok = dokumen([A4, A4, A4, A4, A4]);
    await expect(kompresRaster(dok, { targetByte: 20 * 1024, kualitas: 0.85, warna: 'dokumen', dpi: 150 }, alat(10))).rejects.toThrow(pesanTakTerbaca(20 * 1024, 'dokumen'));
    expect(Math.min(...dok.dpi.filter((d) => d > 36))).toBe(100);
  });

  it('tanpa target: satu render 1 bit per halaman pada DPI pilihan', async () => {
    const dok = dokumen([A4, A4]);
    const r = await kompresRaster(dok, { targetByte: null, kualitas: 0.85, warna: 'dokumen', dpi: 150 }, alatDokumen());
    expect(dok.dpi).toEqual([150, 150]);
    expect(await halamanPdf(r.blob)).toEqual([A4, A4]);
  });
});

describe('kompresRaster: bookmark gabungan', () => {
  it('bookmark per file ikut ke PDF hasil raster (halaman dan urutannya tidak berubah)', async () => {
    const { PDFDict, PDFHexString } = await import('pdf-lib');
    const bookmark = [
      { judul: 'KTP', indeks: 0 },
      { judul: 'Ijazah é', indeks: 1 },
    ];
    for (const warna of ['abu', 'dokumen'] as const) {
      const r = await kompresRaster(dokumen([A4, A4, A4]), { targetByte: 500 * 1024, kualitas: 0.85, warna, dpi: 150, bookmark }, alat(10));
      const pdf = await PDFDocument.load(new Uint8Array(await r.blob.arrayBuffer()));
      const outlines = pdf.catalog.lookup(PDFName.of('Outlines'), PDFDict);
      const pertama = outlines.lookup(PDFName.of('First'), PDFDict);
      expect(pertama.lookup(PDFName.of('Title'), PDFHexString).decodeText()).toBe('KTP');
      expect(pertama.lookup(PDFName.of('Next'), PDFDict).lookup(PDFName.of('Title'), PDFHexString).decodeText()).toBe('Ijazah é');
    }
  });
});

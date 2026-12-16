import { describe, expect, it, vi } from 'vitest';
import type { Dimensi } from '../lib/dimensi';
import { kompresRaster, type AlatRaster } from './kompresRaster';
import type { DokumenPdf } from './prosesPdf';

// PDF rakitan = 20 × data: lewat 100 KB di 200/150/120 DPI, baru muat di 100 DPI.
vi.mock('./bungkusPdf', () => ({
  rakitPdf: async (halaman: { satuBit?: { data: Uint8Array } }[]) =>
    new Blob([new Uint8Array(halaman.reduce((n, h) => n + (h.satuBit?.data.length ?? 0), 0) * 20)]),
}));

const A4: Dimensi = { lebar: 595, tinggi: 842 };

describe('kompresRaster: dokumen hitam-putih tidak merender ulang di DPI yang sama', () => {
  it('total lewat target → langsung DPI berikutnya; setiap halaman dirender sekali per DPI', async () => {
    const dpi: number[] = [];
    const dok: DokumenPdf = {
      jumlahHalaman: 2,
      ukuranHalaman: async () => A4,
      render: async (_n, s) => {
        dpi.push(Math.round(s.dpiNyata));
        return { close() {} } as unknown as ImageBitmap;
      },
    };
    const alat: AlatRaster = {
      encodeHalaman: () => Promise.reject(new Error('JPEG dipakai')),
      // Kecil sekali: selalu muat jatah halaman, jadi hanya total PDF yang menentukan.
      encodeDokumen: async (_b, d) => ({ data: new Uint8Array(Math.round((d.lebar * d.tinggi) / 400)), lebar: d.lebar, tinggi: d.tinggi }),
      onProgres: () => {},
    };
    const r = await kompresRaster(dok, { targetByte: 100 * 1024, kualitas: 0.85, warna: 'dokumen', dpi: 150 }, alat);
    expect(r.blob.size).toBeLessThan(100 * 1024);
    const per = (d: number) => dpi.filter((x) => x === d).length;
    for (const d of [200, 150, 120, 100]) expect(per(d), `${d} DPI`).toBe(2);
  });
});

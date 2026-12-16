import { describe, expect, it } from 'vitest';
import { BATAS_SISI } from './dimensi';
import { BATAS_HALAMAN, BATAS_PIKSEL_HALAMAN, DPI_AWAL, DPI_PILIHAN, opsiPdfAwal, pesanGalatPdf, skalaHalaman } from './pdf';

describe('konstanta PDF', () => {
  it('pilihan DPI dan batas', () => {
    expect(DPI_PILIHAN).toEqual([72, 96, 150, 200, 300]);
    expect(DPI_AWAL).toBe(150);
    expect(BATAS_HALAMAN).toBe(200);
    expect(BATAS_PIKSEL_HALAMAN).toBe(32_000_000);
  });
});

describe('skalaHalaman', () => {
  it('A4 pada 150 DPI → 1240 × 1754 px', () => {
    expect(skalaHalaman({ lebar: 595, tinggi: 842 }, 150)).toEqual({
      skala: 150 / 72,
      dpiNyata: 150,
      dimensi: { lebar: 1240, tinggi: 1754 },
    });
  });

  it('A0 pada 300 DPI → DPI diturunkan agar sisi ≤ 8192 dan piksel ≤ 32 MP', () => {
    const r = skalaHalaman({ lebar: 2384, tinggi: 3370 }, 300);
    expect(r.dpiNyata).toBeLessThan(300);
    expect(Math.max(r.dimensi.lebar, r.dimensi.tinggi)).toBeLessThanOrEqual(BATAS_SISI);
    expect(r.dimensi.lebar * r.dimensi.tinggi).toBeLessThanOrEqual(BATAS_PIKSEL_HALAMAN);
    expect(r.skala).toBeCloseTo(r.dpiNyata / 72, 10);
  });

  it('halaman sangat panjang (struk) dibatasi sisi 8192', () => {
    const r = skalaHalaman({ lebar: 200, tinggi: 14400 }, 200);
    expect(r.dimensi.tinggi).toBeLessThanOrEqual(BATAS_SISI);
  });

  it('halaman kecil tetap minimal 1 px', () => {
    expect(skalaHalaman({ lebar: 0.2, tinggi: 0.2 }, 72).dimensi).toEqual({ lebar: 1, tinggi: 1 });
  });
});

describe('pesanGalatPdf', () => {
  it('memetakan galat pdf.js ke pesan pengguna', () => {
    const galat = (name: string) => Object.assign(new Error('x'), { name });
    expect(pesanGalatPdf(galat('PasswordException'))).toBe('PDF ini dikunci kata sandi. Buka kuncinya dulu, lalu coba lagi.');
    expect(pesanGalatPdf(galat('InvalidPDFException'))).toBe('PDF rusak atau tidak bisa dibaca');
    expect(pesanGalatPdf(galat('Lain'))).toBe('PDF rusak atau tidak bisa dibaca');
    expect(pesanGalatPdf('teks')).toBe('PDF rusak atau tidak bisa dibaca');
  });
});

describe('opsiPdfAwal: kompres', () => {
  it('mode awal "teks", hitam-putih mati', () => {
    expect(opsiPdfAwal()).toMatchObject({ format: 'jpg', modeKompres: 'teks', warna: 'warna' });
  });
});

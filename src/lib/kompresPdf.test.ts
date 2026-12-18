import { describe, expect, it } from 'vitest';
import { DPI_MIN, TANGGA_DPI, TANGGA_DPI_DOKUMEN, anggaranHalaman, pesanTakTerbaca, pesanTeksDiAtas } from './kompresPdf';

describe('kompresPdf: logika murni', () => {
  it('anggaran per halaman = (target − overhead) / n, dibulatkan ke bawah', () => {
    expect(anggaranHalaman(100 * 1024, 2, 1200)).toBe(50600);
    expect(anggaranHalaman(1000, 3, 0)).toBe(333);
  });

  it('anggaran tidak pernah negatif', () => {
    expect(anggaranHalaman(1000, 2, 5000)).toBe(0);
  });

  it('tangga DPI menurun dan berakhir di batas keterbacaan 72', () => {
    expect(DPI_MIN).toBe(72);
    expect(TANGGA_DPI.at(-1)).toBe(72);
    for (let i = 1; i < TANGGA_DPI.length; i++) expect(TANGGA_DPI[i]).toBeLessThan(TANGGA_DPI[i - 1] ?? Infinity);
  });

  it('pesan jelas dalam Bahasa Indonesia', () => {
    expect(pesanTakTerbaca(100 * 1024)).toBe(
      'Tidak bisa di bawah 100 KB tanpa jadi tidak terbaca. Coba kurangi jumlah halaman atau pakai Dokumen hitam-putih.',
    );
    expect(pesanTakTerbaca(100 * 1024, 'abu')).toContain('atau pakai Dokumen hitam-putih.');
    expect(pesanTakTerbaca(100 * 1024, 'dokumen')).toBe('Tidak bisa di bawah 100 KB tanpa jadi tidak terbaca. Coba kurangi jumlah halaman atau naikkan target.');
    expect(pesanTeksDiAtas(340 * 1024, 100 * 1024)).toBe('Hasil 340 KB, masih di atas 100 KB. Tulisan tetap tajam dan bisa disalin.');
  });

  it('tangga DPI dokumen hitam-putih: 200 → 100; 1 bit butuh piksel lebih banyak agar huruf tidak pecah', () => {
    expect(TANGGA_DPI_DOKUMEN).toEqual([200, 150, 120, 100]);
  });
});

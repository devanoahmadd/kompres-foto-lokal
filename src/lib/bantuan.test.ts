import { describe, expect, it } from 'vitest';
import { KELOMPOK_JUDUL, LANGKAH_PANDUAN, TEKS_BANTUAN, pecahTebal, type KunciBantuan } from './bantuan';

describe('pecahTebal', () => {
  it('memisahkan bagian bertanda ** jadi tebal', () => {
    expect(pecahTebal('Pilih **150** atau **300**.')).toEqual([
      { tebal: false, isi: 'Pilih ' },
      { tebal: true, isi: '150' },
      { tebal: false, isi: ' atau ' },
      { tebal: true, isi: '300' },
      { tebal: false, isi: '.' },
    ]);
  });

  it('teks tanpa tanda → satu bagian biasa', () => {
    expect(pecahTebal('Teks biasa.')).toEqual([{ tebal: false, isi: 'Teks biasa.' }]);
  });
});

describe('TEKS_BANTUAN', () => {
  const entri = Object.entries(TEKS_BANTUAN) as Array<[KunciBantuan, (typeof TEKS_BANTUAN)[KunciBantuan]]>;

  it('12 pilihan dengan judul sesuai legend di UI', () => {
    expect(entri.map(([, e]) => e.judul)).toEqual([
      'Format hasil',
      'Ukuran file',
      'Ubah ukuran',
      'Ubah ke',
      'Cara kompres',
      'Warna',
      'Resolusi (DPI)',
      'Urutan halaman',
      'Ukuran halaman',
      'Arah',
      'Tepi foto',
      'Bookmark per file',
    ]);
  });

  it('tanda tebal selalu berpasangan', () => {
    for (const [, e] of entri) expect(e.teks.split('**').length % 2).toBe(1);
    for (const l of LANGKAH_PANDUAN) expect(l.split('**').length % 2).toBe(1);
  });

  it('bahasa sehari-hari: tanpa istilah teknis yang tidak dijelaskan', () => {
    for (const [, e] of entri) expect(e.teks).not.toMatch(/kerapatan|lossy|raster|rasio aspek/i);
  });

  it('saran DPI menyebut 150 untuk WhatsApp dan 300 untuk cetak', () => {
    expect(TEKS_BANTUAN.dpi.teks).toContain('**150** sudah cukup untuk WhatsApp');
    expect(TEKS_BANTUAN.dpi.teks).toContain('Pilih **300** kalau mau dicetak');
  });

  it('cara kompres memakai label baru "Utamakan kualitas" / "Utamakan ukuran"', () => {
    expect(TEKS_BANTUAN.caraKompres.teks).toContain('**Utamakan kualitas**');
    expect(TEKS_BANTUAN.caraKompres.teks).toContain('**Utamakan ukuran**');
    expect(TEKS_BANTUAN.caraKompres.teks).not.toContain('Teks tetap bisa dipilih');
  });

  it('ukuran file mencakup kualitas dan batas ukuran', () => {
    expect(TEKS_BANTUAN.ukuranFile.teks).toContain('**Kualitas**');
    expect(TEKS_BANTUAN.ukuranFile.teks).toContain('**Batasi ukuran**');
    expect(TEKS_BANTUAN.ukuranFile.teks).toContain('**Atur kualitas**');
    expect(TEKS_BANTUAN.ukuranFile.teks).not.toContain('nyalakan');
  });

  it('4 langkah pemakaian dan 3 kelompok', () => {
    expect(LANGKAH_PANDUAN).toHaveLength(4);
    expect(LANGKAH_PANDUAN[2]).toContain('**Proses**');
    expect(Object.values(KELOMPOK_JUDUL)).toEqual(['Foto', 'PDF', 'Gabung (beberapa file jadi satu PDF)']);
  });

  it('ukuran file tidak menyuruh menggeser Kualitas yang mungkin tidak ada, dan tidak menjanjikan hasil selalu di bawah target', () => {
    expect(TEKS_BANTUAN.ukuranFile.teks).not.toContain('Geser **Kualitas**');
    expect(TEKS_BANTUAN.ukuranFile.teks).toContain('Kalau ada geseran **Kualitas**');
    expect(TEKS_BANTUAN.ukuranFile.teks).not.toContain('selalu di bawah');
  });
});

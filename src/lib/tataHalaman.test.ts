import { describe, expect, it } from 'vitest';
import { PT_PER_CM, SISI_MAKS_PT, UKURAN_PT, halamanTujuan, muatContain, tataGabungAwal, type TataGabung } from './tataHalaman';

const tata = (ubah: Partial<TataGabung>): TataGabung => ({ ...tataGabungAwal(), ...ubah });
const FOTO_LANDSCAPE = { lebar: 3000, tinggi: 2250 }; // 4000×3000 px × 0,75
const LETTER = { lebar: 612, tinggi: 792 };

describe('tataHalaman', () => {
  it('bawaan: Otomatis, arah Otomatis, tanpa tepi, bookmark nyala', () => {
    expect(tataGabungAwal()).toEqual({ ukuran: 'otomatis', arah: 'otomatis', tepiCm: 0, bookmark: true });
  });

  it('ukuran tetap dalam pt (tegak)', () => {
    expect(UKURAN_PT).toEqual({ a4: { lebar: 595, tinggi: 842 }, f4: { lebar: 609, tinggi: 935 }, letter: { lebar: 612, tinggi: 792 } });
    expect(PT_PER_CM).toBe(28.35);
  });

  it('A4 + foto mendatar: arah otomatis → A4 mendatar; arah tegak dipaksa → A4 tegak', () => {
    expect(halamanTujuan(FOTO_LANDSCAPE, 'foto', tata({ ukuran: 'a4' }), null)).toEqual({ lebar: 842, tinggi: 595 });
    expect(halamanTujuan(FOTO_LANDSCAPE, 'foto', tata({ ukuran: 'a4', arah: 'tegak' }), null)).toEqual({ lebar: 595, tinggi: 842 });
  });

  it('A4 + halaman PDF Letter → A4 tegak; halaman mendatar + arah mendatar → A4 mendatar', () => {
    expect(halamanTujuan(LETTER, 'pdf', tata({ ukuran: 'a4' }), null)).toEqual({ lebar: 595, tinggi: 842 });
    expect(halamanTujuan({ lebar: 792, tinggi: 612 }, 'pdf', tata({ ukuran: 'f4' }), null)).toEqual({ lebar: 935, tinggi: 609 });
  });

  it('Otomatis: halaman PDF tetap asli; foto ikut acuan (atau A4), arah ikut foto', () => {
    expect(halamanTujuan(LETTER, 'pdf', tata({}), LETTER)).toBeNull();
    expect(halamanTujuan({ lebar: 600, tinggi: 900 }, 'foto', tata({}), LETTER)).toEqual(LETTER);
    expect(halamanTujuan(FOTO_LANDSCAPE, 'foto', tata({}), LETTER)).toEqual({ lebar: 792, tinggi: 612 });
    expect(halamanTujuan(FOTO_LANDSCAPE, 'foto', tata({}), null)).toEqual({ lebar: 842, tinggi: 595 });
    expect(halamanTujuan(FOTO_LANDSCAPE, 'foto', tata({ arah: 'tegak' }), null)).toEqual({ lebar: 595, tinggi: 842 });
  });

  it('Ikuti asli: PDF null; foto seukuran asli, sisi dibatasi 14 400 pt secara seragam', () => {
    expect(halamanTujuan(LETTER, 'pdf', tata({ ukuran: 'asli' }), null)).toBeNull();
    expect(halamanTujuan(FOTO_LANDSCAPE, 'foto', tata({ ukuran: 'asli' }), null)).toEqual(FOTO_LANDSCAPE);
    expect(halamanTujuan({ lebar: 30000, tinggi: 1000 }, 'foto', tata({ ukuran: 'asli' }), null)).toEqual({ lebar: SISI_MAKS_PT, tinggi: 480 });
  });

  it('muatContain: skala seragam, terpusat, menyisakan tepi', () => {
    const wadah = { lebar: 842, tinggi: 595 };
    const tepi = PT_PER_CM;
    const r = muatContain(FOTO_LANDSCAPE, wadah, tepi);
    const s = Math.min((842 - 2 * tepi) / 3000, (595 - 2 * tepi) / 2250);
    expect(r.skala).toBeCloseTo(s, 10);
    expect(r.lebar).toBeCloseTo(3000 * s, 6);
    expect(r.x).toBeCloseTo((842 - 3000 * s) / 2, 6);
    expect(r.y).toBeCloseTo((595 - 2250 * s) / 2, 6);
    expect(r.x).toBeGreaterThanOrEqual(tepi - 1e-9);
    expect(r.y).toBeGreaterThanOrEqual(tepi - 1e-9);
  });

  it('muatContain tanpa tepi: sisi yang membatasi menempel', () => {
    const r = muatContain({ lebar: 100, tinggi: 200 }, { lebar: 595, tinggi: 842 }, 0);
    expect(r.tinggi).toBeCloseTo(842, 6);
    expect(r.y).toBeCloseTo(0, 6);
  });

  it('muatContain dengan skalaMaks 1: isi kecil tidak diperbesar, tetap di tengah', () => {
    const r = muatContain({ lebar: 225, tinggi: 150 }, { lebar: 595, tinggi: 842 }, 0, 1);
    expect(r).toEqual({ x: 185, y: 346, lebar: 225, tinggi: 150, skala: 1 });
    expect(muatContain({ lebar: 3000, tinggi: 2250 }, { lebar: 842, tinggi: 595 }, 0, 1).skala).toBeCloseTo(595 / 2250, 10);
  });
});

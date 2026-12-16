import { describe, expect, it } from 'vitest';
import { BATAS_SISI, hitungDimensi, pastikanUkuranSama } from './dimensi';

const asli = { lebar: 4000, tinggi: 3000 };

describe('hitungDimensi — persen', () => {
  it('mengecilkan sesuai persen', () => {
    expect(hitungDimensi(asli, { mode: 'persen', persen: 50 })).toEqual({ lebar: 2000, tinggi: 1500 });
  });

  it('tidak memperbesar foto', () => {
    expect(hitungDimensi(asli, { mode: 'persen', persen: 150 })).toEqual(asli);
  });

  it('minimal 1×1', () => {
    expect(hitungDimensi({ lebar: 100, tinggi: 100 }, { mode: 'persen', persen: 0.1 })).toEqual({
      lebar: 1,
      tinggi: 1,
    });
  });

  it('memotong sisi di atas 8192 dengan rasio dijaga', () => {
    expect(BATAS_SISI).toBe(8192);
    expect(hitungDimensi({ lebar: 10000, tinggi: 100 }, { mode: 'persen', persen: 100 })).toEqual({
      lebar: 8192,
      tinggi: 82,
    });
  });
});

describe('hitungDimensi — piksel', () => {
  const px = (lebar: number | null, tinggi: number | null, kunciRasio = true) =>
    hitungDimensi(asli, { mode: 'px', lebar, tinggi, kunciRasio });

  it('lebar saja dengan kunci rasio', () => {
    expect(px(1200, null)).toEqual({ lebar: 1200, tinggi: 900 });
  });

  it('tinggi saja dengan kunci rasio', () => {
    expect(px(null, 600)).toEqual({ lebar: 800, tinggi: 600 });
  });

  it('keduanya tanpa kunci rasio', () => {
    expect(px(1000, 1000, false)).toEqual({ lebar: 1000, tinggi: 1000 });
  });

  it('tidak memperbesar di atas ukuran asli', () => {
    expect(px(5000, null)).toEqual(asli);
  });

  it('tanpa nilai → ukuran asli', () => {
    expect(px(null, null)).toEqual(asli);
  });

  it('dibulatkan', () => {
    expect(hitungDimensi({ lebar: 1000, tinggi: 333 }, { mode: 'px', lebar: 500, tinggi: null, kunciRasio: true })).toEqual({
      lebar: 500,
      tinggi: 167,
    });
  });
});

describe('pastikanUkuranSama', () => {
  it('ukuran sama → tidak melempar', () => {
    expect(() => pastikanUkuranSama({ lebar: 10, tinggi: 20 }, { lebar: 10, tinggi: 20 })).not.toThrow();
  });
  it('ukuran berbeda → error jelas yang menyebut kedua ukuran', () => {
    expect(() => pastikanUkuranSama({ lebar: 10, tinggi: 20 }, { lebar: 5, tinggi: 20 })).toThrow(
      'Kanvas bitmap hanya untuk ukuran asli 10×20, diminta 5×20',
    );
  });
});

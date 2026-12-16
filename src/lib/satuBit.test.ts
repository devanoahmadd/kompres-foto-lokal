import { describe, expect, it } from 'vitest';
import { ambangOtsu, kemas1Bit } from './satuBit';

describe('satuBit', () => {
  it('ambangOtsu: histogram bimodal (puncak 30 dan 220) → ambang di antara kedua puncak', () => {
    const hist = new Uint32Array(256);
    for (let v = 20; v <= 40; v++) hist[v] = 100;
    for (let v = 210; v <= 230; v++) hist[v] = 300;
    const t = ambangOtsu(hist);
    expect(t).toBeGreaterThanOrEqual(40);
    expect(t).toBeLessThan(210);
  });

  it('ambangOtsu: halaman scan gelap (latar 90, teks 10) tetap memisahkan teks dari latar', () => {
    const hist = new Uint32Array(256);
    hist[10] = 50;
    hist[90] = 950;
    const t = ambangOtsu(hist);
    expect(t).toBeGreaterThanOrEqual(10);
    expect(t).toBeLessThan(90);
  });

  it('kemas1Bit: baris dibulatkan ke byte, MSB dulu, 1 = putih (> ambang)', () => {
    // 10 piksel per baris → 2 byte per baris. Baris 1: hitam semua kecuali piksel 0 dan 9.
    const abu = new Uint8Array(20).fill(0);
    abu[0] = 255;
    abu[9] = 255;
    abu.fill(255, 10, 20); // baris 2 putih semua
    const r = kemas1Bit(abu, 10, 2, 128);
    expect(Array.from(r)).toEqual([0b1000_0000, 0b0100_0000, 0b1111_1111, 0b1100_0000]);
  });

  it('kemas1Bit: piksel tepat di ambang dianggap hitam (teks tipis tidak hilang)', () => {
    expect(Array.from(kemas1Bit(new Uint8Array([128, 129]), 2, 1, 128))).toEqual([0b0100_0000]);
  });
});

describe('dokumen1Bit', () => {
  it('RGBA scan gelap → teks hitam di atas putih, hasil zlib yang bisa dibuka FlateDecode', async () => {
    const { inflateSync } = await import('node:zlib');
    const { dokumen1Bit } = await import('./satuBit');
    // 8×1 piksel: latar abu gelap (90) dengan dua "huruf" (10) di x=2 dan x=5.
    const rgba = new Uint8ClampedArray(8 * 4);
    for (let x = 0; x < 8; x++) {
      const v = x === 2 || x === 5 ? 10 : 90;
      rgba.set([v, v, v, 255], x * 4);
    }
    const data = await dokumen1Bit(rgba, 8, 1);
    expect(Array.from(inflateSync(data))).toEqual([0b1101_1011]);
  });
});

describe('dokumen1Bit: tepi putih', () => {
  it('foto scan gelap di halaman A4 bertepi putih → kertas tetap putih, hanya tinta yang hitam', async () => {
    const { inflateSync } = await import('node:zlib');
    const { dokumen1Bit } = await import('./satuBit');
    // 16 piksel: 9 tepi putih murni (55%), 5 kertas 120, 2 tinta 40.
    const nilai = [255, 255, 255, 255, 255, 255, 255, 255, 255, 120, 120, 40, 120, 40, 120, 120];
    const rgba = new Uint8ClampedArray(16 * 4);
    nilai.forEach((v, i) => rgba.set([v, v, v, 255], i * 4));
    const bit = inflateSync(await dokumen1Bit(rgba, 16, 1));
    // Hanya piksel 11 dan 13 (tinta) yang 0.
    expect(Array.from(bit)).toEqual([0xff, 0b1110_1011]);
  });
});

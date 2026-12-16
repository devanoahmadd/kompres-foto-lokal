import { describe, expect, it } from 'vitest';
import { akumulasiRoda, KENOP_MAKS, KENOP_MIN, SUDUT_MAKS, SUDUT_MIN, langkahKenop, nilaiKeSudut, snapPreset, sudutDariTitik, sudutKeNilai } from './kenop';

describe('kenop: busur 270° skala logaritmik', () => {
  it('ujung busur = batas nilai', () => {
    expect(SUDUT_MIN).toBe(-135);
    expect(SUDUT_MAKS).toBe(135);
    expect(nilaiKeSudut(KENOP_MIN)).toBeCloseTo(-135, 6);
    expect(nilaiKeSudut(KENOP_MAKS)).toBeCloseTo(135, 6);
  });

  it('sudut ↔ nilai bolak-balik', () => {
    for (const kb of [100, 150, 200, 300, 500, 777, 1024]) {
      expect(sudutKeNilai(nilaiKeSudut(kb), kb)).toBe(kb);
    }
  });

  it('skala logaritmik: 320 KB di tengah busur (rata-rata geometris 100 dan 1024)', () => {
    expect(sudutKeNilai(0, 300)).toBe(320);
  });

  it('nilai di luar batas dijepit', () => {
    expect(nilaiKeSudut(50)).toBe(-135);
    expect(nilaiKeSudut(5000)).toBe(135);
  });

  it('celah bawah busur: memilih ujung yang dekat nilai sebelumnya (tidak melompat 1 MB → 100 KB)', () => {
    expect(sudutKeNilai(178, 1000)).toBe(1024);
    expect(sudutKeNilai(-178, 1000)).toBe(1024);
    expect(sudutKeNilai(178, 110)).toBe(100);
    expect(sudutKeNilai(-178, 110)).toBe(100);
  });

  it('sudutDariTitik: 0° ke atas, searah jarum jam positif', () => {
    expect(sudutDariTitik(0, -10)).toBeCloseTo(0, 6);
    expect(sudutDariTitik(10, 0)).toBeCloseTo(90, 6);
    expect(sudutDariTitik(-10, 0)).toBeCloseTo(-90, 6);
    expect(Math.abs(sudutDariTitik(0, 10))).toBeCloseTo(180, 6);
  });

  it('snapPreset: menempel ke preset terdekat dalam 4%', () => {
    expect(snapPreset(203)).toBe(200);
    expect(snapPreset(990)).toBe(1024);
    expect(snapPreset(980)).toBe(980);
    expect(snapPreset(250)).toBe(250);
  });

  it('langkahKenop: tombol −/+ dan roda melangkah 10 KB, dijepit', () => {
    expect(langkahKenop(200, 1)).toBe(210);
    expect(langkahKenop(200, -1)).toBe(190);
    expect(langkahKenop(1020, 1)).toBe(1024);
    expect(langkahKenop(104, -1)).toBe(100);
  });

  it('akumulasiRoda: trackpad (piksel kecil) dikumpulkan sampai 50 px per langkah', () => {
    let sisa = 0;
    let total = 0;
    for (let i = 0; i < 10; i++) {
      const r = akumulasiRoda(sisa, -12, 0);
      sisa = r.sisa;
      total += r.langkah;
    }
    expect(total).toBe(2); // 120 px ke atas = 2 langkah naik
    expect(sisa).toBeCloseTo(-20, 6);
  });

  it('akumulasiRoda: deltaY 0 (geser samping) tidak mengubah apa pun', () => {
    expect(akumulasiRoda(-30, 0, 0)).toEqual({ langkah: 0, sisa: -30 });
  });

  it('akumulasiRoda: mode baris = satu langkah per baris; mode halaman = satu langkah', () => {
    expect(akumulasiRoda(0, 3, 1)).toEqual({ langkah: -3, sisa: 0 });
    expect(akumulasiRoda(0, -1, 2)).toEqual({ langkah: 1, sisa: 0 });
  });

  it('sudutDiCelah: celah bawah busur di luar ±135°', async () => {
    const { sudutDiCelah } = await import('./kenop');
    expect(sudutDiCelah(170)).toBe(true);
    expect(sudutDiCelah(-140)).toBe(true);
    expect(sudutDiCelah(100)).toBe(false);
  });
});

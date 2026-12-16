import { describe, expect, it } from 'vitest';
import type { Dimensi } from './dimensi';
import {
  GalatTarget,
  ITERASI_MAKS,
  KUALITAS_AWAL,
  PUTARAN_MAKS,
  SISI_MIN,
  cariTargetUkuran,
  type Langkah,
} from './targetUkuran';

/** Encoder palsu: ukuran = f(dimensi, kualitas); mencatat setiap panggilan. */
function encoder(f: (d: Dimensi, q: number | null) => number) {
  const panggilan: { d: Dimensi; q: number | null }[] = [];
  const encode = async (d: Dimensi, q: number | null) => {
    panggilan.push({ d, q });
    return new Blob([new Uint8Array(Math.max(0, Math.round(f(d, q))))]);
  };
  return { encode, panggilan };
}

const AWAL: Dimensi = { lebar: 1000, tinggi: 800 };
/** 1 byte per piksel pada kualitas 1 → 800 000 byte di 1000×800. */
const linear = (d: Dimensi, q: number | null) => d.lebar * d.tinggi * (q ?? 1);

describe('cariTargetUkuran', () => {
  it('encode pertama sudah di bawah target → selesai dalam 1 langkah di kualitas 0,92', async () => {
    const e = encoder(linear);
    const r = await cariTargetUkuran({ dimensiAwal: AWAL, lossy: true, target: 1_000_000, encode: e.encode });
    expect(e.panggilan).toHaveLength(1);
    expect(r.kualitas).toBe(KUALITAS_AWAL);
    expect(r.dimensi).toEqual(AWAL);
    expect(r.langkah).toHaveLength(1);
  });

  it('binary search: kualitas tertinggi yang hasilnya di bawah target, maksimal 1 + 8 encode', async () => {
    const e = encoder(linear);
    const target = 400_000; // butuh q < 0,5
    const r = await cariTargetUkuran({ dimensiAwal: AWAL, lossy: true, target, encode: e.encode });
    expect(r.blob.size).toBeLessThan(target);
    expect(r.kualitas).not.toBeNull();
    expect(r.kualitas!).toBeLessThan(0.5);
    // Selisih ke batas sebenarnya tidak lebih dari satu langkah terakhir binary search.
    // Kualitas dibulatkan per 0,01 (encoder JPEG/WebP bekerja per persen).
    expect(0.5 - r.kualitas!).toBeLessThanOrEqual(0.01 + 1e-9);
    expect(e.panggilan.length).toBeLessThanOrEqual(1 + ITERASI_MAKS);
    expect(r.dimensi).toEqual(AWAL);
  });

  it('tidak ada kualitas yang lolos → dimensi diperkecil 10% lalu dicoba lagi', async () => {
    // Ukuran tidak bergantung kualitas: hanya perkecil dimensi yang menolong.
    const e = encoder((d) => d.lebar * d.tinggi);
    const r = await cariTargetUkuran({ dimensiAwal: AWAL, lossy: true, target: 700_000, encode: e.encode });
    expect(r.dimensi.lebar).toBeLessThanOrEqual(900);
    expect(r.dimensi.lebar / r.dimensi.tinggi).toBeCloseTo(1000 / 800, 2);
    expect(r.blob.size).toBeLessThan(700_000);
  });

  it('PNG (lossy: false): kualitas selalu null, hanya dimensi yang turun', async () => {
    const e = encoder(linear);
    const r = await cariTargetUkuran({ dimensiAwal: AWAL, lossy: false, target: 500_000, encode: e.encode });
    expect(e.panggilan.every((p) => p.q === null)).toBe(true);
    expect(r.kualitas).toBeNull();
    expect(r.dimensi.lebar).toBeLessThan(1000);
    expect(r.blob.size).toBeLessThan(500_000);
  });

  it('hasil harus DI BAWAH target: tepat sama dengan target ditolak', async () => {
    const tepat = encoder(() => 1000);
    await expect(cariTargetUkuran({ dimensiAwal: AWAL, lossy: false, target: 1000, encode: tepat.encode })).rejects.toBeInstanceOf(
      GalatTarget,
    );
    const kurangSatu = encoder(() => 999);
    const r = await cariTargetUkuran({ dimensiAwal: AWAL, lossy: false, target: 1000, encode: kurangSatu.encode });
    expect(r.blob.size).toBe(999);
  });

  it('encoder tidak monoton (acak): hasil selalu di bawah target atau GalatTarget', async () => {
    let benih = 42;
    const acak = () => {
      benih = (benih * 1103515245 + 12345) % 2 ** 31;
      return benih / 2 ** 31;
    };
    for (let n = 0; n < 200; n++) {
      const e = encoder(() => acak() * 2000);
      try {
        const r = await cariTargetUkuran({ dimensiAwal: AWAL, lossy: n % 2 === 0, target: 500, encode: e.encode });
        expect(r.blob.size).toBeLessThan(500);
      } catch (err) {
        expect(err).toBeInstanceOf(GalatTarget);
      }
    }
  });

  it('target mustahil → GalatTarget setelah paling banyak 15 putaran, sisi tidak pernah di bawah 64 px', async () => {
    const e = encoder(() => 10_000_000);
    const galat = await cariTargetUkuran({ dimensiAwal: AWAL, lossy: true, target: 102_400, encode: e.encode }).catch((x: unknown) => x);
    expect(galat).toBeInstanceOf(GalatTarget);
    expect((galat as Error).message).toBe(
      'Tidak bisa mencapai 100 KB bahkan di ukuran terkecil. Coba format JPG/WebP atau target lebih besar.',
    );
    const ukuranDicoba = new Set(e.panggilan.map((p) => `${p.d.lebar}×${p.d.tinggi}`));
    expect(ukuranDicoba.size).toBeLessThanOrEqual(PUTARAN_MAKS);
    expect(e.panggilan.every((p) => Math.min(p.d.lebar, p.d.tinggi) >= SISI_MIN)).toBe(true);
  });

  it('gambar kecil (sisi < 64 px) tetap dicoba sekali di ukuran aslinya', async () => {
    const e = encoder(() => 10);
    const r = await cariTargetUkuran({ dimensiAwal: { lebar: 40, tinggi: 30 }, lossy: false, target: 100, encode: e.encode });
    expect(r.dimensi).toEqual({ lebar: 40, tinggi: 30 });
  });

  it('onLangkah dipanggil sekali per encode, berurutan, dengan status lolos', async () => {
    const e = encoder(linear);
    const log: Langkah[] = [];
    const r = await cariTargetUkuran({ dimensiAwal: AWAL, lossy: true, target: 400_000, encode: e.encode, onLangkah: (l) => log.push(l) });
    expect(log).toHaveLength(e.panggilan.length);
    expect(log.map((l) => l.kualitas)).toEqual(e.panggilan.map((p) => p.q));
    expect(log.every((l) => l.lolos === l.ukuran < 400_000)).toBe(true);
    expect(r.langkah).toEqual(log);
  });
});

describe('cariTargetUkuran: kualitas per persen', () => {
  it('kualitas dibulatkan ke 0,01 dan tidak ada kualitas yang dicoba dua kali di ukuran yang sama', async () => {
    const e = encoder(linear);
    await cariTargetUkuran({ dimensiAwal: AWAL, lossy: true, target: 50_000, encode: e.encode });
    const kunci = e.panggilan.map((p) => `${p.d.lebar}×${p.d.tinggi}@${p.q}`);
    expect(new Set(kunci).size).toBe(kunci.length);
    expect(e.panggilan.every((p) => p.q === null || Math.abs(p.q * 100 - Math.round(p.q * 100)) < 1e-9)).toBe(true);
  });
});

describe('cariTargetUkuran: lompatan skala', () => {
  it('putaran berikutnya melompat ke skala perkiraan, bukan 10% per putaran', async () => {
    // Ukuran ~ luas × kualitas: 6000×4000 noise ke 100 KB.
    const e = encoder((d, q) => d.lebar * d.tinggi * 0.5 * (q ?? 1));
    const r = await cariTargetUkuran({ dimensiAwal: { lebar: 6000, tinggi: 4000 }, lossy: true, target: 102_400, encode: e.encode });
    expect(r.blob.size).toBeLessThan(102_400);
    const putaran = new Set(e.panggilan.map((p) => p.d.lebar)).size;
    expect(putaran).toBeLessThanOrEqual(3);
    expect(e.panggilan.length).toBeLessThanOrEqual(30);
  });

  it('KUALITAS_MIN dicoba sebelum menyerah di satu ukuran', async () => {
    const e = encoder((_d, q) => (q !== null && q <= 0.05 ? 10 : 1000));
    const r = await cariTargetUkuran({ dimensiAwal: AWAL, lossy: true, target: 100, encode: e.encode });
    expect(r.kualitas).toBe(0.05);
    expect(r.dimensi).toEqual(AWAL);
  });

  it('ukuran terkecil yang dicoba punya sisi pendek 64 px sebelum menyerah', async () => {
    const e = encoder(() => 10_000_000);
    await cariTargetUkuran({ dimensiAwal: { lebar: 6000, tinggi: 4000 }, lossy: false, target: 100, encode: e.encode }).catch(() => {});
    const terkecil = Math.min(...e.panggilan.map((p) => Math.min(p.d.lebar, p.d.tinggi)));
    expect(terkecil).toBe(SISI_MIN);
  });
});

describe('cariTargetUkuran: tetapDimensi', () => {
  it('hanya mencari kualitas; tidak memperkecil dimensi, langsung GalatTarget bila tak muat', async () => {
    const { encode, panggilan } = encoder(linear);
    await expect(
      cariTargetUkuran({ dimensiAwal: AWAL, lossy: true, target: 100, encode, tetapDimensi: true }),
    ).rejects.toBeInstanceOf(GalatTarget);
    expect(panggilan.every((c) => c.d.lebar === AWAL.lebar && c.d.tinggi === AWAL.tinggi)).toBe(true);
  });

  it('kualitasMin: tidak pernah encode di bawahnya; tidak muat → GalatTarget', async () => {
    const dicoba: number[] = [];
    const p = cariTargetUkuran({
      dimensiAwal: { lebar: 100, tinggi: 100 },
      lossy: true,
      target: 1000,
      tetapDimensi: true,
      kualitasMin: 0.4,
      encode: async (_d, q) => (dicoba.push(q ?? 1), new Blob([new Uint8Array(Math.round((q ?? 1) * 4000))])),
    });
    await expect(p).rejects.toBeInstanceOf(GalatTarget);
    expect(Math.min(...dicoba)).toBe(0.4);
  });
});

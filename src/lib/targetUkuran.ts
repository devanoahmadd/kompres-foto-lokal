import type { Dimensi } from './dimensi';
import { formatBytes } from './formatBytes';

export const KUALITAS_AWAL = 0.92;
export const KUALITAS_MIN = 0.05;
export const ITERASI_MAKS = 8;
export const PUTARAN_MAKS = 15;
export const SISI_MIN = 64;

/** Satu kali encode selama pencarian; dipakai untuk log layar progres. */
export type Langkah = { kualitas: number | null; dimensi: Dimensi; ukuran: number; lolos: boolean };

export type HasilTarget = { blob: Blob; kualitas: number | null; dimensi: Dimensi; langkah: Langkah[] };

export class GalatTarget extends Error {
  constructor(target: number) {
    super(`Tidak bisa mencapai ${formatBytes(target)} bahkan di ukuran terkecil. Coba format JPG/WebP atau target lebih besar.`);
    this.name = 'GalatTarget';
  }
}

export type ParamTarget = {
  dimensiAwal: Dimensi;
  /** false untuk PNG: tidak ada kualitas, hanya dimensi yang bisa diturunkan. */
  lossy: boolean;
  /** Batas dalam byte; hasil wajib lebih kecil (bukan sama dengan). */
  target: number;
  encode: (d: Dimensi, kualitas: number | null) => Promise<Blob>;
  onLangkah?: (l: Langkah) => void;
  /** true: hanya kualitas yang dicari, dimensi tidak diperkecil (PDF raster menurunkan DPI sendiri). */
  tetapDimensi?: boolean;
  /** Kualitas terendah yang boleh dicoba (bawaan KUALITAS_MIN); di bawahnya hasil dianggap tidak layak. */
  kualitasMin?: number;
};

/** Batas lompatan skala per putaran: tidak terlalu agresif, tidak terlalu pelan. */
const SKALA_MIN = 0.3;
const SKALA_MAKS = 0.9;

/**
 * Dimensi untuk putaran berikutnya. Ukuran file kira-kira sebanding dengan luas, jadi skala
 * diperkirakan dari sqrt(target / ukuran terkecil di putaran ini), dengan sedikit cadangan.
 * Sisi terpendek tidak pernah di bawah SISI_MIN; null bila tidak bisa lebih kecil lagi.
 */
function perkecil(d: Dimensi, ukuranTerkecil: number, target: number): Dimensi | null {
  const perkiraan = Math.sqrt(target / Math.max(ukuranTerkecil, 1)) * 0.95;
  let skala = Math.min(SKALA_MAKS, Math.max(SKALA_MIN, perkiraan));
  const sisiPendek = Math.min(d.lebar, d.tinggi);
  if (sisiPendek * skala < SISI_MIN) skala = SISI_MIN / sisiPendek;
  const lebar = Math.max(1, Math.round(d.lebar * skala));
  const tinggi = Math.max(1, Math.round(d.tinggi * skala));
  if (lebar >= d.lebar && tinggi >= d.tinggi) return null;
  return { lebar, tinggi };
}

/**
 * Mencari hasil terbaik yang ukurannya di bawah target:
 * kualitas 0,92 dulu, lalu binary search kualitas (maks 8 iterasi, lalu kualitas minimum),
 * lalu perkecil dimensi (lompatan perkiraan, maks 10% per putaran ke bawah 30%) dan ulangi.
 * Encoder tidak dianggap monoton: setiap hasil diperiksa langsung terhadap target.
 */
export async function cariTargetUkuran(p: ParamTarget): Promise<HasilTarget> {
  const langkah: Langkah[] = [];
  const kualitasMin = p.kualitasMin ?? KUALITAS_MIN;
  const coba = async (d: Dimensi, kualitas: number | null) => {
    const blob = await p.encode(d, kualitas);
    const l: Langkah = { kualitas, dimensi: d, ukuran: blob.size, lolos: blob.size < p.target };
    langkah.push(l);
    p.onLangkah?.(l);
    return { blob, lolos: l.lolos };
  };

  let d: Dimensi | null = p.dimensiAwal;
  for (let putaran = 0; putaran < PUTARAN_MAKS && d; putaran++) {
    let terkecil: number;

    if (!p.lossy) {
      const r = await coba(d, null);
      if (r.lolos) return { blob: r.blob, kualitas: null, dimensi: d, langkah };
      terkecil = r.blob.size;
    } else {
      const awal = await coba(d, KUALITAS_AWAL);
      if (awal.lolos) return { blob: awal.blob, kualitas: KUALITAS_AWAL, dimensi: d, langkah };
      terkecil = awal.blob.size;

      let bawah = kualitasMin;
      let atas = KUALITAS_AWAL;
      let terbaik: { blob: Blob; kualitas: number } | null = null;
      // Encoder JPEG/WebP bekerja per persen: kualitas dibulatkan ke 0,01 dan tidak dicoba dua kali.
      const dicoba = new Set([KUALITAS_AWAL]);
      for (let i = 0; i < ITERASI_MAKS; i++) {
        const q = Math.round(((bawah + atas) / 2) * 100) / 100;
        if (dicoba.has(q)) break;
        dicoba.add(q);
        const r = await coba(d, q);
        terkecil = Math.min(terkecil, r.blob.size);
        if (r.lolos) {
          // Simpan kualitas tertinggi yang lolos, walau encoder tidak monoton.
          if (!terbaik || q > terbaik.kualitas) terbaik = { blob: r.blob, kualitas: q };
          bawah = q;
        } else {
          atas = q;
        }
      }
      // Sebelum menyerah di ukuran ini, coba kualitas minimum yang belum tersentuh binary search.
      if (!terbaik && !dicoba.has(kualitasMin)) {
        const r = await coba(d, kualitasMin);
        terkecil = Math.min(terkecil, r.blob.size);
        if (r.lolos) terbaik = { blob: r.blob, kualitas: kualitasMin };
      }
      if (terbaik) return { ...terbaik, dimensi: d, langkah };
    }
    d = p.tetapDimensi ? null : perkecil(d, terkecil, p.target);
  }
  throw new GalatTarget(p.target);
}

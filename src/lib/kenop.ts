/** Kenop target ukuran: busur 270° (−135° … 135°, 0° = atas), skala logaritmik 100 KB … 1 MB. */
export const KENOP_MIN = 100;
export const KENOP_MAKS = 1024;
export const SUDUT_MIN = -135;
export const SUDUT_MAKS = 135;
export const PRESET_KB = [100, 200, 300, 500, 1024] as const;
const LANGKAH_KB = 10;

const jepit = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const RENTANG_LOG = Math.log(KENOP_MAKS / KENOP_MIN);

export function nilaiKeSudut(kb: number): number {
  const t = Math.log(jepit(kb, KENOP_MIN, KENOP_MAKS) / KENOP_MIN) / RENTANG_LOG;
  return SUDUT_MIN + t * (SUDUT_MAKS - SUDUT_MIN);
}

/**
 * Sudut → nilai KB (bulat). Di celah bawah busur (di luar ±135°) nilai menempel ke ujung
 * yang paling dekat dengan nilai sebelumnya, agar seretan tidak melompat dari 1 MB ke 100 KB.
 */
export function sudutKeNilai(sudut: number, sebelumnya: number): number {
  if (sudut < SUDUT_MIN || sudut > SUDUT_MAKS) {
    const tengah = Math.sqrt(KENOP_MIN * KENOP_MAKS);
    return sebelumnya >= tengah ? KENOP_MAKS : KENOP_MIN;
  }
  const t = (sudut - SUDUT_MIN) / (SUDUT_MAKS - SUDUT_MIN);
  return jepit(Math.round(KENOP_MIN * Math.exp(t * RENTANG_LOG)), KENOP_MIN, KENOP_MAKS);
}

/** Sudut titik (relatif pusat kenop, sumbu y ke bawah): 0° = atas, searah jarum jam positif. */
export function sudutDariTitik(dx: number, dy: number): number {
  return (Math.atan2(dx, -dy) * 180) / Math.PI;
}

/** Menempel ke preset terdekat bila selisihnya ≤ 4%. */
export function snapPreset(kb: number): number {
  const dekat = PRESET_KB.find((p) => Math.abs(kb - p) / p <= 0.04);
  return dekat ?? kb;
}

/** Satu langkah tombol −/+ atau roda mouse. */
export function langkahKenop(kb: number, arah: 1 | -1): number {
  return jepit(kb + arah * LANGKAH_KB, KENOP_MIN, KENOP_MAKS);
}

export function sudutDiCelah(sudut: number): boolean {
  return sudut < SUDUT_MIN || sudut > SUDUT_MAKS;
}

const PIKSEL_PER_LANGKAH = 50;

/**
 * Roda/trackpad → langkah kenop. Trackpad mengirim banyak delta kecil: dikumpulkan dulu
 * sampai 50 px per langkah agar satu gestur tidak menggeser target ratusan KB.
 * deltaMode 1 = baris (1 baris = 1 langkah), 2 = halaman (1 langkah). deltaY 0 diabaikan.
 * Langkah positif = naik (roda ke atas).
 */
export function akumulasiRoda(sisa: number, deltaY: number, deltaMode: number): { langkah: number; sisa: number } {
  if (deltaY === 0) return { langkah: 0, sisa };
  if (deltaMode === 2) return { langkah: deltaY < 0 ? 1 : -1, sisa: 0 };
  const px = deltaMode === 1 ? deltaY * PIKSEL_PER_LANGKAH : deltaY;
  const total = sisa + px;
  const langkah = Math.trunc(total / PIKSEL_PER_LANGKAH);
  return { langkah: langkah === 0 ? 0 : -langkah, sisa: total - langkah * PIKSEL_PER_LANGKAH };
}

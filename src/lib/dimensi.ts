export type Dimensi = { lebar: number; tinggi: number };

export type OpsiResize =
  | { mode: 'persen'; persen: number }
  | { mode: 'px'; lebar: number | null; tinggi: number | null; kunciRasio: boolean };

/** Sisi terpanjang hasil; di atas ini canvas di sebagian browser gagal atau boros memori. */
export const BATAS_SISI = 8192;

/**
 * Menghitung dimensi hasil resize. Tidak pernah memperbesar melebihi ukuran asli,
 * tidak lebih dari BATAS_SISI per sisi, dan minimal 1×1.
 */
export function hitungDimensi(asli: Dimensi, opsi: OpsiResize): Dimensi {
  let lebar: number;
  let tinggi: number;

  if (opsi.mode === 'persen') {
    const f = Math.min(Math.max(opsi.persen, 0), 100) / 100;
    lebar = asli.lebar * f;
    tinggi = asli.tinggi * f;
  } else {
    const rasio = asli.lebar / asli.tinggi;
    const l = opsi.lebar ?? null;
    const t = opsi.tinggi ?? null;
    if (l === null && t === null) {
      lebar = asli.lebar;
      tinggi = asli.tinggi;
    } else if (opsi.kunciRasio || l === null || t === null) {
      // Dengan kunci rasio, lebar menang bila keduanya diisi.
      if (l !== null) {
        lebar = Math.min(l, asli.lebar);
        tinggi = lebar / rasio;
      } else {
        tinggi = Math.min(t ?? asli.tinggi, asli.tinggi);
        lebar = tinggi * rasio;
      }
    } else {
      lebar = Math.min(l, asli.lebar);
      tinggi = Math.min(t, asli.tinggi);
    }
  }

  const sisiTerbesar = Math.max(lebar, tinggi);
  if (sisiTerbesar > BATAS_SISI) {
    const f = BATAS_SISI / sisiTerbesar;
    lebar *= f;
    tinggi *= f;
  }

  return { lebar: Math.max(1, Math.round(lebar)), tinggi: Math.max(1, Math.round(tinggi)) };
}

/** Jalur kanvas yang memegang bitmap langsung tidak bisa menggambar ulang di ukuran lain: gagal dengan pesan jelas, bukan hasil diam-diam salah. */
export function pastikanUkuranSama(asal: Dimensi, diminta: Dimensi): void {
  if (asal.lebar !== diminta.lebar || asal.tinggi !== diminta.tinggi)
    throw new Error(`Kanvas bitmap hanya untuk ukuran asli ${asal.lebar}×${asal.tinggi}, diminta ${diminta.lebar}×${diminta.tinggi}`);
}

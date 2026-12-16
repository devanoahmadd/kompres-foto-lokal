/** Ringkasan XObject gambar di dalam PDF, cukup untuk memutuskan boleh dikompres ulang atau tidak. */
export type InfoGambarPdf = {
  /** Nama filter tunggal tanpa garis miring; 'berantai' bila lebih dari satu; null bila tanpa filter. */
  filter: string | null;
  /** 'DeviceRGB' / 'DeviceGray' (ICCBased N=3/N=1 sudah dipetakan ke sini); null bila tak dikenal. */
  colorSpace: string | null;
  bpc: number;
  lebar: number;
  tinggi: number;
  /** Panjang stream terkompres (byte). */
  ukuran: number;
  imageMask: boolean;
  /** Punya array /Decode (warna dibalik/dipetakan): hasil ulang bisa salah warna. */
  decode: boolean;
  /** Flate dengan /Predictor > 1: data mentah punya byte filter per baris. */
  prediktor: boolean;
  /** Stream ini adalah /SMask atau /Mask gambar lain: alfa tidak boleh dibuat lossy. */
  dipakaiSebagaiMask: boolean;
  /** /Mask berupa array color-key: rentang warna transparan yang tidak bertahan setelah JPEG lossy. */
  maskWarna: boolean;
  /** SMask-nya punya /Matte: warna sudah dicampur latar (pre-multiplied), JPEG ulang merusaknya. */
  matte: boolean;
  /** JPEG dengan tag Orientation ≠ 1: browser memutarnya saat decode, padahal pembaca PDF tidak. */
  orientasiExif: boolean;
};

export type JenisGambarPdf = 'jpeg' | 'flate-rgb' | 'flate-gray' | 'lewati';

/** Gambar di bawah ini tidak sepadan dikompres ulang (hemat kecil, risiko artefak). */
export const UKURAN_GAMBAR_MIN = 10_240;

/** Hanya gambar yang pasti bisa didekode dan dikodekan ulang tanpa salah warna yang diganti. */
export function klasifikasiGambar(g: InfoGambarPdf): JenisGambarPdf {
  if (g.imageMask || g.decode || g.dipakaiSebagaiMask || g.maskWarna || g.matte || g.orientasiExif) return 'lewati';
  if (g.bpc !== 8 || g.ukuran < UKURAN_GAMBAR_MIN) return 'lewati';
  if (g.colorSpace !== 'DeviceRGB' && g.colorSpace !== 'DeviceGray') return 'lewati';
  if (g.filter === 'DCTDecode') return 'jpeg';
  if (g.filter === 'FlateDecode' && !g.prediktor) return g.colorSpace === 'DeviceRGB' ? 'flate-rgb' : 'flate-gray';
  return 'lewati';
}

/** Piksel mentah Flate (RGB 3 kanal atau Gray 1 kanal, 8 bit, tanpa prediktor) → RGBA untuk ImageData. */
export function keRgba(mentah: Uint8Array, kanal: 1 | 3, lebar: number, tinggi: number): Uint8ClampedArray<ArrayBuffer> {
  const n = lebar * tinggi;
  if (mentah.length < n * kanal) throw new Error('Data gambar terpotong');
  const rgba = new Uint8ClampedArray(n * 4);
  for (let i = 0, j = 0, o = 0; i < n; i++, j += kanal, o += 4) {
    const r = mentah[j] as number;
    rgba[o] = r;
    rgba[o + 1] = kanal === 3 ? (mentah[j + 1] as number) : r;
    rgba[o + 2] = kanal === 3 ? (mentah[j + 2] as number) : r;
    rgba[o + 3] = 255;
  }
  return rgba;
}

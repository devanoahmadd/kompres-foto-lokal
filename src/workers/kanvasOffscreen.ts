import { pastikanUkuranSama, type Dimensi } from '../lib/dimensi';
import { PESAN_TERLALU_BESAR } from '../lib/perangkat';
import type { Kanvas } from './prosesGambar';

const PESAN_KANVAS_TIDAK_ADA = 'Canvas tidak tersedia di browser ini';

/** Pesan galat kanvas: "terlalu besar" hanya bila OffscreenCanvas ada; bila tidak ada, browser tidak mendukung. */
export function pesanGalatKanvas(): string {
  return typeof OffscreenCanvas !== 'undefined' ? PESAN_TERLALU_BESAR : PESAN_KANVAS_TIDAK_ADA;
}

/**
 * OffscreenCanvas 2D seukuran d. Kanvas yang ditolak perangkat (konstruktor melempar atau konteks null,
 * mis. iOS di atas 16,7 MP) dipetakan ke pesan yang dimengerti pengguna.
 */
export function kanvas2d(d: Dimensi): { canvas: OffscreenCanvas; c: OffscreenCanvasRenderingContext2D } {
  let canvas: OffscreenCanvas;
  try {
    canvas = new OffscreenCanvas(d.lebar, d.tinggi);
  } catch (err) {
    throw new Error(pesanGalatKanvas(), { cause: err });
  }
  const c = canvas.getContext('2d');
  if (!c) throw new Error(pesanGalatKanvas());
  return { canvas, c };
}

/** Encode kanvas; kegagalan (memori/batas kanvas) dipetakan ke pesan pengguna. */
async function encodeAman(canvas: OffscreenCanvas, mime: string, kualitas?: number): Promise<Blob> {
  try {
    return await canvas.convertToBlob(kualitas === undefined ? { type: mime } : { type: mime, quality: kualitas });
  } catch (err) {
    throw new Error(pesanGalatKanvas(), { cause: err });
  }
}

/** Kanvas OffscreenCanvas untuk prosesGambar (dipakai image worker dan pdf worker). */
export function kanvasOffscreen(d: Dimensi): Kanvas {
  const { canvas, c } = kanvas2d(d);
  return {
    gambar(sumber, ukuran, latar) {
      if (latar) {
        c.fillStyle = latar;
        c.fillRect(0, 0, ukuran.lebar, ukuran.tinggi);
      }
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'high';
      c.drawImage(sumber, 0, 0, ukuran.lebar, ukuran.tinggi);
    },
    encode: (mime, kualitas) => encodeAman(canvas, mime, kualitas),
    lepas() {
      canvas.width = canvas.height = 0;
    },
  };
}

/**
 * Kanvas yang langsung memegang bitmap (tanpa salinan piksel kedua). Hanya untuk satu ukuran:
 * bitmap ikut dipindahkan ke kanvas, jadi tidak bisa digambar ulang di ukuran lain.
 */
export function kanvasDariBitmap(bitmap: ImageBitmap): Kanvas {
  // Ukuran dicatat sebelum transfer: setelah transferFromImageBitmap, bitmap terlepas (lebar/tinggi 0).
  const asal = { lebar: bitmap.width, tinggi: bitmap.height };
  let canvas: OffscreenCanvas;
  try {
    canvas = new OffscreenCanvas(asal.lebar, asal.tinggi);
  } catch (err) {
    throw new Error(pesanGalatKanvas(), { cause: err });
  }
  const c = canvas.getContext('bitmaprenderer');
  if (!c) throw new Error(pesanGalatKanvas());
  c.transferFromImageBitmap(bitmap);
  return {
    gambar(_sumber, ukuran) {
      // Isi sudah ada: halaman PDF dirender di atas latar putih. Ukuran lain tidak bisa dilayani.
      pastikanUkuranSama(asal, ukuran);
    },
    encode: (mime, kualitas) => encodeAman(canvas, mime, kualitas),
    lepas() {
      canvas.width = canvas.height = 0;
    },
  };
}

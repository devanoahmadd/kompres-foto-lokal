import type { OpsiGambar } from '../lib/alur';
import { hitungDimensi, type Dimensi, type OpsiResize } from '../lib/dimensi';
import type { FormatKeluar } from '../lib/namaHasil';
import { bungkusPdf } from './bungkusPdf';
import { cariTargetUkuran, type Langkah } from '../lib/targetUkuran';

/** Abstraksi kanvas agar inti proses bisa dites tanpa browser. */
export interface Kanvas {
  /** Menggambar sumber pada ukuran d; latar diisi dulu bila tidak null (untuk JPG). */
  gambar(sumber: ImageBitmap, d: Dimensi, latar: string | null): void;
  encode(mime: string, kualitas?: number): Promise<Blob>;
  /** Melepas memori kanvas (opsional). */
  lepas?(): void;
}

export const MIME: Record<FormatKeluar, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
};

/**
 * Opsi decode: bila hasil lebih kecil dari asli, decode langsung ke ukuran hasil
 * sehingga foto 200 MP tidak perlu dibuka penuh di memori.
 */
export function opsiDecode(asli: Dimensi, resize: OpsiResize): ImageBitmapOptions {
  const d = hitungDimensi(asli, resize);
  if (d.lebar >= asli.lebar && d.tinggi >= asli.tinggi) return { imageOrientation: 'from-image' };
  return { imageOrientation: 'from-image', resizeWidth: d.lebar, resizeHeight: d.tinggi, resizeQuality: 'high' };
}

export type HasilProses = {
  blob: Blob;
  dimensi: Dimensi;
  /** Kualitas yang dipakai; null untuk PNG. */
  kualitas: number | null;
  /** Jumlah encode pencarian target ukuran; 0 bila target tidak aktif. */
  langkah: number;
  /** Gambar untuk preview bila blob bukan gambar (PDF): JPEG di dalamnya. */
  pratinjau?: Blob;
};

/**
 * dimensiAsli: ukuran file sebelum decode (bitmap bisa sudah diperkecil oleh opsiDecode).
 * Bila opsi.targetKb terisi, hasil dicari agar di bawah target; setiap encode dilaporkan lewat onLangkah.
 */
export async function prosesGambar(
  bitmap: ImageBitmap,
  opsi: OpsiGambar,
  buatKanvas: (d: Dimensi) => Kanvas,
  dimensiAsli: Dimensi = { lebar: bitmap.width, tinggi: bitmap.height },
  onLangkah?: (l: Langkah) => void,
): Promise<HasilProses> {
  const dimensi = hitungDimensi(dimensiAsli, opsi.resize);
  const kePdf = opsi.format === 'pdf';
  // PDF berisi JPEG; target ukuran diukur pada file PDF akhirnya.
  const mime = kePdf ? MIME.jpg : MIME[opsi.format];
  // JPG tidak mendukung transparansi: latar putih agar area transparan PNG tidak jadi hitam.
  const latar = opsi.format === 'jpg' || kePdf ? '#FFFFFF' : null;

  // Kanvas dipakai ulang selama dimensinya sama (binary search kualitas di satu ukuran).
  let terakhir: { d: Dimensi; kanvas: Kanvas } | null = null;
  const jpegDalam = new WeakMap<Blob, Blob>();
  const encode = async (d: Dimensi, kualitas: number | null) => {
    if (!terakhir || terakhir.d.lebar !== d.lebar || terakhir.d.tinggi !== d.tinggi) {
      terakhir?.kanvas.lepas?.();
      terakhir = null;
      const kanvas = buatKanvas(d);
      kanvas.gambar(bitmap, d, latar);
      terakhir = { d, kanvas };
    }
    const blob = kualitas === null ? await terakhir.kanvas.encode(mime) : await terakhir.kanvas.encode(mime, kualitas);
    // Browser yang tidak mendukung suatu format diam-diam jatuh ke PNG.
    if (blob.type !== mime) throw new Error(`Format ${opsi.format.toUpperCase()} tidak didukung browser ini`);
    if (!kePdf) return blob;
    const pdf = await bungkusPdf(blob, d);
    jpegDalam.set(pdf, blob);
    return pdf;
  };

  const lossy = opsi.format !== 'png';
  try {
    if (opsi.targetKb !== null) {
      const r = await cariTargetUkuran({ dimensiAwal: dimensi, lossy, target: opsi.targetKb * 1024, encode, onLangkah });
      return { blob: r.blob, dimensi: r.dimensi, kualitas: r.kualitas, langkah: r.langkah.length, pratinjau: jpegDalam.get(r.blob) };
    }
    const kualitas = lossy ? opsi.kualitas : null;
    const blob = await encode(dimensi, kualitas);
    return { blob, dimensi, kualitas, langkah: 0, pratinjau: jpegDalam.get(blob) };
  } finally {
    // Kanvas besar (hingga ratusan MB) dilepas segera, tidak menunggu garbage collector.
    (terakhir as { kanvas: Kanvas } | null)?.kanvas.lepas?.();
  }
}

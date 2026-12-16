import JSZip from 'jszip';
import type { OpsiGambar } from '../lib/alur';
import type { Dimensi } from '../lib/dimensi';
import { namaHalaman, namaPdf } from '../lib/namaHasil';
import { BATAS_HALAMAN, pesanGalatPdf, skalaHalaman, type OpsiPdf, type SkalaHalaman } from '../lib/pdf';
import { PESAN_TERLALU_BESAR, periksaDimensiHasil, type JenisPerangkat } from '../lib/perangkat';
import type { Langkah } from '../lib/targetUkuran';
import type { HasilProses } from './prosesGambar';

/** Abstraksi dokumen pdf.js agar alur bisa dites tanpa browser. Nomor halaman 1-based. */
export interface DokumenPdf {
  jumlahHalaman: number;
  ukuranHalaman(n: number): Promise<Dimensi>;
  /** Render halaman pada skala tertentu; pemanggil wajib menutup bitmap. */
  render(n: number, s: SkalaHalaman): Promise<ImageBitmap>;
}

/**
 * Membungkus dokumen pdf.js: galat dari pdf.js (bahasa Inggris, teknis) dipetakan ke pesan pengguna,
 * dan dokumen tanpa halaman ditolak sejak awal.
 */
export function amankanDokumen(dok: DokumenPdf): DokumenPdf {
  if (dok.jumlahHalaman < 1) throw new Error('PDF tidak punya halaman');
  const aman =
    <A extends unknown[], R>(f: (...a: A) => Promise<R>) =>
    async (...a: A): Promise<R> => {
      try {
        return await f(...a);
      } catch (err) {
        // Kanvas render melewati batas perangkat: pesan itu yang sampai ke pengguna, bukan "PDF rusak".
        if (err instanceof Error && err.message === PESAN_TERLALU_BESAR) throw err;
        throw new Error(pesanGalatPdf(err), { cause: err });
      }
    };
  return {
    jumlahHalaman: dok.jumlahHalaman,
    ukuranHalaman: aman((n: number) => dok.ukuranHalaman(n)),
    render: aman((n: number, s: SkalaHalaman) => dok.render(n, s)),
  };
}

export interface AlatPdf {
  prosesHalaman(bitmap: ImageBitmap, opsi: OpsiGambar, onLangkah?: (l: Langkah) => void): Promise<HasilProses>;
  onProgres(halaman: number, total: number, langkah: Langkah | null): void;
}

/**
 * Tanpa target ukuran, halaman di-encode sekali pada ukuran render: bitmap hasil render bisa dipakai
 * langsung sebagai kanvas (hemat satu salinan piksel). Dengan target, dimensi bisa diperkecil
 * sehingga bitmap sumber masih dibutuhkan.
 */
export function pakaiKanvasRender(opsi: OpsiPdf): boolean {
  return opsi.targetKb === null;
}

/** dimensi = ukuran hasil halaman 1. */
export type HasilPdf = { blob: Blob; nama: string; jumlah: number; pratinjau: Blob; dimensi: Dimensi; dpiTurun: boolean };

/**
 * PDF → gambar per halaman (satu file) atau ZIP (banyak halaman). Halaman diproses satu per satu.
 * perangkat: halaman yang pada DPI terpilih melebihi kanvas perangkat ditolak dengan pesan jelas sebelum dirender
 * (tidak diperkecil diam-diam: DPI dipilih pengguna).
 */
export async function prosesPdf(dok: DokumenPdf, nama: string, opsi: OpsiPdf, alat: AlatPdf, perangkat: JenisPerangkat = 'desktop'): Promise<HasilPdf> {
  const total = dok.jumlahHalaman;
  if (total > BATAS_HALAMAN) throw new Error(`PDF terlalu banyak halaman (maks ${BATAS_HALAMAN})`);
  if (total < 1) throw new Error('PDF tidak punya halaman');

  const opsiGambar: OpsiGambar = {
    format: opsi.format,
    kualitas: opsi.kualitas,
    targetKb: opsi.targetKb,
    resize: { mode: 'persen', persen: 100 },
  };
  const zip = total > 1 ? new JSZip() : null;
  let pertama: { blob: Blob; dimensi: Dimensi } | null = null;
  let dpiTurun = false;

  for (let n = 1; n <= total; n++) {
    alat.onProgres(n, total, null);
    const skala = skalaHalaman(await dok.ukuranHalaman(n), opsi.dpi);
    if (skala.dpiNyata < opsi.dpi) dpiTurun = true;
    const cek = periksaDimensiHasil(skala.dimensi, perangkat);
    if (!cek.ok) throw new Error(cek.pesan);
    const bitmap = await dok.render(n, skala);
    try {
      const hasil = await alat.prosesHalaman(bitmap, opsiGambar, (l) => alat.onProgres(n, total, l));
      pertama ??= { blob: hasil.blob, dimensi: hasil.dimensi };
      if (!zip) {
        return { blob: hasil.blob, nama: namaHalaman(nama, 1, 1, opsi.format), jumlah: 1, pratinjau: hasil.blob, dimensi: hasil.dimensi, dpiTurun };
      }
      // ArrayBuffer agar jalan sama di browser dan Node (tes).
      zip.file(namaHalaman(nama, n, total, opsi.format), await hasil.blob.arrayBuffer());
    } finally {
      bitmap.close();
    }
  }

  if (!zip || !pertama) throw new Error('PDF tidak punya halaman');
  // Mode simpan: JPG/PNG sudah terkompres, kompresi ZIP hanya memakan waktu.
  // Langsung ke Blob: tanpa salinan Uint8Array perantara (ZIP besar memakan memori 2×, bukan 3×).
  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/zip', compression: 'STORE' });
  return {
    blob,
    nama: namaPdf(nama, 'zip', opsi.targetKb),
    jumlah: total,
    pratinjau: pertama.blob,
    dimensi: pertama.dimensi,
    dpiTurun,
  };
}

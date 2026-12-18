import type { WarnaKompres } from './pdf';
import { formatBytes } from './formatBytes';

/** teks: hanya gambar di dalam PDF yang dikompres ulang; raster: setiap halaman jadi JPEG. */
export type ModeKompres = 'teks' | 'raster';

/** DPI yang dicoba berurutan pada mode raster; 72 = batas bawah keterbacaan. */
export const TANGGA_DPI = [150, 120, 100, 85, 72] as const;
export const DPI_MIN = 72;
/** Tangga DPI mode Dokumen hitam-putih: 1 bit tanpa abu-abu butuh piksel lebih banyak agar huruf tidak pecah. */
export const TANGGA_DPI_DOKUMEN = [200, 150, 120, 100] as const;
/** Kualitas JPEG terendah mode raster di atas DPI_MIN: lebih baik DPI turun daripada blok JPEG. */
export const KUALITAS_MIN_RASTER = 0.4;
/** Kualitas JPEG terendah di DPI_MIN; di bawahnya teks formulir sudah tidak terbaca. */
export const KUALITAS_MIN_RASTER_AKHIR = 0.25;

/**
 * Perkiraan byte struktur PDF di luar JPEG: dasar (header, katalog, xref) + per halaman (objek halaman,
 * XObject, content stream). Dikalibrasi dari rakitPdf: 1 hal ≈ 804 B, 10 hal ≈ 382 B/hal, 50 hal ≈ 349 B/hal.
 */
export const OVERHEAD_PDF_DASAR = 500;
export const OVERHEAD_PDF_PER_HALAMAN = 400;

/** Anggaran byte JPEG per halaman agar total PDF di bawah target. */
export function anggaranHalaman(targetByte: number, jumlahHalaman: number, overheadByte: number): number {
  return Math.max(0, Math.floor((targetByte - overheadByte) / Math.max(1, jumlahHalaman)));
}

/** Saran berikutnya: Dokumen hitam-putih (paling kecil), atau menaikkan target bila itu sudah dipakai. */
export function pesanTakTerbaca(targetByte: number, warna: WarnaKompres = 'warna'): string {
  const saran = warna === 'dokumen' ? 'naikkan target' : 'pakai Dokumen hitam-putih';
  return `Tidak bisa di bawah ${formatBytes(targetByte)} tanpa jadi tidak terbaca. Coba kurangi jumlah halaman atau ${saran}.`;
}

export function pesanTeksDiAtas(ukuran: number, targetByte: number): string {
  return `Hasil ${formatBytes(ukuran)}, masih di atas ${formatBytes(targetByte)}. Tulisan tetap tajam dan bisa disalin.`;
}

import type { ModeKompres } from './kompresPdf';
import { BATAS_SISI, type Dimensi } from './dimensi';

export const DPI_PILIHAN = [72, 96, 150, 200, 300] as const;
export type Dpi = (typeof DPI_PILIHAN)[number];
export const DPI_AWAL: Dpi = 150;
export const BATAS_HALAMAN = 200;
/** Batas piksel kanvas per halaman agar memori aman (DPI diturunkan bila terlewati). 32 MP ≈ 128 MB RGBA. */
export const BATAS_PIKSEL_HALAMAN = 32_000_000;

export type SkalaHalaman = { skala: number; dpiNyata: number; dimensi: Dimensi };

const ukur = (pt: Dimensi, skala: number): Dimensi => ({
  lebar: Math.max(1, Math.round(pt.lebar * skala)),
  tinggi: Math.max(1, Math.round(pt.tinggi * skala)),
});

/** Ukuran render halaman (pt, 1/72 inci) pada DPI tertentu, diturunkan bila melewati batas memori. */
export function skalaHalaman(ukuranPt: Dimensi, dpi: number): SkalaHalaman {
  const awal = ukur(ukuranPt, dpi / 72);
  const terlalu = Math.max(awal.lebar, awal.tinggi) > BATAS_SISI || awal.lebar * awal.tinggi > BATAS_PIKSEL_HALAMAN;
  if (!terlalu) return { skala: dpi / 72, dpiNyata: dpi, dimensi: awal };
  const skalaMaks = Math.min(
    BATAS_SISI / Math.max(ukuranPt.lebar, ukuranPt.tinggi),
    Math.sqrt(BATAS_PIKSEL_HALAMAN / (ukuranPt.lebar * ukuranPt.tinggi)),
  );
  // DPI bulat ke bawah; pembulatan piksel bisa menambah 1 px, jadi kurangi 1 DPI bila perlu.
  let dpiNyata = Math.max(1, Math.floor(skalaMaks * 72));
  let d = ukur(ukuranPt, dpiNyata / 72);
  while (dpiNyata > 1 && (Math.max(d.lebar, d.tinggi) > BATAS_SISI || d.lebar * d.tinggi > BATAS_PIKSEL_HALAMAN)) {
    dpiNyata--;
    d = ukur(ukuranPt, dpiNyata / 72);
  }
  return { skala: dpiNyata / 72, dpiNyata, dimensi: d };
}

export const PESAN_SANDI = 'PDF ini dikunci kata sandi. Buka kuncinya dulu, lalu coba lagi.';
export const PESAN_RUSAK = 'PDF rusak atau tidak bisa dibaca';
/**
 * PDF terenkripsi yang bisa dibuka tanpa sandi (hanya proteksi izin dari pembuatnya, misal e-statement).
 * pdf.js membacanya, tetapi isinya tidak bisa disusun ulang; menjadikannya gambar per halaman tetap bisa.
 */
export const PESAN_PROTEKSI_GAMBAR =
  'PDF ini diproteksi pembuatnya, jadi gambarnya tidak bisa diganti. Pakai cara kompres "Pasti di bawah target".';
export const PESAN_PROTEKSI_GABUNG =
  'PDF ini diproteksi pembuatnya sehingga tidak bisa digabung. Hapus dari daftar, atau kompres sendiri dulu dengan "Pasti di bawah target" lalu gabungkan hasilnya.';

/** Memetakan galat pdf.js ke pesan yang dimengerti pengguna. */
export function pesanGalatPdf(err: unknown): string {
  if (err instanceof Error && err.name === 'PasswordException') {
    return PESAN_SANDI;
  }
  return PESAN_RUSAK;
}

/** Opsi PDF → gambar. Target ukuran (KB) berlaku per halaman. */
/** format pdf = kompres PDF (hasil tetap PDF); jpg/png = setiap halaman jadi gambar. */
/** Warna halaman mode raster: dokumen = hitam-putih murni 1 bit (teks paling tajam, file paling kecil). */
export type WarnaKompres = 'warna' | 'abu' | 'dokumen';

export type OpsiPdf = {
  format: 'jpg' | 'png' | 'pdf';
  dpi: Dpi;
  kualitas: number;
  targetKb: number | null;
  modeKompres: ModeKompres;
  warna: WarnaKompres;
};

export function opsiPdfAwal(): OpsiPdf {
  return { format: 'jpg', dpi: DPI_AWAL, kualitas: 0.85, targetKb: null, modeKompres: 'teks', warna: 'warna' };
}

/** Info dokumen dari worker PDF. */
export type InfoPdfWorker = { halaman: number; ukuranPt: Dimensi; pratinjau: Blob };

import type { InfoFile } from './alur';
import { BATAS_HALAMAN, type InfoPdfWorker } from './pdf';
import type { Dimensi } from './dimensi';
import { ukuranDariHeader } from './headerGambar';
import { periksaFile } from './jenisFile';
import type { JenisPerangkat } from './perangkat';

export type HasilBaca = { ok: true; info: InfoFile } | { ok: false; pesan: string };

/** Cukup untuk header JPEG dengan EXIF/thumbnail besar sebelum segmen SOF. */
const BACA_HEADER = 1024 * 1024;

/**
 * Main thread tidak men-decode gambar: jenis dan dimensi dibaca dari header file.
 * Bila header tidak terbaca, dimensi diminta dari worker (string = pesan galat).
 * perangkat: dideteksi di lapisan UI (deteksiPerangkat(navigator)); default desktop.
 */
export async function bacaInfo(
  file: File,
  ambilDimensi: (f: Blob) => Promise<Dimensi | string>,
  ambilPdf: (f: Blob) => Promise<InfoPdfWorker | string> = async () => 'PDF tidak didukung',
  perangkat: JenisPerangkat = 'desktop',
): Promise<HasilBaca> {
  const awal = new Uint8Array(await file.slice(0, BACA_HEADER).arrayBuffer());
  const dariHeader = ukuranDariHeader(awal);
  const cek = periksaFile(file, awal, dariHeader, perangkat);
  if (!cek.ok) return cek;
  if (cek.jenis === 'pdf') {
    const pdf = await ambilPdf(file);
    if (typeof pdf === 'string') return { ok: false, pesan: pdf };
    if (pdf.halaman > BATAS_HALAMAN) return { ok: false, pesan: `PDF terlalu banyak halaman (maks ${BATAS_HALAMAN})` };
    const dimensi = { lebar: Math.max(1, Math.round(pdf.ukuranPt.lebar)), tinggi: Math.max(1, Math.round(pdf.ukuranPt.tinggi)) };
    return { ok: true, info: { file, nama: file.name, ukuran: file.size, jenis: 'pdf', dimensi, halaman: pdf.halaman, pratinjau: pdf.pratinjau } };
  }
  const dimensi = dariHeader ?? (await ambilDimensi(file));
  if (typeof dimensi === 'string') return { ok: false, pesan: dimensi };
  if (!dariHeader) {
    // Batas megapiksel juga berlaku untuk dimensi dari worker.
    const cekLagi = periksaFile(file, awal, dimensi, perangkat);
    if (!cekLagi.ok) return cekLagi;
  }
  return { ok: true, info: { file, nama: file.name, ukuran: file.size, jenis: cek.jenis, dimensi } };
}

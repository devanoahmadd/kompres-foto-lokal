import type { Dimensi } from './dimensi';

/** Satu file di daftar Gabung. halaman = 1 untuk gambar. pratinjau = halaman 1 PDF, atau thumbnail kecil foto dari worker; null bila gagal dibuat. */
export type ItemGabung = {
  id: number;
  nama: string;
  jenis: 'pdf' | 'jpg' | 'png';
  file: Blob;
  ukuran: number;
  halaman: number;
  dimensi: Dimensi;
  pratinjau: Blob | null;
};

export const BATAS_FILE_GABUNG = 20;
export const BATAS_HALAMAN_GABUNG = 200;
export const BATAS_UKURAN_GABUNG = 100 * 1024 * 1024;

/** Menukar item dengan tetangganya; di ujung atau id tak dikenal → daftar yang sama (referensi sama). */
export function pindahItem(daftar: readonly ItemGabung[], id: number, arah: -1 | 1): ItemGabung[] {
  const i = daftar.findIndex((x) => x.id === id);
  const j = i + arah;
  if (i < 0 || j < 0 || j >= daftar.length) return daftar as ItemGabung[];
  const baru = [...daftar];
  [baru[i], baru[j]] = [baru[j] as ItemGabung, baru[i] as ItemGabung];
  return baru;
}

export function hapusItem(daftar: readonly ItemGabung[], id: number): ItemGabung[] {
  return daftar.filter((x) => x.id !== id);
}

/** Pesan pelanggaran batas memori Gabung; null bila aman. */
export function periksaBatasGabung(daftar: readonly ItemGabung[]): string | null {
  if (daftar.length > BATAS_FILE_GABUNG) return `Maksimal ${BATAS_FILE_GABUNG} file`;
  if (daftar.reduce((n, x) => n + x.halaman, 0) > BATAS_HALAMAN_GABUNG) return `Total halaman melebihi ${BATAS_HALAMAN_GABUNG}`;
  if (daftar.reduce((n, x) => n + x.ukuran, 0) > BATAS_UKURAN_GABUNG) return 'Total ukuran melebihi 100 MB';
  return null;
}

/** Seret-lepas: memindahkan item ke indeks ke; posisi sama atau id tak dikenal → daftar yang sama. */
export function pindahKeIndeks(daftar: readonly ItemGabung[], id: number, ke: number): ItemGabung[] {
  const i = daftar.findIndex((x) => x.id === id);
  const tujuan = Math.max(0, Math.min(daftar.length - 1, ke));
  if (i < 0 || i === tujuan) return daftar as ItemGabung[];
  const baru = [...daftar];
  const [x] = baru.splice(i, 1);
  baru.splice(tujuan, 0, x as ItemGabung);
  return baru;
}

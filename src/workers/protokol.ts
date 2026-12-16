import type { OpsiGambar } from '../lib/alur';
import type { Dimensi } from '../lib/dimensi';
import type { Langkah } from '../lib/targetUkuran';

export type PermintaanGambar =
  | { type: 'info'; id: number; file: Blob }
  /** Thumbnail kartu Gabung: JPEG kecil setinggi `tinggi` px (lebar mengikuti rasio). */
  | { type: 'thumb'; id: number; file: Blob; tinggi: number }
  | { type: 'proses'; id: number; file: Blob; opsi: OpsiGambar; dimensiAsli: Dimensi };

export type ResponsGambar =
  | { type: 'info'; id: number; dimensi: Dimensi }
  | { type: 'thumb'; id: number; blob: Blob }
  | { type: 'progres'; id: number; langkah: Langkah }
  | { type: 'selesai'; id: number; blob: Blob; dimensi: Dimensi; kualitas: number | null; langkah: number; pratinjau?: Blob }
  | { type: 'galat'; id: number; pesan: string };

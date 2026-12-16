import type { TataGabung } from '../lib/tataHalaman';
import type { Dimensi } from '../lib/dimensi';
import type { OpsiPdf } from '../lib/pdf';
import type { JenisPerangkat } from '../lib/perangkat';
import type { Langkah } from '../lib/targetUkuran';

export type PermintaanPdf =
  | { type: 'info'; id: number; file: Blob }
  /** perangkat: untuk memeriksa ukuran halaman terhadap batas kanvas (default desktop). */
  | { type: 'proses'; id: number; file: Blob; nama: string; opsi: OpsiPdf; perangkat?: JenisPerangkat }
  /** Gabung beberapa file jadi satu PDF; opsi.targetKb !== null → hasil gabungan dikompres dengan opsi.modeKompres. */
  | { type: 'gabung'; id: number; sumber: { nama: string; jenis: 'pdf' | 'jpg' | 'png'; file: Blob }[]; opsi: OpsiPdf; tata: TataGabung };

export type ResponsPdf =
  | { type: 'info'; id: number; halaman: number; ukuranPt: Dimensi; pratinjau: Blob }
  | { type: 'progres'; id: number; halaman: number; total: number; langkah: Langkah | null; satuan?: 'file' | 'halaman' }
  | { type: 'selesai'; id: number; blob: Blob; nama: string; jumlah: number; pratinjau: Blob; dimensi: Dimensi; dpiTurun: boolean; tercapai: boolean; peringatan?: string[] }
  | { type: 'galat'; id: number; pesan: string };

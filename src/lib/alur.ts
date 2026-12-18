import type { Dimensi, OpsiResize } from './dimensi';
import type { FormatKeluar } from './namaHasil';
import { opsiPdfAwal, type OpsiPdf } from './pdf';
import type { Langkah } from './targetUkuran';

export type OpsiGambar = {
  format: FormatKeluar;
  kualitas: number;
  resize: OpsiResize;
  /** Target ukuran maksimum dalam KB (1 KB = 1024 byte); null = tidak dibatasi. */
  targetKb: number | null;
};

type InfoDasar = { file: Blob; nama: string; ukuran: number };
export type InfoGambar = InfoDasar & { jenis: 'jpg' | 'png'; dimensi: Dimensi };
/** dimensi = ukuran halaman 1 (pt, dibulatkan) untuk bingkai preview; pratinjau = halaman 1 dirender kecil. */
export type InfoPdf = InfoDasar & { jenis: 'pdf'; dimensi: Dimensi; halaman: number; pratinjau: Blob };
export type InfoFile = InfoGambar | InfoPdf;

export type Hasil = {
  blob: Blob;
  nama: string;
  ukuran: number;
  dimensi: Dimensi;
  format: FormatKeluar;
  /** Kualitas akhir; null untuk PNG. */
  kualitas: number | null;
  /** Jumlah langkah pencarian target ukuran; 0 bila target tidak aktif. */
  jumlahLangkah: number;
  /** Jumlah file di dalam hasil: 1, atau jumlah halaman bila ZIP. */
  jumlahFile: number;
  /** PDF: DPI diturunkan untuk halaman yang terlalu besar. */
  dpiTurun: boolean;
  /** Foto: otomatis diperkecil agar muat di kanvas perangkat (pengguna tidak memilih dimensi). */
  diperkecil?: boolean;
  /** Kompres PDF mode teks yang tidak mencapai target: pesan untuk pengguna. */
  peringatan?: string;
  /** Gambar untuk preview hasil bila blob bukan gambar (ZIP/PDF). */
  pratinjau?: Blob;
};

type Aktif = {
  info: InfoFile;
  opsi: OpsiGambar;
  opsiPdf: OpsiPdf;
  /** Id proses yang sedang ditunggu; -1 bila tidak ada. Respons dengan id lain diabaikan. */
  idProses: number;
  /** Target yang otomatis dilepas saat pindah ke PNG; dipulihkan bila kembali ke format lossy. */
  targetSebelumPng?: number;
};

export type StateAlur =
  | { tahap: 'kosong'; pesan?: string }
  | (Aktif & { tahap: 'dimuat' })
  | (Aktif & { tahap: 'memproses'; log: Langkah[]; halaman: { ke: number; total: number } | null })
  | (Aktif & { tahap: 'selesai'; hasil: Hasil })
  | (Aktif & { tahap: 'galat'; pesan: string });

export type AksiAlur =
  | { type: 'muat'; info: InfoFile }
  | { type: 'tolak'; pesan: string }
  | { type: 'ubahOpsi'; opsi: Partial<OpsiGambar> }
  | { type: 'ubahOpsiPdf'; opsi: Partial<OpsiPdf> }
  | { type: 'halaman'; id: number; ke: number; total: number; langkah?: Langkah }
  | { type: 'proses'; id: number }
  | { type: 'progres'; id: number; langkah: Langkah }
  | { type: 'selesai'; id: number; hasil: Hasil }
  | { type: 'galat'; id: number; pesan: string }
  | { type: 'reset' };

/** Target bawaan foto JPG (KB). */
const TARGET_BAWAAN_KB = 200;

/** ukuran: ukuran file asli (byte); JPG yang sudah ≤ target tidak diberi target (hasil bisa lebih besar dari asli). */
export function opsiAwal(jenis: 'jpg' | 'png' | 'pdf', ukuran?: number): OpsiGambar {
  if (jenis === 'pdf') return { format: 'jpg', kualitas: 0.85, resize: { mode: 'persen', persen: 100 }, targetKb: null };
  // Foto JPG: bawaan dibatasi 200 KB (kebutuhan paling umum: unggah formulir), kecuali file sudah sekecil itu.
  // PNG tidak punya kualitas, batas ukuran berarti dimensi diperkecil, jadi bawaannya ukuran asli.
  const batasi = jenis === 'jpg' && (ukuran === undefined || ukuran > TARGET_BAWAAN_KB * 1024);
  return { format: jenis, kualitas: 0.85, resize: { mode: 'persen', persen: 100 }, targetKb: batasi ? TARGET_BAWAAN_KB : null };
}

export function alurReducer(state: StateAlur, aksi: AksiAlur): StateAlur {
  switch (aksi.type) {
    case 'muat':
      return { tahap: 'dimuat', info: aksi.info, opsi: opsiAwal(aksi.info.jenis, aksi.info.ukuran), opsiPdf: opsiPdfAwal(), idProses: -1 };

    case 'tolak':
      return { tahap: 'kosong', pesan: aksi.pesan };

    case 'reset':
      return { tahap: 'kosong' };

    case 'ubahOpsi': {
      if (state.tahap === 'kosong' || state.tahap === 'memproses') return state;
      const opsi = { ...state.opsi, ...aksi.opsi };
      let targetSebelumPng = aksi.opsi.targetKb === undefined ? state.targetSebelumPng : undefined;
      const pilihTarget = aksi.opsi.targetKb !== undefined;
      if (!pilihTarget && opsi.format === 'png' && state.opsi.format !== 'png' && state.opsi.targetKb !== null) {
        // Pindah ke PNG = bawaan PNG (ukuran asli): target tidak boleh diam-diam memangkas dimensi.
        targetSebelumPng = state.opsi.targetKb;
        opsi.targetKb = null;
      } else if (!pilihTarget && opsi.format !== 'png' && state.opsi.format === 'png' && targetSebelumPng !== undefined) {
        // Hanya lewat PNG (misal panah JPG→PNG→WebP): target semula kembali.
        if (opsi.targetKb === null) opsi.targetKb = targetSebelumPng;
        targetSebelumPng = undefined;
      }
      return { ...state, opsi, targetSebelumPng };
    }

    case 'ubahOpsiPdf': {
      if (state.tahap === 'kosong' || state.tahap === 'memproses') return state;
      return { ...state, opsiPdf: { ...state.opsiPdf, ...aksi.opsi } };
    }

    case 'halaman': {
      if (state.tahap !== 'memproses' || aksi.id !== state.idProses) return state;
      // Langkah pencarian target berlaku per halaman: mulai dari nol saat halaman berganti.
      const log = state.halaman?.ke === aksi.ke ? state.log : [];
      return { ...state, halaman: { ke: aksi.ke, total: aksi.total }, log: aksi.langkah ? [...log, aksi.langkah] : log };
    }

    case 'proses': {
      if (state.tahap === 'kosong' || state.tahap === 'memproses') return state;
      return { tahap: 'memproses', info: state.info, opsi: state.opsi, opsiPdf: state.opsiPdf, idProses: aksi.id, log: [], halaman: null };
    }

    case 'progres': {
      if (state.tahap !== 'memproses' || aksi.id !== state.idProses) return state;
      return { ...state, log: [...state.log, aksi.langkah] };
    }

    case 'selesai': {
      if (state.tahap !== 'memproses' || aksi.id !== state.idProses) return state;
      return { tahap: 'selesai', info: state.info, opsi: state.opsi, opsiPdf: state.opsiPdf, idProses: -1, hasil: aksi.hasil };
    }

    case 'galat': {
      if (state.tahap !== 'memproses' || aksi.id !== state.idProses) return state;
      return { tahap: 'galat', info: state.info, opsi: state.opsi, opsiPdf: state.opsiPdf, idProses: -1, pesan: aksi.pesan };
    }
  }
}

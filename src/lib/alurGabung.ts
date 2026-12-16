import type { Hasil } from './alur';
import { formatBytes } from './formatBytes';
import { hapusItem, periksaBatasGabung, pindahItem, pindahKeIndeks, type ItemGabung } from './gabung';
import { opsiPdfAwal, type OpsiPdf } from './pdf';
import { tataGabungAwal, type TataGabung } from './tataHalaman';

type Aktif = {
  item: ItemGabung[];
  opsi: OpsiPdf;
  /** Ukuran/arah halaman, tepi foto, bookmark hasil gabungan. */
  tata: TataGabung;
  /** Pesan penolakan terakhir (file tidak terbaca, batas terlampaui); null bila tidak ada. */
  pesan: string | null;
  idProses: number;
};

/** file: tahap menggabungkan; halaman: tahap kompres hasil (ke = 0 = baru mulai). */
export type ProgresGabung = { ke: number; total: number; satuan: 'file' | 'halaman' };

export type StateGabung =
  | { tahap: 'kosong' }
  | (Aktif & { tahap: 'daftar' })
  | (Aktif & { tahap: 'memproses'; halaman: ProgresGabung | null })
  | (Aktif & { tahap: 'selesai'; hasil: Hasil })
  | (Aktif & { tahap: 'galat'; galat: string });

export type AksiGabung =
  | { type: 'tambah'; item: ItemGabung[]; pesan?: string }
  | { type: 'tolak'; pesan: string }
  | { type: 'pindah'; id: number; arah: -1 | 1 }
  | { type: 'pindahKe'; id: number; ke: number }
  | { type: 'hapus'; id: number }
  | { type: 'ubahOpsi'; opsi: Partial<OpsiPdf> }
  | { type: 'ubahTata'; tata: Partial<TataGabung> }
  | { type: 'proses'; id: number }
  | ({ type: 'halaman'; id: number } & ProgresGabung)
  | { type: 'selesai'; id: number; hasil: Hasil }
  | { type: 'galat'; id: number; pesan: string }
  | { type: 'reset' };

/** Gabung selalu menghasilkan PDF; "Batasi ukuran" mati sampai pengguna menyalakannya. */
export function opsiGabungAwal(): OpsiPdf {
  return { ...opsiPdfAwal(), format: 'pdf', targetKb: null };
}

const dasar = (s: StateGabung): Aktif =>
  s.tahap === 'kosong'
    ? { item: [], opsi: opsiGabungAwal(), tata: tataGabungAwal(), pesan: null, idProses: -1 }
    : { item: s.item, opsi: s.opsi, tata: s.tata, pesan: s.pesan, idProses: s.idProses };

/** Daftar berubah: hasil lama tidak lagi cocok, kembali ke tahap daftar. */
function ubahDaftar(s: StateGabung, item: ItemGabung[], pesan: string | null = null): StateGabung {
  if (item.length === 0) return { tahap: 'kosong' };
  return { ...dasar(s), tahap: 'daftar', item, pesan, idProses: -1 };
}

export function alurGabungReducer(s: StateGabung, a: AksiGabung): StateGabung {
  const terkunci = s.tahap === 'memproses';
  switch (a.type) {
    case 'reset':
      return { tahap: 'kosong' };
    case 'tambah': {
      if (terkunci) return s;
      const baru = [...dasar(s).item, ...a.item];
      const langgar = periksaBatasGabung(baru);
      if (langgar) return s.tahap === 'kosong' ? s : { ...s, pesan: langgar };
      return ubahDaftar(s, baru, a.pesan ?? null);
    }
    case 'tolak':
      return s.tahap === 'kosong' || terkunci ? s : { ...s, pesan: a.pesan };
    case 'pindah':
    case 'pindahKe':
    case 'hapus': {
      if (s.tahap === 'kosong' || terkunci) return s;
      const item =
        a.type === 'pindah' ? pindahItem(s.item, a.id, a.arah) : a.type === 'pindahKe' ? pindahKeIndeks(s.item, a.id, a.ke) : hapusItem(s.item, a.id);
      return item === s.item ? s : ubahDaftar(s, item);
    }
    case 'ubahOpsi':
      if (s.tahap === 'kosong' || terkunci) return s;
      return { ...s, opsi: { ...s.opsi, ...a.opsi } };
    case 'ubahTata':
      if (s.tahap === 'kosong' || terkunci) return s;
      return { ...s, tata: { ...s.tata, ...a.tata } };
    case 'proses':
      if (s.tahap === 'kosong' || terkunci || s.item.length < 2) return s;
      return { ...dasar(s), tahap: 'memproses', pesan: null, idProses: a.id, halaman: null };
    case 'halaman':
      if (s.tahap !== 'memproses' || a.id !== s.idProses) return s;
      return { ...s, halaman: { ke: a.ke, total: a.total, satuan: a.satuan } };
    case 'selesai':
      if (s.tahap !== 'memproses' || a.id !== s.idProses) return s;
      return { ...dasar(s), tahap: 'selesai', idProses: -1, hasil: a.hasil };
    case 'galat':
      if (s.tahap !== 'memproses' || a.id !== s.idProses) return s;
      return { ...dasar(s), tahap: 'galat', idProses: -1, galat: a.pesan };
  }
}

export const totalHalaman = (item: readonly ItemGabung[]) => item.reduce((n, x) => n + x.halaman, 0);

/** Teks baris status (aria-live) mode Gabung. */
export function teksStatusGabung(s: StateGabung): string {
  switch (s.tahap) {
    case 'kosong':
      return '';
    case 'daftar':
      if (s.pesan) return s.pesan;
      if (s.item.length < 2) return 'Tambahkan minimal 2 file';
      return `${s.item.length} file siap digabung (${totalHalaman(s.item)} halaman). Atur urutan lalu tekan Proses.`;
    case 'memproses':
      if (!s.halaman) return 'Menggabungkan…';
      if (s.halaman.satuan === 'file') return `Menggabungkan file ${s.halaman.ke} dari ${s.halaman.total}…`;
      if (s.halaman.ke === 0) return 'Mengompres hasil gabungan…';
      return `Mengompres halaman ${s.halaman.ke} dari ${s.halaman.total}…`;
    case 'selesai': {
      const teks = `Selesai: ${s.item.length} file → ${s.hasil.nama} (${formatBytes(s.hasil.ukuran)})`;
      return s.hasil.peringatan ? `${teks}. ${s.hasil.peringatan}` : teks;
    }
    case 'galat':
      return s.galat;
  }
}

/** Peringatan hasil Gabung (formulir, target tak tercapai) jadi satu teks untuk DownloadBar; undefined bila tidak ada. */
export function gabungPeringatan(daftar: readonly string[]): string | undefined {
  return daftar.length === 0 ? undefined : daftar.join(' ');
}

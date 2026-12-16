import type { JenisPerangkat } from './perangkat';

export type CaraPasang = { tombol: boolean; langkah: readonly string[] };

const LANGKAH_IOS = [
  'Buka situs ini di **Safari**.',
  'Ketuk tombol **Bagikan** (kotak dengan panah ke atas).',
  'Pilih **Tambah ke Layar Utama**, lalu **Tambah**.',
] as const;

const LANGKAH_ANDROID = [
  'Buka menu **⋮** di Chrome.',
  'Pilih **Instal aplikasi** atau **Tambahkan ke layar utama**.',
] as const;

const LANGKAH_DESKTOP = ['Klik ikon **pasang** di ujung kanan bilah alamat Chrome atau Edge.'] as const;

const LANGKAH_PROMPT = ['Tekan **Pasang aplikasi**. Setelah terpasang, aplikasi bisa dibuka tanpa internet.'] as const;

/** Petunjuk memasang aplikasi; null bila sudah terpasang (bagian disembunyikan). */
export function caraPasang(p: { perangkat: JenisPerangkat; bisaPrompt: boolean; terpasang: boolean }): CaraPasang | null {
  if (p.terpasang) return null;
  if (p.bisaPrompt) return { tombol: true, langkah: LANGKAH_PROMPT };
  if (p.perangkat === 'ios') return { tombol: false, langkah: LANGKAH_IOS };
  if (p.perangkat === 'android') return { tombol: false, langkah: LANGKAH_ANDROID };
  return { tombol: false, langkah: LANGKAH_DESKTOP };
}

/** Sudah berjalan sebagai aplikasi terpasang: mode standalone (Android/desktop) atau navigator.standalone (iOS). */
export function sedangTerpasang(env: { standaloneMedia: boolean; navigatorStandalone?: boolean }): boolean {
  return env.standaloneMedia || env.navigatorStandalone === true;
}

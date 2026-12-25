/**
 * Apakah aplikasi sudah tersimpan untuk dipakai offline. Service worker baru aktif setelah
 * seluruh precache tersimpan, jadi `ready` adalah tanda yang jujur. Tanpa jaringan dan penyimpanan.
 */
export type StatusOffline = 'menyiapkan' | 'siap' | 'tak-tersedia';

const TEKS: Record<StatusOffline, string> = {
  menyiapkan: 'Menyiapkan offline…',
  siap: 'Siap dipakai offline',
  'tak-tersedia': 'Offline tidak tersedia di browser ini',
};

export const teksStatusOffline = (s: StatusOffline) => TEKS[s];

/** Melaporkan perubahan status dari `navigator.serviceWorker`. Mengembalikan fungsi penghenti. */
export function pantauOffline(sw: { ready: Promise<unknown> } | undefined, lapor: (s: StatusOffline) => void): () => void {
  if (!sw) {
    lapor('tak-tersedia');
    return () => {};
  }
  let aktif = true;
  void sw.ready.then(() => {
    if (aktif) lapor('siap');
  });
  return () => {
    aktif = false;
  };
}

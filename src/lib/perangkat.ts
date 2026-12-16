import { hitungDimensi, type Dimensi, type OpsiResize } from './dimensi';

export type JenisPerangkat = 'ios' | 'android' | 'desktop';

/** Batas piksel foto masuk per perangkat (nilai awal; disetel setelah uji di HP sungguhan). */
export const BATAS_MEGAPIKSEL_MASUK: Record<JenisPerangkat, number> = {
  desktop: 200_000_000,
  android: 64_000_000,
  ios: 50_000_000,
};

/** Luas kanvas maksimum per perangkat; iOS Safari menolak kanvas di atas 16.777.216 piksel (4096×4096). */
export const BATAS_PIKSEL_KANVAS: Record<JenisPerangkat, number> = {
  desktop: Infinity,
  android: 64_000_000,
  ios: 16_777_216,
};

export const PESAN_HASIL_TERLALU_BESAR = 'Ukuran hasil terlalu besar untuk perangkat ini. Kecilkan ukuran hasil.';
/** Pesan worker bila decode/kanvas gagal (biasanya kehabisan memori atau melewati batas kanvas). */
export const PESAN_TERLALU_BESAR = 'Foto terlalu besar untuk perangkat ini.';
/** Keterangan di status bila foto otomatis diperkecil agar muat di kanvas perangkat. */
export const PESAN_DIPERKECIL = 'Diperkecil agar bisa diproses di perangkat ini.';

/**
 * Menebak jenis perangkat dari navigator. iPadOS menyamar sebagai Mac,
 * tetapi Mac tidak punya layar sentuh: UA Mac + maxTouchPoints > 1 = iPad.
 */
export function deteksiPerangkat(nav: { userAgent: string; maxTouchPoints: number; platform?: string }): JenisPerangkat {
  const ua = nav.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios';
  if (/Macintosh|Mac OS X/.test(ua) && nav.maxTouchPoints > 1) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  // Chrome tablet Android dengan "situs desktop" memakai UA Linux x86_64 tanpa kata Android.
  if (/Linux/.test(ua) && !/CrOS/.test(ua) && nav.maxTouchPoints > 1) return 'android';
  return 'desktop';
}

export type HasilPeriksaDimensi = { ok: true } | { ok: false; pesan: string };

/** Memastikan dimensi hasil muat di kanvas perangkat. */
export function periksaDimensiHasil(d: Dimensi, perangkat: JenisPerangkat): HasilPeriksaDimensi {
  if (d.lebar * d.tinggi > BATAS_PIKSEL_KANVAS[perangkat]) return { ok: false, pesan: PESAN_HASIL_TERLALU_BESAR };
  return { ok: true };
}

/**
 * Dimensi terbesar dengan rasio yang sama yang muat di kanvas perangkat; null bila d sudah muat.
 * Dibulatkan ke bawah agar luasnya tidak pernah melebihi batas.
 */
export function dimensiMuatKanvas(d: Dimensi, perangkat: JenisPerangkat): Dimensi | null {
  const batas = BATAS_PIKSEL_KANVAS[perangkat];
  if (d.lebar * d.tinggi <= batas) return null;
  const f = Math.sqrt(batas / (d.lebar * d.tinggi));
  let lebar = Math.max(1, Math.floor(d.lebar * f));
  let tinggi = Math.max(1, Math.floor(d.tinggi * f));
  // Jaring pengaman pembulatan floating point: kurangi sisi terpanjang sampai muat.
  while (lebar * tinggi > batas) {
    if (lebar >= tinggi) lebar--;
    else tinggi--;
  }
  return { lebar, tinggi };
}

/** Pengguna tidak memilih dimensi sendiri: 100% atau px tanpa angka. */
function ukuranAsli(opsi: OpsiResize): boolean {
  return opsi.mode === 'persen' ? opsi.persen >= 100 : opsi.lebar === null && opsi.tinggi === null;
}

export type HasilSesuaikan =
  | { ok: true; resize: OpsiResize; diperkecil: boolean }
  | { ok: false; pesan: string };

/**
 * Opsi resize yang dikirim ke worker gambar.
 * - Ukuran asli tetapi hasil tidak muat di kanvas perangkat → diperkecil proporsional secukupnya (diperkecil: true).
 * - Dimensi pilihan pengguna yang tidak muat → pesan, tidak diperkecil diam-diam.
 * Desktop tidak pernah berubah (batas kanvas tak terhingga).
 */
export function sesuaikanResize(asli: Dimensi, opsi: OpsiResize, perangkat: JenisPerangkat): HasilSesuaikan {
  const hasil = hitungDimensi(asli, opsi);
  if (ukuranAsli(opsi)) {
    const muat = dimensiMuatKanvas(hasil, perangkat);
    if (muat) return { ok: true, resize: { mode: 'px', lebar: muat.lebar, tinggi: muat.tinggi, kunciRasio: false }, diperkecil: true };
    return { ok: true, resize: opsi, diperkecil: false };
  }
  const cek = periksaDimensiHasil(hasil, perangkat);
  if (!cek.ok) return cek;
  return { ok: true, resize: opsi, diperkecil: false };
}

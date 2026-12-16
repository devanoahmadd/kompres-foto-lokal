import type { Dimensi } from './dimensi';
import { BATAS_MEGAPIKSEL_MASUK, type JenisPerangkat } from './perangkat';

export { periksaDimensiHasil, type HasilPeriksaDimensi } from './perangkat';

export type JenisMasuk = 'jpg' | 'png' | 'pdf';

export const BATAS_UKURAN = 50 * 1024 * 1024;
/** Batas piksel foto masuk di desktop (keputusan user: cukup untuk foto ponsel 200 MP). */
export const BATAS_MEGAPIKSEL = BATAS_MEGAPIKSEL_MASUK.desktop;

const TANDA: ReadonlyArray<[JenisMasuk, readonly number[]]> = [
  ['jpg', [0xff, 0xd8, 0xff]],
  ['png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ['pdf', [0x25, 0x50, 0x44, 0x46, 0x2d]], // "%PDF-"
];

/** Menentukan jenis file dari byte awalnya (magic bytes), bukan dari ekstensi. */
export function deteksiJenis(awal: Uint8Array): JenisMasuk | null {
  for (const [jenis, tanda] of TANDA) {
    if (awal.length >= tanda.length && tanda.every((b, i) => awal[i] === b)) return jenis;
  }
  return null;
}

export type HasilPeriksa = { ok: true; jenis: JenisMasuk } | { ok: false; pesan: string };

/** perangkat: batas megapiksel masuk mengikuti jenis perangkat (default desktop). */
export function periksaFile(
  file: { size: number },
  awal: Uint8Array,
  ukuranHeader: Dimensi | null = null,
  perangkat: JenisPerangkat = 'desktop',
): HasilPeriksa {
  if (file.size > BATAS_UKURAN) return { ok: false, pesan: 'File terlalu besar (maks 50 MB)' };
  const jenis = deteksiJenis(awal);
  if (jenis === null) return { ok: false, pesan: 'Hanya JPG, PNG, atau PDF' };
  const batas = BATAS_MEGAPIKSEL_MASUK[perangkat];
  if (ukuranHeader && ukuranHeader.lebar * ukuranHeader.tinggi > batas) {
    const mp = Math.round(batas / 1_000_000);
    const pesan = perangkat === 'desktop' ? `Foto terlalu besar (maks ${mp} MP)` : `Foto terlalu besar untuk perangkat ini (maks ${mp} MP)`;
    return { ok: false, pesan };
  }
  return { ok: true, jenis };
}

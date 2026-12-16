import type { Dimensi } from './dimensi';

const u16 = (b: Uint8Array, i: number) => ((b[i] ?? 0) << 8) | (b[i + 1] ?? 0);
const u32 = (b: Uint8Array, i: number) => u16(b, i) * 0x10000 + u16(b, i + 2);

function dariPng(b: Uint8Array): Dimensi | null {
  // Tanda PNG (8 byte) + panjang IHDR (4) + "IHDR" (4) → lebar di byte 16, tinggi di byte 20.
  if (b.length < 24 || b[12] !== 0x49 || b[13] !== 0x48 || b[14] !== 0x44 || b[15] !== 0x52) return null;
  // Chromium menerapkan orientasi dari chunk eXIf: dimensi IHDR saja bisa tertukar.
  // Bila ada eXIf sebelum data gambar, serahkan ke decode di worker (null).
  for (let i = 8; i + 8 <= b.length; ) {
    const nama = String.fromCharCode(b[i + 4] ?? 0, b[i + 5] ?? 0, b[i + 6] ?? 0, b[i + 7] ?? 0);
    if (nama === 'eXIf') return null;
    if (nama === 'IDAT') break;
    i += 12 + u32(b, i);
  }
  return { lebar: u32(b, 16), tinggi: u32(b, 20) };
}

/** Membaca tag Orientation (0x0112) dari isi APP1 Exif; null bila tidak ada. */
function orientasiExif(b: Uint8Array, awal: number, akhir: number): number | null {
  // "Exif\0\0"
  if (u32(b, awal) !== 0x45786966 || u16(b, awal + 4) !== 0) return null;
  const tiff = awal + 6;
  const le = b[tiff] === 0x49;
  const baca16 = (i: number) => (le ? (b[i] ?? 0) | ((b[i + 1] ?? 0) << 8) : u16(b, i));
  const baca32 = (i: number) => (le ? baca16(i) + baca16(i + 2) * 0x10000 : u32(b, i));
  const ifd = tiff + baca32(tiff + 4);
  if (ifd + 2 > akhir) return null;
  const jumlah = baca16(ifd);
  for (let n = 0; n < jumlah; n++) {
    const entri = ifd + 2 + n * 12;
    if (entri + 12 > akhir) return null;
    if (baca16(entri) === 0x0112) return baca16(entri + 8);
  }
  return null;
}

function dariJpeg(b: Uint8Array): Dimensi | null {
  let i = 2;
  let orientasi: number | null = null;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1] ?? 0;
    if (marker === 0xff) {
      i++; // byte pengisi
      continue;
    }
    const panjang = u16(b, i + 2);
    const isi = i + 4;
    const akhir = i + 2 + panjang;
    const sof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (sof) {
      if (isi + 5 > b.length) return null;
      const d = { lebar: u16(b, isi + 3), tinggi: u16(b, isi + 1) };
      // Orientasi 5–8 berarti foto diputar 90°: lebar dan tinggi tampilan tertukar.
      return orientasi !== null && orientasi >= 5 && orientasi <= 8 ? { lebar: d.tinggi, tinggi: d.lebar } : d;
    }
    if (marker === 0xe1 && orientasi === null && akhir <= b.length) orientasi = orientasiExif(b, isi, akhir);
    i = akhir;
  }
  return null;
}

/**
 * Membaca dimensi tampilan dari header PNG (IHDR) atau JPEG (SOF + orientasi EXIF) tanpa decode.
 * Mengembalikan null bila header tidak dikenali atau data terpotong.
 */
export function ukuranDariHeader(b: Uint8Array): Dimensi | null {
  if (b[0] === 0x89 && b[1] === 0x50) return dariPng(b);
  if (b[0] === 0xff && b[1] === 0xd8) return dariJpeg(b);
  return null;
}

/**
 * true bila gambar punya orientasi EXIF yang membuat piksel mentahnya berbeda dari tampilannya
 * (JPEG Orientation ≠ 1, atau PNG dengan chunk eXIf). Gambar seperti ini tidak boleh ditanam
 * mentah ke PDF: harus didekode (orientasi diterapkan) lalu dikodekan ulang.
 */
export function butuhRotasi(b: Uint8Array): boolean {
  if (b[0] === 0x89 && b[1] === 0x50) return b.length >= 24 && dariPng(b) === null;
  if (b[0] !== 0xff || b[1] !== 0xd8) return false;
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return false;
    const marker = b[i + 1] ?? 0;
    if (marker === 0xff) {
      i++;
      continue;
    }
    const akhir = i + 2 + u16(b, i + 2);
    if (marker === 0xda || (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc)) return false;
    if (marker === 0xe1 && akhir <= b.length) {
      const o = orientasiExif(b, i + 4, akhir);
      if (o !== null) return o !== 1;
    }
    i = akhir;
  }
  return false;
}

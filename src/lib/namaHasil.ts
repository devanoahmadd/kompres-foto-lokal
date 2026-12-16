import { hitungDimensi, type Dimensi, type OpsiResize } from './dimensi';

export type FormatKeluar = 'jpg' | 'png' | 'webp' | 'pdf';
export type EkstensiHasil = FormatKeluar | 'zip';

/** Akhiran buatan aplikasi ini; dibuang dulu supaya file yang diproses ulang tidak jadi "-kompres-kompres". */
const AKHIRAN_LAMA = /-(?:(?:kompres|gabung|gambar)(?:-\d+(?:kb|mb))?|konversi|\d+px)$/;
/** Karakter yang tidak boleh ada di nama file Windows (juga karakter kontrol). */
// eslint-disable-next-line no-control-regex
const TERLARANG = /[\\/:*?"<>|\u0000-\u001f]/g;

const dasarNama = (asli: string) => {
  const titik = asli.lastIndexOf('.');
  return titik > 0 ? asli.slice(0, titik) : titik === 0 ? '' : asli;
};

/** Nama asli tanpa ekstensi, tanpa akhiran lama, dengan karakter terlarang diganti tanda hubung. */
function bersihkan(asli: string, cadangan: string): string {
  let n = dasarNama(asli).replace(TERLARANG, '-');
  for (let lama = ''; lama !== n; ) {
    lama = n;
    n = n.replace(AKHIRAN_LAMA, '');
  }
  return n.trim() === '' ? cadangan : n;
}

/** Target ukuran di nama file: "100kb", "350kb", "1mb". */
export function labelTarget(kb: number): string {
  return kb >= 1024 && kb % 1024 === 0 ? `${kb / 1024}mb` : `${kb}kb`;
}

const denganTarget = (akhiran: string, targetKb: number | null) => (targetKb === null ? akhiran : `${akhiran}-${labelTarget(targetKb)}`);

/**
 * Nama hasil foto: dengan target → "-kompres-200kb"; tanpa target: format berubah → "-konversi",
 * ukuran piksel berubah → "-1200px", selain itu "-kompres". lebarBaru: lebar hasil bila dimensi berubah.
 */
export function namaGambar(asli: string, jenisAsli: 'jpg' | 'png', format: FormatKeluar, p: { targetKb: number | null; lebarBaru: number | null }): string {
  const dasar = bersihkan(asli, 'foto');
  let akhiran: string;
  if (p.targetKb !== null) akhiran = denganTarget('kompres', p.targetKb);
  else if (format !== jenisAsli) akhiran = 'konversi';
  else if (p.lebarBaru !== null) akhiran = `${p.lebarBaru}px`;
  else akhiran = 'kompres';
  return `${dasar}-${akhiran}.${format}`;
}

/**
 * lebarBaru untuk namaGambar dari resize pilihan pengguna (bukan dimensi hasil worker):
 * pengecilan otomatis agar muat di kanvas perangkat tidak mengubah akhiran nama. null bila ukuran tetap.
 */
export function lebarPilihan(asli: Dimensi, resizePengguna: OpsiResize): number | null {
  const d = hitungDimensi(asli, resizePengguna);
  return d.lebar !== asli.lebar || d.tinggi !== asli.tinggi ? d.lebar : null;
}

/** Nama hasil PDF satu file: "-kompres[-200kb].pdf", atau "-gambar[-200kb].zip" untuk banyak halaman. targetKb: hanya bila tercapai. */
export function namaPdf(asli: string, ext: 'pdf' | 'zip', targetKb: number | null): string {
  return `${bersihkan(asli, 'dokumen')}-${denganTarget(ext === 'pdf' ? 'kompres' : 'gambar', targetKb)}.${ext}`;
}

/** Nama hasil Gabung dari file pertama di daftar: "-gabung.pdf" atau "-gabung-kompres[-100kb].pdf". */
export function namaGabung(pertama: string, p: { dikompres: boolean; targetKb: number | null }): string {
  const akhiran = p.dikompres ? `gabung-${denganTarget('kompres', p.targetKb)}` : 'gabung';
  return `${bersihkan(pertama, 'dokumen')}-${akhiran}.pdf`;
}

/** Nama file per halaman PDF (nomor 1-based): "scan.pdf", 3 dari 10 → "scan-hal-03.jpg". */
export function namaHalaman(asli: string, nomor: number, total: number, ext: EkstensiHasil): string {
  return `${bersihkan(asli, 'dokumen')}-hal-${String(nomor).padStart(String(total).length, '0')}.${ext}`;
}

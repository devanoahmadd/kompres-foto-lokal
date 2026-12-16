import type { StateAlur } from './alur';
import { formatBytes } from './formatBytes';
import { formatKualitas } from './formatKualitas';
import { PESAN_DIPERKECIL } from './perangkat';

/**
 * PDF panjang: teks (aria-live) hanya berubah tiap 10 halaman agar pembaca layar tidak dibanjiri.
 * PDF ≤ 10 halaman tetap per halaman.
 */
function teksHalaman(ke: number, total: number): string {
  if (total <= 10) return `Memproses halaman ${ke} dari ${total}…`;
  const kelipatan = Math.floor(ke / 10) * 10;
  return kelipatan === 0 ? `Memproses ${total} halaman…` : `Memproses halaman ${kelipatan} dari ${total}…`;
}

/** Teks baris status (aria-live) untuk setiap tahap alur. */
export function teksStatus(s: StateAlur, catatan: string | null): string {
  switch (s.tahap) {
    case 'kosong':
      return s.pesan ?? '';
    case 'dimuat': {
      const halaman = s.info.jenis === 'pdf' ? ` (${s.info.halaman} halaman)` : '';
      return catatan ?? `${s.info.nama} dimuat${halaman}. Atur opsi lalu tekan Proses.`;
    }
    case 'memproses':
      return s.halaman ? teksHalaman(s.halaman.ke, s.halaman.total) : 'Memproses…';
    case 'selesai': {
      const { hasil } = s;
      if (s.info.jenis === 'pdf' && hasil.format === 'pdf') {
        const dasar = `Selesai: ${formatBytes(s.info.ukuran)} → ${formatBytes(hasil.ukuran)} (${hasil.nama})`;
        return hasil.peringatan ? `${dasar}. ${hasil.peringatan}` : dasar;
      }
      if (s.info.jenis === 'pdf') {
        const dasar = `Selesai: ${s.info.halaman} halaman → ${hasil.nama} (${formatBytes(hasil.ukuran)})`;
        return hasil.dpiTurun ? `${dasar}. DPI diturunkan untuk halaman yang terlalu besar.` : dasar;
      }
      const dasar = `Selesai: ${formatBytes(s.info.ukuran)} → ${formatBytes(hasil.ukuran)}`;
      const kualitas = hasil.kualitas === null ? '' : `kualitas ${formatKualitas(hasil.kualitas)}, `;
      const teks = hasil.jumlahLangkah === 0 ? dasar : `${dasar} (${kualitas}${hasil.jumlahLangkah} langkah)`;
      return hasil.diperkecil ? `${teks}. ${PESAN_DIPERKECIL}` : teks;
    }
    case 'galat':
      return s.pesan;
  }
}

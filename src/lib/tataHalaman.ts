import type { Dimensi } from './dimensi';

/** Ukuran halaman hasil Gabung. otomatis: PDF tetap, foto ikut PDF pertama (atau A4); asli: perilaku M6. */
export type UkuranHalaman = 'otomatis' | 'a4' | 'f4' | 'letter' | 'asli';
export type ArahHalaman = 'otomatis' | 'tegak' | 'mendatar';

export type TataGabung = { ukuran: UkuranHalaman; arah: ArahHalaman; tepiCm: 0 | 1; bookmark: boolean };

export function tataGabungAwal(): TataGabung {
  return { ukuran: 'otomatis', arah: 'otomatis', tepiCm: 0, bookmark: true };
}

/** Ukuran tegak dalam pt (1 pt = 1/72 inci). F4 = 215 × 330 mm, ukuran Folio yang umum di Indonesia. */
export const UKURAN_PT: Record<'a4' | 'f4' | 'letter', Dimensi> = {
  a4: { lebar: 595, tinggi: 842 },
  f4: { lebar: 609, tinggi: 935 },
  letter: { lebar: 612, tinggi: 792 },
};

export const PT_PER_CM = 28.35;
/** Batas sisi halaman menurut spesifikasi PDF (200 inci). */
export const SISI_MAKS_PT = 14400;

const mendatar = (d: Dimensi) => d.lebar > d.tinggi;

/** Ukuran dasar diputar sesuai arah: dipaksa, atau mengikuti isi (persegi dianggap tegak). */
function sesuaikanArah(dasar: Dimensi, arah: ArahHalaman, isi: Dimensi): Dimensi {
  const pendek = Math.min(dasar.lebar, dasar.tinggi);
  const panjang = Math.max(dasar.lebar, dasar.tinggi);
  const datar = arah === 'mendatar' || (arah === 'otomatis' && mendatar(isi));
  return datar ? { lebar: panjang, tinggi: pendek } : { lebar: pendek, tinggi: panjang };
}

function batasiSisi(d: Dimensi): Dimensi {
  const s = Math.min(1, SISI_MAKS_PT / Math.max(d.lebar, d.tinggi));
  return s === 1 ? d : { lebar: d.lebar * s, tinggi: d.tinggi * s };
}

/**
 * Ukuran halaman tujuan (pt) untuk satu halaman PDF atau foto, dari ukuran tampilnya.
 * null = biarkan ukuran asli (halaman PDF pada Otomatis/Ikuti asli).
 * acuanOtomatis = ukuran tampil halaman pertama PDF pertama di daftar; null bila tidak ada PDF.
 */
export function halamanTujuan(tampil: Dimensi, jenis: 'pdf' | 'foto', tata: TataGabung, acuanOtomatis: Dimensi | null): Dimensi | null {
  if (tata.ukuran === 'asli') return jenis === 'pdf' ? null : batasiSisi(tampil);
  if (tata.ukuran === 'otomatis') {
    if (jenis === 'pdf') return null;
    return sesuaikanArah(acuanOtomatis ?? UKURAN_PT.a4, tata.arah, tampil);
  }
  return sesuaikanArah(UKURAN_PT[tata.ukuran], tata.arah, tampil);
}

export type Penempatan = { x: number; y: number; lebar: number; tinggi: number; skala: number };

/**
 * Isi dimuat utuh (tidak terpotong) di tengah wadah, dengan tepi di keempat sisi.
 * skalaMaks 1: isi yang lebih kecil dari wadah tidak diperbesar (foto kecil tetap tajam).
 */
export function muatContain(isi: Dimensi, wadah: Dimensi, tepiPt: number, skalaMaks = Infinity): Penempatan {
  const skala = Math.min(skalaMaks, (wadah.lebar - 2 * tepiPt) / isi.lebar, (wadah.tinggi - 2 * tepiPt) / isi.tinggi);
  const lebar = isi.lebar * skala;
  const tinggi = isi.tinggi * skala;
  return { x: (wadah.lebar - lebar) / 2, y: (wadah.tinggi - tinggi) / 2, lebar, tinggi, skala };
}

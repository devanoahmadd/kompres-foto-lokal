import type { Dimensi } from '../lib/dimensi';
import { DPI_MIN, KUALITAS_MIN_RASTER, KUALITAS_MIN_RASTER_AKHIR, OVERHEAD_PDF_DASAR, OVERHEAD_PDF_PER_HALAMAN, TANGGA_DPI, TANGGA_DPI_DOKUMEN, anggaranHalaman, pesanTakTerbaca } from '../lib/kompresPdf';
import { BATAS_HALAMAN, skalaHalaman, type WarnaKompres } from '../lib/pdf';
import { GalatTarget, cariTargetUkuran, type Langkah } from '../lib/targetUkuran';
import type { BookmarkFile } from './bookmarkPdf';
import { rakitPdf, type HalamanRakit } from './bungkusPdf';
import type { DokumenPdf } from './prosesPdf';

export interface AlatRaster {
  /** Encode bitmap halaman ke JPEG pada dimensi d; abu = grayscale. */
  encodeHalaman(bitmap: ImageBitmap, d: Dimensi, kualitas: number, abu: boolean): Promise<Blob>;
  /** Hitam-putih 1 bit pada dimensi d: baris bit (lihat kemas1Bit) yang sudah di-deflate. */
  encodeDokumen(bitmap: ImageBitmap, d: Dimensi): Promise<{ data: Uint8Array; lebar: number; tinggi: number }>;
  onProgres(halaman: number, total: number, langkah: Langkah | null): void;
}

export type OpsiRaster = {
  /** Batas byte; null = tanpa target (DPI dan kualitas apa adanya). */
  targetByte: number | null;
  kualitas: number;
  warna: WarnaKompres;
  dpi: number;
  /** Bookmark hasil Gabung: dipasang ulang karena PDF dirakit dari nol. */
  bookmark?: readonly BookmarkFile[];
};

export type HasilRaster = { blob: Blob; dpiNyata: number; langkah: number };

/** DPI awal mode raster bertarget: tidak lebih dari 150; dokumen formulir jarang butuh lebih. */
const DPI_RASTER_MAKS = 150;
/** Bila total PDF masih lewat target, anggaran per halaman dikecilkan sebanyak ini, maks PENGETATAN_MAKS kali. */
const FAKTOR_PENGETATAN = 0.9;
const PENGETATAN_MAKS = 3;


/**
 * PDF → setiap halaman jadi JPEG → PDF baru dengan ukuran fisik halaman asli.
 * Dengan target: per DPI di tangga, setiap halaman (yang ringan dulu) dicari kualitasnya terhadap
 * sisa jatah; halaman yang tidak muat bahkan di kualitas minimum (0,4; di 72 DPI 0,25) memaksa DPI
 * berikutnya. Di bawah 72 DPI dokumen dianggap tidak terbaca → galat, bukan hasil buram.
 * Dokumen hitam-putih: setiap halaman jadi 1 bit, tangga DPI 200 → 100 (di bawahnya galat yang sama).
 */
export async function kompresRaster(dok: DokumenPdf, opsi: OpsiRaster, alat: AlatRaster): Promise<HasilRaster> {
  const total = dok.jumlahHalaman;
  if (total < 1) throw new Error('PDF tidak punya halaman');
  if (total > BATAS_HALAMAN) throw new Error(`PDF terlalu banyak halaman (maks ${BATAS_HALAMAN})`);
  const ukuranPt: Dimensi[] = [];
  for (let n = 1; n <= total; n++) ukuranPt.push(await dok.ukuranHalaman(n));

  let langkah = 0;
  const dokumen = opsi.warna === 'dokumen';
  const abu = opsi.warna === 'abu';
  const target = opsi.targetByte;

  /** Urutan pengerjaan halaman; dengan target diurutkan dari yang paling ringan (lihat urutkanRingan). */
  let urutan = Array.from({ length: total }, (_, i) => i + 1);

  /**
   * Render semua halaman pada dpi; null bila ada halaman yang tidak muat jatahnya.
   * anggaranTotal dibagi sambil jalan: setiap halaman mendapat sisa ÷ halaman tersisa, jadi jatah yang
   * tidak terpakai halaman ringan (teks) mengalir ke halaman berat (foto/scan) sesudahnya.
   */
  const susun = async (dpi: number, anggaranTotal: number | null) => {
    const halaman: HalamanRakit[] = new Array<HalamanRakit>(total);
    let dpiNyata = dpi;
    let sisa = anggaranTotal ?? 0;
    for (const [k, n] of urutan.entries()) {
      const anggaran = anggaranTotal === null ? null : Math.floor(sisa / (total - k));
      alat.onProgres(n, total, null);
      const pt = ukuranPt[n - 1] as Dimensi;
      const skala = skalaHalaman(pt, dpi);
      dpiNyata = Math.min(dpiNyata, skala.dpiNyata);
      const bitmap = await dok.render(n, skala);
      try {
        if (dokumen) {
          // 1 bit tidak punya kenop kualitas: muat jatah atau DPI berikutnya.
          const r = await alat.encodeDokumen(bitmap, skala.dimensi);
          langkah++;
          if (anggaran !== null && r.data.length > anggaran) return null;
          halaman[n - 1] = { satuBit: { data: r.data, lebarPx: r.lebar, tinggiPx: r.tinggi }, lebarPt: pt.lebar, tinggiPt: pt.tinggi };
          sisa -= r.data.length;
          continue;
        }
        let jpeg: Blob;
        if (anggaran === null) {
          jpeg = await alat.encodeHalaman(bitmap, skala.dimensi, opsi.kualitas, abu);
          langkah++;
        } else {
          try {
            const r = await cariTargetUkuran({
              dimensiAwal: skala.dimensi,
              lossy: true,
              target: anggaran,
              tetapDimensi: true,
              kualitasMin: dpi > DPI_MIN ? KUALITAS_MIN_RASTER : KUALITAS_MIN_RASTER_AKHIR,
              encode: (d, q) => alat.encodeHalaman(bitmap, d, q ?? opsi.kualitas, abu),
              onLangkah: (l) => {
                langkah++;
                alat.onProgres(n, total, l);
              },
            });
            jpeg = r.blob;
          } catch (err) {
            if (err instanceof GalatTarget) return null;
            throw err;
          }
        }
        halaman[n - 1] = { jpeg, lebarPt: pt.lebar, tinggiPt: pt.tinggi };
        sisa -= jpeg.size;
      } finally {
        bitmap.close();
      }
    }
    return { blob: await rakitPdf(halaman, opsi.bookmark), dpiNyata };
  };

  if (target === null) {
    const r = await susun(opsi.dpi, null);
    if (!r) throw new Error('PDF tidak punya halaman');
    return { ...r, langkah };
  }

  urutan = await urutkanRingan(dok, ukuranPt, opsi.warna, alat);
  // Dengan target, kontrol DPI tidak tampil di layar; DPI lama (mis. 72 dari "ubah ke JPG") tidak dipakai.
  const tangga: readonly number[] = dokumen ? TANGGA_DPI_DOKUMEN : [DPI_RASTER_MAKS, ...TANGGA_DPI.filter((d) => d < DPI_RASTER_MAKS)];
  for (const dpi of tangga) {
    let faktor = 1;
    for (let i = 0; i < PENGETATAN_MAKS; i++) {
      const anggaran = Math.floor(anggaranHalaman(target, total, OVERHEAD_PDF_DASAR + OVERHEAD_PDF_PER_HALAMAN * total) * total * faktor);
      if (anggaran <= 0) break;
      const r = await susun(dpi, anggaran);
      if (!r) break; // ada halaman yang tidak muat di DPI ini
      if (r.blob.size < target) return { ...r, langkah };
      // 1 bit tidak punya kenop kualitas: jatah lebih ketat di DPI yang sama memberi data yang sama persis.
      if (dokumen) break;
      faktor *= FAKTOR_PENGETATAN;
    }
  }
  throw new Error(pesanTakTerbaca(target, opsi.warna));
}

/** DPI dan kualitas sampel untuk menaksir berat relatif tiap halaman: murah, dan urutannya mirip di DPI mana pun. */
const DPI_SAMPEL = 36;
const KUALITAS_SAMPEL = 0.5;

/**
 * Nomor halaman diurutkan dari yang hasil JPEG-nya paling kecil. Halaman ringan dikerjakan dulu agar
 * sisa jatahnya bisa dipakai halaman berat; satu halaman saja tidak perlu sampel.
 */
async function urutkanRingan(dok: DokumenPdf, ukuranPt: Dimensi[], warna: WarnaKompres, alat: AlatRaster): Promise<number[]> {
  const nomor = Array.from({ length: ukuranPt.length }, (_, i) => i + 1);
  if (nomor.length < 2) return nomor;
  const berat = new Map<number, number>();
  for (const n of nomor) {
    const skala = skalaHalaman(ukuranPt[n - 1] as Dimensi, DPI_SAMPEL);
    const bitmap = await dok.render(n, skala);
    try {
      const ukuran =
        warna === 'dokumen'
          ? (await alat.encodeDokumen(bitmap, skala.dimensi)).data.length
          : (await alat.encodeHalaman(bitmap, skala.dimensi, KUALITAS_SAMPEL, warna === 'abu')).size;
      berat.set(n, ukuran);
    } finally {
      bitmap.close();
    }
  }
  return nomor.sort((a, b) => (berat.get(a) ?? 0) - (berat.get(b) ?? 0));
}

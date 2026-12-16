import type { PDFDocument, PDFPage } from 'pdf-lib';
import type { Dimensi } from '../lib/dimensi';
import { PESAN_PROTEKSI_GABUNG, PESAN_RUSAK } from '../lib/pdf';
import { PT_PER_CM, halamanTujuan, muatContain, type TataGabung } from '../lib/tataHalaman';
import { pasangBookmark, type BookmarkFile } from './bookmarkPdf';
import { PT_PER_PX } from './bungkusPdf';

type PdfLib = typeof import('pdf-lib');

export type SumberGabung = { nama: string; jenis: 'pdf' | 'jpg' | 'png'; bytes: Uint8Array };
/** bookmark: daftar yang dipasang (kosong bila dimatikan), untuk dipasang ulang bila hasil dirakit ulang (mode raster). */
export type HasilGabung = { blob: Blob; peringatan: string[]; bookmark: BookmarkFile[] };

export interface AlatGabung {
  /** Gambar yang orientasi EXIF-nya tidak bisa ditanam mentah dikodekan ulang; lainnya dikembalikan apa adanya. */
  normalkan(bytes: Uint8Array, jenis: 'jpg' | 'png'): Promise<{ bytes: Uint8Array; jenis: 'jpg' | 'png' }>;
  onProgres(ke: number, total: number): void;
}

type Kotak = { x: number; y: number; width: number; height: number };

const diputar = (p: PDFPage) => {
  const a = ((p.getRotation().angle % 360) + 360) % 360;
  return a === 90 || a === 270;
};

const normal = (k: Kotak): Kotak => ({
  x: Math.min(k.x, k.x + k.width),
  y: Math.min(k.y, k.y + k.height),
  width: Math.abs(k.width),
  height: Math.abs(k.height),
});

/** Area terlihat: CropBox yang dinormalkan (kotak terbalik diluruskan) dan dipotong ke MediaBox. */
function kotakTerlihat(p: PDFPage): Kotak {
  const c = normal(p.getCropBox());
  const m = normal(p.getMediaBox());
  const x0 = Math.max(c.x, m.x);
  const y0 = Math.max(c.y, m.y);
  const x1 = Math.min(c.x + c.width, m.x + m.width);
  const y1 = Math.min(c.y + c.height, m.y + m.height);
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } : m;
}

/** Ukuran halaman seperti terlihat di pembaca: area terlihat, lebar–tinggi ditukar bila /Rotate 90/270. */
function ukuranTampil(p: PDFPage): Dimensi {
  const k = kotakTerlihat(p);
  return diputar(p) ? { lebar: k.height, tinggi: k.width } : { lebar: k.width, tinggi: k.height };
}

/** Rect dan QuadPoints anotasi (tautan, catatan) ikut digeser dan diskalakan bersama isi halaman. */
function ubahAnotasi(lib: PdfLib, p: PDFPage, s: number, geser: { dx: number; dy: number }, asal: Kotak) {
  const annots = p.node.Annots();
  if (!annots) return;
  const ubahArray = (arr: unknown) => {
    if (!(arr instanceof lib.PDFArray)) return;
    for (let i = 0; i < arr.size(); i++) {
      const n = arr.lookup(i);
      if (!(n instanceof lib.PDFNumber)) continue;
      const pusat = i % 2 === 0 ? asal.x : asal.y;
      const d = i % 2 === 0 ? geser.dx : geser.dy;
      arr.set(i, lib.PDFNumber.of((n.asNumber() - pusat) * s + d));
    }
  };
  for (let i = 0; i < annots.size(); i++) {
    const a = annots.lookup(i);
    if (!(a instanceof lib.PDFDict)) continue;
    ubahArray(a.lookup(lib.PDFName.of('Rect')));
    ubahArray(a.lookup(lib.PDFName.of('QuadPoints')));
  }
}

/**
 * Halaman PDF diubah ke ukuran tujuan (ruang tampil): isi diskalakan seragam dan dipusatkan, tidak
 * pernah terpotong. Dihitung di ruang halaman sebelum rotasi, jadi /Rotate tetap dan tidak terputar dua kali.
 */
function ubahUkuranHalaman(lib: PdfLib, p: PDFPage, tujuanTampil: Dimensi) {
  const kotak = kotakTerlihat(p);
  const tujuan = diputar(p) ? { lebar: tujuanTampil.tinggi, tinggi: tujuanTampil.lebar } : tujuanTampil;
  const s = Math.min(tujuan.lebar / kotak.width, tujuan.tinggi / kotak.height);
  const dx = (tujuan.lebar - kotak.width * s) / 2;
  const dy = (tujuan.tinggi - kotak.height * s) / 2;
  // Urutan cm: titik digeser ke asal kotak terlihat, diskalakan, lalu dipusatkan.
  p.translateContent(-kotak.x, -kotak.y);
  // Isi di luar area terlihat di-clip: tanpa ini bagian yang sengaja dipotong muncul lagi di pita tepi.
  const ctx = p.doc.context;
  const awal = ctx.register(ctx.contentStream([lib.pushGraphicsState(), lib.rectangle(0, 0, kotak.width, kotak.height), lib.clip(), lib.endPath()]));
  const akhir = ctx.register(ctx.contentStream([lib.popGraphicsState()]));
  p.node.wrapContentStreams(awal, akhir);
  p.scaleContent(s, s);
  p.translateContent(dx, dy);
  ubahAnotasi(lib, p, s, { dx, dy }, kotak);
  for (const k of ['BleedBox', 'TrimBox', 'ArtBox']) p.node.delete(lib.PDFName.of(k));
  p.setMediaBox(0, 0, tujuan.lebar, tujuan.tinggi);
  p.setCropBox(0, 0, tujuan.lebar, tujuan.tinggi);
}


/** Isian formulir dicetak permanen ke halaman sebelum disalin; false bila gagal (mis. formulir XFA). */
function cetakIsian(lib: PdfLib, asal: PDFDocument): boolean {
  if (!asal.catalog.has(lib.PDFName.of('AcroForm'))) return true;
  let berhasil = true;
  try {
    const form = asal.getForm();
    const field = form.getFields();
    if (field.length === 0) return true;
    // NeedAppearances: tampilan tersimpan mungkin basi, jadi dibuat ulang dari nilai field.
    if (form.acroForm.dict.lookup(lib.PDFName.of('NeedAppearances'))?.toString() === 'true') for (const f of field) form.markFieldAsDirty(f.ref);
    try {
      form.flatten();
    } catch {
      // Mis. isian tanpa tampilan berhuruf di luar WinAnsi: cetak sebanyak mungkin dengan tampilan yang ada.
      berhasil = false;
      try {
        form.flatten({ updateFieldAppearances: false });
      } catch {
        // Sebagian field mungkin sudah dicetak; sisanya tetap jadi widget.
      }
    }
  } catch {
    berhasil = false;
  } finally {
    buangAnotasiRusak(lib, asal, berhasil);
  }
  return berhasil;
}

/**
 * flatten pdf-lib 1.17 menghapus objek widget tetapi meninggalkan referensinya di /Annots (menunjuk objek
 * yang sudah tidak ada); referensi itu selalu dibuang. Bila flatten berhasil, widget sisa juga dibuang;
 * bila gagal, widget yang belum tercetak dibiarkan supaya tampilannya tetap terlihat.
 */
function buangAnotasiRusak(lib: PdfLib, asal: PDFDocument, buangWidget: boolean) {
  for (const p of asal.getPages()) {
    const annots = p.node.Annots();
    if (!annots) continue;
    for (let i = annots.size() - 1; i >= 0; i--) {
      const a = annots.lookup(i);
      const rusak = !(a instanceof lib.PDFDict) || (buangWidget && a.lookup(lib.PDFName.of('Subtype'))?.toString() === '/Widget');
      if (rusak) annots.remove(i);
    }
  }
}

async function muatSumber(lib: PdfLib, s: SumberGabung): Promise<PDFDocument> {
  let asal: PDFDocument;
  try {
    asal = await lib.PDFDocument.load(s.bytes, { updateMetadata: false, ignoreEncryption: true });
    if (!asal.isEncrypted) asal.getPageIndices();
  } catch (err) {
    throw new Error(`${s.nama}: ${PESAN_RUSAK}`, { cause: err });
  }
  if (asal.isEncrypted) throw new Error(`${s.nama}: ${PESAN_PROTEKSI_GABUNG}`);
  if (asal.getPageCount() === 0) throw new Error(`${s.nama}: PDF tidak punya halaman`);
  return asal;
}

/**
 * Menggabungkan PDF dan gambar sesuai urutan menjadi satu PDF dengan tata halaman pilihan
 * (ukuran, arah, tepi foto) dan bookmark per file. Halaman PDF tetap berupa teks/vektor, isian formulirnya
 * dicetak permanen; setiap gambar jadi satu halaman. peringatan: formulir yang isiannya mungkin hilang.
 * Galat menyebut nama file yang bermasalah.
 */
export async function gabungPdf(sumber: readonly SumberGabung[], tata: TataGabung, alat: AlatGabung): Promise<HasilGabung> {
  const lib = await import('pdf-lib');
  const hasil = await lib.PDFDocument.create({ updateMetadata: false });
  const peringatan: string[] = [];
  const daftarBookmark: BookmarkFile[] = [];

  // Acuan "Otomatis": halaman pertama PDF pertama, juga untuk foto yang letaknya sebelum PDF itu.
  const muat = new Map<number, PDFDocument>();
  let acuan: Dimensi | null = null;
  const iPdf = sumber.findIndex((s) => s.jenis === 'pdf');
  const pertama = sumber[iPdf];
  if (tata.ukuran === 'otomatis' && pertama) {
    const asal = await muatSumber(lib, pertama);
    muat.set(iPdf, asal);
    acuan = ukuranTampil(asal.getPage(0));
  }
  const tepi = tata.ukuran === 'asli' ? 0 : tata.tepiCm * PT_PER_CM;

  for (const [i, s] of sumber.entries()) {
    alat.onProgres(i + 1, sumber.length);
    daftarBookmark.push({ judul: s.nama.replace(/\.[^.]+$/, '').trim() || s.nama.trim() || `File ${i + 1}`, indeks: hasil.getPageCount() });
    if (s.jenis === 'pdf') {
      const asal = muat.get(i) ?? (await muatSumber(lib, s));
      muat.delete(i);
      if (!cetakIsian(lib, asal)) peringatan.push(`Isian formulir di ${s.nama} mungkin tidak terbawa.`);
      try {
        for (const hal of await hasil.copyPages(asal, asal.getPageIndices())) {
          const p = hasil.addPage(hal);
          const tujuan = halamanTujuan(ukuranTampil(p), 'pdf', tata, acuan);
          if (tujuan) ubahUkuranHalaman(lib, p, tujuan);
        }
      } catch (err) {
        throw new Error(`${s.nama}: ${PESAN_RUSAK}`, { cause: err });
      }
      continue;
    }
    let gambar;
    try {
      const n = await alat.normalkan(s.bytes, s.jenis);
      gambar = n.jenis === 'jpg' ? await hasil.embedJpg(n.bytes) : await hasil.embedPng(n.bytes);
    } catch (err) {
      throw new Error(`${s.nama}: File rusak atau tidak bisa dibaca`, { cause: err });
    }
    const tampil = { lebar: gambar.width * PT_PER_PX, tinggi: gambar.height * PT_PER_PX };
    const halaman = halamanTujuan(tampil, 'foto', tata, acuan) ?? tampil;
    // Foto hanya diperkecil, tidak pernah diperbesar melebihi 0,75 pt/px: screenshot kecil tidak pecah.
    const pos = muatContain(tampil, halaman, tepi, 1);
    hasil.addPage([halaman.lebar, halaman.tinggi]).drawImage(gambar, { x: pos.x, y: pos.y, width: pos.lebar, height: pos.tinggi });
  }

  const bookmark = tata.bookmark ? daftarBookmark : [];
  pasangBookmark(lib, hasil, bookmark);
  const bytes = await hasil.save({ useObjectStreams: true, updateFieldAppearances: false });
  return { blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), peringatan, bookmark };
}

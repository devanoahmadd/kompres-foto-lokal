import type { PDFDict, PDFDocument, PDFObject, PDFRawStream, PDFRef } from 'pdf-lib';
import { klasifikasiGambar, type InfoGambarPdf, type JenisGambarPdf } from '../lib/gambarPdf';
import { PESAN_PROTEKSI_GAMBAR, PESAN_RUSAK } from '../lib/pdf';
import { butuhRotasi } from '../lib/headerGambar';

type PdfLib = typeof import('pdf-lib');
type JenisDiganti = Exclude<JenisGambarPdf, 'lewati'>;

export interface AlatGambar {
  /** raw = isi stream apa adanya (JPEG utuh, atau data Flate yang masih terkompres). */
  decode(raw: Uint8Array, jenis: JenisDiganti, lebar: number, tinggi: number): Promise<ImageBitmap | ImageData>;
  encodeJpeg(sumber: ImageBitmap | ImageData, lebar: number, tinggi: number, kualitas: number): Promise<Uint8Array>;
  /** Gambar ke-ke dari total sedang dikompres ulang. */
  onProgres(ke: number, total: number): void;
}

export type OpsiTeks = { targetByte: number | null; kualitas: number };
export type HasilTeks = { blob: Blob; tercapai: boolean; diganti: number };

/** (kualitas, skala dimensi) dicoba berurutan sampai hasil di bawah target. */
const KOMBINASI: readonly (readonly [number, number])[] = [
  [0.8, 1],
  [0.6, 1],
  [0.45, 0.75],
  [0.3, 0.5],
];

/** Kunci yang ditulis ulang untuk stream JPEG baru; kunci lain (SMask, Interpolate, Intent, …) disalin. */
const KUNCI_DIGANTI = ['Filter', 'DecodeParms', 'Width', 'Height', 'ColorSpace', 'BitsPerComponent', 'Length'];

type Kandidat = { ref: PDFRef; stream: PDFRawStream; jenis: JenisDiganti; lebar: number; tinggi: number };

function namaDari(lib: PdfLib, o: PDFObject | undefined): string | null {
  return o instanceof lib.PDFName ? o.asString().slice(1) : null;
}

function angkaDari(lib: PdfLib, o: PDFObject | undefined): number {
  return o instanceof lib.PDFNumber ? o.asNumber() : 0;
}

function filterDari(lib: PdfLib, dict: PDFDict): string | null {
  const f = dict.lookup(lib.PDFName.of('Filter'));
  if (f instanceof lib.PDFArray) {
    if (f.size() === 0) return null;
    return f.size() === 1 ? namaDari(lib, f.lookup(0)) : 'berantai';
  }
  return namaDari(lib, f);
}

function ruangWarnaDari(lib: PdfLib, dict: PDFDict): string | null {
  const cs = dict.lookup(lib.PDFName.of('ColorSpace'));
  if (!(cs instanceof lib.PDFArray)) return namaDari(lib, cs);
  const jenis = namaDari(lib, cs.lookup(0));
  if (jenis !== 'ICCBased') return jenis;
  const profil = cs.lookup(1);
  const n = profil instanceof lib.PDFRawStream ? angkaDari(lib, profil.dict.lookup(lib.PDFName.of('N'))) : 0;
  return n === 3 ? 'DeviceRGB' : n === 1 ? 'DeviceGray' : null;
}

function prediktorDari(lib: PdfLib, dict: PDFDict): boolean {
  const p = dict.lookup(lib.PDFName.of('DecodeParms'));
  const daftar = p instanceof lib.PDFArray ? Array.from({ length: p.size() }, (_, i) => p.lookup(i)) : [p];
  return daftar.some((d) => d instanceof lib.PDFDict && angkaDari(lib, d.lookup(lib.PDFName.of('Predictor'))) > 1);
}

function cariKandidat(lib: PdfLib, pdf: PDFDocument): Kandidat[] {
  const gambar: [PDFRef, PDFRawStream][] = [];
  const mask = new Set<string>();
  for (const [ref, obj] of pdf.context.enumerateIndirectObjects()) {
    if (!(obj instanceof lib.PDFRawStream)) continue;
    if (namaDari(lib, obj.dict.lookup(lib.PDFName.of('Subtype'))) !== 'Image') continue;
    gambar.push([ref, obj]);
    for (const k of ['SMask', 'Mask']) {
      const m = obj.dict.get(lib.PDFName.of(k));
      if (m instanceof lib.PDFRef) mask.add(m.toString());
    }
  }
  const hasil: Kandidat[] = [];
  for (const [ref, stream] of gambar) {
    const d = stream.dict;
    const filter = filterDari(lib, d);
    const smask = d.lookup(lib.PDFName.of('SMask'));
    const info: InfoGambarPdf = {
      filter,
      colorSpace: ruangWarnaDari(lib, d),
      bpc: angkaDari(lib, d.lookup(lib.PDFName.of('BitsPerComponent'))),
      lebar: angkaDari(lib, d.lookup(lib.PDFName.of('Width'))),
      tinggi: angkaDari(lib, d.lookup(lib.PDFName.of('Height'))),
      ukuran: stream.contents.length,
      imageMask: d.lookup(lib.PDFName.of('ImageMask'))?.toString() === 'true',
      decode: d.has(lib.PDFName.of('Decode')),
      prediktor: prediktorDari(lib, d),
      dipakaiSebagaiMask: mask.has(ref.toString()),
      maskWarna: d.lookup(lib.PDFName.of('Mask')) instanceof lib.PDFArray,
      matte: smask instanceof lib.PDFRawStream && smask.dict.has(lib.PDFName.of('Matte')),
      orientasiExif: filter === 'DCTDecode' && butuhRotasi(stream.contents),
    };
    const jenis = klasifikasiGambar(info);
    if (jenis !== 'lewati' && info.lebar > 0 && info.tinggi > 0) {
      hasil.push({ ref, stream, jenis, lebar: info.lebar, tinggi: info.tinggi });
    }
  }
  return hasil;
}

async function muatPdf(lib: PdfLib, bytes: Uint8Array): Promise<PDFDocument> {
  let pdf: PDFDocument;
  let halaman: number;
  try {
    pdf = await lib.PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true });
    // pdf-lib memuat file rusak dengan longgar; katalog/halaman baru gagal saat disentuh.
    halaman = pdf.isEncrypted ? 1 : pdf.getPageCount();
  } catch (err) {
    throw new Error(PESAN_RUSAK, { cause: err });
  }
  // Sandi pembuka sudah ditolak saat file dibaca (pdf.js); yang sampai sini hanya proteksi izin.
  if (pdf.isEncrypted) throw new Error(PESAN_PROTEKSI_GAMBAR);
  if (halaman < 1) throw new Error('PDF tidak punya halaman');
  return pdf;
}

/** Mengganti gambar kandidat dengan JPEG baru bila lebih kecil; mengembalikan jumlah yang diganti. */
async function gantiGambar(lib: PdfLib, pdf: PDFDocument, kualitas: number, skala: number, alat: AlatGambar): Promise<number> {
  const kandidat = cariKandidat(lib, pdf);
  let diganti = 0;
  for (const [i, k] of kandidat.entries()) {
    alat.onProgres(i + 1, kandidat.length);
    const lebar = Math.max(1, Math.round(k.lebar * skala));
    const tinggi = Math.max(1, Math.round(k.tinggi * skala));
    let jpeg: Uint8Array;
    try {
      const sumber = await alat.decode(k.stream.contents, k.jenis, k.lebar, k.tinggi);
      try {
        jpeg = await alat.encodeJpeg(sumber, lebar, tinggi, kualitas);
      } finally {
        if ('close' in sumber) sumber.close();
      }
    } catch {
      // Gambar yang tidak bisa didekode browser dibiarkan apa adanya; sisa dokumen tetap dikompres.
      continue;
    }
    if (jpeg.length >= k.stream.contents.length) continue;
    const dict = k.stream.dict.clone(pdf.context);
    for (const kunci of KUNCI_DIGANTI) dict.delete(lib.PDFName.of(kunci));
    dict.set(lib.PDFName.of('Filter'), lib.PDFName.of('DCTDecode'));
    dict.set(lib.PDFName.of('Width'), lib.PDFNumber.of(lebar));
    dict.set(lib.PDFName.of('Height'), lib.PDFNumber.of(tinggi));
    // Kanvas selalu menulis JPEG 3 kanal (YCbCr), juga untuk sumber abu-abu.
    dict.set(lib.PDFName.of('ColorSpace'), lib.PDFName.of('DeviceRGB'));
    dict.set(lib.PDFName.of('BitsPerComponent'), lib.PDFNumber.of(8));
    pdf.context.assign(k.ref, lib.PDFRawStream.of(dict, jpeg));
    diganti++;
  }
  return diganti;
}

/**
 * Mode "Utamakan kualitas" (teks): hanya gambar di dalam PDF yang dikompres ulang; teks, font, dan
 * vektor tidak disentuh. Target tidak dijamin: bila tidak tercapai, hasil terkecil dikembalikan
 * dengan tercapai = false, dan UI yang bertanya ke pengguna.
 */
export async function kompresTeks(bytes: Uint8Array, opsi: OpsiTeks, alat: AlatGambar): Promise<HasilTeks> {
  const lib = await import('pdf-lib');
  const target = opsi.targetByte;
  const daftar = target === null ? [[opsi.kualitas, 1] as const] : KOMBINASI;
  let terbaik: { blob: Blob; diganti: number } | null = null;

  for (const [kualitas, skala] of daftar) {
    // Dimuat ulang setiap kombinasi: setiap percobaan mulai dari gambar asli, bukan hasil kompres sebelumnya.
    const pdf = await muatPdf(lib, bytes);
    const diganti = await gantiGambar(lib, pdf, kualitas, skala, alat);
    const hasil = await pdf.save({ useObjectStreams: true, updateFieldAppearances: false });
    const blob = new Blob([hasil as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
    if (!terbaik || blob.size < terbaik.blob.size) terbaik = { blob, diganti };
    if (target !== null && blob.size < target) break;
    // Tidak ada kandidat sama sekali: kombinasi lain akan menghasilkan file yang sama. (Bila ada kandidat
    // tetapi belum ada yang lebih kecil, kombinasi berikutnya yang lebih rendah tetap dicoba.)
    if (diganti === 0 && cariKandidat(lib, pdf).length === 0) break;
  }

  if (!terbaik || terbaik.blob.size >= bytes.length) {
    terbaik = { blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), diganti: 0 };
  }
  return { ...terbaik, tercapai: target === null || terbaik.blob.size < target };
}

// Web Worker PDF: pdf.js (di worker bersarang) → render halaman ke OffscreenCanvas → JPG/PNG/ZIP.
// Tidak ada akses jaringan: sumber daya pdf.js dari bundel lokal (DataPdfLokal), CSP tetap ketat.
import { getDocument, PDFWorker, type PDFDocumentLoadingTask } from 'pdfjs-dist';
import urlWorkerPdfjs from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { Dimensi } from '../lib/dimensi';
import { namaGabung, namaPdf } from '../lib/namaHasil';
import { pesanGalatPdf, type OpsiPdf } from '../lib/pdf';
import { DataPdfLokal } from '../lib/pdfSumber';
import { alatGambarBrowser } from './alatGambarBrowser';
import { kanvas2d, kanvasDariBitmap, kanvasOffscreen } from './kanvasOffscreen';
import { kompresRaster } from './kompresRaster';
import { kompresTeks } from './kompresTeks';
import { gabungPdf, type AlatGabung } from './gabungPdf';
import type { BookmarkFile } from './bookmarkPdf';
import { dokumen1Bit } from '../lib/satuBit';
import { butuhRotasi } from '../lib/headerGambar';
import { prosesGambar } from './prosesGambar';
import { amankanDokumen, pakaiKanvasRender, prosesPdf, type DokumenPdf } from './prosesPdf';
import type { PermintaanPdf, ResponsPdf } from './protokolPdf';

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<PermintaanPdf>) => void) | null;
  postMessage(pesan: ResponsPdf): void;
};

// Satu PDFWorker untuk semua dokumen, diteruskan lewat getDocument({ worker }). Lewat
// GlobalWorkerOptions.workerPort, worker itu "dimiliki" dokumen pertama dan ikut dibongkar saat ditutup,
// sehingga file berikutnya yang dibuka di sela itu ditolak pdf.js.
const pekerjaPdfjs = PDFWorker.create({ port: new Worker(urlWorkerPdfjs, { type: 'module' }) });

/** pdf.js membuat kanvas sementara lewat pabrik ini; di worker tidak ada `document`. */
class PabrikKanvas {
  create(lebar: number, tinggi: number) {
    const canvas = new OffscreenCanvas(lebar, tinggi);
    return { canvas, context: canvas.getContext('2d', { willReadFrequently: true }) };
  }
  reset(cc: { canvas: OffscreenCanvas }, lebar: number, tinggi: number) {
    cc.canvas.width = lebar;
    cc.canvas.height = tinggi;
  }
  destroy(cc: { canvas: OffscreenCanvas | null; context: unknown }) {
    if (cc.canvas) cc.canvas.width = cc.canvas.height = 0;
    cc.canvas = null;
    cc.context = null;
  }
  getNoAlphaContext(canvas: OffscreenCanvas) {
    return canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  }
}

const PRATINJAU_SISI = 800;

async function buka(file: Blob): Promise<{ tugas: PDFDocumentLoadingTask; dok: DokumenPdf }> {
  const tugas = getDocument({
    worker: pekerjaPdfjs,
    data: new Uint8Array(await file.arrayBuffer()),
    useWorkerFetch: false,
    // Tanpa WebAssembly: CSP tidak perlu 'wasm-unsafe-eval'; dekoder JBIG2/JPX memakai fallback JS lokal.
    useWasm: false,
    // Relatif terhadap base aplikasi agar tetap benar bila dihosting di subpath.
    wasmUrl: `${import.meta.env.BASE_URL}pdfjs/`,
    disableFontFace: true,
    enableXfa: false,
    CanvasFactory: PabrikKanvas,
    BinaryDataFactory: DataPdfLokal,
    verbosity: 0,
  });
  const pdf = await tugas.promise;
  const dok: DokumenPdf = {
    jumlahHalaman: pdf.numPages,
    async ukuranHalaman(n) {
      const vp = (await pdf.getPage(n)).getViewport({ scale: 1 });
      return { lebar: vp.width, tinggi: vp.height };
    },
    async render(n, s) {
      const halaman = await pdf.getPage(n);
      const { canvas, c } = kanvas2d(s.dimensi);
      // Latar putih: halaman PDF tanpa latar akan transparan.
      c.fillStyle = '#FFFFFF';
      c.fillRect(0, 0, canvas.width, canvas.height);
      await halaman.render({ canvas: canvas as unknown as HTMLCanvasElement, canvasContext: c as unknown as CanvasRenderingContext2D, viewport: halaman.getViewport({ scale: s.skala }) }).promise;
      halaman.cleanup();
      return canvas.transferToImageBitmap();
    },
  };
  return { tugas, dok };
}

/** Halaman 1 dirender kecil (JPEG) untuk preview, beserta ukurannya dalam pt. */
async function pratinjauDok(dok: DokumenPdf): Promise<{ pratinjau: Blob; ukuranPt: Dimensi }> {
  const ukuranPt = await dok.ukuranHalaman(1);
  const skala = Math.min(PRATINJAU_SISI / Math.max(ukuranPt.lebar, ukuranPt.tinggi), 2);
  const bitmap = await dok.render(1, {
    skala,
    dpiNyata: Math.round(skala * 72),
    dimensi: { lebar: Math.max(1, Math.round(ukuranPt.lebar * skala)), tinggi: Math.max(1, Math.round(ukuranPt.tinggi * skala)) },
  });
  try {
    const kanvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    kanvas.getContext('2d')?.drawImage(bitmap, 0, 0);
    return { pratinjau: await kanvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 }), ukuranPt };
  } finally {
    bitmap.close();
  }
}

/** Halaman → JPEG pada dimensi d; abu-abu lewat filter kanvas. */
async function encodeHalaman(bitmap: ImageBitmap, d: Dimensi, kualitas: number, abu: boolean): Promise<Blob> {
  const kanvas = new OffscreenCanvas(d.lebar, d.tinggi);
  try {
    const c = kanvas.getContext('2d');
    if (!c) throw new Error('Canvas tidak tersedia di browser ini');
    if (abu) c.filter = 'grayscale(1)';
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(bitmap, 0, 0, d.lebar, d.tinggi);
    return await kanvas.convertToBlob({ type: 'image/jpeg', quality: kualitas });
  } finally {
    kanvas.width = kanvas.height = 0;
  }
}

/** Halaman → hitam-putih 1 bit (deflate) pada dimensi d, untuk mode Dokumen hitam-putih. */
async function encodeDokumen(bitmap: ImageBitmap, d: Dimensi): Promise<{ data: Uint8Array; lebar: number; tinggi: number }> {
  const kanvas = new OffscreenCanvas(d.lebar, d.tinggi);
  try {
    const c = kanvas.getContext('2d', { willReadFrequently: true });
    if (!c) throw new Error('Canvas tidak tersedia di browser ini');
    // Bagian transparan dianggap kertas putih, bukan hitam.
    c.fillStyle = '#fff';
    c.fillRect(0, 0, d.lebar, d.tinggi);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(bitmap, 0, 0, d.lebar, d.tinggi);
    const data = await dokumen1Bit(c.getImageData(0, 0, d.lebar, d.tinggi).data, d.lebar, d.tinggi);
    return { data, lebar: d.lebar, tinggi: d.tinggi };
  } finally {
    kanvas.width = kanvas.height = 0;
  }
}

/** Kompres PDF (hasil tetap PDF) dengan mode pilihan pengguna, lalu buat preview dari hasilnya. */
/** namaKeluar: nama hasil, yang menyebut target hanya bila target tercapai. */
async function kompres(id: number, file: Blob, namaKeluar: (tercapai: boolean) => string, dok: DokumenPdf, opsi: OpsiPdf, peringatan: string[] = [], bookmark: BookmarkFile[] = []): Promise<void> {
  const targetByte = opsi.targetKb === null ? null : opsi.targetKb * 1024;
  let blob: Blob;
  let tercapai = true;
  if (opsi.modeKompres === 'raster') {
    ({ blob } = await kompresRaster(
      dok,
      { targetByte, kualitas: opsi.kualitas, warna: opsi.warna, dpi: opsi.dpi, bookmark },
      { encodeHalaman, encodeDokumen, onProgres: (halaman, total, langkah) => ctx.postMessage({ type: 'progres', id, halaman, total, langkah }) },
    ));
  } else {
    // Progres per gambar tidak dikirim: jumlahnya bukan jumlah halaman, layar memakai animasi pindai.
    ({ blob, tercapai } = await kompresTeks(new Uint8Array(await file.arrayBuffer()), { targetByte, kualitas: opsi.kualitas }, alatGambarBrowser(() => {})));
  }
  const hasil = await buka(blob);
  try {
    const { pratinjau, ukuranPt } = await pratinjauDok(amankanDokumen(hasil.dok));
    const dimensi = { lebar: Math.round(ukuranPt.lebar), tinggi: Math.round(ukuranPt.tinggi) };
    ctx.postMessage({ type: 'selesai', id, blob, nama: namaKeluar(tercapai), jumlah: 1, pratinjau, dimensi, dpiTurun: false, tercapai, peringatan });
  } finally {
    await hasil.tugas.destroy();
  }
}

/** Gambar berorientasi EXIF didekode (orientasi diterapkan) lalu dikodekan ulang; lainnya ditanam mentah. */
const alatGabung = (id: number): AlatGabung => ({
  async normalkan(bytes, jenis) {
    if (!butuhRotasi(bytes)) return { bytes, jenis };
    const mime = jenis === 'jpg' ? 'image/jpeg' : 'image/png';
    const bitmap = await createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mime }), { imageOrientation: 'from-image' });
    const kanvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    try {
      kanvas.getContext('2d')?.drawImage(bitmap, 0, 0);
      const blob = await kanvas.convertToBlob(jenis === 'jpg' ? { type: mime, quality: 0.92 } : { type: mime });
      return { bytes: new Uint8Array(await blob.arrayBuffer()), jenis };
    } finally {
      bitmap.close();
      kanvas.width = kanvas.height = 0;
    }
  },
  onProgres: (halaman, total) => ctx.postMessage({ type: 'progres', id, halaman, total, langkah: null, satuan: 'file' }),
});


/** Gabung lalu (bila target aktif) kompres hasilnya dengan mode pilihan pengguna. */
async function gabung(p: Extract<PermintaanPdf, { type: 'gabung' }>): Promise<void> {
  const pertama = p.sumber[0]?.nama ?? '';
  const sumber = [];
  for (const s of p.sumber) sumber.push({ nama: s.nama, jenis: s.jenis, bytes: new Uint8Array(await s.file.arrayBuffer()) });
  const { blob, peringatan, bookmark } = await gabungPdf(sumber, p.tata, alatGabung(p.id));
  sumber.length = 0;
  let hasil: Awaited<ReturnType<typeof buka>>;
  try {
    hasil = await buka(blob);
  } catch (err) {
    // Galat pdf.js mentah (bahasa Inggris) tidak sampai ke pengguna.
    throw new Error(pesanGalatPdf(err), { cause: err });
  }
  try {
    const dok = amankanDokumen(hasil.dok);
    if (p.opsi.targetKb !== null) {
      ctx.postMessage({ type: 'progres', id: p.id, halaman: 0, total: dok.jumlahHalaman, langkah: null, satuan: 'halaman' });
      const target = p.opsi.targetKb;
      await kompres(p.id, blob, (t) => namaGabung(pertama, { dikompres: true, targetKb: t ? target : null }), dok, p.opsi, peringatan, bookmark);
      return;
    }
    const { pratinjau, ukuranPt } = await pratinjauDok(dok);
    const dimensi = { lebar: Math.round(ukuranPt.lebar), tinggi: Math.round(ukuranPt.tinggi) };
    ctx.postMessage({ type: 'selesai', id: p.id, blob, nama: namaGabung(pertama, { dikompres: false, targetKb: null }), jumlah: 1, pratinjau, dimensi, dpiTurun: false, tercapai: true, peringatan });
  } finally {
    await hasil.tugas.destroy();
  }
}

ctx.onmessage = async (e) => {
  const p = e.data;
  const { id } = p;
  let tugas: PDFDocumentLoadingTask | null = null;
  try {
    if (p.type === 'gabung') {
      await gabung(p);
      return;
    }
    let dokMentah: DokumenPdf;
    try {
      ({ tugas, dok: dokMentah } = await buka(p.file));
    } catch (err) {
      ctx.postMessage({ type: 'galat', id, pesan: pesanGalatPdf(err) });
      return;
    }
    // Setelah dokumen terbuka, galat pdf.js juga dipetakan ke pesan pengguna.
    const dok = amankanDokumen(dokMentah);

    if (p.type === 'info') {
      const { pratinjau, ukuranPt } = await pratinjauDok(dok);
      ctx.postMessage({ type: 'info', id, halaman: dok.jumlahHalaman, ukuranPt, pratinjau });
      return;
    }

    if (p.opsi.format === 'pdf') {
      const target = p.opsi.targetKb;
      await kompres(id, p.file, (t) => namaPdf(p.nama, 'pdf', t ? target : null), dok, p.opsi);
      return;
    }
    const opsiGambar = { ...p.opsi, format: p.opsi.format };

    const hasil = await prosesPdf(dok, p.nama, opsiGambar, {
      prosesHalaman: (bitmap, opsi, onLangkah) =>
        prosesGambar(bitmap, opsi, pakaiKanvasRender(p.opsi) ? () => kanvasDariBitmap(bitmap) : kanvasOffscreen, undefined, onLangkah),
      onProgres: (halaman, total, langkah) => ctx.postMessage({ type: 'progres', id, halaman, total, langkah }),
    }, p.perangkat);
    ctx.postMessage({ type: 'selesai', id, ...hasil, tercapai: true });
  } catch (err) {
    const pesan = err instanceof Error && err.message ? err.message : 'Gagal memproses PDF';
    ctx.postMessage({ type: 'galat', id, pesan });
  } finally {
    await tugas?.destroy();
  }
};

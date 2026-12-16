import type { Dimensi } from '../lib/dimensi';
import { pasangBookmark, type BookmarkFile } from './bookmarkPdf';

/** 1 px pada 96 DPI = 0,75 pt. */
export const PT_PER_PX = 0.75;

/**
 * Satu halaman PDF hasil berukuran lebarPt × tinggiPt, dipenuhi satu gambar: JPEG, atau hitam-putih 1 bit
 * (data = baris bit dari kemas1Bit yang sudah di-deflate/zlib, siap jadi stream FlateDecode).
 */
export type HalamanRakit =
  | { jpeg: Blob; lebarPt: number; tinggiPt: number }
  | { satuBit: { data: Uint8Array; lebarPx: number; tinggiPx: number }; lebarPt: number; tinggiPt: number };

/** Menyusun PDF dari gambar per halaman (JPEG atau 1 bit); setiap gambar memenuhi halamannya. */
export async function rakitPdf(halaman: readonly HalamanRakit[], bookmark: readonly BookmarkFile[] = []): Promise<Blob> {
  // Dimuat saat pertama dipakai: worker tidak membawa pdf-lib bila tidak ada keluaran PDF.
  const lib = await import('pdf-lib');
  const pdf = await lib.PDFDocument.create({ updateMetadata: false });
  for (const h of halaman) {
    const page = pdf.addPage([h.lebarPt, h.tinggiPt]);
    if ('jpeg' in h) {
      const gambar = await pdf.embedJpg(new Uint8Array(await h.jpeg.arrayBuffer()));
      page.drawImage(gambar, { x: 0, y: 0, width: h.lebarPt, height: h.tinggiPt });
      continue;
    }
    // pdf-lib tidak punya embed untuk 1 bit: stream gambar dibuat langsung (0 = hitam, 1 = putih).
    const { data, lebarPx, tinggiPx } = h.satuBit;
    const ref = pdf.context.register(
      pdf.context.stream(data, {
        Type: 'XObject',
        Subtype: 'Image',
        Width: lebarPx,
        Height: tinggiPx,
        ColorSpace: 'DeviceGray',
        BitsPerComponent: 1,
        Filter: 'FlateDecode',
      }),
    );
    const nama = page.node.newXObject('Im', ref);
    page.pushOperators(
      lib.pushGraphicsState(),
      lib.concatTransformationMatrix(h.lebarPt, 0, 0, h.tinggiPt, 0, 0),
      lib.drawObject(nama),
      lib.popGraphicsState(),
    );
  }
  pasangBookmark(lib, pdf, bookmark);
  // Tanpa metadata aplikasi/waktu: hasil tidak membawa jejak selain gambar itu sendiri.
  const bytes = await pdf.save({ updateFieldAppearances: false, useObjectStreams: true });
  return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
}

/** Membungkus satu JPEG menjadi PDF satu halaman seukuran gambar. */
export function bungkusPdf(jpeg: Blob, d: Dimensi): Promise<Blob> {
  return rakitPdf([{ jpeg, lebarPt: d.lebar * PT_PER_PX, tinggiPt: d.tinggi * PT_PER_PX }]);
}

import type { PDFDocument, PDFPage, PDFRef } from 'pdf-lib';

type PdfLib = typeof import('pdf-lib');

/** Satu entri bookmark: judul (nama file tanpa ekstensi) dan indeks halaman pertamanya (dari 0). */
export type BookmarkFile = { judul: string; indeks: number };

/** Daftar isi di pembaca PDF: satu entri per file, menunjuk halaman pertamanya. Panel dibuka saat file dibuka. */
export function pasangBookmark(lib: PdfLib, pdf: PDFDocument, daftar: readonly BookmarkFile[]) {
  if (daftar.length === 0) return;
  const ctx = pdf.context;
  const halaman = pdf.getPages();
  const induk = ctx.nextRef();
  const refs = daftar.map(() => ctx.nextRef());
  for (const [i, b] of daftar.entries()) {
    const item = ctx.obj({ Parent: induk, Dest: [(halaman[b.indeks] as PDFPage).ref, 'Fit'] });
    item.set(lib.PDFName.of('Title'), lib.PDFHexString.fromText(b.judul));
    const prev = refs[i - 1];
    const next = refs[i + 1];
    if (prev) item.set(lib.PDFName.of('Prev'), prev);
    if (next) item.set(lib.PDFName.of('Next'), next);
    ctx.assign(refs[i] as PDFRef, item);
  }
  ctx.assign(induk, ctx.obj({ Type: 'Outlines', First: refs[0], Last: refs[refs.length - 1], Count: daftar.length }));
  pdf.catalog.set(lib.PDFName.of('Outlines'), induk);
  pdf.catalog.set(lib.PDFName.of('PageMode'), lib.PDFName.of('UseOutlines'));
}

/**
 * Sumber daya pdf.js (font standar dan CMap) dari aset terbundel.
 * Dimuat sebagai modul JS berisi data URL (lazy), lalu didekode di sini: tanpa fetch,
 * karena CSP `connect-src 'none'` memblokir semua request.
 */

type Pemuat = () => Promise<string>;

const keNama = (rekam: Record<string, Pemuat>) =>
  new Map(Object.entries(rekam).map(([jalur, muat]) => [jalur.slice(jalur.lastIndexOf('/') + 1), muat]));

const FONT = keNama(
  import.meta.glob<string>('../../node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}', { query: '?inline', import: 'default' }),
);
const CMAP = keNama(import.meta.glob<string>('../../node_modules/pdfjs-dist/cmaps/*.bcmap', { query: '?inline', import: 'default' }));

export function dataUrlKeBytes(dataUrl: string): Uint8Array {
  const biner = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const hasil = new Uint8Array(biner.length);
  for (let i = 0; i < biner.length; i++) hasil[i] = biner.charCodeAt(i);
  return hasil;
}

/** Pengganti `BinaryDataFactory` pdf.js: hanya membaca dari bundel lokal. */
export class DataPdfLokal {
  async fetch({ kind, filename }: { kind: string; filename: string }): Promise<Uint8Array> {
    const sumber = kind === 'standardFontDataUrl' ? FONT : kind === 'cMapUrl' ? CMAP : null;
    const muat = sumber?.get(filename);
    if (!muat) throw new Error(`Sumber daya PDF tidak tersedia: ${kind} ${filename}`);
    return dataUrlKeBytes(await muat());
  }
}

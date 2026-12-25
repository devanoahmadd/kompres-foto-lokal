/**
 * Sumber daya pdf.js (font standar dan CMap) dari aset terbundel.
 * Dimuat sebagai modul JS berisi data URL (lazy), lalu didekode di sini: tanpa fetch,
 * karena CSP `connect-src 'none'` memblokir semua request.
 */

const keNama = <T>(rekam: Record<string, T>) =>
  new Map(Object.entries(rekam).map(([jalur, muat]) => [jalur.slice(jalur.lastIndexOf('/') + 1), muat]));

const FONT = keNama(
  import.meta.glob<string>('../../node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}', { query: '?inline', import: 'default' }),
);
/** CMap jarang dipakai (PDF beraksara CJK), jadi satu potongan itu baru dimuat saat diminta. */
async function muatCmap(nama: string): Promise<string | undefined> {
  const { default: semua } = await import('./cmapData');
  return keNama(semua).get(nama);
}

export function dataUrlKeBytes(dataUrl: string): Uint8Array {
  const biner = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const hasil = new Uint8Array(biner.length);
  for (let i = 0; i < biner.length; i++) hasil[i] = biner.charCodeAt(i);
  return hasil;
}

/** Pengganti `BinaryDataFactory` pdf.js: hanya membaca dari bundel lokal. */
export class DataPdfLokal {
  async fetch({ kind, filename }: { kind: string; filename: string }): Promise<Uint8Array> {
    const dataUrl =
      kind === 'standardFontDataUrl' ? await FONT.get(filename)?.() : kind === 'cMapUrl' ? await muatCmap(filename) : undefined;
    if (!dataUrl) throw new Error(`Sumber daya PDF tidak tersedia: ${kind} ${filename}`);
    return dataUrlKeBytes(dataUrl);
  }
}

import { PDFArray, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef, StandardFonts, decodePDFRawStream, type PDFDict } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { PESAN_PROTEKSI_GAMBAR, PESAN_RUSAK } from '../lib/pdf';
import { jpegPalsu } from '../test/jpegPalsu';
import { pngNoiseAlfa } from '../test/pngUji';
import { kompresTeks, type AlatGambar } from './kompresTeks';

/** Encoder palsu: ukuran JPEG = piksel × kualitas / 20. */
function alat(catat: { encode: { lebar: number; tinggi: number; kualitas: number }[]; decode: string[] } = { encode: [], decode: [] }): AlatGambar {
  return {
    decode: async (_raw, jenis) => {
      catat.decode.push(jenis);
      return {} as ImageData;
    },
    encodeJpeg: async (_s, lebar, tinggi, kualitas) => {
      catat.encode.push({ lebar, tinggi, kualitas });
      return jpegPalsu(lebar, tinggi, Math.round((lebar * tinggi * kualitas) / 20));
    },
    onProgres: () => {},
  };
}

async function pdfTeksDanGambar(): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const gambar = await pdf.embedJpg(jpegPalsu(1200, 1600, 300_000));
  for (let i = 0; i < 2; i++) {
    const hal = pdf.addPage([595, 842]);
    hal.drawText(`Halaman ${i + 1} teks bisa dipilih`, { x: 50, y: 800, size: 12, font });
    hal.drawImage(gambar, { x: 50, y: 50, width: 400, height: 533 });
  }
  return pdf.save();
}

async function pdfTeksSaja(): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < 3; i++) pdf.addPage([595, 842]).drawText('Hanya teks di sini', { x: 50, y: 800, size: 12, font });
  return pdf.save();
}

async function muat(blob: Blob) {
  return PDFDocument.load(new Uint8Array(await blob.arrayBuffer()));
}

function gambarDiHalaman(pdf: PDFDocument, n: number): { ref: PDFRef; stream: PDFRawStream }[] {
  const xobj = pdf.getPage(n).node.Resources()?.lookup(PDFName.of('XObject')) as PDFDict | undefined;
  if (!xobj) return [];
  return xobj.entries().map(([, ref]) => ({ ref: ref as PDFRef, stream: pdf.context.lookup(ref) as PDFRawStream }));
}

const nama = (s: PDFRawStream, k: string) => s.dict.get(PDFName.of(k))?.toString();

describe('kompresTeks', () => {
  it('gambar yang dipakai di 2 halaman diganti sekali; teks tetap; hasil lebih kecil', async () => {
    const asli = await pdfTeksDanGambar();
    const catat = { encode: [] as { lebar: number; tinggi: number; kualitas: number }[], decode: [] as string[] };
    const r = await kompresTeks(asli, { targetByte: null, kualitas: 0.6 }, alat(catat));
    expect(r.diganti).toBe(1);
    expect(catat.decode).toEqual(['jpeg']);
    expect(catat.encode).toEqual([{ lebar: 1200, tinggi: 1600, kualitas: 0.6 }]);
    expect(r.blob.size).toBeLessThan(asli.length);
    expect(r.tercapai).toBe(true);

    const pdf = await muat(r.blob);
    const [g1] = gambarDiHalaman(pdf, 0);
    const [g2] = gambarDiHalaman(pdf, 1);
    expect(g1?.ref).toBe(g2?.ref);
    expect(nama(g1!.stream, 'Filter')).toBe('/DCTDecode');
    expect(g1!.stream.contents.length).toBe(Math.round((1200 * 1600 * 0.6) / 20));
    const konten = pdf.getPage(0).node.Contents();
    const stream = (konten instanceof PDFArray ? konten.lookup(0) : konten) as PDFRawStream;
    const isi = new TextDecoder().decode(decodePDFRawStream(stream).decode());
    expect(isi).toContain('Tj');
  });

  it('dengan target: berhenti di kombinasi pertama yang lolos', async () => {
    const asli = await pdfTeksDanGambar();
    const catat = { encode: [] as { lebar: number; tinggi: number; kualitas: number }[], decode: [] as string[] };
    // 1200×1600×0,45×0,75²/20 ≈ 24 KB; kualitas 0,6 penuh ≈ 57 KB.
    const r = await kompresTeks(asli, { targetByte: 40 * 1024, kualitas: 0.85 }, alat(catat));
    expect(r.tercapai).toBe(true);
    expect(r.blob.size).toBeLessThan(40 * 1024);
    expect(catat.encode.map((e) => e.kualitas)).toEqual([0.8, 0.6, 0.45]);
    expect(catat.encode[2]).toMatchObject({ lebar: 900, tinggi: 1200 });
  });

  it('PDF teks saja + target 1 KB → tercapai false, ukuran tidak membesar', async () => {
    const asli = await pdfTeksSaja();
    const r = await kompresTeks(asli, { targetByte: 1024, kualitas: 0.85 }, alat());
    expect(r.tercapai).toBe(false);
    expect(r.diganti).toBe(0);
    expect(r.blob.size).toBeLessThanOrEqual(asli.length);
    expect((await muat(r.blob)).getPageCount()).toBe(3);
  });

  it('gambar dengan SMask: gambar warna diganti, SMask (alfa) tetap utuh', async () => {
    const pdf0 = await PDFDocument.create();
    const png = await pdf0.embedPng(pngNoiseAlfa(200, 200));
    pdf0.addPage([300, 300]).drawImage(png, { x: 0, y: 0, width: 300, height: 300 });
    const asli = await pdf0.save();
    const g0 = gambarDiHalaman(await PDFDocument.load(asli), 0)[0]!;
    const smask0 = g0.stream.dict.get(PDFName.of('SMask'));
    expect(smask0).toBeInstanceOf(PDFRef);

    const r = await kompresTeks(asli, { targetByte: null, kualitas: 0.8 }, alat());
    expect(r.diganti).toBe(1);
    const pdf = await muat(r.blob);
    const g = gambarDiHalaman(pdf, 0)[0]!;
    expect(nama(g.stream, 'Filter')).toBe('/DCTDecode');
    expect(nama(g.stream, 'ColorSpace')).toBe('/DeviceRGB');
    expect(g.stream.dict.get(PDFName.of('SMask'))?.toString()).toBe(smask0?.toString());
    const smask = pdf.context.lookup(smask0 as PDFRef) as PDFRawStream;
    expect(nama(smask, 'Filter')).toBe('/FlateDecode');
    expect(nama(smask, 'Width')).toBe('200');
  });

  it('PDF rusak → pesan pengguna', async () => {
    await expect(kompresTeks(new TextEncoder().encode('%PDF-1.7 bukan pdf'), { targetByte: null, kualitas: 0.8 }, alat())).rejects.toThrow(
      PESAN_RUSAK,
    );
  });

  it('JPEG asli sudah ringkas: kombinasi 0,8 tidak mengganti apa pun, kombinasi lebih rendah tetap dicoba', async () => {
    const asli = await pdfTeksDanGambar();
    const catat = { encode: [] as { lebar: number; tinggi: number; kualitas: number }[], decode: [] as string[] };
    const a = alat(catat);
    // Encoder palsu 5× lebih boros: di 0,8 hasil (±384 KB) lebih besar dari JPEG asli (300 KB).
    const boros: AlatGambar = { ...a, encodeJpeg: async (s, l, t, q) => { const j = await a.encodeJpeg(s, l, t, q); return jpegPalsu(l, t, j.length * 5); } };
    const r = await kompresTeks(asli, { targetByte: 100 * 1024, kualitas: 0.85 }, boros);
    expect(catat.encode.map((e) => e.kualitas)).toEqual([0.8, 0.6, 0.45, 0.3]);
    expect(r.tercapai).toBe(true);
  });

  it('gambar dengan /Mask array (color-key) tidak diganti', async () => {
    const pdf0 = await PDFDocument.create();
    const g = await pdf0.embedJpg(jpegPalsu(1200, 1600, 300_000));
    pdf0.addPage([595, 842]).drawImage(g, { x: 0, y: 0, width: 595, height: 842 });
    const pdf1 = await PDFDocument.load(await pdf0.save());
    const s0 = gambarDiHalaman(pdf1, 0)[0]!.stream;
    s0.dict.set(PDFName.of('Mask'), pdf1.context.obj([PDFNumber.of(250), PDFNumber.of(255), PDFNumber.of(250), PDFNumber.of(255), PDFNumber.of(250), PDFNumber.of(255)]));
    const r = await kompresTeks(await pdf1.save(), { targetByte: null, kualitas: 0.8 }, alat());
    expect(r.diganti).toBe(0);
  });

  it('PDF terenkripsi tanpa sandi pembuka (hanya proteksi izin) → arahkan ke mode pasti', async () => {
    const asli = await (await PDFDocument.load(await pdfTeksDanGambar())).save({ useObjectStreams: false });
    // Sisipkan /Encrypt di trailer: pdf-lib menandainya terenkripsi.
    const teks = new TextDecoder('latin1').decode(asli).replace('trailer\n<<', 'trailer\n<<\n/Encrypt << /Filter /Standard /V 1 /R 2 >>');
    const bytes = Uint8Array.from(teks, (c) => c.charCodeAt(0));
    await expect(kompresTeks(bytes, { targetByte: null, kualitas: 0.8 }, alat())).rejects.toThrow(PESAN_PROTEKSI_GAMBAR);
  });
});

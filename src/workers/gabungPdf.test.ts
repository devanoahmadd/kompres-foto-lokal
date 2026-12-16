import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFRawStream, PDFRef, PDFString, decodePDFRawStream, degrees } from 'pdf-lib';
import { vi } from 'vitest';
import { describe, expect, it } from 'vitest';
import { PESAN_PROTEKSI_GABUNG } from '../lib/pdf';
import { PT_PER_CM, tataGabungAwal, type TataGabung } from '../lib/tataHalaman';
import { jpegPalsu } from '../test/jpegPalsu';
import { pngNoiseAlfa } from '../test/pngUji';
import { gabungPdf, type AlatGabung } from './gabungPdf';

async function pdfDua(): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.addPage([595, 842]);
  pdf.addPage([612, 792]);
  return pdf.save();
}

function alat(catat: { normal: string[]; progres: [number, number][] } = { normal: [], progres: [] }): AlatGabung {
  return {
    normalkan: async (bytes, jenis) => {
      catat.normal.push(jenis);
      return { bytes, jenis };
    },
    onProgres: (ke, total) => catat.progres.push([ke, total]),
  };
}

/** Perilaku M6: PDF apa adanya, foto 0,75 pt/px. */
const ASLI: TataGabung = { ...tataGabungAwal(), ukuran: 'asli', bookmark: false };
const tata = (u: Partial<TataGabung>): TataGabung => ({ ...tataGabungAwal(), bookmark: false, ...u });

const ukuran = async (b: Blob) =>
  (await PDFDocument.load(new Uint8Array(await b.arrayBuffer()))).getPages().map((p) => [p.getWidth(), p.getHeight()]);

describe('gabungPdf', () => {
  it('PDF 2 halaman + JPG + PNG → 4 halaman berurutan; gambar 0,75 pt/px', async () => {
    const catat = { normal: [] as string[], progres: [] as [number, number][] };
    const { blob } = await gabungPdf(
      [
        { nama: 'a.pdf', jenis: 'pdf', bytes: await pdfDua() },
        { nama: 'b.jpg', jenis: 'jpg', bytes: jpegPalsu(400, 300, 2000) },
        { nama: 'c.png', jenis: 'png', bytes: pngNoiseAlfa(80, 40) },
      ],
      ASLI,
      alat(catat),
    );
    expect(blob.type).toBe('application/pdf');
    expect(await ukuran(blob)).toEqual([
      [595, 842],
      [612, 792],
      [300, 225],
      [60, 30],
    ]);
    expect(catat.normal).toEqual(['jpg', 'png']);
    expect(catat.progres).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
    const hasil = await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()), { updateMetadata: false });
    expect(hasil.getProducer()).toBeUndefined();
  });

  it('urutan sumber menentukan urutan halaman', async () => {
    const { blob } = await gabungPdf(
      [
        { nama: 'b.jpg', jenis: 'jpg', bytes: jpegPalsu(400, 300, 2000) },
        { nama: 'a.pdf', jenis: 'pdf', bytes: await pdfDua() },
      ],
      ASLI,
      alat(),
    );
    expect((await ukuran(blob))[0]).toEqual([300, 225]);
  });

  it('PDF rusak → pesan menyebut nama file', async () => {
    await expect(
      gabungPdf(
        [
          { nama: 'baik.jpg', jenis: 'jpg', bytes: jpegPalsu(10, 10, 100) },
          { nama: 'rusak.pdf', jenis: 'pdf', bytes: new TextEncoder().encode('%PDF-1.7 rusak') },
        ],
        ASLI,
        alat(),
      ),
    ).rejects.toThrow('rusak.pdf: PDF rusak atau tidak bisa dibaca');
  });

  it('PDF hanya diproteksi izin → pesan menyebut nama file dan jalan keluarnya', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([595, 842]);
    const teks = new TextDecoder('latin1').decode(await pdf.save({ useObjectStreams: false }));
    const bytes = Uint8Array.from(teks.replace('trailer\n<<', 'trailer\n<<\n/Encrypt << /Filter /Standard /V 1 /R 2 >>'), (c) => c.charCodeAt(0));
    await expect(
      gabungPdf(
        [
          { nama: 'baik.jpg', jenis: 'jpg', bytes: jpegPalsu(10, 10, 100) },
          { nama: 'rekening.pdf', jenis: 'pdf', bytes },
        ],
        ASLI,
        alat(),
      ),
    ).rejects.toThrow(`rekening.pdf: ${PESAN_PROTEKSI_GABUNG}`);
  });
});

/** Isi content stream halaman (gabungan semua stream) sebagai teks. */
async function kontenHalaman(blob: Blob, n: number): Promise<string> {
  const pdf = await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()));
  const c = pdf.getPage(n).node.Contents();
  const daftar = c instanceof PDFArray ? Array.from({ length: c.size() }, (_, i) => c.lookup(i)) : [c];
  return daftar.map((x) => new TextDecoder().decode(decodePDFRawStream(x as PDFRawStream).decode())).join('\n');
}

async function pdfDari(halaman: { ukuran: [number, number]; putar?: number; crop?: [number, number, number, number] }[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  for (const h of halaman) {
    const p = pdf.addPage(h.ukuran);
    p.drawRectangle({ x: 10, y: 10, width: 50, height: 50 });
    if (h.putar) p.setRotation(degrees(h.putar));
    if (h.crop) p.setCropBox(...h.crop);
  }
  return pdf.save();
}

describe('gabungPdf: ukuran halaman', () => {
  it('A4: halaman PDF A4 dan Letter → semua 595×842', async () => {
    const { blob } = await gabungPdf([{ nama: 'a.pdf', jenis: 'pdf', bytes: await pdfDua() }, { nama: 'b.jpg', jenis: 'jpg', bytes: jpegPalsu(300, 400, 2000) }], tata({ ukuran: 'a4' }), alat());
    expect(await ukuran(blob)).toEqual([[595, 842], [595, 842], [595, 842]]);
  });

  it('A4: halaman Letter mendatar ber-/Rotate 90 (tampil tegak) → MediaBox 842×595, rotasi tetap 90', async () => {
    const { blob } = await gabungPdf([{ nama: 'r.pdf', jenis: 'pdf', bytes: await pdfDari([{ ukuran: [792, 612], putar: 90 }]) }], tata({ ukuran: 'a4' }), alat());
    const pdf = await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()));
    const p = pdf.getPage(0);
    expect([p.getMediaBox().width, p.getMediaBox().height]).toEqual([842, 595]);
    expect(p.getRotation().angle).toBe(90);
  });

  it('CropBox ≠ MediaBox: bagian terlihat yang diskalakan, kotak lama dibuang', async () => {
    const { blob } = await gabungPdf([{ nama: 'c.pdf', jenis: 'pdf', bytes: await pdfDari([{ ukuran: [800, 1000], crop: [100, 100, 612, 792] }]) }], tata({ ukuran: 'a4' }), alat());
    const pdf = await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()));
    const p = pdf.getPage(0);
    expect(p.getMediaBox()).toEqual({ x: 0, y: 0, width: 595, height: 842 });
    expect(p.getCropBox()).toEqual({ x: 0, y: 0, width: 595, height: 842 });
    expect(await kontenHalaman(blob, 0)).toContain('1 0 0 1 -100 -100 cm');
  });

  it('Otomatis: PDF tetap; foto (juga yang sebelum PDF) ikut halaman pertama PDF pertama', async () => {
    const letter = await pdfDari([{ ukuran: [612, 792] }]);
    const { blob } = await gabungPdf(
      [
        { nama: 'f.jpg', jenis: 'jpg', bytes: jpegPalsu(300, 400, 2000) },
        { nama: 'l.pdf', jenis: 'pdf', bytes: letter },
        { nama: 'g.jpg', jenis: 'jpg', bytes: jpegPalsu(400, 300, 2000) },
      ],
      tata({}),
      alat(),
    );
    expect(await ukuran(blob)).toEqual([[612, 792], [612, 792], [792, 612]]);
  });

  it('tepi 1 cm: foto tidak menyentuh tepi halaman', async () => {
    const { blob } = await gabungPdf([{ nama: 'f.jpg', jenis: 'jpg', bytes: jpegPalsu(3000, 3000, 2000) }], tata({ ukuran: 'a4', tepiCm: 1 }), alat());
    const konten = await kontenHalaman(blob, 0);
    // drawImage pdf-lib: geser (1 0 0 1 x y cm), rotasi 0 (1 0 0 1 0 0 cm), lalu skala (w 0 0 h 0 0 cm).
    const m = /1 0 0 1 ([\d.]+) ([\d.]+) cm[\s\S]*?([\d.]{3,}) 0 0 ([\d.]{3,}) 0 0 cm/.exec(konten);
    expect(m, konten).not.toBeNull();
    const [, x, y, w] = (m as RegExpExecArray).map(Number);
    expect(w).toBeCloseTo(595 - 2 * PT_PER_CM, 1);
    expect(x).toBeCloseTo(PT_PER_CM, 1);
    expect(y).toBeGreaterThan(PT_PER_CM);
  });

  it('anotasi (tautan) ikut diskalakan dan digeser bersama isi', async () => {
    const pdf0 = await PDFDocument.create();
    const p0 = pdf0.addPage([612, 792]);
    const link = pdf0.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [100, 100, 200, 200] });
    p0.node.set(PDFName.of('Annots'), pdf0.context.obj([pdf0.context.register(link)]));
    const { blob } = await gabungPdf([{ nama: 't.pdf', jenis: 'pdf', bytes: await pdf0.save() }], tata({ ukuran: 'a4' }), alat());
    const pdf = await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()));
    const annot = (pdf.getPage(0).node.Annots() as PDFArray).lookup(0) as PDFDict;
    const rect = (annot.lookup(PDFName.of('Rect')) as PDFArray).asArray().map((n) => (n as PDFNumber).asNumber());
    const sk = Math.min(595 / 612, 842 / 792);
    const dy = (842 - 792 * sk) / 2;
    expect(rect[0]).toBeCloseTo(100 * sk, 3);
    expect(rect[1]).toBeCloseTo(100 * sk + dy, 3);
    expect(rect[2]).toBeCloseTo(200 * sk, 3);
  });
});

/** Judul dan halaman tujuan (indeks 0) bookmark tingkat atas, berurutan. */
async function bookmark(blob: Blob): Promise<{ judul: string; halaman: number }[] | null> {
  const pdf = await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()));
  const outlines = pdf.catalog.lookup(PDFName.of('Outlines'));
  if (!(outlines instanceof PDFDict)) return null;
  const refHalaman = pdf.getPages().map((p) => p.ref.toString());
  const hasil: { judul: string; halaman: number }[] = [];
  let item = outlines.lookup(PDFName.of('First'));
  while (item instanceof PDFDict) {
    const t = item.lookup(PDFName.of('Title'));
    const dest = item.lookup(PDFName.of('Dest')) as PDFArray;
    hasil.push({
      judul: t instanceof PDFHexString || t instanceof PDFString ? t.decodeText() : '?',
      halaman: refHalaman.indexOf((dest.get(0) as PDFRef).toString()),
    });
    item = item.lookup(PDFName.of('Next'));
  }
  return hasil;
}

async function pdfFormulir(isi: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const p = pdf.addPage([595, 842]);
  const f = pdf.getForm().createTextField('nama');
  f.setText(isi);
  f.addToPage(p, { x: 50, y: 700, width: 200, height: 24 });
  return pdf.save();
}

describe('gabungPdf: bookmark dan formulir', () => {
  it('bookmark per file, berurutan, judul non-ASCII utuh, menunjuk halaman pertama tiap file; panel terbuka', async () => {
    const { blob } = await gabungPdf(
      [
        { nama: 'KTP.jpg', jenis: 'jpg', bytes: jpegPalsu(300, 200, 2000) },
        { nama: 'Ijazah–SMA é.pdf', jenis: 'pdf', bytes: await pdfDua() },
        { nama: 'foto.png', jenis: 'png', bytes: pngNoiseAlfa(40, 40) },
      ],
      { ...tata({}), bookmark: true },
      alat(),
    );
    expect(await bookmark(blob)).toEqual([
      { judul: 'KTP', halaman: 0 },
      { judul: 'Ijazah–SMA é', halaman: 1 },
      { judul: 'foto', halaman: 3 },
    ]);
    const pdf = await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()));
    expect(pdf.catalog.lookup(PDFName.of('PageMode'))?.toString()).toBe('/UseOutlines');
    expect((pdf.catalog.lookup(PDFName.of('Outlines')) as PDFDict).lookup(PDFName.of('Count'))?.toString()).toBe('3');
  });

  it('bookmark mati → tanpa /Outlines', async () => {
    const { blob } = await gabungPdf([{ nama: 'a.pdf', jenis: 'pdf', bytes: await pdfDua() }], tata({}), alat());
    expect(await bookmark(blob)).toBeNull();
  });

  it('formulir terisi: isian dicetak ke halaman, field tidak ada lagi', async () => {
    const { blob, peringatan } = await gabungPdf([{ nama: 'form.pdf', jenis: 'pdf', bytes: await pdfFormulir('Budi') }], tata({}), alat());
    expect(peringatan).toEqual([]);
    const pdf = await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()));
    expect(pdf.getForm().getFields()).toHaveLength(0);
    expect(pdf.getPage(0).node.Annots()?.size() ?? 0).toBe(0);
    // Tampilan isian kini bagian dari isi halaman (XObject yang digambar dengan Do).
    expect(await kontenHalaman(blob, 0)).toMatch(/\/[A-Za-z0-9-]+ Do/);
  });

  it('flatten gagal → halaman tetap digabung, peringatan menyebut nama file', async () => {
    const bytes = await pdfFormulir('Ani');
    const spy = vi.spyOn(PDFDocument.prototype, 'getForm').mockImplementation(() => {
      throw new Error('XFA');
    });
    try {
      const { blob, peringatan } = await gabungPdf([{ nama: 'xfa.pdf', jenis: 'pdf', bytes }], tata({}), alat());
      expect(peringatan).toEqual(['Isian formulir di xfa.pdf mungkin tidak terbawa.']);
      expect((await ukuran(blob)).length).toBe(1);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('gabungPdf: temuan review', () => {
  it('CropBox lebih kecil: isi di luar area terlihat di-clip, tidak bocor ke tepi', async () => {
    const { blob } = await gabungPdf([{ nama: 'c.pdf', jenis: 'pdf', bytes: await pdfDari([{ ukuran: [800, 1000], crop: [100, 100, 200, 300] }]) }], tata({ ukuran: 'a4' }), alat());
    expect(await kontenHalaman(blob, 0)).toMatch(/0 0 200 300 re\s+W\s+n[\s\S]*-100 -100 cm/);
  });

  it('MediaBox terbalik (y1 > y2) → dinormalkan: A4 tegak, isi tidak terbalik', async () => {
    const pdf0 = await PDFDocument.create();
    pdf0.addPage([612, 792]).setMediaBox(0, 792, 612, -792);
    const { blob } = await gabungPdf([{ nama: 't.pdf', jenis: 'pdf', bytes: await pdf0.save() }], tata({ ukuran: 'a4' }), alat());
    expect(await ukuran(blob)).toEqual([[595, 842]]);
    expect(await kontenHalaman(blob, 0)).not.toMatch(/-[\d.]+ 0 0 -[\d.]+ 0 0 cm/);
  });

  it('CropBox lebih besar dari MediaBox → dipotong ke MediaBox', async () => {
    const { blob } = await gabungPdf([{ nama: 'b.pdf', jenis: 'pdf', bytes: await pdfDari([{ ukuran: [612, 792], crop: [-100, -100, 812, 992] }]) }], tata({ ukuran: 'a4' }), alat());
    expect(await kontenHalaman(blob, 0)).toContain('0 0 612 792 re');
  });

  it('formulir tanpa tampilan dengan isian non-Latin: peringatan, dan /Annots tidak menunjuk objek yang terhapus', async () => {
    const pdf0 = await PDFDocument.create();
    const hal = pdf0.addPage([595, 842]);
    const form = pdf0.getForm();
    const a = form.createTextField('a');
    a.setText('Ani');
    a.addToPage(hal, { x: 50, y: 700, width: 200, height: 24 });
    const b = form.createTextField('b');
    b.addToPage(hal, { x: 50, y: 600, width: 200, height: 24 });
    for (const w of b.acroField.getWidgets()) w.dict.delete(PDFName.of('AP'));
    b.acroField.dict.set(PDFName.of('V'), PDFHexString.fromText('Ševčík 日本'));
    const { blob, peringatan } = await gabungPdf([{ nama: 'form.pdf', jenis: 'pdf', bytes: await pdf0.save({ updateFieldAppearances: false }) }], tata({}), alat());
    expect(peringatan).toEqual(['Isian formulir di form.pdf mungkin tidak terbawa.']);
    const pdf = await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()));
    const annots = pdf.getPage(0).node.Annots();
    for (let i = 0; i < (annots?.size() ?? 0); i++) expect(annots?.lookup(i)).toBeInstanceOf(PDFDict);
    // Field 'a' yang punya tampilan tetap dicetak; hanya 'b' yang tersisa sebagai widget.
    expect(annots?.size() ?? 0).toBe(1);
  });

  it('foto kecil di A4 tidak diperbesar: 300×200 px tetap 225×150 pt, di tengah', async () => {
    const { blob } = await gabungPdf([{ nama: 'kecil.jpg', jenis: 'jpg', bytes: jpegPalsu(300, 200, 500) }], tata({ ukuran: 'a4', arah: 'tegak' }), alat());
    expect(await kontenHalaman(blob, 0)).toMatch(/1 0 0 1 185 346 cm[\s\S]*225 0 0 150 0 0 cm/);
  });

  it('judul bookmark tidak pernah kosong: file ".pdf" memakai nama utuhnya', async () => {
    const { blob } = await gabungPdf(
      [
        { nama: '.pdf', jenis: 'pdf', bytes: await pdfDua() },
        { nama: 'b.jpg', jenis: 'jpg', bytes: jpegPalsu(30, 30, 200) },
      ],
      { ...tata({}), bookmark: true },
      alat(),
    );
    expect((await bookmark(blob))?.map((b) => b.judul)).toEqual(['.pdf', 'b']);
  });
});

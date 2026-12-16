import { describe, expect, it } from 'vitest';
import { DataPdfLokal, dataUrlKeBytes } from './pdfSumber';

describe('dataUrlKeBytes', () => {
  it('mendekode data URL base64 tanpa fetch', () => {
    expect([...dataUrlKeBytes('data:application/octet-stream;base64,AQID')]).toEqual([1, 2, 3]);
  });
});

describe('DataPdfLokal', () => {
  const data = new DataPdfLokal();

  it('font standar dimuat dari aset terbundel', async () => {
    const ttf = await data.fetch({ kind: 'standardFontDataUrl', filename: 'LiberationSans-Regular.ttf' });
    expect([...ttf.subarray(0, 4)]).toEqual([0, 1, 0, 0]);
  });

  it('cmap dimuat dari aset terbundel', async () => {
    const cmap = await data.fetch({ kind: 'cMapUrl', filename: 'UniJIS-UCS2-H.bcmap' });
    expect(cmap.length).toBeGreaterThan(100);
  });

  it('file yang tidak ada atau jenis lain → galat jelas', async () => {
    await expect(data.fetch({ kind: 'standardFontDataUrl', filename: 'Tidak-Ada.ttf' })).rejects.toThrow('tidak tersedia');
    await expect(data.fetch({ kind: 'wasmUrl', filename: 'openjpeg.wasm' })).rejects.toThrow('tidak tersedia');
  });
});

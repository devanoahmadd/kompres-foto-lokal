import { keRgba } from '../lib/gambarPdf';
import { BATAS_PIKSEL_HALAMAN } from '../lib/pdf';
import type { AlatGambar } from './kompresTeks';

/** Inflate zlib (filter Flate PDF) dengan DecompressionStream bawaan browser. */
async function inflate(raw: Uint8Array): Promise<Uint8Array> {
  const pembaca = new Blob([raw as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  const potongan: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await pembaca.read();
    if (done) break;
    potongan.push(value);
    total += value.length;
  }
  const hasil = new Uint8Array(total);
  let i = 0;
  for (const p of potongan) {
    hasil.set(p, i);
    i += p.length;
  }
  return hasil;
}

/** AlatGambar untuk worker: decode lewat createImageBitmap/inflate, encode lewat OffscreenCanvas. */
export function alatGambarBrowser(onProgres: AlatGambar['onProgres']): AlatGambar {
  return {
    async decode(raw, jenis, lebar, tinggi) {
      if (lebar * tinggi > BATAS_PIKSEL_HALAMAN) throw new Error('Gambar terlalu besar untuk dikompres ulang');
      if (jenis === 'jpeg') return createImageBitmap(new Blob([raw as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' }));
      const rgba = keRgba(await inflate(raw), jenis === 'flate-rgb' ? 3 : 1, lebar, tinggi);
      return createImageBitmap(new ImageData(rgba, lebar, tinggi));
    },
    async encodeJpeg(sumber, lebar, tinggi, kualitas) {
      const kanvas = new OffscreenCanvas(lebar, tinggi);
      try {
        const c = kanvas.getContext('2d');
        if (!c) throw new Error('Canvas tidak tersedia di browser ini');
        c.fillStyle = '#fff';
        c.fillRect(0, 0, lebar, tinggi);
        c.imageSmoothingEnabled = true;
        c.imageSmoothingQuality = 'high';
        if (sumber instanceof ImageData) c.putImageData(sumber, 0, 0);
        else c.drawImage(sumber, 0, 0, lebar, tinggi);
        const blob = await kanvas.convertToBlob({ type: 'image/jpeg', quality: kualitas });
        return new Uint8Array(await blob.arrayBuffer());
      } finally {
        kanvas.width = kanvas.height = 0;
      }
    },
    onProgres,
  };
}

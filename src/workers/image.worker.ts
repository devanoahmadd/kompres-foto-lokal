// Web Worker: decode → resize → encode. Tidak ada akses jaringan atau storage di sini.
import { PESAN_TERLALU_BESAR } from '../lib/perangkat';
import { kanvasOffscreen } from './kanvasOffscreen';
import { opsiDecode, prosesGambar } from './prosesGambar';
import type { PermintaanGambar, ResponsGambar } from './protokol';

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<PermintaanGambar>) => void) | null;
  postMessage(pesan: ResponsGambar): void;
};


const RUSAK = 'File rusak atau tidak bisa dibaca';
/** Di atas ini, decode yang gagal kemungkinan besar karena memori, bukan file rusak. */
const PIKSEL_BESAR = 40_000_000;

ctx.onmessage = async (e) => {
  const p = e.data;
  const { id } = p;
  let bitmap: ImageBitmap | null = null;
  try {
    if (p.type === 'info') {
      try {
        bitmap = await createImageBitmap(p.file, { imageOrientation: 'from-image' });
      } catch {
        ctx.postMessage({ type: 'galat', id, pesan: RUSAK });
        return;
      }
      ctx.postMessage({ type: 'info', id, dimensi: { lebar: bitmap.width, tinggi: bitmap.height } });
      return;
    }
    if (p.type === 'thumb') {
      try {
        bitmap = await createImageBitmap(p.file, { imageOrientation: 'from-image', resizeHeight: p.tinggi, resizeQuality: 'medium' });
      } catch {
        ctx.postMessage({ type: 'galat', id, pesan: RUSAK });
        return;
      }
      const kanvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const g = kanvas.getContext('2d');
      if (!g) throw new Error('Kanvas tidak tersedia');
      // Latar putih: PNG transparan tetap terbaca di kartu gelap, dan JPEG tidak punya alfa.
      g.fillStyle = '#fff';
      g.fillRect(0, 0, kanvas.width, kanvas.height);
      g.drawImage(bitmap, 0, 0);
      const blob = await kanvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
      kanvas.width = kanvas.height = 0;
      ctx.postMessage({ type: 'thumb', id, blob });
      return;
    }
    const { file, opsi, dimensiAsli } = p;
    try {
      bitmap = await createImageBitmap(file, opsiDecode(dimensiAsli, opsi.resize));
    } catch {
      const besar = dimensiAsli.lebar * dimensiAsli.tinggi > PIKSEL_BESAR;
      const pesan = besar ? PESAN_TERLALU_BESAR : RUSAK;
      ctx.postMessage({ type: 'galat', id, pesan });
      return;
    }
    const r = await prosesGambar(bitmap, opsi, kanvasOffscreen, dimensiAsli, (langkah) =>
      ctx.postMessage({ type: 'progres', id, langkah }),
    );
    ctx.postMessage({ type: 'selesai', id, ...r });
  } catch (err) {
    const pesan = err instanceof Error ? err.message : 'Gagal memproses gambar';
    ctx.postMessage({ type: 'galat', id, pesan });
  } finally {
    bitmap?.close();
  }
};

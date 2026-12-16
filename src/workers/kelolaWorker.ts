import type { Dimensi } from '../lib/dimensi';
import type { Langkah } from '../lib/targetUkuran';
import type { PermintaanGambar, ResponsGambar } from './protokol';
import { SaluranWorker, type WorkerUntuk } from './saluranWorker';

export type WorkerMirip = WorkerUntuk<PermintaanGambar, ResponsGambar>;
type ResponsAkhir = Exclude<ResponsGambar, { type: 'progres' }>;

/** Tinggi thumbnail kartu Gabung: 2× tinggi tampil 56 px agar tajam di layar HiDPI. */
export const TINGGI_THUMB = 112;

/** Pengelola worker gambar: proses dengan laporan langkah, dan info dimensi. */
export class KelolaWorker extends SaluranWorker<PermintaanGambar, ResponsGambar> {
  /** Id permintaan info negatif agar tidak bentrok dengan id proses dari App. */
  private idInfo = 0;

  async kirim(
    p: Omit<Extract<PermintaanGambar, { type: 'proses' }>, 'type'>,
    onProgres?: (l: Langkah) => void,
  ): Promise<Exclude<ResponsAkhir, { type: 'info' | 'thumb' }>> {
    const r = await this.minta({ type: 'proses', ...p }, onProgres && ((m) => onProgres(m.langkah)));
    if (r.type === 'info' || r.type === 'thumb' || r.type === 'progres') return { type: 'galat', id: p.id, pesan: 'Respons worker tidak sesuai' };
    return r;
  }

  /** Dimensi tampilan file (decode di worker); string berisi pesan galat. */
  async info(file: Blob): Promise<Dimensi | string> {
    const r = await this.minta({ type: 'info', id: --this.idInfo, file });
    if (r.type === 'info') return r.dimensi;
    return r.type === 'galat' ? r.pesan : 'File rusak atau tidak bisa dibaca';
  }

  /**
   * Thumbnail kecil untuk kartu Gabung, supaya 20 foto besar tidak didekode penuh di halaman hanya untuk
   * gambar 44×56 px. null bila gagal: kartu menampilkan kotak polos.
   */
  async thumbnail(file: Blob): Promise<Blob | null> {
    const r = await this.minta({ type: 'thumb', id: --this.idInfo, file, tinggi: TINGGI_THUMB });
    return r.type === 'thumb' ? r.blob : null;
  }
}

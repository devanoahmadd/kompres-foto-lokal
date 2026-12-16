import type { InfoPdfWorker } from '../lib/pdf';
import type { PermintaanPdf, ResponsPdf } from './protokolPdf';
import { SaluranWorker, type WorkerUntuk } from './saluranWorker';

export type WorkerPdfMirip = WorkerUntuk<PermintaanPdf, ResponsPdf>;
export type ProgresPdf = Extract<ResponsPdf, { type: 'progres' }>;

/** Pengelola worker PDF: info dokumen dan proses PDF → gambar/ZIP. */
export class KelolaPdf extends SaluranWorker<PermintaanPdf, ResponsPdf> {
  private idInfo = 0;

  async info(file: Blob): Promise<InfoPdfWorker | string> {
    const r = await this.minta({ type: 'info', id: --this.idInfo, file });
    if (r.type === 'info') return { halaman: r.halaman, ukuranPt: r.ukuranPt, pratinjau: r.pratinjau };
    return r.type === 'galat' ? r.pesan : 'PDF rusak atau tidak bisa dibaca';
  }

  async kirim(
    p: Omit<Extract<PermintaanPdf, { type: 'proses' }>, 'type'>,
    onProgres?: (r: ProgresPdf) => void,
  ): Promise<Extract<ResponsPdf, { type: 'selesai' | 'galat' }>> {
    const r = await this.minta({ type: 'proses', ...p }, onProgres);
    if (r.type === 'selesai' || r.type === 'galat') return r;
    return { type: 'galat', id: p.id, pesan: 'Respons worker tidak sesuai' };
  }

  /** Gabung beberapa file jadi satu PDF (opsional dikompres ke target). */
  async gabung(
    p: Omit<Extract<PermintaanPdf, { type: 'gabung' }>, 'type'>,
    onProgres?: (r: ProgresPdf) => void,
  ): Promise<Extract<ResponsPdf, { type: 'selesai' | 'galat' }>> {
    const r = await this.minta({ type: 'gabung', ...p }, onProgres);
    if (r.type === 'selesai' || r.type === 'galat') return r;
    return { type: 'galat', id: p.id, pesan: 'Respons worker tidak sesuai' };
  }
}

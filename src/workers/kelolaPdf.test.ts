import { describe, expect, it } from 'vitest';
import { opsiPdfAwal } from '../lib/pdf';
import { KelolaPdf, type WorkerPdfMirip } from './kelolaPdf';
import type { PermintaanPdf, ResponsPdf } from './protokolPdf';

class WorkerPalsu implements WorkerPdfMirip {
  onmessage: ((e: MessageEvent<ResponsPdf>) => void) | null = null;
  onerror: ((e: never) => void) | null = null;
  onmessageerror: ((e: never) => void) | null = null;
  terkirim: PermintaanPdf[] = [];
  dihentikan = false;
  postMessage(p: PermintaanPdf) {
    this.terkirim.push(p);
  }
  terminate() {
    this.dihentikan = true;
  }
  balas(r: ResponsPdf) {
    this.onmessage?.({ data: r } as MessageEvent<ResponsPdf>);
  }
}

describe('KelolaPdf', () => {
  it('info: jumlah halaman, ukuran, pratinjau', async () => {
    const w = new WorkerPalsu();
    const k = new KelolaPdf(() => w);
    const r = k.info(new Blob());
    const p = w.terkirim[0]!;
    const pratinjau = new Blob(['x']);
    w.balas({ type: 'info', id: p.id, halaman: 10, ukuranPt: { lebar: 595, tinggi: 842 }, pratinjau });
    expect(await r).toEqual({ halaman: 10, ukuranPt: { lebar: 595, tinggi: 842 }, pratinjau });
  });

  it('proses: progres per halaman diteruskan; batal → galat dan worker dihentikan', async () => {
    const w = new WorkerPalsu();
    const k = new KelolaPdf(() => w);
    const halaman: number[] = [];
    const r = k.kirim({ id: 5, file: new Blob(), nama: 'x.pdf', opsi: opsiPdfAwal() }, (m) => halaman.push(m.halaman));
    w.balas({ type: 'progres', id: 5, halaman: 1, total: 10, langkah: null });
    w.balas({ type: 'progres', id: 5, halaman: 2, total: 10, langkah: null });
    k.batal();
    expect(await r).toEqual({ type: 'galat', id: 5, pesan: 'Dibatalkan' });
    expect(halaman).toEqual([1, 2]);
    expect(w.dihentikan).toBe(true);
  });
});

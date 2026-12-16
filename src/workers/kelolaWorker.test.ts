import { describe, expect, it } from 'vitest';
import { KelolaWorker, TINGGI_THUMB, type WorkerMirip } from './kelolaWorker';
import type { PermintaanGambar, ResponsGambar } from './protokol';

class WorkerPalsu implements WorkerMirip {
  static semua: WorkerPalsu[] = [];
  onmessage: ((e: MessageEvent<ResponsGambar>) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onmessageerror: ((e: unknown) => void) | null = null;
  terkirim: PermintaanGambar[] = [];
  dihentikan = false;
  constructor() {
    WorkerPalsu.semua.push(this);
  }
  postMessage(p: PermintaanGambar) {
    this.terkirim.push(p);
  }
  terminate() {
    this.dihentikan = true;
  }
  balas(r: ResponsGambar) {
    this.onmessage?.({ data: r } as MessageEvent<ResponsGambar>);
  }
}

const buat = () => {
  WorkerPalsu.semua = [];
  return new KelolaWorker(() => new WorkerPalsu());
};
type Proses = Extract<PermintaanGambar, { type: 'proses' }>;
const permintaan = (id: number) => ({ id, file: new Blob(), opsi: {} as Proses['opsi'], dimensiAsli: { lebar: 1, tinggi: 1 } });

describe('KelolaWorker', () => {
  it('mencocokkan respons lewat id', async () => {
    const k = buat();
    const r = k.kirim(permintaan(1));
    WorkerPalsu.semua[0]!.balas({ type: 'galat', id: 1, pesan: 'x' });
    expect(await r).toEqual({ type: 'galat', id: 1, pesan: 'x' });
  });

  it('batal(): menghentikan worker, menolak job tertunda, dan membuat worker baru', async () => {
    const k = buat();
    const r = k.kirim(permintaan(1));
    k.batal();
    expect(await r).toEqual({ type: 'galat', id: 1, pesan: 'Dibatalkan' });
    expect(WorkerPalsu.semua[0]!.dihentikan).toBe(true);
    k.kirim(permintaan(2));
    expect(WorkerPalsu.semua).toHaveLength(2);
    expect(WorkerPalsu.semua[1]!.terkirim.map((p) => p.id)).toEqual([2]);
  });

  it('worker galat: job tertunda gagal dan worker dibuat ulang', async () => {
    const k = buat();
    const r = k.kirim(permintaan(1));
    WorkerPalsu.semua[0]!.onerror?.(new Event('error'));
    expect(await r).toEqual({ type: 'galat', id: 1, pesan: 'Worker berhenti tiba-tiba. Coba lagi.' });
    k.kirim(permintaan(2));
    expect(WorkerPalsu.semua).toHaveLength(2);
  });

  it('messageerror: job tertunda gagal', async () => {
    const k = buat();
    const r = k.kirim(permintaan(1));
    WorkerPalsu.semua[0]!.onmessageerror?.(new Event('messageerror'));
    expect((await r).type).toBe('galat');
  });

  it('hentikan(): menghentikan worker dan menolak job tertunda', async () => {
    const k = buat();
    const r = k.kirim(permintaan(1));
    k.hentikan();
    expect((await r).type).toBe('galat');
    expect(WorkerPalsu.semua[0]!.dihentikan).toBe(true);
  });
});

describe('KelolaWorker.siapkan', () => {
  it('membuat worker lebih awal, sekali saja', () => {
    const k = buat();
    k.siapkan();
    k.siapkan();
    k.kirim(permintaan(1));
    expect(WorkerPalsu.semua).toHaveLength(1);
  });
});

describe('KelolaWorker.info', () => {
  it('mengirim permintaan info dengan id sendiri (negatif) dan mengembalikan dimensi', async () => {
    const k = buat();
    const r = k.info(new Blob());
    const w = WorkerPalsu.semua[0]!;
    const p = w.terkirim[0]!;
    expect(p.type).toBe('info');
    expect(p.id).toBeLessThan(0);
    w.balas({ type: 'info', id: p.id, dimensi: { lebar: 300, tinggi: 200 } });
    expect(await r).toEqual({ lebar: 300, tinggi: 200 });
  });

  it('galat dari worker menjadi pesan', async () => {
    const k = buat();
    const r = k.info(new Blob());
    const w = WorkerPalsu.semua[0]!;
    w.balas({ type: 'galat', id: w.terkirim[0]!.id, pesan: 'File rusak atau tidak bisa dibaca' });
    expect(await r).toBe('File rusak atau tidak bisa dibaca');
  });
});

describe('KelolaWorker.thumbnail', () => {
  it('meminta thumbnail kecil dengan id negatif dan mengembalikan blob', async () => {
    const k = buat();
    const r = k.thumbnail(new Blob());
    const w = WorkerPalsu.semua[0]!;
    const p = w.terkirim[0]!;
    expect(p).toMatchObject({ type: 'thumb', tinggi: TINGGI_THUMB });
    expect(p.id).toBeLessThan(0);
    const blob = new Blob(['x']);
    w.balas({ type: 'thumb', id: p.id, blob });
    expect(await r).toBe(blob);
  });

  it('galat → null (kartu memakai kotak polos)', async () => {
    const k = buat();
    const r = k.thumbnail(new Blob());
    const w = WorkerPalsu.semua[0]!;
    w.balas({ type: 'galat', id: w.terkirim[0]!.id, pesan: 'rusak' });
    expect(await r).toBeNull();
  });
});

describe('KelolaWorker: progres', () => {
  it('meneruskan progres ke callback job yang benar tanpa menyelesaikan promise', async () => {
    const k = buat();
    const log1: number[] = [];
    const log2: number[] = [];
    const r1 = k.kirim(permintaan(1), (l) => log1.push(l.ukuran));
    k.kirim(permintaan(2), (l) => log2.push(l.ukuran));
    const w = WorkerPalsu.semua[0]!;
    const langkah = (ukuran: number) => ({ kualitas: 0.5, dimensi: { lebar: 1, tinggi: 1 }, ukuran, lolos: false });
    w.balas({ type: 'progres', id: 1, langkah: langkah(10) });
    w.balas({ type: 'progres', id: 2, langkah: langkah(20) });
    w.balas({ type: 'progres', id: 1, langkah: langkah(11) });
    let selesai = false;
    void r1.then(() => (selesai = true));
    await Promise.resolve();
    expect(selesai).toBe(false);
    expect(log1).toEqual([10, 11]);
    expect(log2).toEqual([20]);
    w.balas({ type: 'galat', id: 1, pesan: 'x' });
    expect((await r1).type).toBe('galat');
  });
});

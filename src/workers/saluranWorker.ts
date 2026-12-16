/** Bentuk minimum pesan worker: setiap pesan membawa id; galat punya bentuk yang sama di semua protokol. */
export type PesanBerId = { type: string; id: number };
export type GalatWorker = { type: 'galat'; id: number; pesan: string };

/** Bagian dari Worker yang dipakai; memudahkan tes dengan worker palsu. */
export interface WorkerUntuk<Minta, Balas> {
  onmessage: ((e: MessageEvent<Balas>) => void) | null;
  onerror: ((e: never) => void) | null;
  onmessageerror: ((e: never) => void) | null;
  postMessage(p: Minta): void;
  terminate(): void;
}

/**
 * Saluran ke satu worker: mencocokkan respons lewat id, meneruskan pesan `progres` ke callback job,
 * membatalkan job sungguhan (terminate; worker baru dibuat saat dibutuhkan), dan pulih bila worker mati.
 */
export class SaluranWorker<Minta extends PesanBerId, Balas extends PesanBerId> {
  private worker: WorkerUntuk<Minta, Balas> | null = null;
  private readonly tunggu = new Map<number, (r: Balas | GalatWorker) => void>();
  private readonly progres = new Map<number, (r: Extract<Balas, { type: 'progres' }>) => void>();
  private readonly buatWorker: () => WorkerUntuk<Minta, Balas>;

  constructor(buatWorker: () => WorkerUntuk<Minta, Balas>) {
    this.buatWorker = buatWorker;
  }

  /** Mengirim permintaan; promise selesai dengan respons akhir (bukan progres) atau galat. */
  minta(p: Minta, onProgres?: (r: Extract<Balas, { type: 'progres' }>) => void): Promise<Balas | GalatWorker> {
    return new Promise((selesai) => {
      if (onProgres) this.progres.set(p.id, onProgres);
      this.tunggu.set(p.id, (r) => {
        this.progres.delete(p.id);
        selesai(r);
      });
      this.pastikan().postMessage(p);
    });
  }

  /** Membuat worker lebih awal agar proses pertama tidak menunggu worker dimuat. */
  siapkan() {
    this.pastikan();
  }

  /** Batal sungguhan: hentikan pekerjaan yang berjalan; worker baru dibuat saat dibutuhkan. */
  batal() {
    this.matikan('Dibatalkan');
  }

  hentikan() {
    this.matikan('Worker dihentikan');
  }

  private pastikan(): WorkerUntuk<Minta, Balas> {
    if (this.worker) return this.worker;
    const w = this.buatWorker();
    w.onmessage = (e) => {
      const r = e.data;
      if (r.type === 'progres') {
        this.progres.get(r.id)?.(r as Extract<Balas, { type: 'progres' }>);
        return;
      }
      const selesai = this.tunggu.get(r.id);
      this.tunggu.delete(r.id);
      selesai?.(r);
    };
    w.onerror = () => this.matikan('Worker berhenti tiba-tiba. Coba lagi.');
    w.onmessageerror = () => this.matikan('Data dari worker tidak bisa dibaca. Coba lagi.');
    this.worker = w;
    return w;
  }

  private matikan(pesan: string) {
    this.worker?.terminate();
    this.worker = null;
    const tertunda = [...this.tunggu];
    this.tunggu.clear();
    this.progres.clear();
    for (const [id, selesai] of tertunda) selesai({ type: 'galat', id, pesan });
  }
}

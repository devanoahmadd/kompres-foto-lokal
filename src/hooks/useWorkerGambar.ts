import { useEffect, useState } from 'react';
import { KelolaWorker, type WorkerMirip } from '../workers/kelolaWorker';

const buatWorkerGambar = () =>
  new Worker(new URL('../workers/image.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerMirip;

/** Satu pengelola worker gambar per halaman; worker dihentikan saat unmount. */
export function useWorkerGambar(): KelolaWorker {
  const [kelola] = useState(() => new KelolaWorker(buatWorkerGambar));
  useEffect(() => {
    kelola.siapkan();
    return () => kelola.hentikan();
  }, [kelola]);
  return kelola;
}

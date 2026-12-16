import { useEffect, useState } from 'react';
import { KelolaPdf, type WorkerPdfMirip } from '../workers/kelolaPdf';

const buatWorkerPdf = () =>
  new Worker(new URL('../workers/pdf.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerPdfMirip;

/** Pengelola worker PDF; worker (dan pdf.js) baru dimuat saat PDF pertama dipakai. */
export function useWorkerPdf(): KelolaPdf {
  const [kelola] = useState(() => new KelolaPdf(buatWorkerPdf));
  useEffect(() => () => kelola.hentikan(), [kelola]);
  return kelola;
}

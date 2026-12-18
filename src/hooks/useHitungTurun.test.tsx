import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useHitungTurun } from './useHitungTurun';

// Tanpa DOM di vitest: efek (rAF) tidak berjalan di renderToString, jadi yang diuji di sini nilai render
// pertama. Jalannya hitungan per frame diuji di src/lib/hitungTurun.test.ts.
function Uji({ dari, ke }: { dari: number; ke: number | null }) {
  const n = useHitungTurun(dari, ke);
  return <span>{n === null ? 'kosong' : n}</span>;
}

afterEach(() => vi.unstubAllGlobals());

describe('useHitungTurun', () => {
  it('belum ada hasil → null', () => {
    expect(renderToString(<Uji dari={4000} ke={null} />)).toContain('kosong');
  });

  it('render pertama mulai dari ukuran asli', () => {
    expect(renderToString(<Uji dari={4000} ke={1000} />)).toContain('>4000<');
  });

  it('reduced-motion → langsung nilai akhir', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }));
    expect(renderToString(<Uji dari={4000} ke={1000} />)).toContain('>1000<');
  });
});

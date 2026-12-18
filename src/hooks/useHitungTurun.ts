import { useEffect, useState } from 'react';
import { kurangiGerak } from '../lib/gulir';
import { jalankanHitung } from '../lib/hitungTurun';

/**
 * Angka yang menghitung turun dari `dari` ke `ke` (rAF, ease-out). `ke` null → null.
 * Reduced-motion → langsung `ke`. Berubah di tengah → hitungan lama dibatalkan dan mulai lagi dari `dari`.
 */
export function useHitungTurun(dari: number, ke: number | null, durasiMs = 800): number | null {
  // Nilai berjalan disimpan bersama pasangan dari/ke-nya: pasangan baru langsung mulai dari `dari`
  // tanpa setState sinkron di dalam efek.
  const [jalan, setJalan] = useState<{ dari: number; ke: number; nilai: number } | null>(null);

  useEffect(() => {
    if (ke === null) return;
    return jalankanHitung(dari, ke, durasiMs, (nilai) => setJalan({ dari, ke, nilai }), {
      raf: (f) => requestAnimationFrame(f),
      caf: (id) => cancelAnimationFrame(id),
      kurangi: kurangiGerak,
    });
  }, [dari, ke, durasiMs]);

  if (ke === null) return null;
  if (jalan && jalan.dari === dari && jalan.ke === ke) return jalan.nilai;
  return kurangiGerak() ? ke : dari;
}

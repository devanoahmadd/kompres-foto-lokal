/** Angka ukuran hasil "menghitung turun" dari ukuran asli ke ukuran hasil, bersamaan dengan bar ukuran. */

/** Nilai pada waktu relatif t (0–1): ease-out kubik 1-(1-t)^3, dibulatkan ke byte; t ≥ 1 tepat `ke`. */
export function nilaiHitung(dari: number, ke: number, t: number): number {
  if (t >= 1) return ke;
  if (t <= 0) return dari;
  const e = 1 - (1 - t) ** 3;
  return Math.round(dari + (ke - dari) * e);
}

export type Jam = {
  raf: (f: (t: number) => void) => number;
  caf: (id: number) => void;
  kurangi: () => boolean;
};

/**
 * Jalankan hitungan dari → ke selama durasiMs lewat requestAnimationFrame.
 * Reduced-motion: langsung nilai akhir. Mengembalikan fungsi pembatal.
 */
export function jalankanHitung(dari: number, ke: number, durasiMs: number, saatNilai: (n: number) => void, jam: Jam): () => void {
  if (jam.kurangi() || durasiMs <= 0 || dari === ke) {
    saatNilai(ke);
    return () => {};
  }
  let mulai: number | null = null;
  let id: number | null = null;
  const langkah = (t: number) => {
    mulai ??= t;
    const r = (t - mulai) / durasiMs;
    saatNilai(nilaiHitung(dari, ke, r));
    id = r >= 1 ? null : jam.raf(langkah);
  };
  id = jam.raf(langkah);
  return () => {
    if (id !== null) jam.caf(id);
    id = null;
  };
}

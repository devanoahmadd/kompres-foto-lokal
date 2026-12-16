import { useId } from 'react';
import type { KunciBantuan } from '../lib/bantuan';
import type { Panduan } from './idBantuan';

/** Buat satu "?" untuk pilihan `kunci`; teruskan hasilnya ke JudulPilihan/TombolTanya dan PelatBantuan. */
export function usePanduan(kunci: KunciBantuan): Panduan {
  return { kunci, id: useId() };
}

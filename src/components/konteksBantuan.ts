import { createContext } from 'react';
import type { KunciBantuan } from '../lib/bantuan';

export type NilaiBantuan = {
  /** Penanda unik pelat "?" yang sedang terbuka (paling banyak satu). */
  terbuka: string | null;
  terbukaKah: (id: string, kunci: KunciBantuan) => boolean;
  alih: (id: string) => void;
  tutup: () => void;
  /** Pilihan pemilik pelat hilang dari layar → tutup pelatnya bila sedang terbuka. */
  lepas: (id: string) => void;
  /** Membuka laci panduan lengkap, opsional menyorot satu istilah. */
  bukaPanduan: (k?: KunciBantuan) => void;
};

/** Bawaan: semua tertutup, aksi tidak melakukan apa-apa (komponen opsi tetap bisa dirender tanpa provider). */
export const BantuanContext = createContext<NilaiBantuan>({
  terbuka: null,
  terbukaKah: () => false,
  alih: () => {},
  tutup: () => {},
  lepas: () => {},
  bukaPanduan: () => {},
});

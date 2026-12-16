import type { KunciBantuan } from '../lib/bantuan';

/** Satu "?" di layar: kunci teksnya + penanda unik dari useId (aman bila pilihan yang sama tampil dua kali). */
export type Panduan = { kunci: KunciBantuan; id: string };

export const idJudul = (p: Panduan) => `${p.id}judul`;
export const idTanya = (id: string) => `${id}tanya`;
export const idPelat = (p: Panduan) => `${p.id}pelat`;
/** Istilah di laci panduan: lacinya hanya satu, jadi penanda tetap per kunci. */
export const idIstilah = (k: KunciBantuan) => `istilah-${k}`;

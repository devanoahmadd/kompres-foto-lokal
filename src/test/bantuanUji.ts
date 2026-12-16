import type { KunciBantuan } from '../lib/bantuan';
import type { NilaiBantuan } from '../components/konteksBantuan';

/** Nilai context uji: pelat dengan kunci tertentu dianggap terbuka (penanda unik tidak diketahui di tes). */
export const nilaiUji = (kunciTerbuka: KunciBantuan | null): NilaiBantuan => ({
  terbuka: null,
  terbukaKah: (_id, kunci) => kunci === kunciTerbuka,
  alih: () => {},
  tutup: () => {},
  lepas: () => {},
  bukaPanduan: () => {},
});

import { useCallback, useState, type ReactNode } from 'react';
import type { KunciBantuan } from '../lib/bantuan';
import { BantuanContext, type NilaiBantuan } from './konteksBantuan';

type Props = {
  children: ReactNode;
  onBukaPanduan: (k?: KunciBantuan) => void;
  /** Berubah (ganti file / reset) → pelat yang terbuka ditutup. */
  kunciReset: unknown;
};

export default function BantuanProvider({ children, onBukaPanduan, kunciReset }: Props) {
  const [terbuka, setTerbuka] = useState<string | null>(null);
  const [resetLama, setResetLama] = useState(kunciReset);
  if (resetLama !== kunciReset) {
    setResetLama(kunciReset);
    setTerbuka(null);
  }
  const lepas = useCallback((id: string) => setTerbuka((t) => (t === id ? null : t)), []);
  const nilai: NilaiBantuan = {
    terbuka,
    terbukaKah: (id) => terbuka === id,
    // Hanya satu pelat terbuka: menekan yang sama menutup, menekan yang lain mengganti.
    alih: (id) => setTerbuka((t) => (t === id ? null : id)),
    tutup: () => setTerbuka(null),
    lepas,
    bukaPanduan: onBukaPanduan,
  };
  return <BantuanContext value={nilai}>{children}</BantuanContext>;
}

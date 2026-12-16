import { use, type ReactNode } from 'react';
import { BantuanContext } from './konteksBantuan';
import { idTanya } from './idBantuan';

/** <main> aplikasi. Esc di mana pun di dalamnya menutup pelat "?" yang terbuka dan mengembalikan fokus ke tombolnya. */
export default function AreaKerja({ children }: { children: ReactNode }) {
  const { terbuka, tutup } = use(BantuanContext);
  return (
    <main
      className="tata-letak"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || terbuka === null || e.defaultPrevented) return;
        e.preventDefault();
        tutup();
        document.getElementById(idTanya(terbuka))?.focus();
      }}
    >
      {children}
    </main>
  );
}

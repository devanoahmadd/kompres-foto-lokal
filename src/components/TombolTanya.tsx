import { use, useEffect } from 'react';
import { TEKS_BANTUAN } from '../lib/bantuan';
import { BantuanContext } from './konteksBantuan';
import { idPelat, idTanya, type Panduan } from './idBantuan';

/** Tuts bulat "?" di samping judul pilihan; membuka/menutup pelat penjelasan. Taruh di dalam <legend> agar tetap aktif saat fieldset nonaktif. */
export default function TombolTanya({ panduan }: { panduan: Panduan }) {
  const { terbukaKah, alih, lepas } = use(BantuanContext);
  const buka = terbukaKah(panduan.id, panduan.kunci);
  // Tombol hilang (pilihannya disembunyikan) → pelatnya ditutup, agar tidak muncul lagi sendiri nanti.
  useEffect(() => () => lepas(panduan.id), [panduan.id, lepas]);
  return (
    <button
      type="button"
      className="tuts-tanya"
      id={idTanya(panduan.id)}
      aria-expanded={buka}
      // Hanya menunjuk pelat saat pelatnya ada di halaman.
      aria-controls={buka ? idPelat(panduan) : undefined}
      aria-label={`Penjelasan ${TEKS_BANTUAN[panduan.kunci].judul}`}
      onClick={() => alih(panduan.id)}
    >
      ?
    </button>
  );
}

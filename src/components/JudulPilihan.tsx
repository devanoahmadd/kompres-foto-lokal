import { TEKS_BANTUAN } from '../lib/bantuan';
import { idJudul, type Panduan } from './idBantuan';
import TombolTanya from './TombolTanya';

/** Isi <legend>: judul (dipakai fieldset lewat aria-labelledby agar nama grup tidak ikut membaca tombol) + tombol "?". */
export default function JudulPilihan({ panduan }: { panduan: Panduan }) {
  return (
    <>
      <span id={idJudul(panduan)}>{TEKS_BANTUAN[panduan.kunci].judul}</span>
      <TombolTanya panduan={panduan} />
    </>
  );
}

import { use } from 'react';
import { TEKS_BANTUAN, pecahTebal } from '../lib/bantuan';
import { BantuanContext } from './konteksBantuan';
import { idPelat, type Panduan } from './idBantuan';

/** Teks bertanda `**…**` sebagai elemen; bagian tebal jadi <strong>. */
export function TeksTebal({ teks }: { teks: string }) {
  return pecahTebal(teks).map((b, i) => (b.tebal ? <strong key={i}>{b.isi}</strong> : b.isi));
}

/** Pelat gelap tepat di bawah pilihan; hanya dirender saat terbuka. Esc ditangani AreaKerja. */
export default function PelatBantuan({ panduan }: { panduan: Panduan }) {
  const { terbukaKah, bukaPanduan } = use(BantuanContext);
  if (!terbukaKah(panduan.id, panduan.kunci)) return null;
  return (
    <div className="pelat-bantuan" id={idPelat(panduan)}>
      <p>
        <TeksTebal teks={TEKS_BANTUAN[panduan.kunci].teks} />
      </p>
      <button type="button" className="tautan-pelat" onClick={() => bukaPanduan(panduan.kunci)}>
        Selengkapnya di panduan
      </button>
    </div>
  );
}

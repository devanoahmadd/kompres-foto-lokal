import { useId, useState, type CSSProperties } from 'react';
import type { Dimensi } from '../lib/dimensi';
import { formatBytes } from '../lib/formatBytes';
import { labelPerubahan } from '../lib/labelPerubahan';
import { useHitungTurun } from '../hooks/useHitungTurun';

type Props = {
  asliUrl: string;
  hasilUrl: string | null;
  dimensiAsli: Dimensi;
  ukuranAsli: number;
  ukuranHasil: number | null;
  dimensiHasil: Dimensi | null;
  /** Pengganti teks dimensi (misal "10 halaman" untuk PDF). */
  keteranganAsli?: string;
  keteranganHasil?: string;
  altAsli?: string;
  altHasil?: string;
  /** Tampilkan garis pindai di atas foto (selama proses). */
  memindai?: boolean;
};

export default function PreviewCompare({
  asliUrl,
  hasilUrl,
  dimensiAsli,
  ukuranAsli,
  ukuranHasil,
  dimensiHasil,
  keteranganAsli,
  keteranganHasil,
  altAsli = 'Foto asli',
  altHasil = 'Foto hasil',
  memindai = false,
}: Props) {
  const id = useId();
  const [posisi, setPosisi] = useState(50);
  const adaHasil = hasilUrl !== null && ukuranHasil !== null && dimensiHasil !== null;
  // Angka hasil menghitung turun dari ukuran asli (bersamaan dengan bar); pembaca layar hanya mendapat nilai akhir.
  const berjalan = useHitungTurun(ukuranAsli, adaHasil ? ukuranHasil : null);

  return (
    <section className="bagian preview" aria-labelledby={`${id}-judul`}>
      <h2 id={`${id}-judul`}>Sebelum / sesudah</h2>
      <div
        className="bingkai"
        style={
          {
            aspectRatio: `${dimensiAsli.lebar} / ${dimensiAsli.tinggi}`,
            '--rasio': dimensiAsli.lebar / dimensiAsli.tinggi,
          } as CSSProperties
        }
      >
        <img src={asliUrl} alt={altAsli} className="bingkai-gambar" />
        {adaHasil && (
          <img
            src={hasilUrl}
            alt={altHasil}
            className="bingkai-gambar bingkai-hasil"
            style={{ clipPath: `inset(0 0 0 ${posisi}%)` }}
          />
        )}
        {memindai && <span className="garis-pindai" aria-hidden="true" />}
        {adaHasil && <span className="bingkai-garis" style={{ left: `${posisi}%` }} aria-hidden="true" />}
      </div>

      {adaHasil && (
        <div className="baris-kenop">
          <label htmlFor={`${id}-geser`}>Geser untuk membandingkan</label>
          <input
            type="range"
            id={`${id}-geser`}
            min={0}
            max={100}
            value={posisi}
            onChange={(e) => setPosisi(Number(e.currentTarget.value))}
          />
        </div>
      )}

      <dl className="layar-angka">
        <div>
          <dt>Asli</dt>
          <dd className="angka">
            {formatBytes(ukuranAsli)}
            {adaHasil && <span className="bar-ukuran asli" style={{ '--isi': 1 } as CSSProperties} aria-hidden="true" />}
          </dd>
          <dd className="angka redup">{keteranganAsli ?? `${dimensiAsli.lebar} × ${dimensiAsli.tinggi}`}</dd>
        </div>
        {adaHasil && (
          <div>
            <dt>Hasil</dt>
            <dd className="angka sinyal">
              <span aria-hidden="true">{formatBytes(berjalan ?? ukuranHasil)}</span>
              <span className="visual-tersembunyi">{formatBytes(ukuranHasil)}</span>
              <span
                className="bar-ukuran hasil"
                style={{ '--isi': Math.min(1, Math.round((ukuranHasil / ukuranAsli) * 1000) / 1000) } as CSSProperties}
                aria-hidden="true"
              />
            </dd>
            <dd className="angka redup">{keteranganHasil ?? `${dimensiHasil.lebar} × ${dimensiHasil.tinggi}`}</dd>
          </div>
        )}
        {adaHasil && (
          <div>
            <dt>Perubahan</dt>
            <dd className="angka">{labelPerubahan(ukuranAsli, ukuranHasil)}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}

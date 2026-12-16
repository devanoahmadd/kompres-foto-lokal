import { useId } from 'react';
import type { Hasil } from '../lib/alur';
import { formatBytes } from '../lib/formatBytes';

type Props = {
  hasil: Hasil | null;
  url: string | null;
  onReset: () => void;
  /** Kompres PDF mode teks tak mencapai target: proses ulang dengan mode "Pasti di bawah target". */
  onCobaPasti?: () => void;
};

export default function DownloadBar({ hasil, url, onReset, onCobaPasti }: Props) {
  const judulId = useId();
  return (
    <section className={hasil && url ? 'bagian unduh siap' : 'bagian unduh'} aria-labelledby={judulId}>
      <h2 id={judulId} className="visual-tersembunyi">
        Unduh hasil
      </h2>
      {hasil && url && (
        <p className="unduh-nama">
          <span>{hasil.nama}</span> <span className="angka">{formatBytes(hasil.ukuran)}</span>
        </p>
      )}
      {hasil?.peringatan && (
        <div className="peringatan-target">
          <p>{hasil.peringatan}</p>
          {onCobaPasti && (
            <button type="button" className="tombol tombol-sekunder" onClick={onCobaPasti}>
              Coba dengan &quot;Pasti di bawah target&quot;
            </button>
          )}
        </div>
      )}
      <div className="unduh-tombol">
        {hasil && url && (
          <a className="tombol tombol-utama" href={url} download={hasil.nama}>
            Unduh
          </a>
        )}
        <button type="button" className="tombol tombol-sekunder" onClick={onReset}>
          Mulai lagi
        </button>
      </div>
    </section>
  );
}

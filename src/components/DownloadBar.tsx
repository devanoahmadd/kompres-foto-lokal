import { useId } from 'react';
import type { Hasil } from '../lib/alur';
import { formatBytes } from '../lib/formatBytes';

type Props = {
  hasil: Hasil | null;
  url: string | null;
  onReset: () => void;
  /** Kompres PDF mode teks tak mencapai target: proses ulang dengan mode "Pasti di bawah target". */
  onCobaPasti?: () => void;
  /** HP: kembali ke panel opsi (di bawah area kerja) untuk mengubah pilihan lalu Proses lagi. */
  onUbahPilihan?: () => void;
};

export default function DownloadBar({ hasil, url, onReset, onCobaPasti, onUbahPilihan }: Props) {
  const judulId = useId();
  const siap = hasil !== null && url !== null;
  // Tanda selesai hanya untuk hasil yang benar-benar sesuai; hasil berperingatan tidak dirayakan.
  const tuntas = siap && !hasil.peringatan;
  return (
    <section className={hasil && url ? 'bagian unduh siap' : 'bagian unduh'} aria-labelledby={judulId}>
      <h2 id={judulId} className="visual-tersembunyi">
        Unduh hasil
      </h2>
      {tuntas && <p className="unduh-selesai">✓ Selesai</p>}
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
          <a className={`tombol tombol-utama${tuntas ? ' menyala-sekali' : ''}`} href={url} download={hasil.nama}>
            Unduh
          </a>
        )}
        <button type="button" className="tombol tombol-sekunder" onClick={onReset}>
          Mulai lagi
        </button>
      </div>
      {siap && onUbahPilihan && (
        <button type="button" className="tombol tombol-sekunder tombol-ubah-pilihan" onClick={onUbahPilihan}>
          Ubah pilihan ↓
        </button>
      )}
    </section>
  );
}

import type { DragEvent } from 'react';
import { useObjectUrl } from '../hooks/useObjectUrl';
import { formatBytes } from '../lib/formatBytes';
import type { ItemGabung } from '../lib/gabung';

export type AksiKartu = 'naik' | 'turun' | 'hapus';

type Props = {
  item: ItemGabung;
  nomor: number;
  pertama: boolean;
  terakhir: boolean;
  nonaktif: boolean;
  diseret: boolean;
  onPindah: (arah: -1 | 1) => void;
  onHapus: () => void;
  onSeretMulai: (e: DragEvent<HTMLLIElement>) => void;
  onSeretAkhir: () => void;
  onLepas: (e: DragEvent<HTMLLIElement>) => void;
};

/** Satu file di daftar Gabung: thumbnail kecil (Object URL milik kartu ini), nama, halaman, tombol urutan. */
export default function KartuGabung({ item, nomor, pertama, terakhir, nonaktif, diseret, onPindah, onHapus, onSeretMulai, onSeretAkhir, onLepas }: Props) {
  // Hanya thumbnail kecil (PDF: halaman 1, foto: buatan worker); file asli tidak didekode di halaman.
  const url = useObjectUrl(item.pratinjau);
  return (
    <li
      className={`kartu-gabung${diseret ? ' diseret' : ''}`}
      data-id={item.id}
      draggable={!nonaktif}
      onDragStart={onSeretMulai}
      onDragEnd={onSeretAkhir}
      onDragOver={(e) => {
        if (!nonaktif) e.preventDefault();
      }}
      onDrop={onLepas}
    >
      <span className="kartu-nomor angka" aria-hidden="true">
        {nomor}
      </span>
      {url ? <img className="kartu-thumb" src={url} alt="" /> : <span className="kartu-thumb" />}
      <span className="kartu-teks">
        <span className="kartu-nama">{item.nama}</span>
        <span className="kartu-info angka">
          {`${item.jenis.toUpperCase()} · ${item.halaman} halaman · ${formatBytes(item.ukuran)}`}
        </span>
      </span>
      <span className="kartu-aksi">
        <button type="button" className="tombol-ikon" data-aksi="naik" aria-label={`Naikkan ${item.nama}`} disabled={nonaktif || pertama} onClick={() => onPindah(-1)}>
          ↑
        </button>
        <button type="button" className="tombol-ikon" data-aksi="turun" aria-label={`Turunkan ${item.nama}`} disabled={nonaktif || terakhir} onClick={() => onPindah(1)}>
          ↓
        </button>
        <button type="button" className="tombol-ikon" data-aksi="hapus" aria-label={`Hapus ${item.nama}`} disabled={nonaktif} onClick={onHapus}>
          ×
        </button>
      </span>
    </li>
  );
}

import { useId, useState, type DragEvent } from 'react';

type Props = {
  /** Satu file → kompres/ubah; beberapa file → Gabung. */
  onFiles: (files: File[]) => void;
  nonaktif: boolean;
  pesan?: string;
  /** Selama file dibaca (nonaktif): batalkan pembacaan. */
  onBatal?: () => void;
};

/** Area drop untuk satu atau beberapa file. Bisa dipakai dengan mouse, drag & drop, atau keyboard (Tab + Enter). */
export default function DropZone({ onFiles, nonaktif, pesan, onBatal }: Props) {
  const judulId = useId();
  const inputId = useId();
  const [aktif, setAktif] = useState(false);

  const pilih = (files: FileList | null) => {
    const daftar = [...(files ?? [])];
    if (daftar.length) onFiles(daftar);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setAktif(false);
    if (!nonaktif) pilih(e.dataTransfer.files);
  };

  return (
    <section
      className={`bagian bagian-drop${aktif ? ' aktif' : ''}`}
      aria-labelledby={judulId}
      onDragOver={(e) => {
        e.preventDefault();
        if (!nonaktif) setAktif(true);
      }}
      onDragLeave={() => setAktif(false)}
      onDrop={onDrop}
    >
      <svg className="garis-semut" aria-hidden="true">
        <rect rx="11" ry="11" />
      </svg>
      {['ki-at', 'ka-at', 'ki-bw', 'ka-bw'].map((p) => (
        <span key={p} className={`sudut-bidik ${p}`} aria-hidden="true" />
      ))}
      <h2 id={judulId}>Taruh foto atau PDF di sini</h2>
      <p className="drop-bantuan">JPG, PNG, atau PDF, maksimal 50 MB. Beberapa file sekaligus digabung jadi satu PDF.</p>
      <label htmlFor={inputId} className="tombol tombol-sekunder">
        Pilih file
      </label>
      <input
        id={inputId}
        className="visual-tersembunyi"
        type="file"
        multiple
        accept="image/jpeg,image/png,application/pdf"
        disabled={nonaktif}
        onChange={(e) => {
          pilih(e.currentTarget.files);
          e.currentTarget.value = '';
        }}
      />
      {nonaktif && onBatal && (
        <p className="drop-membaca">
          <span>Membaca file…</span>
          <button type="button" className="tombol tombol-sekunder" onClick={onBatal}>
            Batal
          </button>
        </p>
      )}
      {pesan && (
        <p className="drop-pesan" role="alert">
          {pesan}
        </p>
      )}
    </section>
  );
}

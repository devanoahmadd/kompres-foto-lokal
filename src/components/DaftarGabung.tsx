import { useEffect, useId, useRef, useState, type DragEvent } from 'react';
import type { ItemGabung } from '../lib/gabung';
import PelatBantuan from './PelatBantuan';
import TombolTanya from './TombolTanya';
import { usePanduan } from './usePanduan';
import KartuGabung, { type AksiKartu } from './KartuGabung';

type Props = {
  item: ItemGabung[];
  nonaktif: boolean;
  onPindah: (id: number, arah: -1 | 1) => void;
  onPindahKe: (id: number, ke: number) => void;
  onHapus: (id: number) => void;
  onTambah: (files: File[]) => void;
};

/** Ke mana fokus keyboard pindah setelah daftar berubah: tombol di kartu tertentu, atau input "Tambah file". */
type TujuanFokus = { id: number; aksi: AksiKartu } | 'tambah';

/** Tombol cadangan bila tombol tujuan jadi tidak aktif (mis. ↑ setelah kartu sampai di nomor 1). */
const URUTAN_CADANGAN: Record<AksiKartu, AksiKartu[]> = {
  naik: ['naik', 'turun', 'hapus'],
  turun: ['turun', 'naik', 'hapus'],
  hapus: ['hapus'],
};

const bawaFile = (e: DragEvent) => e.dataTransfer.types.includes('Files');

/**
 * Urutan file yang akan digabung. Urutan diubah dengan tombol (keyboard) atau seret-lepas (mouse);
 * file dari folder yang dilepas di area ini ikut ditambahkan. Setelah pindah/hapus, fokus tetap di
 * kartu yang sama (atau tetangganya) dan posisi barunya diumumkan ke pembaca layar.
 */
export default function DaftarGabung({ item, nonaktif, onPindah, onPindahKe, onHapus, onTambah }: Props) {
  const judulId = useId();
  const inputId = useId();
  const pUrutan = usePanduan('urutan');
  const [diseret, setDiseret] = useState<number | null>(null);
  const [terimaFile, setTerimaFile] = useState(false);
  const [pengumuman, setPengumuman] = useState('');
  const daftarRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fokusBerikut = useRef<TujuanFokus | null>(null);

  useEffect(() => {
    const tujuan = fokusBerikut.current;
    fokusBerikut.current = null;
    if (!tujuan) return;
    if (tujuan === 'tambah') {
      inputRef.current?.focus();
      return;
    }
    const kartu = daftarRef.current?.querySelector(`[data-id="${tujuan.id}"]`);
    for (const aksi of URUTAN_CADANGAN[tujuan.aksi]) {
      const tombol = kartu?.querySelector<HTMLButtonElement>(`[data-aksi="${aksi}"]`);
      if (tombol && !tombol.disabled) {
        tombol.focus();
        return;
      }
    }
  }, [item]);

  return (
    <section
      className={`bagian daftar-gabung${terimaFile ? ' terima-file' : ''}`}
      aria-labelledby={judulId}
      onDragOver={(e) => {
        if (!bawaFile(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = nonaktif ? 'none' : 'copy';
        if (!nonaktif) setTerimaFile(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setTerimaFile(false);
      }}
      onDrop={(e) => {
        if (!bawaFile(e)) return;
        // Tanpa ini browser membuka file di tab dan daftar hilang.
        e.preventDefault();
        setTerimaFile(false);
        const files = [...e.dataTransfer.files];
        if (!nonaktif && files.length) onTambah(files);
      }}
    >
      <div className="judul-tanya">
        <h2 id={judulId}>Urutan halaman di PDF hasil</h2>
        <TombolTanya panduan={pUrutan} />
      </div>
      <PelatBantuan panduan={pUrutan} />
      <ol className="kartu-daftar" ref={daftarRef}>
        {item.map((x, i) => (
          <KartuGabung
            key={x.id}
            item={x}
            nomor={i + 1}
            pertama={i === 0}
            terakhir={i === item.length - 1}
            nonaktif={nonaktif}
            diseret={diseret === x.id}
            onPindah={(arah) => {
              fokusBerikut.current = { id: x.id, aksi: arah < 0 ? 'naik' : 'turun' };
              setPengumuman(`${x.nama} sekarang nomor ${i + arah + 1}`);
              onPindah(x.id, arah);
            }}
            onHapus={() => {
              const tetangga = item[i + 1] ?? item[i - 1];
              fokusBerikut.current = tetangga ? { id: tetangga.id, aksi: 'hapus' } : 'tambah';
              setPengumuman(`${x.nama} dihapus`);
              onHapus(x.id);
            }}
            onSeretMulai={(e) => {
              e.dataTransfer.effectAllowed = 'move';
              setDiseret(x.id);
            }}
            onSeretAkhir={() => setDiseret(null)}
            onLepas={(e) => {
              if (diseret === null) return; // file dari folder: ditangani section
              e.preventDefault();
              const asal = item.find((y) => y.id === diseret);
              if (asal) setPengumuman(`${asal.nama} sekarang nomor ${i + 1}`);
              onPindahKe(diseret, i);
              setDiseret(null);
            }}
          />
        ))}
      </ol>
      <label htmlFor={inputId} className={`tombol tombol-sekunder${nonaktif ? ' mati' : ''}`}>
        Tambah file
      </label>
      <input
        id={inputId}
        ref={inputRef}
        className="visual-tersembunyi"
        type="file"
        multiple
        accept="image/jpeg,image/png,application/pdf"
        disabled={nonaktif}
        onChange={(e) => {
          const files = [...(e.currentTarget.files ?? [])];
          e.currentTarget.value = '';
          if (files.length) onTambah(files);
        }}
      />
      <p className="visual-tersembunyi" aria-live="polite">
        {pengumuman}
      </p>
    </section>
  );
}

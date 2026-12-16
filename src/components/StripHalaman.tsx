type Props = {
  total: number;
  /** Halaman yang sedang diproses (1-based); null bila belum/tidak memproses. */
  ke: number | null;
  selesai: boolean;
};

const UBIN_MAKS = 12;

/** Deret ubin halaman PDF yang menyala satu per satu. Hiasan: progres terbaca lewat progressbar dan status. */
export default function StripHalaman({ total, ke, selesai }: Props) {
  const tampil = Math.min(total, UBIN_MAKS);
  const sisa = total - tampil;
  const kelas = (i: number) => {
    const no = i + 1;
    if (selesai || (ke !== null && no < ke)) return 'ubin selesai';
    if (ke !== null && no === ke) return 'ubin aktif';
    return 'ubin';
  };
  return (
    <div className="strip-halaman" aria-hidden="true">
      {Array.from({ length: tampil }, (_, i) => (
        <span key={i} className={kelas(i)} />
      ))}
      {sisa > 0 && <span className="strip-sisa angka">{`+${sisa}`}</span>}
    </div>
  );
}

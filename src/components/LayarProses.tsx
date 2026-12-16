import { formatBytes } from '../lib/formatBytes';
import { formatKualitas } from '../lib/formatKualitas';
import type { Langkah } from '../lib/targetUkuran';

type Props = {
  log: Langkah[];
  /** Target dalam byte; null bila target ukuran tidak aktif. */
  target: number | null;
  /**
   * PDF: halaman yang sedang diproses. Gabung: satuan 'file' selama menggabungkan; ke = 0 menandai awal
   * tahap kompres hasil gabungan (jumlah langkahnya belum diketahui).
   */
  halaman?: { ke: number; total: number; satuan?: 'file' | 'halaman' } | null;
};

const BARIS_MAKS = 6;

function teksLangkah(l: Langkah): string {
  const kiri = l.kualitas === null ? `${l.dimensi.lebar} × ${l.dimensi.tinggi}` : `kualitas ${formatKualitas(l.kualitas)}`;
  return `${kiri} → ${formatBytes(l.ukuran)} ${l.lolos ? '✓' : '✗'}`;
}

/** Layar digital selama proses: log langkah nyata dari worker dan bar sibuk. */
export default function LayarProses({ log, target, halaman = null }: Props) {
  const teksHalaman = !halaman
    ? null
    : halaman.ke === 0
      ? 'Mengompres hasil gabungan'
      : `${halaman.satuan === 'file' ? 'File' : 'Halaman'} ${halaman.ke} dari ${halaman.total}`;
  const teksStatus = target === null ? 'Memproses' : `Langkah ${log.length}, mencari hasil di bawah ${formatBytes(target)}`;
  const teksBar = teksHalaman ? `${teksHalaman}. ${teksStatus}` : teksStatus;
  const terakhir = log.slice(-BARIS_MAKS);
  const awal = log.length - terakhir.length;

  return (
    <div className="layar-proses">
      {teksHalaman && <div className="layar-proses-halaman angka">{teksHalaman}</div>}
      <div className="layar-proses-kepala">
        <span>{target === null ? 'Memproses' : `Mencari di bawah ${formatBytes(target)}`}</span>
        {target !== null && <span className="angka">{`Langkah ${log.length}`}</span>}
      </div>
      {/* Tanpa aria-valuenow untuk langkah: jumlahnya tidak diketahui di awal. Halaman PDF diketahui totalnya. */}
      <div
        className="layar-proses-bar"
        role="progressbar"
        aria-label="Progres proses"
        aria-valuetext={teksBar}
        aria-valuemin={halaman ? 0 : undefined}
        aria-valuemax={halaman?.total}
        aria-valuenow={halaman?.ke}
      >
        <span />
      </div>
      {terakhir.length > 0 && (
        <ol className="layar-proses-log angka" start={awal + 1}>
          {terakhir.map((l, i) => (
            <li key={awal + i} className={l.lolos ? 'lolos' : undefined}>
              {teksLangkah(l)}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

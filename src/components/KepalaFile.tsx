import { formatBytes } from '../lib/formatBytes';

type Props = {
  nama: string;
  ukuran: number;
  keterangan: string;
  status: 'dimuat' | 'memproses' | 'selesai' | 'galat';
};

/** Strip kepala area kerja: LED status, nama file, ukuran, dan dimensi/jumlah halaman. */
export default function KepalaFile({ nama, ukuran, keterangan, status }: Props) {
  return (
    <div className="kepala-file">
      <span className={`led led-${status}`} aria-hidden="true" />
      <span className="kepala-file-nama">{nama}</span>
      <span className="kepala-file-info angka">
        {formatBytes(ukuran)} · {keterangan}
      </span>
    </div>
  );
}

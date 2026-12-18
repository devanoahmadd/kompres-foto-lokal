import { useId } from 'react';
import type { OpsiPdf } from '../lib/pdf';
import type { ArahHalaman, TataGabung, UkuranHalaman } from '../lib/tataHalaman';
import KontrolUkuran from './KontrolUkuran';
import PilihanModeKompres from './PilihanModeKompres';
import TombolTanya from './TombolTanya';
import type { KunciBantuan } from '../lib/bantuan';
import JudulPilihan from './JudulPilihan';
import PelatBantuan from './PelatBantuan';
import { usePanduan } from './usePanduan';
import { idJudul } from './idBantuan';

type Props = {
  opsi: OpsiPdf;
  tata: TataGabung;
  /** Ada foto di daftar; tanpa foto, Tepi foto tidak relevan dan disembunyikan. */
  adaFoto: boolean;
  jumlahFile: number;
  halaman: number;
  ukuranTotal: number;
  nonaktif: boolean;
  onUbah: (o: Partial<OpsiPdf>) => void;
  onUbahTata: (t: Partial<TataGabung>) => void;
};

const UKURAN: ReadonlyArray<[UkuranHalaman, string]> = [
  ['otomatis', 'Otomatis'],
  ['a4', 'A4'],
  ['f4', 'F4'],
  ['letter', 'Letter'],
  ['asli', 'Ikuti asli'],
];
const ARAH: ReadonlyArray<[ArahHalaman, string]> = [
  ['otomatis', 'Otomatis'],
  ['tegak', 'Tegak'],
  ['mendatar', 'Mendatar'],
];
const TEPI: ReadonlyArray<[0 | 1, string]> = [
  [0, 'Tanpa tepi'],
  [1, '1 cm'],
];

function teksBantu(t: TataGabung): string {
  if (t.ukuran === 'otomatis') return 'Halaman PDF tetap ukurannya; foto mengikuti ukuran PDF pertama (A4 bila tidak ada PDF).';
  if (t.ukuran === 'asli') return 'Halaman PDF disalin apa adanya; setiap foto jadi satu halaman seukuran fotonya.';
  const nama = UKURAN.find(([u]) => u === t.ukuran)?.[1] ?? '';
  return `Semua halaman dijadikan ${nama}; isi diperkecil supaya pas, tidak terpotong.`;
}

/** Sekelompok tombol radio fisik dengan legend; nilai disimpan sebagai string di DOM. */
function Pilihan<T extends string | number>(p: {
  bantuan: KunciBantuan;
  nama: string;
  pilihan: ReadonlyArray<[T, string]>;
  nilai: T;
  nonaktif?: boolean;
  bantuId?: string;
  kelas?: string;
  onPilih: (v: T) => void;
}) {
  const panduan = usePanduan(p.bantuan);
  return (
    <>
    <fieldset disabled={p.nonaktif} aria-labelledby={idJudul(panduan)} aria-describedby={p.bantuId}>
      <legend>
        <JudulPilihan panduan={panduan} />
      </legend>
      <div className={p.kelas ? `pilihan-fisik ${p.kelas}` : 'pilihan-fisik'}>
        {p.pilihan.map(([v, label]) => (
          <span key={String(v)}>
            <input type="radio" id={`${p.nama}-${v}`} name={p.nama} value={String(v)} checked={p.nilai === v} onChange={() => p.onPilih(v)} />
            <label htmlFor={`${p.nama}-${v}`}>{label}</label>
          </span>
        ))}
      </div>
    </fieldset>
    <PelatBantuan panduan={panduan} />
    </>
  );
}

/** Opsi Gabung: tata halaman hasil, bookmark, dan (opsional) batas ukuran dengan dua cara kompres PDF. */
export default function GabungOptions({ opsi, tata, adaFoto, jumlahFile, halaman, ukuranTotal, nonaktif, onUbah, onUbahTata }: Props) {
  const id = useId();
  const pBookmark = usePanduan('bookmark');
  const asli = tata.ukuran === 'asli';
  // Arah tidak berpengaruh bila halaman mengikuti file asli, atau di Otomatis tanpa foto (PDF memakai arah aslinya).
  const alasanMati = asli
    ? 'Arah dan tepi mengikuti file asli. Pilih A4, F4, atau Letter untuk mengaturnya.'
    : tata.ukuran === 'otomatis' && !adaFoto
      ? 'Di Otomatis, halaman PDF memakai arah aslinya. Pilih A4, F4, atau Letter untuk mengaturnya.'
      : null;
  return (
    <section className="bagian opsi" aria-labelledby={`${id}-judul`}>
      <h2 id={`${id}-judul`}>Opsi gabung</h2>
      <p className="angka">{`${jumlahFile} file → 1 PDF, ${halaman} halaman`}</p>
      <div className="tata-gabung">
        <Pilihan bantuan="ukuranHalaman" nama={`${id}-ukuran`} pilihan={UKURAN} nilai={tata.ukuran} nonaktif={nonaktif} bantuId={`${id}-bantu`} kelas="pilihan-ukuran" onPilih={(ukuran) => onUbahTata({ ukuran })} />
        <Pilihan bantuan="arah" nama={`${id}-arah`} pilihan={ARAH} nilai={tata.arah}
          nonaktif={nonaktif || alasanMati !== null}
          bantuId={alasanMati ? `${id}-mati` : undefined}
          onPilih={(arah) => onUbahTata({ arah })}
        />
        {adaFoto && (
          <Pilihan
            bantuan="tepiFoto"
            nama={`${id}-tepi`}
            pilihan={TEPI}
            nilai={tata.tepiCm}
            nonaktif={nonaktif || asli}
            bantuId={asli ? `${id}-mati` : undefined}
            onPilih={(tepiCm) => onUbahTata({ tepiCm })}
          />
        )}
        {alasanMati && (
          <p className="redup" id={`${id}-mati`}>
            {alasanMati}
          </p>
        )}
      </div>
      <p className="redup" id={`${id}-bantu`}>
        {teksBantu(tata)}
      </p>
      <span className="saklar">
        <input
          type="checkbox"
          id={`${id}-bookmark`}
          checked={tata.bookmark}
          disabled={nonaktif}
          onChange={(e) => onUbahTata({ bookmark: e.currentTarget.checked })}
        />
        <label htmlFor={`${id}-bookmark`}>Bookmark per file</label>
        <TombolTanya panduan={pBookmark} />
      </span>
      <PelatBantuan panduan={pBookmark} />
      {opsi.targetKb !== null && <PilihanModeKompres opsi={opsi} nonaktif={nonaktif} onUbah={onUbah} />}
      <KontrolUkuran
        kualitas={opsi.kualitas}
        targetKb={opsi.targetKb}
        lossy={false}
        nonaktif={nonaktif}
        labelTarget="Target maksimum file"
        labelTanpaBatas="Tanpa batas"
        ukuranAsli={ukuranTotal}
        onUbah={onUbah}
      />
    </section>
  );
}

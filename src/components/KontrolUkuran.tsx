import { useId } from 'react';
import { formatBytes } from '../lib/formatBytes';
import { PRESET_KB } from '../lib/kenop';
import Kenop from './Kenop';
import LayarDigital from './LayarDigital';
import JudulPilihan from './JudulPilihan';
import PelatBantuan from './PelatBantuan';
import { usePanduan } from './usePanduan';
import { idJudul } from './idBantuan';

type Props = {
  kualitas: number;
  targetKb: number | null;
  /** false untuk PNG: tanpa slider kualitas. */
  lossy: boolean;
  nonaktif: boolean;
  labelTarget: string;
  /** Ukuran file asli (byte) untuk meter dan "hemat X%"; tidak diisi untuk target per halaman PDF. */
  ukuranAsli?: number;
  onUbah: (o: { kualitas?: number; targetKb?: number | null }) => void;
};

const TARGET_AWAL = 200;

/** Kualitas manual, atau target ukuran file (kualitas dicari otomatis). Dipakai opsi gambar dan PDF. */
export default function KontrolUkuran({ kualitas, targetKb, lossy, nonaktif, labelTarget, ukuranAsli, onUbah }: Props) {
  const id = useId();
  const pUkuranFile = usePanduan('ukuranFile');
  const rasio = targetKb !== null && ukuranAsli ? (targetKb * 1024) / ukuranAsli : undefined;
  const [angka = '', satuan = ''] = targetKb === null ? [] : formatBytes(targetKb * 1024).split(' ');
  return (
    <>
    <fieldset disabled={nonaktif} aria-labelledby={idJudul(pUkuranFile)}>
      <legend>
        <JudulPilihan panduan={pUkuranFile} />
      </legend>
      {lossy && targetKb === null && (
        <div className="baris-kenop">
          <label htmlFor={`${id}-kualitas`}>Kualitas</label>
          <input
            type="range"
            id={`${id}-kualitas`}
            min={10}
            max={100}
            step={1}
            value={Math.round(kualitas * 100)}
            onChange={(e) => onUbah({ kualitas: Number(e.currentTarget.value) / 100 })}
          />
          <output htmlFor={`${id}-kualitas`} className="angka">
            {Math.round(kualitas * 100)}%
          </output>
        </div>
      )}

      <span className="saklar">
        <input
          type="checkbox"
          id={`${id}-batasi`}
          checked={targetKb !== null}
          onChange={(e) => onUbah({ targetKb: e.currentTarget.checked ? TARGET_AWAL : null })}
        />
        <label htmlFor={`${id}-batasi`}>Batasi ukuran file</label>
      </span>

      {targetKb !== null && (
        <>
          <LayarDigital
            angka={angka}
            satuan={satuan}
            meter={rasio === undefined ? undefined : Math.min(1, rasio)}
            catatan={rasio !== undefined && rasio < 1 ? `hemat ${Math.round((1 - rasio) * 100)}%` : undefined}
          />
          <p className="judul-kecil" id={`${id}-judul-preset`}>
            Pilih target:
          </p>
          <div className="pilihan-fisik pilihan-preset" role="radiogroup" aria-labelledby={`${id}-judul-preset`}>
            {PRESET_KB.map((kb) => (
              <span key={kb}>
                <input
                  type="radio"
                  id={`${id}-p-${kb}`}
                  name={`${id}-preset`}
                  checked={targetKb === kb}
                  value={kb}
                  onChange={() => onUbah({ targetKb: kb })}
                />
                <label htmlFor={`${id}-p-${kb}`}>{formatBytes(kb * 1024)}</label>
              </span>
            ))}
          </div>
          <p className="judul-kecil">Atau putar untuk angka lain:</p>
          <Kenop nilai={targetKb} label={labelTarget} nonaktif={nonaktif} keterangan={`${id}-bantu`} onUbah={(kb) => onUbah({ targetKb: kb })} />
          <p className="redup" id={`${id}-bantu`}>
            Tingkat kompresi dicari otomatis. Hasil selalu di bawah target.
          </p>
        </>
      )}
    </fieldset>
    <PelatBantuan panduan={pUkuranFile} />
    </>
  );
}

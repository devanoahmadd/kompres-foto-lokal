import { useId } from "react";
import type { ModeKompres } from "../lib/kompresPdf";
import type { OpsiPdf, WarnaKompres } from "../lib/pdf";
import JudulPilihan from "./JudulPilihan";
import PelatBantuan from "./PelatBantuan";
import { usePanduan } from "./usePanduan";
import { idJudul } from "./idBantuan";

type Props = {
  opsi: OpsiPdf;
  nonaktif: boolean;
  onUbah: (o: Partial<OpsiPdf>) => void;
};

/** Penjelas tiap cara; kalimat soal target hanya bila "Batasi ukuran" aktif (adaTarget). */
const MODE: ReadonlyArray<[ModeKompres, string, (adaTarget: boolean) => string]> = [
  ["teks", "Utamakan teks", (t) =>
    `Tulisan tetap tajam dan bisa disalin. Cocok untuk CV atau dokumen digital.${t ? " Ukurannya belum tentu di bawah target." : ""}`],
  ["raster", "Utamakan ukuran", (t) =>
    `Setiap halaman dijadikan gambar${t ? ", jadi hasilnya pasti di bawah target" : ""}. Cocok untuk scan KTP, ijazah, atau formulir. Tulisan tidak bisa disalin lagi.`],
];

const WARNA: ReadonlyArray<[WarnaKompres, string]> = [
  ["warna", "Warna"],
  ["abu", "Abu-abu"],
  ["dokumen", "Dokumen hitam-putih"],
];

const KETERANGAN_DOKUMEN = "Teks paling tajam dan file paling kecil. Foto (mis. wajah di KTP) jadi hitam-putih kasar.";

/** Dua cara kompres PDF (dipakai kompres 1 PDF dan Gabung) + pilihan warna untuk mode raster. */
export default function PilihanModeKompres({ opsi, nonaktif, onUbah }: Props) {
  const id = useId();
  const pCaraKompres = usePanduan("caraKompres");
  const pWarna = usePanduan("warna");
  const mode = MODE.find(([m]) => m === opsi.modeKompres) ?? MODE[0];
  return (
    <>
    <fieldset disabled={nonaktif} aria-labelledby={idJudul(pCaraKompres)} aria-describedby={`${id}-mode-bantu`}>
      <legend>
        <JudulPilihan panduan={pCaraKompres} />
      </legend>
      <div className="tuas">
        {MODE.map(([nilai, label]) => (
          <span key={nilai}>
            <input
              type="radio"
              id={`${id}-m-${nilai}`}
              name={`${id}-mode`}
              value={nilai}
              checked={opsi.modeKompres === nilai}
              onChange={() => onUbah({ modeKompres: nilai })}
            />
            <label htmlFor={`${id}-m-${nilai}`}>{label}</label>
          </span>
        ))}
      </div>
      <p className="redup" id={`${id}-mode-bantu`}>
        {mode?.[2](opsi.targetKb !== null)}
      </p>
    </fieldset>
    <PelatBantuan panduan={pCaraKompres} />
      {opsi.modeKompres === "raster" && (
        <fieldset disabled={nonaktif} aria-labelledby={idJudul(pWarna)} aria-describedby={opsi.warna === "dokumen" ? `${id}-warna-bantu` : undefined}>
          <legend>
            <JudulPilihan panduan={pWarna} />
          </legend>
          <div className="pilihan-fisik">
            {WARNA.map(([nilai, label]) => (
              <span key={nilai}>
                <input
                  type="radio"
                  id={`${id}-w-${nilai}`}
                  name={`${id}-warna`}
                  value={nilai}
                  checked={opsi.warna === nilai}
                  onChange={() => onUbah({ warna: nilai })}
                />
                <label htmlFor={`${id}-w-${nilai}`}>{label}</label>
              </span>
            ))}
          </div>
          {opsi.warna === "dokumen" && (
            <p className="redup" id={`${id}-warna-bantu`}>
              {KETERANGAN_DOKUMEN}
            </p>
          )}
        </fieldset>
      )}
      {opsi.modeKompres === "raster" && <PelatBantuan panduan={pWarna} />}
    </>
  );
}

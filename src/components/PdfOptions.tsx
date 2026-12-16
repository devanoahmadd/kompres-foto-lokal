import { useId } from "react";
import { DPI_PILIHAN, type OpsiPdf } from "../lib/pdf";
import KontrolUkuran from "./KontrolUkuran";
import LayarDigital from "./LayarDigital";
import PilihanModeKompres from "./PilihanModeKompres";
import JudulPilihan from "./JudulPilihan";
import PelatBantuan from "./PelatBantuan";
import { usePanduan } from "./usePanduan";
import { idJudul } from "./idBantuan";

type Props = {
  opsi: OpsiPdf;
  halaman: number;
  /** Ukuran PDF asli (byte) untuk meter target saat kompres PDF. */
  ukuranAsli?: number;
  nonaktif: boolean;
  onUbah: (o: Partial<OpsiPdf>) => void;
};

const FORMAT: ReadonlyArray<[OpsiPdf["format"], string]> = [
  ["jpg", "JPG"],
  ["png", "PNG"],
  ["pdf", "PDF"],
];

function teksInfo(opsi: OpsiPdf, halaman: number): string {
  if (opsi.format === "pdf") return `${halaman} halaman → 1 PDF lebih kecil`;
  return halaman > 1 ? `${halaman} halaman → ZIP berisi ${halaman} file` : "1 halaman → 1 file";
}

/** PDF → gambar (format, DPI, kualitas/target per halaman) atau kompres PDF (dua cara, target file utuh). */
export default function PdfOptions({ opsi, halaman, ukuranAsli, nonaktif, onUbah }: Props) {
  const id = useId();
  const pUbahKe = usePanduan("ubahKe");
  const pDpi = usePanduan("dpi");
  const judulId = `${id}-judul`;
  const kompres = opsi.format === "pdf";
  const raster = kompres && opsi.modeKompres === "raster";
  const tampilDpi = !kompres || (raster && opsi.targetKb === null);
  return (
    <section className="bagian opsi" aria-labelledby={judulId}>
      <h2 id={judulId}>Opsi PDF</h2>
      <p className="angka">{teksInfo(opsi, halaman)}</p>

      <fieldset disabled={nonaktif} aria-labelledby={idJudul(pUbahKe)}>
        <legend>
          <JudulPilihan panduan={pUbahKe} />
        </legend>
        <div className="pilihan-fisik">
          {FORMAT.map(([nilai, label]) => (
            <span key={nilai}>
              <input
                type="radio"
                id={`${id}-f-${nilai}`}
                name={`${id}-format`}
                checked={opsi.format === nilai}
                onChange={() => onUbah({ format: nilai })}
              />
              <label htmlFor={`${id}-f-${nilai}`}>{label}</label>
            </span>
          ))}
        </div>
      </fieldset>
      <PelatBantuan panduan={pUbahKe} />

      {kompres && <PilihanModeKompres opsi={opsi} nonaktif={nonaktif} onUbah={onUbah} />}

      {tampilDpi && (
        <fieldset disabled={nonaktif} aria-labelledby={idJudul(pDpi)}>
          <legend>
            <JudulPilihan panduan={pDpi} />
          </legend>
          <LayarDigital angka={String(opsi.dpi)} satuan="DPI" />
          <div className="pilihan-fisik pilihan-dpi">
            {DPI_PILIHAN.map((dpi) => (
              <span key={dpi}>
                <input
                  type="radio"
                  id={`${id}-d-${dpi}`}
                  name={`${id}-dpi`}
                  checked={opsi.dpi === dpi}
                  value={dpi}
                  onChange={() => onUbah({ dpi })}
                />
                <label htmlFor={`${id}-d-${dpi}`}>{dpi}</label>
              </span>
            ))}
          </div>
        </fieldset>
      )}
      {tampilDpi && <PelatBantuan panduan={pDpi} />}

      <KontrolUkuran
        kualitas={opsi.kualitas}
        targetKb={opsi.targetKb}
        lossy={opsi.format !== "png"}
        nonaktif={nonaktif}
        labelTarget={kompres ? "Target maksimum file" : "Target maksimum per halaman"}
        ukuranAsli={kompres ? ukuranAsli : undefined}
        onUbah={onUbah}
      />
    </section>
  );
}

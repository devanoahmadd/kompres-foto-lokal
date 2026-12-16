import { useId } from "react";
import type { OpsiGambar } from "../lib/alur";
import { hitungDimensi, type Dimensi, type OpsiResize } from "../lib/dimensi";
import type { FormatKeluar } from "../lib/namaHasil";
import JudulPilihan from "./JudulPilihan";
import PelatBantuan from "./PelatBantuan";
import { idJudul } from "./idBantuan";
import { usePanduan } from "./usePanduan";
import KontrolUkuran from "./KontrolUkuran";

type Props = {
  opsi: OpsiGambar;
  dimensiAsli: Dimensi;
  /** Ukuran file asli (byte), untuk "hemat X%". */
  ukuranAsli?: number;
  nonaktif: boolean;
  onUbah: (o: Partial<OpsiGambar>) => void;
};

const FORMAT: ReadonlyArray<[FormatKeluar, string]> = [
  ["jpg", "JPG"],
  ["png", "PNG"],
  ["webp", "WebP"],
  ["pdf", "PDF"],
];

const PRESET_PERSEN = [100, 75, 50, 25] as const;

const angkaAtauNull = (v: string): number | null => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

export default function ImageOptions({
  opsi,
  dimensiAsli,
  ukuranAsli,
  nonaktif,
  onUbah,
}: Props) {
  const id = useId();
  const pFormat = usePanduan("format");
  const pUbahUkuran = usePanduan("ubahUkuran");
  const judulId = `${id}-judul`;
  const { resize } = opsi;
  const hasil = hitungDimensi(dimensiAsli, resize);
  const ubahResize = (r: OpsiResize) => onUbah({ resize: r });

  return (
    <section className="bagian opsi" aria-labelledby={judulId}>
      <h2 id={judulId}>Opsi gambar</h2>
      <fieldset disabled={nonaktif} aria-labelledby={idJudul(pFormat)} aria-describedby={`${id}-format-bantu`}>
        <legend>
          <JudulPilihan panduan={pFormat} />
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

        <p className="redup" id={`${id}-format-bantu`}>
          {opsi.format === "pdf"
            ? "Satu halaman seukuran foto."
            : opsi.format === "png"
              ? "PNG tanpa kehilangan kualitas; ukuran turun lewat dimensi."
              : "Format lossy: kualitas bisa diatur."}
        </p>
      </fieldset>
      <PelatBantuan panduan={pFormat} />

      <KontrolUkuran
        kualitas={opsi.kualitas}
        targetKb={opsi.targetKb}
        lossy={opsi.format !== "png"}
        nonaktif={nonaktif}
        labelTarget="Target maksimum"
        ukuranAsli={ukuranAsli}
        onUbah={onUbah}
      />

      <fieldset disabled={nonaktif} aria-labelledby={idJudul(pUbahUkuran)}>
        <legend>
          <JudulPilihan panduan={pUbahUkuran} />
        </legend>
        <div className="tuas" data-posisi={resize.mode}>
          <span>
            <input
              type="radio"
              id={`${id}-m-persen`}
              name={`${id}-mode`}
              checked={resize.mode === "persen"}
              onChange={() => ubahResize({ mode: "persen", persen: 100 })}
            />
            <label htmlFor={`${id}-m-persen`}>Persen</label>
          </span>
          <span>
            <input
              type="radio"
              id={`${id}-m-px`}
              name={`${id}-mode`}
              checked={resize.mode === "px"}
              onChange={() =>
                ubahResize({
                  mode: "px",
                  lebar: null,
                  tinggi: null,
                  kunciRasio: true,
                })
              }
            />
            <label htmlFor={`${id}-m-px`}>Piksel</label>
          </span>
          <span className="tuas-gagang" aria-hidden="true" />
        </div>

        <div className="bingkai-skala" aria-hidden="true">
          <div
            className="bingkai-skala-isi"
            style={{
              transform: `scale(${Math.round((hasil.lebar / dimensiAsli.lebar) * 1000) / 1000}, ${Math.round((hasil.tinggi / dimensiAsli.tinggi) * 1000) / 1000})`,
            }}
          />
        </div>

        {resize.mode === "persen" ? (
          <>
            <div className="pilihan-fisik pilihan-persen">
              {PRESET_PERSEN.map((p) => (
                <span key={p}>
                  <input
                    type="radio"
                    id={`${id}-pp-${p}`}
                    name={`${id}-skala`}
                    checked={resize.persen === p}
                    value={p}
                    onChange={() => ubahResize({ mode: "persen", persen: p })}
                  />
                  <label htmlFor={`${id}-pp-${p}`}>{`${p}%`}</label>
                </span>
              ))}
            </div>
            <div className="baris-kenop">
              <label htmlFor={`${id}-persen`}>Skala</label>
              <input
                type="range"
                id={`${id}-persen`}
                min={1}
                max={100}
                value={resize.persen}
                onChange={(e) =>
                  ubahResize({
                    mode: "persen",
                    persen: Number(e.currentTarget.value),
                  })
                }
              />
              <output htmlFor={`${id}-persen`} className="angka">
                {resize.persen}%
              </output>
            </div>
          </>
        ) : (
          <div className="baris-px">
            <label htmlFor={`${id}-lebar`}>Lebar (px)</label>
            <input
              type="number"
              id={`${id}-lebar`}
              className="angka"
              min={1}
              max={dimensiAsli.lebar}
              placeholder={String(dimensiAsli.lebar)}
              value={resize.lebar ?? ""}
              onChange={(e) =>
                ubahResize({
                  ...resize,
                  lebar: angkaAtauNull(e.currentTarget.value),
                  tinggi: resize.kunciRasio ? null : resize.tinggi,
                })
              }
            />
            <label htmlFor={`${id}-tinggi`}>Tinggi (px)</label>
            <input
              type="number"
              id={`${id}-tinggi`}
              className="angka"
              min={1}
              max={dimensiAsli.tinggi}
              placeholder={String(dimensiAsli.tinggi)}
              value={resize.tinggi ?? ""}
              onChange={(e) =>
                ubahResize({
                  ...resize,
                  tinggi: angkaAtauNull(e.currentTarget.value),
                  lebar: resize.kunciRasio ? null : resize.lebar,
                })
              }
            />
            <span className="tuts-kunci">
              <input
                type="checkbox"
                id={`${id}-kunci`}
                checked={resize.kunciRasio}
                onChange={(e) =>
                  ubahResize({ ...resize, kunciRasio: e.currentTarget.checked })
                }
              />
              <label htmlFor={`${id}-kunci`}>Kunci rasio</label>
            </span>
          </div>
        )}

        <p className="pratinjau-dimensi">
          Hasil:{" "}
          <span className="angka">{`${hasil.lebar} × ${hasil.tinggi}`}</span> px{" "}
          <span className="redup">{`(asli ${dimensiAsli.lebar} × ${dimensiAsli.tinggi})`}</span>
        </p>
      </fieldset>
      <PelatBantuan panduan={pUbahUkuran} />
    </section>
  );
}

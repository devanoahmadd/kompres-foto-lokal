import { useEffect, useId, useRef } from "react";
import {
  KELOMPOK_JUDUL,
  LANGKAH_PANDUAN,
  TEKS_BANTUAN,
  type EntriBantuan,
  type KunciBantuan,
} from "../lib/bantuan";
import type { CaraPasang } from "../lib/pasang";
import { idIstilah } from "./idBantuan";
import { TeksTebal } from "./PelatBantuan";

type Props = {
  terbuka: boolean;
  /** Istilah yang disorot dan digulir ke tengah saat laci dibuka dari "Selengkapnya". */
  sorot: KunciBantuan | null;
  onTutup: () => void;
  /** Petunjuk pasang aplikasi; null/tidak ada (misalnya sudah terpasang) = bagian disembunyikan. */
  info?: CaraPasang | null;
  pasang?: () => Promise<void>;
};

const KELOMPOK = Object.keys(KELOMPOK_JUDUL) as Array<EntriBantuan["kelompok"]>;
const ISTILAH = Object.entries(TEKS_BANTUAN) as Array<
  [KunciBantuan, EntriBantuan]
>;

/** Laci panduan lengkap dari kanan; isinya hanya dirender saat terbuka. <dialog> asli: Esc, kunci fokus, dan kembalinya fokus diurus browser. */
export default function PanduanLaci({ terbuka, sorot, onTutup, info, pasang }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const judulId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (terbuka && !d.open) {
      d.showModal();
      if (sorot) {
        const id = requestAnimationFrame(() =>
          document
            .getElementById(idIstilah(sorot))
            ?.scrollIntoView({ block: "center" }),
        );
        return () => cancelAnimationFrame(id);
      }
    } else if (!terbuka && d.open) d.close();
  }, [terbuka, sorot]);

  return (
    <dialog
      ref={ref}
      className="laci-panduan"
      aria-labelledby={judulId}
      onClose={onTutup}
    >
      {terbuka && (
        <>
          <div className="laci-kepala">
            <h2 id={judulId}>Panduan</h2>
            <button
              type="button"
              className="tuts-kecil-teks"
              onClick={() => ref.current?.close()}
            >
              Tutup
            </button>
          </div>
          <ol className="laci-langkah">
            {LANGKAH_PANDUAN.map((l) => (
              <li key={l}>
                <TeksTebal teks={l} />
              </li>
            ))}
          </ol>
          {info && (
            <section className="laci-kelompok laci-pasang">
              <h3>Pasang di perangkat ini</h3>
              <ol className="laci-langkah">
                {info.langkah.map((l) => (
                  <li key={l}>
                    <TeksTebal teks={l} />
                  </li>
                ))}
              </ol>
              {info.tombol && pasang && (
                <button type="button" className="tombol tombol-utama" onClick={() => void pasang()}>
                  Pasang aplikasi
                </button>
              )}
            </section>
          )}
          {KELOMPOK.map((k) => (
            <section key={k} className="laci-kelompok">
              <h3>{KELOMPOK_JUDUL[k]}</h3>
              {ISTILAH.filter(([, e]) => e.kelompok === k).map(([kunci, e]) => (
                <section
                  key={kunci}
                  id={idIstilah(kunci)}
                  className={sorot === kunci ? "istilah sorot" : "istilah"}
                >
                  <h4>{e.judul}</h4>
                  <p>
                    <TeksTebal teks={e.teks} />
                  </p>
                </section>
              ))}
            </section>
          ))}
        </>
      )}
    </dialog>
  );
}

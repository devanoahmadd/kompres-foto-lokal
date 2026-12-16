import { useEffect, useId, useRef, type PointerEvent } from 'react';
import { formatBytes } from '../lib/formatBytes';
import {
  KENOP_MAKS,
  KENOP_MIN,
  PRESET_KB,
  SUDUT_MAKS,
  SUDUT_MIN,
  akumulasiRoda,
  langkahKenop,
  nilaiKeSudut,
  snapPreset,
  sudutDariTitik,
  sudutDiCelah,
  sudutKeNilai,
} from '../lib/kenop';

type Props = {
  nilai: number;
  label: string;
  nonaktif: boolean;
  onUbah: (kb: number) => void;
  /** id teks bantu untuk aria-describedby. */
  keterangan?: string;
};

const JUMLAH_SKALA = 41;
const PUSAT = 120;
const R_DALAM = 88;
const R_LUAR = 100;
const R_LABEL = 113;

const titik = (sudut: number, r: number) => {
  const rad = (sudut * Math.PI) / 180;
  return { x: PUSAT + r * Math.sin(rad), y: PUSAT - r * Math.cos(rad) };
};

const labelPreset = (kb: number) => (kb >= 1024 ? '1M' : String(kb));

/**
 * Kenop putar untuk target ukuran. Sumber nilai dan jalur keyboard/pembaca layar tetap
 * `<input type="range">` asli (tersembunyi visual); kenop hanya cara lain untuk mengubahnya.
 */
export default function Kenop({ nilai, label, nonaktif, onUbah, keterangan }: Props) {
  const id = useId();
  const akar = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // Nilai dan callback terkini untuk handler roda/seret tanpa memasang ulang listener.
  const terkini = useRef(nilai);
  const ubahTerkini = useRef(onUbah);
  useEffect(() => {
    terkini.current = nilai;
    ubahTerkini.current = onUbah;
  }, [nilai, onUbah]);
  const sudut = nilaiKeSudut(nilai);

  const ubah = (kb: number) => {
    terkini.current = kb;
    ubahTerkini.current(kb);
  };

  /** Sudut titik pointer relatif pusat; null bila terlalu dekat pusat (arah tak tentu). */
  const sudutPointer = (e: PointerEvent<HTMLDivElement>) => {
    const kotak = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (kotak.left + kotak.width / 2);
    const dy = e.clientY - (kotak.top + kotak.height / 2);
    return Math.hypot(dx, dy) < kotak.width * 0.15 ? null : sudutDariTitik(dx, dy);
  };

  // Roda hanya memutar kenop saat kenop sedang difokus (diklik atau di-Tab): menggulir
  // halaman sambil kursor lewat di atas kenop tidak boleh mengubah target diam-diam.
  useEffect(() => {
    const el = akar.current;
    if (!el || nonaktif) return;
    let sisa = 0;
    const onRoda = (e: WheelEvent) => {
      if (document.activeElement !== input.current) return;
      e.preventDefault();
      const r = akumulasiRoda(sisa, e.deltaY, e.deltaMode);
      sisa = r.sisa;
      if (r.langkah === 0) return;
      let kb = terkini.current;
      for (let i = 0; i < Math.abs(r.langkah); i++) kb = langkahKenop(kb, r.langkah > 0 ? 1 : -1);
      ubah(kb);
    };
    el.addEventListener('wheel', onRoda, { passive: false });
    return () => el.removeEventListener('wheel', onRoda);
  }, [nonaktif]);

  return (
    <div ref={akar} className={nonaktif ? 'kenop mati' : 'kenop'}>
      <svg className="kenop-skala" viewBox="0 0 240 240" aria-hidden="true">
        {Array.from({ length: JUMLAH_SKALA }, (_, i) => {
          const s = SUDUT_MIN + (i * (SUDUT_MAKS - SUDUT_MIN)) / (JUMLAH_SKALA - 1);
          const a = titik(s, R_DALAM);
          const b = titik(s, i % 5 === 0 ? R_LUAR + 4 : R_LUAR);
          return <line key={i} className={s <= sudut + 0.001 ? 'skala nyala' : 'skala'} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
        })}
        {PRESET_KB.map((kb) => {
          const p = titik(nilaiKeSudut(kb), R_LABEL);
          return (
            <text key={kb} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" className={kb === nilai ? 'aktif' : undefined}>
              {labelPreset(kb)}
            </text>
          );
        })}
      </svg>

      <div
        className="kenop-cakram"
        onPointerDown={(e) => {
          if (nonaktif || e.button !== 0) return;
          // Cegah mousedown bawaan yang akan memindahkan fokus dari slider ke body.
          e.preventDefault();
          // Fokus ke slider asli: panah dan roda langsung bekerja setelah kenop dipegang.
          input.current?.focus({ preventScroll: true });
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.classList.add('diseret');
          // Klik di pusat atau di celah bawah hanya "memegang" kenop, tidak melompatkan nilai.
          const s0 = sudutPointer(e);
          if (s0 !== null && !sudutDiCelah(s0)) ubah(snapPreset(sudutKeNilai(s0, terkini.current)));
        }}
        onPointerMove={(e) => {
          if (nonaktif || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const s1 = sudutPointer(e);
          if (s1 !== null) ubah(snapPreset(sudutKeNilai(s1, terkini.current)));
        }}
        onPointerUp={(e) => e.currentTarget.classList.remove('diseret')}
        onPointerCancel={(e) => e.currentTarget.classList.remove('diseret')}
      >
        <div className="kenop-putar" style={{ transform: `rotate(${sudut}deg)` }}>
          <span className="kenop-penunjuk" />
        </div>
      </div>

      <div className="kenop-tombol">
        <button type="button" className="tuts-kecil angka" aria-label="Kurangi target" disabled={nonaktif} onClick={() => onUbah(langkahKenop(nilai, -1))}>
          −
        </button>
        <button type="button" className="tuts-kecil angka" aria-label="Tambah target" disabled={nonaktif} onClick={() => onUbah(langkahKenop(nilai, 1))}>
          +
        </button>
      </div>

      <label htmlFor={id} className="visual-tersembunyi">
        {label}
      </label>
      <input
        type="range"
        ref={input}
        id={id}
        className="kenop-input"
        min={KENOP_MIN}
        max={KENOP_MAKS}
        step={1}
        value={nilai}
        disabled={nonaktif}
        aria-valuetext={formatBytes(nilai * 1024)}
        aria-describedby={keterangan}
        onChange={(e) => onUbah(Number(e.currentTarget.value))}
      />
    </div>
  );
}

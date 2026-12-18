import type { CSSProperties } from 'react';

type Props = {
  angka: string;
  satuan: string;
  /** 0–1: jumlah bar meter yang menyala (dari 10). Tanpa meter bila tidak diisi. */
  meter?: number;
  catatan?: string;
};

const JUMLAH_BAR = 10;

/** Layar digital oranye: angka besar di atas bayangan "888" redup, berkedip singkat saat berubah. */
export default function LayarDigital({ angka, satuan, meter, catatan }: Props) {
  const nyala = meter === undefined ? 0 : Math.round(Math.min(1, Math.max(0, meter)) * JUMLAH_BAR);
  return (
    <div className="layar-digital">
      <div className="layar-digital-angka angka">
        <span className="layar-digital-bayang" aria-hidden="true">
          {'8'.repeat(Math.max(3, angka.length))}
        </span>
        {/* key: elemen dibuat ulang saat angka berubah sehingga animasi kedip diputar ulang. */}
        <span key={angka} className="layar-digital-nilai">
          {angka}
        </span>
      </div>
      <div className="layar-digital-samping">
        <span className="layar-digital-satuan angka">{satuan}</span>
        {meter !== undefined && (
          <div className="meter" aria-hidden="true">
            {Array.from({ length: JUMLAH_BAR }, (_, i) => (
              // --i: urutan bar untuk animasi nyala berurutan dari kiri (lihat .blok-target.isi-masuk di App.css).
              <span key={i} className={i < nyala ? 'meter-bar nyala' : 'meter-bar'} style={{ '--i': i } as CSSProperties} />
            ))}
          </div>
        )}
        {catatan && <span className="layar-digital-catatan">{catatan}</span>}
      </div>
    </div>
  );
}

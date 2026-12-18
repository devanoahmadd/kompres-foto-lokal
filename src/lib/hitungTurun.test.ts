import { describe, expect, it } from 'vitest';
import { jalankanHitung, nilaiHitung } from './hitungTurun';

/** rAF palsu: frame dijalankan manual dengan waktu yang ditentukan tes. */
function jamPalsu(kurangi = false) {
  let antre = new Map<number, (t: number) => void>();
  let id = 0;
  const batal: number[] = [];
  return {
    jam: {
      raf: (f: (t: number) => void) => {
        antre.set(++id, f);
        return id;
      },
      caf: (i: number) => {
        batal.push(i);
        antre.delete(i);
      },
      kurangi: () => kurangi,
    },
    frame(t: number) {
      const sekarang = antre;
      antre = new Map();
      for (const f of sekarang.values()) f(t);
    },
    sisa: () => antre.size,
    batal,
  };
}

describe('nilaiHitung', () => {
  it('awal = dari, akhir tepat = ke, tengah turun dengan ease-out', () => {
    expect(nilaiHitung(1000, 200, 0)).toBe(1000);
    expect(nilaiHitung(1000, 200, 1)).toBe(200);
    expect(nilaiHitung(1000, 200, 2)).toBe(200);
    const tengah = nilaiHitung(1000, 200, 0.5);
    // 1-(1-0,5)^3 = 0,875 → 1000 - 800 × 0,875 = 300
    expect(tengah).toBe(300);
  });

  it('nilai antara dibulatkan ke byte utuh', () => {
    expect(Number.isInteger(nilaiHitung(1001, 200, 0.3))).toBe(true);
  });
});

describe('jalankanHitung', () => {
  it('turun bertahap lalu berakhir tepat di nilai akhir, tanpa frame tersisa', () => {
    const j = jamPalsu();
    const nilai: number[] = [];
    jalankanHitung(4000, 1000, 800, (n) => nilai.push(n), j.jam);
    j.frame(100); // frame pertama = waktu mulai
    j.frame(500);
    j.frame(950);
    expect(nilai[0]).toBe(4000);
    expect(nilai[1]).toBeLessThan(4000);
    expect(nilai[1]).toBeGreaterThan(1000);
    expect(nilai.at(-1)).toBe(1000);
    expect(j.sisa()).toBe(0);
  });

  it('reduced-motion → langsung nilai akhir, tanpa rAF', () => {
    const j = jamPalsu(true);
    const nilai: number[] = [];
    jalankanHitung(4000, 1000, 800, (n) => nilai.push(n), j.jam);
    expect(nilai).toEqual([1000]);
    expect(j.sisa()).toBe(0);
  });

  it('dibatalkan di tengah → frame berikutnya tidak memanggil lagi', () => {
    const j = jamPalsu();
    const nilai: number[] = [];
    const batal = jalankanHitung(4000, 1000, 800, (n) => nilai.push(n), j.jam);
    j.frame(0);
    j.frame(200);
    const jumlah = nilai.length;
    batal();
    j.frame(400);
    expect(nilai).toHaveLength(jumlah);
    expect(j.batal.length).toBe(1);
  });

  it('dimulai lagi (hasil baru) → berangkat lagi dari nilai awal', () => {
    const j = jamPalsu();
    const a: number[] = [];
    const batal = jalankanHitung(4000, 1000, 800, (n) => a.push(n), j.jam);
    j.frame(0);
    j.frame(300);
    batal();
    const b: number[] = [];
    jalankanHitung(4000, 500, 800, (n) => b.push(n), j.jam);
    j.frame(1000);
    expect(b[0]).toBe(4000);
    j.frame(1800);
    expect(b.at(-1)).toBe(500);
  });
});

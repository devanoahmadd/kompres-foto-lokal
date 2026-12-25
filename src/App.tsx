import { useEffect, useReducer, useRef, useState, type CSSProperties } from 'react';
import AreaKerja from './components/AreaKerja';
import BantuanProvider from './components/BantuanProvider';
import DaftarGabung from './components/DaftarGabung';
import DownloadBar from './components/DownloadBar';
import DropZone from './components/DropZone';
import GabungOptions from './components/GabungOptions';
import ImageOptions from './components/ImageOptions';
import KepalaFile from './components/KepalaFile';
import PanduanLaci from './components/PanduanLaci';
import StripHalaman from './components/StripHalaman';
import LayarProses from './components/LayarProses';
import PdfOptions from './components/PdfOptions';
import PreviewCompare from './components/PreviewCompare';
import { useObjectUrl } from './hooks/useObjectUrl';
import { useStatusOffline } from './hooks/useStatusOffline';
import { useWorkerGambar } from './hooks/useWorkerGambar';
import { useWorkerPdf } from './hooks/useWorkerPdf';
import { alurReducer, type Hasil } from './lib/alur';
import { alurGabungReducer, gabungPeringatan, teksStatusGabung, totalHalaman } from './lib/alurGabung';
import type { KunciBantuan } from './lib/bantuan';
import { bacaInfo } from './lib/bacaInfo';
import { formatBytes } from './lib/formatBytes';
import { gulirKe, gulirKeHasil, tataBertumpuk } from './lib/gulir';
import { BATAS_FILE_GABUNG, periksaBatasGabung, type ItemGabung } from './lib/gabung';
import { pesanTeksDiAtas } from './lib/kompresPdf';
import { lebarPilihan, namaGambar } from './lib/namaHasil';
import type { OpsiPdf } from './lib/pdf';
import { usePasang } from './hooks/usePasang';
import { deteksiPerangkat, sesuaikanResize } from './lib/perangkat';
import { teksStatusOffline } from './lib/statusOffline';
import { teksStatus } from './lib/teksStatus';
import { terakhirMenang } from './lib/terakhirMenang';
import './App.css';

export default function App() {
  const [state, dispatch] = useReducer(alurReducer, { tahap: 'kosong' });
  const [gabung, dispatchGabung] = useReducer(alurGabungReducer, { tahap: 'kosong' });
  const modeGabung = gabung.tahap !== 'kosong';
  const idItem = useRef(0);
  /** Naik setiap reset: pembacaan file Gabung yang masih berjalan diabaikan hasilnya. */
  const bacaGabungKe = useRef(0);
  const [catatan, setCatatan] = useState<string | null>(null);
  const [membaca, setMembaca] = useState(false);
  const [panduan, setPanduan] = useState<{ terbuka: boolean; sorot: KunciBantuan | null }>({ terbuka: false, sorot: null });
  const worker = useWorkerGambar();
  const workerPdf = useWorkerPdf();
  // Batas ukuran foto dan kanvas mengikuti jenis perangkat (HP punya memori/kanvas lebih kecil).
  const [perangkat] = useState(() => deteksiPerangkat(navigator));
  const { info: infoPasang, pasang } = usePasang(perangkat);
  const statusOffline = useStatusOffline();
  const idTerakhir = useRef(0);
  // Hanya file yang dipilih terakhir yang boleh dimuat (file besar bisa selesai dibaca belakangan).
  const [bacaTerakhir] = useState(() =>
    terakhirMenang((f: File) => bacaInfo(f, (b) => worker.info(b), (b) => workerPdf.info(b), perangkat)),
  );

  const info = state.tahap === 'kosong' ? null : state.info;
  const hasil = state.tahap === 'selesai' ? state.hasil : gabung.tahap === 'selesai' ? gabung.hasil : null;
  const asliUrl = useObjectUrl(info ? (info.jenis === 'pdf' ? info.pratinjau : info.file) : null);
  const unduhUrl = useObjectUrl(hasil?.blob ?? null);
  // ZIP/PDF tidak bisa ditampilkan sebagai <img>: preview memakai gambar halaman/JPEG di dalamnya.
  const pratinjauUrl = useObjectUrl(hasil?.pratinjau ?? null);
  const hasilUrl = pratinjauUrl ?? unduhUrl;
  const pdf = info?.jenis === 'pdf' ? info : null;
  const targetKb = state.tahap === 'kosong' ? null : pdf ? state.opsiPdf.targetKb : state.opsi.targetKb;

  const bisaProses = modeGabung
    ? gabung.tahap !== 'memproses' && gabung.item.length >= 2 && !membaca
    : state.tahap === 'dimuat' || state.tahap === 'selesai' || state.tahap === 'galat';
  const sibuk = state.tahap === 'memproses' || gabung.tahap === 'memproses';
  const ukuranGabung = modeGabung ? gabung.item.reduce((n, x) => n + x.ukuran, 0) : 0;
  const refLayar = useRef<HTMLElement>(null);
  const refOpsi = useRef<HTMLElement>(null);
  const keOpsi = () => {
    if (refOpsi.current) gulirKe(refOpsi.current);
  };
  // Kilat bingkai sekali per hasil baru; tidak untuk hasil berperingatan.
  const tuntas = hasil !== null && unduhUrl !== null && !hasil.peringatan;

  /** HP: area hasil ada di atas panel opsi; saat Proses ditekan, bawa ke sana bila belum terlihat. Laptop: diam. */
  const keHasil = () => {
    if (refLayar.current && tataBertumpuk()) gulirKe(refLayar.current, { hanyaBilaTakTerlihat: true });
  };

  // Gulir saat Proses ditekan bisa terhenti (layar disentuh, isi halaman berubah) tanpa pemberitahuan,
  // jadi begitu hasil ada, HP dibawa lagi ke area hasil, dengan tombol Unduh terlihat.
  useEffect(() => {
    if (unduhUrl && refLayar.current && tataBertumpuk()) gulirKeHasil(refLayar.current);
  }, [unduhUrl]);

  const onFile = async (file: File) => {
    setMembaca(true);
    let hasilBaca;
    try {
      hasilBaca = await bacaTerakhir(file);
    } catch {
      hasilBaca = { usang: false, nilai: { ok: false as const, pesan: 'File tidak bisa dibaca' } };
    }
    if (hasilBaca.usang) return;
    setMembaca(false);
    const r = hasilBaca.nilai;
    if (!r.ok) {
      dispatch({ type: 'tolak', pesan: r.pesan });
      return;
    }
    setCatatan(null);
    dispatch({ type: 'muat', info: r.info });
  };

  /** Beberapa file: dibaca satu per satu lalu ditambahkan ke daftar Gabung. File yang tidak terbaca disebut namanya. */
  const bacaGabung = async (files: File[]) => {
    const sudah = gabung.tahap === 'kosong' ? [] : gabung.item;
    const tolak = (pesan: string) =>
      modeGabung ? dispatchGabung({ type: 'tolak', pesan }) : dispatch({ type: 'tolak', pesan });
    // Batas jumlah dicek sebelum membaca: 21 file tidak perlu dibaca dulu untuk ditolak.
    if (sudah.length + files.length > BATAS_FILE_GABUNG) {
      tolak(`Maksimal ${BATAS_FILE_GABUNG} file`);
      return;
    }
    const ke = ++bacaGabungKe.current;
    setMembaca(true);
    const item: ItemGabung[] = [];
    const ditolak: string[] = [];
    for (const file of files) {
      let r;
      try {
        r = await bacaInfo(file, (b) => worker.info(b), (b) => workerPdf.info(b), perangkat);
      } catch {
        r = { ok: false as const, pesan: 'File tidak bisa dibaca' };
      }
      if (ke !== bacaGabungKe.current) return;
      if (!r.ok) {
        ditolak.push(`${file.name}: ${r.pesan}`);
        continue;
      }
      const i = r.info;
      const pratinjau = i.jenis === 'pdf' ? i.pratinjau : await worker.thumbnail(i.file);
      if (ke !== bacaGabungKe.current) return;
      item.push({
        id: ++idItem.current,
        nama: i.nama,
        jenis: i.jenis,
        file: i.file,
        ukuran: i.ukuran,
        halaman: i.jenis === 'pdf' ? i.halaman : 1,
        dimensi: i.dimensi,
        pratinjau,
      });
    }
    setMembaca(false);
    const pesan = ditolak.length ? ditolak.join('; ') : undefined;
    if (item.length === 0) {
      tolak(pesan ?? 'File tidak bisa dibaca');
      return;
    }
    // Batas halaman/ukuran baru diketahui setelah dibaca; dari keadaan kosong pesannya tampil di area drop.
    const langgar = periksaBatasGabung([...sudah, ...item]);
    if (langgar) {
      tolak(langgar);
      return;
    }
    dispatchGabung({ type: 'tambah', item, pesan });
  };

  const onFiles = (files: File[]) => {
    const [satu] = files;
    if (files.length === 1 && satu && !modeGabung) void onFile(satu);
    else void bacaGabung(files);
  };

  /** ubah: opsi yang baru saja di-dispatch (state di closure ini belum memuatnya). */
  const onProsesGabung = async (ubah: Partial<OpsiPdf> = {}) => {
    if (gabung.tahap === 'kosong' || gabung.tahap === 'memproses' || gabung.item.length < 2) return;
    keHasil();
    const id = ++idTerakhir.current;
    const opsi = { ...gabung.opsi, ...ubah };
    dispatchGabung({ type: 'proses', id });
    const sumber = gabung.item.map((x) => ({ nama: x.nama, jenis: x.jenis, file: x.file }));
    const r = await workerPdf.gabung({ id, sumber, opsi, tata: gabung.tata }, (m) => dispatchGabung({ type: 'halaman', id, ke: m.halaman, total: m.total, satuan: m.satuan ?? 'halaman' }));
    if (r.type === 'galat') {
      dispatchGabung({ type: 'galat', id, pesan: r.pesan });
      return;
    }
    dispatchGabung({
      type: 'selesai',
      id,
      hasil: {
        blob: r.blob,
        nama: r.nama,
        ukuran: r.blob.size,
        dimensi: r.dimensi,
        format: 'pdf',
        kualitas: null,
        jumlahLangkah: 0,
        jumlahFile: 1,
        dpiTurun: false,
        pratinjau: r.pratinjau,
        peringatan: gabungPeringatan([
          ...(r.peringatan ?? []),
          ...(!r.tercapai && opsi.targetKb !== null ? [pesanTeksDiAtas(r.blob.size, opsi.targetKb * 1024)] : []),
        ]),
      },
    });
  };

  const selesai = (id: number, hasil: Hasil) => dispatch({ type: 'selesai', id, hasil });

  /** ubahPdf: opsi PDF yang baru saja di-dispatch (state di closure ini belum memuatnya). */
  const onProses = async (ubahPdf: Partial<OpsiPdf> = {}) => {
    if (state.tahap !== 'dimuat' && state.tahap !== 'selesai' && state.tahap !== 'galat') return;
    keHasil();
    const id = ++idTerakhir.current;
    const { info: f, opsi } = state;
    const opsiPdf = { ...state.opsiPdf, ...ubahPdf };
    dispatch({ type: 'proses', id });

    if (f.jenis === 'pdf') {
      const r = await workerPdf.kirim({ id, file: f.file, nama: f.nama, opsi: opsiPdf, perangkat }, (m) => {
        dispatch({ type: 'halaman', id, ke: m.halaman, total: m.total, langkah: m.langkah ?? undefined });
      });
      if (r.type === 'galat') {
        dispatch({ type: 'galat', id, pesan: r.pesan });
        return;
      }
      selesai(id, {
        blob: r.blob,
        nama: r.nama,
        ukuran: r.blob.size,
        dimensi: r.dimensi,
        format: opsiPdf.format,
        kualitas: null,
        jumlahLangkah: 0,
        jumlahFile: r.jumlah,
        dpiTurun: r.dpiTurun,
        // Satu halaman gambar: blob sudah gambar, tidak perlu Object URL kedua. ZIP/PDF butuh pratinjau.
        pratinjau: r.jumlah > 1 || opsiPdf.format === 'pdf' ? r.pratinjau : undefined,
        peringatan:
          !r.tercapai && opsiPdf.targetKb !== null ? pesanTeksDiAtas(r.blob.size, opsiPdf.targetKb * 1024) : undefined,
      });
      return;
    }

    // Dimensi hasil dicek terhadap kanvas perangkat sebelum dikirim ke worker:
    // ukuran asli yang tidak muat diperkecil otomatis, dimensi pilihan pengguna yang tidak muat ditolak.
    const ukuran = sesuaikanResize(f.dimensi, opsi.resize, perangkat);
    if (!ukuran.ok) {
      dispatch({ type: 'galat', id, pesan: ukuran.pesan });
      return;
    }
    const r = await worker.kirim({ id, file: f.file, opsi: { ...opsi, resize: ukuran.resize }, dimensiAsli: f.dimensi }, (langkah) =>
      dispatch({ type: 'progres', id, langkah }),
    );
    if (r.type === 'galat') {
      dispatch({ type: 'galat', id, pesan: r.pesan });
      return;
    }
    selesai(id, {
      blob: r.blob,
      nama: namaGambar(f.nama, f.jenis, opsi.format, {
        targetKb: opsi.targetKb,
        // Akhiran mengikuti pilihan pengguna; pengecilan otomatis (diperkecil) tidak menambah "-NNNpx".
        lebarBaru: lebarPilihan(f.dimensi, opsi.resize),
      }),
      ukuran: r.blob.size,
      dimensi: r.dimensi,
      format: opsi.format,
      kualitas: r.kualitas,
      jumlahLangkah: r.langkah,
      jumlahFile: 1,
      dpiTurun: false,
      diperkecil: ukuran.diperkecil,
      pratinjau: r.pratinjau,
    });
  };

  const onReset = () => {
    // Batal sungguhan: job yang berjalan dihentikan, bukan dibiarkan memakan memori.
    // Juga saat file masih dibaca: permintaan info/dimensi di worker ikut dihentikan.
    if (sibuk || membaca) {
      worker.batal();
      workerPdf.batal();
    }
    bacaTerakhir.batalkan();
    bacaGabungKe.current++;
    dispatchGabung({ type: 'reset' });
    setMembaca(false);
    setCatatan(null);
    dispatch({ type: 'reset' });
  };

  const bukaPanduan = (sorot?: KunciBantuan) => setPanduan({ terbuka: true, sorot: sorot ?? null });
  // Ganti file, mulai gabung, atau reset → pelat "?" yang terbuka ditutup.
  const kunciReset = gabung.tahap === 'kosong' ? (info?.file ?? null) : 'gabung';

  return (
    <BantuanProvider onBukaPanduan={bukaPanduan} kunciReset={kunciReset}>
      <div className="halaman">
        <header className="kepala">
          <h1>Kompres Foto Lokal</h1>
          <p className="kepala-status" aria-live="polite">
            <span className={`led-hidup${statusOffline === 'siap' ? '' : ' menunggu'}`} aria-hidden="true" />
            {`${teksStatusOffline(statusOffline)} · file tidak pernah keluar dari perangkat ini`}
          </p>
          <button type="button" className="tombol-bantuan" onClick={() => bukaPanduan()}>
            <span className="bantuan-bulat angka" aria-hidden="true">
              ?
            </span>
            Bantuan
          </button>
        </header>
        <AreaKerja>
          <section ref={refLayar} tabIndex={-1} className={`panel-layar${sibuk ? ' sibuk' : ''}`} aria-label="Area kerja">
            {tuntas && <span className="kilat-bingkai" key={unduhUrl} aria-hidden="true" />}
            {gabung.tahap !== 'kosong' ? (
              <>
                <KepalaFile
                  nama={`Gabung ${gabung.item.length} file`}
                  ukuran={ukuranGabung}
                  keterangan={`${totalHalaman(gabung.item)} halaman`}
                  status={gabung.tahap === 'daftar' ? 'dimuat' : gabung.tahap}
                />
                <div className="area-preview area-gabung">
                  <DaftarGabung
                    item={gabung.item}
                    nonaktif={gabung.tahap === 'memproses' || membaca}
                    onPindah={(id, arah) => dispatchGabung({ type: 'pindah', id, arah })}
                    onPindahKe={(id, ke) => dispatchGabung({ type: 'pindahKe', id, ke })}
                    onHapus={(id) => dispatchGabung({ type: 'hapus', id })}
                    onTambah={(files) => void bacaGabung(files)}
                  />
                  {gabung.tahap === 'memproses' && (
                    <LayarProses
                      log={[]}
                      halaman={gabung.halaman}
                      target={gabung.opsi.targetKb === null ? null : gabung.opsi.targetKb * 1024}
                    />
                  )}
                  {gabung.tahap === 'selesai' && hasilUrl && (
                    <figure className="hasil-gabung">
                      {/* Rasio halaman memesan tempat sebelum gambar termuat, agar gulir ke tombol Unduh tidak bergeser. */}
                      <img
                        src={hasilUrl}
                        alt="Halaman 1 hasil"
                        style={{ '--rasio': gabung.hasil.dimensi.lebar / gabung.hasil.dimensi.tinggi } as CSSProperties}
                      />
                      <figcaption className="angka">{`${formatBytes(ukuranGabung)} → ${formatBytes(gabung.hasil.ukuran)}`}</figcaption>
                    </figure>
                  )}
                </div>
                <DownloadBar
                  hasil={hasil}
                  url={unduhUrl}
                  onReset={onReset}
                  onUbahPilihan={keOpsi}
                  onCobaPasti={() => {
                    dispatchGabung({ type: 'ubahOpsi', opsi: { modeKompres: 'raster' } });
                    void onProsesGabung({ modeKompres: 'raster' });
                  }}
                />
              </>
            ) : state.tahap === 'kosong' || !info || !asliUrl ? (
              <DropZone
                onFiles={onFiles}
                nonaktif={membaca}
                onBatal={onReset}
                pesan={state.tahap === 'kosong' ? state.pesan : undefined}
              />
            ) : (
              <>
                <KepalaFile
                  nama={info.nama}
                  ukuran={info.ukuran}
                  keterangan={pdf ? `${pdf.halaman} halaman` : `${info.dimensi.lebar} × ${info.dimensi.tinggi}`}
                  status={state.tahap}
                />
                <div className="area-preview">
                  <PreviewCompare
                    // Hasil baru → komponen baru: angka hasil dan bar mulai lagi dari ukuran asli.
                    key={hasilUrl ?? 'tanpa-hasil'}
                    memindai={state.tahap === 'memproses'}
                    asliUrl={asliUrl}
                    hasilUrl={hasilUrl}
                    dimensiAsli={info.dimensi}
                    ukuranAsli={info.ukuran}
                    ukuranHasil={hasil?.ukuran ?? null}
                    dimensiHasil={hasil?.dimensi ?? null}
                    keteranganAsli={pdf ? `${pdf.halaman} halaman` : undefined}
                    keteranganHasil={hasil && hasil.jumlahFile > 1 ? `ZIP, ${hasil.jumlahFile} file` : undefined}
                    altAsli={pdf ? 'Halaman 1 PDF asli' : undefined}
                    altHasil={pdf ? 'Halaman 1 hasil' : undefined}
                  />
                  {pdf && pdf.halaman > 1 && (
                    <StripHalaman
                      total={pdf.halaman}
                      ke={state.tahap === 'memproses' ? (state.halaman?.ke ?? 1) : null}
                      selesai={state.tahap === 'selesai'}
                    />
                  )}
                  {state.tahap === 'memproses' && (
                    <LayarProses
                      log={state.log}
                      halaman={state.halaman}
                      target={targetKb === null ? null : targetKb * 1024}
                    />
                  )}
                </div>
                <DownloadBar
                  hasil={hasil}
                  url={unduhUrl}
                  onReset={onReset}
                  onUbahPilihan={keOpsi}
                  onCobaPasti={() => {
                    // Bertanya dulu (keputusan pengguna): pindah mode hanya lewat tombol ini, tidak otomatis.
                    dispatch({ type: 'ubahOpsiPdf', opsi: { modeKompres: 'raster' } });
                    void onProses({ modeKompres: 'raster' });
                  }}
                />
              </>
            )}
          </section>

          <aside ref={refOpsi} tabIndex={-1} className="panel-kertas" aria-label="Opsi">
            {gabung.tahap !== 'kosong' ? (
              <GabungOptions
                opsi={gabung.opsi}
                tata={gabung.tata}
                adaFoto={gabung.item.some((x) => x.jenis !== 'pdf')}
                jumlahFile={gabung.item.length}
                halaman={totalHalaman(gabung.item)}
                ukuranTotal={ukuranGabung}
                nonaktif={gabung.tahap === 'memproses'}
                onUbah={(opsi) => dispatchGabung({ type: 'ubahOpsi', opsi })}
                onUbahTata={(tata) => dispatchGabung({ type: 'ubahTata', tata })}
              />
            ) : state.tahap === 'kosong' ? (
              <div className="opsi-kosong">
                <h2>Opsi</h2>
                <p className="redup">
                  Pilihan kompres, ubah ukuran, dan format muncul di sini begitu file masuk. Foto dan PDF punya opsi
                  yang berbeda.
                </p>
                <ul>
                  <li>Foto: target ukuran, dimensi, format</li>
                  <li>PDF: kompres, atau ubah ke JPG/PNG</li>
                  <li>Beberapa file: digabung jadi satu PDF</li>
                </ul>
              </div>
            ) : (
              state.info.jenis === 'pdf' ? (
                <PdfOptions
                  opsi={state.opsiPdf}
                  halaman={state.info.halaman}
                  ukuranAsli={state.info.ukuran}
                  nonaktif={state.tahap === 'memproses'}
                  onUbah={(opsi) => dispatch({ type: 'ubahOpsiPdf', opsi })}
                />
              ) : (
                <ImageOptions
                  opsi={state.opsi}
                  dimensiAsli={state.info.dimensi}
                  ukuranAsli={state.info.ukuran}
                  nonaktif={state.tahap === 'memproses'}
                  onUbah={(opsi) => dispatch({ type: 'ubahOpsi', opsi })}
                />
              )
            )}
            <button type="button" className={`tombol tombol-utama tombol-proses${sibuk ? ' menyala' : ''}`} disabled={!bisaProses} onClick={() => (modeGabung ? onProsesGabung() : onProses())}>
              Proses
            </button>
            <p className="status" aria-live="polite">
              {membaca ? 'Membaca file…' : modeGabung ? teksStatusGabung(gabung) : teksStatus(state, catatan)}
            </p>
          </aside>
        </AreaKerja>
        <PanduanLaci terbuka={panduan.terbuka} sorot={panduan.sorot} onTutup={() => setPanduan({ terbuka: false, sorot: null })} info={infoPasang} pasang={pasang} />
      </div>
    </BantuanProvider>
  );
}

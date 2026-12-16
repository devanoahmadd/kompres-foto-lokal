import { useCallback, useEffect, useRef, useState } from 'react';
import type { JenisPerangkat } from '../lib/perangkat';
import { caraPasang, sedangTerpasang } from '../lib/pasang';

/** Event non-standar Chrome/Edge: menawarkan pemasangan lewat tombol buatan sendiri. */
type EventPasang = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const MEDIA_STANDALONE = '(display-mode: standalone)';

function cekTerpasang(): boolean {
  // Render di server/tes node: tidak ada window, anggap belum terpasang.
  if (typeof window === 'undefined') return false;
  return sedangTerpasang({
    standaloneMedia: window.matchMedia(MEDIA_STANDALONE).matches,
    navigatorStandalone: (navigator as Navigator & { standalone?: boolean }).standalone,
  });
}

/** Status pemasangan aplikasi (PWA). Tanpa jaringan dan tanpa penyimpanan. */
export function usePasang(perangkat: JenisPerangkat) {
  const prompt = useRef<EventPasang | null>(null);
  const [bisaPrompt, setBisaPrompt] = useState(false);
  const [terpasang, setTerpasang] = useState(cekTerpasang);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      prompt.current = e as EventPasang;
      setBisaPrompt(true);
    };
    const onTerpasang = () => {
      prompt.current = null;
      setBisaPrompt(false);
      setTerpasang(true);
    };
    const media = window.matchMedia(MEDIA_STANDALONE);
    const onMedia = () => setTerpasang(cekTerpasang());
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onTerpasang);
    media.addEventListener('change', onMedia);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onTerpasang);
      media.removeEventListener('change', onMedia);
    };
  }, []);

  const pasang = useCallback(async () => {
    const p = prompt.current;
    if (!p) return;
    // Prompt hanya bisa dipakai sekali; buang apa pun hasilnya. Bila ditolak, langkah manual tampil lagi.
    prompt.current = null;
    setBisaPrompt(false);
    await p.prompt();
    await p.userChoice;
  }, []);

  return { info: caraPasang({ perangkat, bisaPrompt, terpasang }), pasang };
}

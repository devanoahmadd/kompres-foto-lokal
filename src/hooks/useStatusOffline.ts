import { useEffect, useState } from 'react';
import { pantauOffline, type StatusOffline } from '../lib/statusOffline';

/** Status kesiapan offline untuk kepala halaman. */
export function useStatusOffline(): StatusOffline {
  const [status, setStatus] = useState<StatusOffline>('menyiapkan');
  useEffect(() => pantauOffline(navigator.serviceWorker, setStatus), []);
  return status;
}

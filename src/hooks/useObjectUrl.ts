import { useEffect, useState } from 'react';

/**
 * Object URL untuk sebuah Blob, selalu dicabut saat blob berganti, menjadi null, atau unmount.
 * Ini satu-satunya tempat aplikasi membuat Object URL.
 */
export function useObjectUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!blob) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkron dengan sumber daya eksternal (Object URL)
      setUrl(null);
      return;
    }
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);

  return url;
}

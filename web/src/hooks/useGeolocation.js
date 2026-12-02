import { useCallback, useEffect, useState } from 'react';

const supported = () => typeof navigator !== 'undefined' && 'geolocation' in navigator;

function request(setState) {
  navigator.geolocation.getCurrentPosition(
    (pos) => setState({ status: 'found', coords: { lat: pos.coords.latitude, lng: pos.coords.longitude } }),
    (err) => setState({ status: err.code === 1 ? 'denied' : 'error', coords: null }),
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
  );
}

/** status: idle | loading | found | denied | error | unsupported */
export function useGeolocation({ auto = true } = {}) {
  const [state, setState] = useState(() => ({
    status: !supported() ? 'unsupported' : auto ? 'loading' : 'idle',
    coords: null,
  }));

  useEffect(() => {
    if (auto && supported()) request(setState);
  }, [auto]);

  const locate = useCallback(() => {
    if (!supported()) return;
    setState((s) => ({ ...s, status: 'loading' }));
    request(setState);
  }, []);

  return { ...state, locate };
}

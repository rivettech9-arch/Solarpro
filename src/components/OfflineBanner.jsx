import { useEffect, useState } from 'react';

// Bug fix: no offline handling previously — losing connectivity just meant
// every request silently failed (or hung until the new 15s timeout) with no
// indication to the user of *why*. This shows a persistent, unmissable
// banner the moment the browser goes offline, and hides it the instant
// connectivity is restored.
export default function OfflineBanner() {
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 9999,
      background: '#b91c1c', color: 'white', textAlign: 'center',
      padding: '8px 12px', fontSize: 13, fontWeight: 600,
    }}>
      ⚠️ You're offline — changes won't save until your connection is back.
    </div>
  );
}

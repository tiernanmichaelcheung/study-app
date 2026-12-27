import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useLocation } from 'react-router-dom';
import { Notice } from '@/shared/components/Common';
export function UpdateNotice() {
  const location = useLocation();
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>();
  const [error, setError] = useState('');
  const {
    needRefresh: [needs, setNeeds],
    offlineReady: [ready, setReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      setRegistration(reg);
    },
    onRegisterError(e) {
      setError('Offline setup failed: ' + String(e));
    },
  });
  useEffect(() => {
    if (!registration) return;
    const check = () => {
      if (navigator.onLine) void registration.update().catch(() => {});
    };
    const timer = window.setInterval(check, 30 * 60 * 1000);
    window.addEventListener('online', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [registration]);
  const inPractice = /^\/module\/[^/]+\/[^/]+/.test(location.pathname);
  return (
    <>
      {error && <Notice error>{error}</Notice>}
      {ready && (
        <div className="notice split">
          <span>App files cached for offline use. Download sets separately.</span>
          <button onClick={() => setReady(false)}>Dismiss</button>
        </div>
      )}
      {needs && !inPractice && (
        <div className="notice split">
          <span>Update available.</span>
          <div className="row">
            <button className="button" onClick={() => setNeeds(false)}>
              Later
            </button>
            <button className="button primary" onClick={() => void updateServiceWorker(true)}>
              Update now
            </button>
          </div>
        </div>
      )}
    </>
  );
}

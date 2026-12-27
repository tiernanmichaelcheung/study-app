import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/platform/database/db';
import { getSettings, saveSettings } from '@/platform/theme/settings';
import { catalogAddress } from '@/platform/datasets/remote';
import { exportBackup, restoreBackup } from '@/platform/backups/backup';
import { Heading, Notice } from '@/shared/components/Common';
import { message } from '@/shared/utils/errors';
export default function Settings() {
  const prefs = useLiveQuery(getSettings, []);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [estimate, setEstimate] = useState<StorageEstimate>();
  const [pendingBackup, setPendingBackup] = useState<File | null>(null);
  const backupInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (prefs) setUrl(prefs.catalogUrl);
  }, [prefs]);
  useEffect(() => {
    void navigator.storage
      ?.estimate?.()
      .then(setEstimate)
      .catch(() => {});
  }, [status]);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await action();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  if (!prefs) return <p>Loading settings…</p>;
  return (
    <>
      <Heading title="Settings" />
      {error && <Notice error>{error}</Notice>}
      {status && <Notice>{status}</Notice>}
      <section className="panel stack">
        <h2>Appearance</h2>
        <label>
          Theme
          <select
            value={prefs.theme}
            onChange={(e) =>
              run(() => saveSettings({ ...prefs, theme: e.target.value as typeof prefs.theme }))
            }
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
      </section>
      <section className="panel stack">
        <h2>Shared datasets</h2>
        <p className="muted">The public catalog contains study data, not your stars or results.</p>
        <label>
          Catalog URL
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://username.github.io/study-datasets/catalog.json"
          />
        </label>
        <button
          className="button primary"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await saveSettings({ ...prefs, catalogUrl: url.trim() ? catalogAddress(url) : '' });
              setStatus('Catalog saved.');
            })
          }
        >
          Save catalog
        </button>
      </section>
      <section className="panel stack">
        <h2>Storage & backups</h2>
        <p className="muted">
          Browser storage can be deleted. Keep an exported backup outside the app.
        </p>
        {estimate?.usage !== undefined && (
          <p>Estimated origin storage: {(estimate.usage / 1024 / 1024).toFixed(1)} MB</p>
        )}
        <button
          className="button"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const granted = await navigator.storage?.persist?.();
              setStatus(
                granted
                  ? 'Persistent storage granted.'
                  : 'Persistent storage not granted or unsupported.',
              );
            })
          }
        >
          Request persistent storage
        </button>
        <button
          className="button primary"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await exportBackup();
              setStatus('Backup export requested. Save it outside the app.');
            })
          }
        >
          Export full backup
        </button>
        <label>
          Choose backup ZIP
          <input ref={backupInput} type="file" accept=".zip,application/zip" disabled={busy} />
        </label>
        <button
          className="button"
          disabled={busy}
          onClick={() => {
            const file = backupInput.current?.files?.[0];
            if (!file) {
              setError('Choose a backup ZIP first.');
              return;
            }
            setPendingBackup(file);
            setError('');
          }}
        >
          Review restore
        </button>
        {pendingBackup && (
          <div className="notice stack">
            <strong>Replace all local data?</strong>
            <p>
              {pendingBackup.name} will replace current sets, stars, sessions and test history.
              Export your current data first if you need it.
            </p>
            <div className="split">
              <button className="button" disabled={busy} onClick={() => setPendingBackup(null)}>
                Cancel restore
              </button>
              <button
                className="button danger"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await restoreBackup(pendingBackup);
                    setPendingBackup(null);
                    setStatus('Backup restored.');
                  })
                }
              >
                Replace all local data
              </button>
            </div>
          </div>
        )}
        <button
          className="button"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const count = await db.media.count();
              setStatus(
                count + ' local image blobs. Removed-set images are retained for historical tests.',
              );
            })
          }
        >
          Check stored media
        </button>
      </section>
      <section className="panel stack">
        <h2>Install & updates</h2>
        <p>
          On iPhone: Safari → Share → Add to Home Screen. On Android: browser menu → Install app or
          Add to Home Screen.
        </p>
        <p className="muted">
          Updates are offered when you are outside a practice session. You can practice downloaded
          sets offline.
        </p>
        <button
          className="button"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const r = await navigator.serviceWorker?.getRegistration();
              if (!r)
                throw new Error(
                  'Service worker unavailable in development. Test a production build.',
                );
              await r.update();
              setStatus('Update check complete.');
            })
          }
        >
          Check for app updates
        </button>
      </section>
    </>
  );
}

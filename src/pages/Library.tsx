import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Plus, Upload, Search, RefreshCw } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/platform/database/db';
import { study } from '@/platform/cards/service';
import { useDatasets } from '@/shared/hooks/useStudy';
import { Heading, Empty, Notice } from '@/shared/components/Common';
import { getSettings } from '@/platform/theme/settings';
import { catalogAddress, fetchCatalog, downloadDataset } from '@/platform/datasets/remote';
import { importSet, parseDelimited } from '@/platform/datasets/io';
import type { Catalog, CatalogEntry } from '@/platform/contracts/study';
import { message } from '@/shared/utils/errors';
export default function Library() {
  const sets = useDatasets();
  const prefs = useLiveQuery(getSettings, []);
  const navigate = useNavigate();
  const [tab, setTab] = useState<'installed' | 'discover'>('installed');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [paste, setPaste] = useState(false);
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const raw = prefs?.catalogUrl || '';
  useEffect(() => {
    let active = true;
    setCatalog(null);
    if (raw) {
      void db.settings.get('catalog:' + raw).then((r) => {
        if (active && r?.value) setCatalog(r.value as Catalog);
      });
    }
    return () => {
      active = false;
    };
  }, [raw]);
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
  const refresh = () =>
    run(async () => {
      const c = await fetchCatalog(raw);
      await db.settings.put({ key: 'catalog:' + raw, value: c });
      setCatalog(c);
      setStatus('Catalog updated.');
    });
  const download = (entry: CatalogEntry) =>
    run(async () => {
      await downloadDataset(raw, entry, (d, t) =>
        setStatus('Downloading ' + Math.round((d / t) * 100) + '%'),
      );
      setStatus(entry.name + ' is ready offline.');
    });
  const matches = (name: string) => name.toLowerCase().includes(query.toLowerCase());
  return (
    <>
      <Heading title="Library" subtitle="Your content stays on this device." />
      <div className="toolbar">
        <div className="segmented">
          <button aria-pressed={tab === 'installed'} onClick={() => setTab('installed')}>
            Downloaded & local
          </button>
          <button aria-pressed={tab === 'discover'} onClick={() => setTab('discover')}>
            Discover
          </button>
        </div>
        <Link className="button primary" to="/library/new">
          <Plus size={16} /> Create
        </Link>
        <label className="button">
          <Upload size={16} /> Import
          <input
            className="sr-only"
            type="file"
            accept=".csv,.tsv,.txt,.json,.zip"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void run(async () => navigate('/library/' + (await importSet(f))));
            }}
          />
        </label>
      </div>
      <div className="search">
        <Search size={18} />
        <input
          placeholder="Search sets"
          aria-label="Search sets"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {error && <Notice error>{error}</Notice>}
      {status && <Notice>{status}</Notice>}
      {tab === 'installed' ? (
        <>
          <button className="button" onClick={() => setPaste((v) => !v)}>
            {paste ? 'Cancel bulk paste' : 'Bulk paste terms'}
          </button>
          {paste && (
            <form
              className="panel stack"
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  const data = parseDelimited(text, name, '\t');
                  await study.install(data, new Map(), 'local');
                  navigate('/library/' + data.id);
                });
              }}
            >
              <label>
                Set name
                <input required value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label>
                Front and back, separated by tabs
                <textarea
                  required
                  rows={5}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={'Term\tDefinition\nTerm 2\tDefinition 2'}
                />
              </label>
              <button className="button primary" disabled={busy}>
                Create set
              </button>
            </form>
          )}
          {sets
            ?.filter((s) => matches(s.name))
            .map((s) => (
              <Link className="panel set-row" key={s.id} to={'/library/' + s.id}>
                <div>
                  <strong>{s.name}</strong>
                  <p className="muted">
                    {s.cardCount} cards · {s.source === 'local' ? 'Personal set' : 'Downloaded'}
                  </p>
                </div>
                <span>›</span>
              </Link>
            ))}
          {sets?.length === 0 && (
            <Empty title="No downloaded sets">
              <p className="muted">Create, import or discover a set to begin.</p>
            </Empty>
          )}
        </>
      ) : (
        <>
          {!raw ? (
            <Empty title="Connect your dataset catalog">
              <p className="muted">Enter the public GitHub Pages catalog URL in Settings.</p>
              <Link className="button primary" to="/settings">
                Open settings
              </Link>
            </Empty>
          ) : (
            <>
              <div className="split">
                <p className="muted">{catalog ? 'Catalog available' : 'No cached catalog'}</p>
                <button className="button" disabled={busy} onClick={refresh}>
                  <RefreshCw size={16} /> Refresh catalog
                </button>
              </div>
              {catalog?.datasets
                .filter((s) => matches(s.name))
                .map((s) => {
                  const installed = sets?.find((d) => d.id === s.id);
                  const collision =
                    installed &&
                    (installed.source !== 'remote' || installed.catalogUrl !== catalogAddress(raw));
                  const update = installed && !collision && installed.version < s.version;
                  return (
                    <div className="panel set-row" key={s.id}>
                      <div>
                        <strong>{s.name}</strong>
                        <p className="muted">
                          {s.cardCount} cards ·{' '}
                          {(
                            (s.bytes + s.media.reduce((a, m) => a + m.bytes, 0)) /
                            1024 /
                            1024
                          ).toFixed(2)}{' '}
                          MB
                        </p>
                        {s.description && <p>{s.description}</p>}
                      </div>
                      <button
                        className="button"
                        disabled={busy || Boolean(collision) || Boolean(installed && !update)}
                        onClick={() => download(s)}
                      >
                        <Download size={16} />
                        {collision
                          ? 'ID in use'
                          : update
                            ? 'Update'
                            : installed
                              ? 'Installed'
                              : 'Download'}
                      </button>
                    </div>
                  );
                })}
              {catalog?.datasets.length === 0 && <p>No published sets.</p>}
            </>
          )}
        </>
      )}
    </>
  );
}

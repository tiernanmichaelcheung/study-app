import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { study } from '@/platform/cards/service';
import {
  datasetSchema,
  mediaPaths,
  type Card,
  type CardSide,
  type Dataset,
} from '@/platform/contracts/study';
import { imageMime, MAX_MEDIA } from '@/platform/media/media';
import { Heading, Notice } from '@/shared/components/Common';
import { message } from '@/shared/utils/errors';
const blank = (): Card => ({ id: crypto.randomUUID(), front: { text: '' }, back: { text: '' } });
function SideEditor({
  side,
  label,
  onChange,
  files,
  onFile,
}: {
  side: CardSide;
  label: string;
  onChange: (s: CardSide) => void;
  files: Map<string, Uint8Array>;
  onFile: (p: string, b: Uint8Array) => void;
}) {
  const [error, setError] = useState('');
  return (
    <div className="stack">
      <label>
        {label}
        <textarea
          rows={2}
          value={side.text || ''}
          onChange={(e) => onChange({ ...side, text: e.target.value })}
        />
      </label>
      <label className="small-label">
        Accepted typed alternatives (one per line)
        <textarea
          rows={2}
          value={side.acceptedAnswers?.join('\n') || ''}
          onChange={(e) => onChange({ ...side, acceptedAnswers: e.target.value.split('\n') })}
        />
      </label>
      {side.media?.map((path) => (
        <div className="split" key={path}>
          <span className="muted">
            Image attached ({Math.round((files.get(path)?.length || 0) / 1024)} KB)
          </span>
          <button
            type="button"
            className="button small"
            onClick={() => onChange({ ...side, media: side.media?.filter((p) => p !== path) })}
          >
            Remove
          </button>
        </div>
      ))}
      <label className="button small">
        Add image
        <input
          type="file"
          className="sr-only"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              if (f.size > MAX_MEDIA) throw new Error('Images must be below 10 MB.');
              const bytes = new Uint8Array(await f.arrayBuffer());
              const ext = imageMime(bytes).split('/')[1];
              const p = 'media/' + crypto.randomUUID() + '.' + ext;
              onFile(p, bytes);
              onChange({ ...side, media: [...(side.media || []), p] });
              setError('');
            } catch (e) {
              setError(message(e));
            }
          }}
        />
      </label>
      {error && <Notice error>{error}</Notice>}
    </div>
  );
}
export default function SetEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [dataset, setDataset] = useState<Dataset>({
    id: crypto.randomUUID(),
    schemaVersion: 1,
    version: 1,
    name: '',
    cards: [blank()],
  });
  const [files, setFiles] = useState(new Map<string, Uint8Array>());
  const [ready, setReady] = useState(!id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!id) return;
    let active = true;
    study
      .getDataset(id)
      .then(async (local) => {
        if (local?.source !== 'local')
          throw new Error('Only local sets may be edited. Make a copy first.');
        const value = await study.getDatasetData(id);
        if (active) {
          setDataset({ ...value.dataset, version: value.dataset.version + 1 });
          setFiles(value.files);
          setReady(true);
        }
      })
      .catch((e) => setError(message(e)));
    return () => {
      active = false;
    };
  }, [id]);
  const setSide = (cardId: string, key: 'front' | 'back', side: CardSide) =>
    setDataset((d) => ({
      ...d,
      cards: d.cards.map((c) => (c.id === cardId ? { ...c, [key]: side } : c)),
    }));
  const addFile = (path: string, bytes: Uint8Array) =>
    setFiles((old) => new Map(old).set(path, bytes));
  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const clean = (s: CardSide) => ({
        ...s,
        acceptedAnswers: s.acceptedAnswers?.map((a) => a.trim()).filter(Boolean),
      });
      const data = datasetSchema.parse({
        ...dataset,
        cards: dataset.cards.map((c) => ({ ...c, front: clean(c.front), back: clean(c.back) })),
      });
      await study.install(data, new Map(mediaPaths(data).map((p) => [p, files.get(p)!])), 'local');
      navigate('/library/' + data.id);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Heading title={id ? 'Edit set' : 'Create set'} back={id ? '/library/' + id : '/library'} />
      {error && <Notice error>{error}</Notice>}
      {ready && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="panel stack">
            <label>
              Set name
              <input
                required
                maxLength={150}
                value={dataset.name}
                onChange={(e) => setDataset((d) => ({ ...d, name: e.target.value }))}
              />
            </label>
            <label>
              Description
              <textarea
                rows={2}
                value={dataset.description || ''}
                onChange={(e) => setDataset((d) => ({ ...d, description: e.target.value }))}
              />
            </label>
          </div>
          {dataset.cards.map((c, i) => (
            <div className="panel stack" key={c.id}>
              <div className="split">
                <h2>Card {i + 1}</h2>
                <button
                  className="button small danger"
                  type="button"
                  onClick={() =>
                    setDataset((d) => ({ ...d, cards: d.cards.filter((x) => x.id !== c.id) }))
                  }
                >
                  Remove
                </button>
              </div>
              <SideEditor
                side={c.front}
                label="Front"
                onChange={(s) => setSide(c.id, 'front', s)}
                files={files}
                onFile={addFile}
              />
              <hr />
              <SideEditor
                side={c.back}
                label="Back"
                onChange={(s) => setSide(c.id, 'back', s)}
                files={files}
                onFile={addFile}
              />
            </div>
          ))}
          <button
            type="button"
            className="button"
            onClick={() => setDataset((d) => ({ ...d, cards: [...d.cards, blank()] }))}
          >
            + Add card
          </button>
          <button type="submit" className="button primary" disabled={busy}>
            Save set
          </button>
        </form>
      )}
    </>
  );
}

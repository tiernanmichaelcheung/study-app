import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { study } from '@/platform/cards/service';
import { useCards, useDataset } from '@/shared/hooks/useStudy';
import { Heading, Notice, Empty, StarButton } from '@/shared/components/Common';
import { Side } from '@/shared/components/Side';
import { exportSet } from '@/platform/datasets/io';
import { message } from '@/shared/utils/errors';
export default function SetDetail() {
  const { id = '' } = useParams();
  const dataset = useDataset(id);
  const cards = useCards(id);
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [starOnly, setStarOnly] = useState(false);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  if (!dataset || !cards)
    return (
      <Empty title="Loading set or set not found">
        <Link to="/library">Back to library</Link>
      </Empty>
    );
  return (
    <>
      <Heading
        title={dataset.name}
        subtitle={
          dataset.cardCount + ' cards · ' + cards.filter((c) => c.starred).length + ' starred'
        }
        back="/library"
      />
      {error && <Notice error>{error}</Notice>}
      <div className="panel stack">
        <div className="split">
          <Link className="button primary" to={'/module/flashcards/' + id}>
            Flashcards
          </Link>
          <Link className="button primary" to={'/module/tests/' + id}>
            Start test
          </Link>
        </div>
        <div className="toolbar">
          {dataset.source === 'local' ? (
            <Link className="button" to={'/library/' + id + '/edit'}>
              Edit set
            </Link>
          ) : (
            <button
              className="button"
              disabled={busy}
              onClick={() => run(async () => navigate('/library/' + (await study.duplicate(id))))}
            >
              Make editable copy
            </button>
          )}
          <button className="button" disabled={busy} onClick={() => run(() => exportSet(id))}>
            Export ZIP
          </button>
          <button
            className="button danger"
            disabled={busy}
            onClick={() => {
              if (confirm('Remove this set? Stars and completed test history will remain.'))
                void run(async () => {
                  await study.removeDataset(id);
                  navigate('/library');
                });
            }}
          >
            Remove
          </button>
        </div>
      </div>
      <label className="check">
        <input type="checkbox" checked={starOnly} onChange={(e) => setStarOnly(e.target.checked)} />
        Show starred cards only
      </label>
      {cards
        .filter((c) => !starOnly || c.starred)
        .map((c) => (
          <div className="panel preview-card" key={c.id}>
            <div>
              <Side side={c.front} media={dataset.media} />
              <hr />
              <Side side={c.back} media={dataset.media} />
            </div>
            <StarButton
              starred={c.starred}
              onClick={() => run(() => study.setStarred(id, c.id, !c.starred))}
            />
          </div>
        ))}
    </>
  );
}

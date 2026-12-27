import { Link } from 'react-router-dom';
import { useDatasets } from '@/shared/hooks/useStudy';
import { Empty, Heading } from './Common';
export function DatasetPicker({ moduleId, title }: { moduleId: string; title: string }) {
  const sets = useDatasets();
  return (
    <>
      <Heading title={title} subtitle="Choose a study set" back="/" />
      {sets === undefined ? (
        <p>Loading…</p>
      ) : !sets.length ? (
        <Empty title="No sets yet">
          <Link className="button primary" to="/library">
            Open library
          </Link>
        </Empty>
      ) : (
        <div className="stack">
          {sets.map((s) => (
            <Link className="panel set-row" key={s.id} to={'/module/' + moduleId + '/' + s.id}>
              <div>
                <strong>{s.name}</strong>
                <p className="muted">{s.cardCount} cards</p>
              </div>
              <span>›</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

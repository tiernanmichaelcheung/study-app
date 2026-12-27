import { Link } from 'react-router-dom';
import { Layers, ClipboardList, Boxes, ArrowUpRight, Plus } from 'lucide-react';
import { modules } from '@/app/moduleRegistry';
import { useDatasets } from '@/shared/hooks/useStudy';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/platform/database/db';
import { Heading } from '@/shared/components/Common';
const icons = { layers: Layers, 'clipboard-list': ClipboardList };
export default function Home() {
  const sets = useDatasets();
  const stars = useLiveQuery(() => db.stars.toArray(), []);
  return (
    <>
      <Heading title="Study" subtitle="Choose how you want to practice." />
      <div className="module-grid">
        {modules.map((m) => {
          const Icon = icons[m.icon as keyof typeof icons] || Boxes;
          return (
            <Link className="module-card panel" key={m.id} to={'/module/' + m.id}>
              <span className="module-icon">
                <Icon size={28} />
              </span>
              <ArrowUpRight size={17} className="module-arrow" />
              <h2>{m.name}</h2>
              <p>{m.description}</p>
            </Link>
          );
        })}
      </div>
      <div className="split section-heading">
        <h2>Your sets</h2>
        <Link className="button small" to="/library">
          <Plus size={16} /> Add set
        </Link>
      </div>
      {sets === undefined ? (
        <p>Loading…</p>
      ) : sets.length ? (
        <div className="stack">
          {sets.map((s) => (
            <article className="panel set-row" key={s.id}>
              <div>
                <Link className="set-name" to={'/library/' + s.id}>
                  {s.name}
                </Link>
                <p className="muted">
                  {s.cardCount} cards · {stars?.filter((x) => x.datasetId === s.id).length ?? 0}{' '}
                  starred
                </p>
              </div>
              <div className="row wrap">
                <Link className="button small" to={'/module/flashcards/' + s.id}>
                  Study
                </Link>
                <Link className="button small" to={'/module/tests/' + s.id}>
                  Test
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="panel empty">
          <h2>Make your first set</h2>
          <p className="muted">Import a file, create cards, or download shared sets.</p>
          <Link className="button primary" to="/library">
            Open library
          </Link>
        </div>
      )}
    </>
  );
}

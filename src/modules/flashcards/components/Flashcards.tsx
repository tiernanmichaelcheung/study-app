import { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Shuffle, RotateCw } from 'lucide-react';
import { study } from '@/platform/cards/service';
import { useCards, useDataset } from '@/shared/hooks/useStudy';
import { Heading, Notice, StarButton, Empty } from '@/shared/components/Common';
import { Side } from '@/shared/components/Side';
import {
  sides,
  type Filter,
  type Direction,
  type StudyCard,
  type InstalledDataset,
} from '@/platform/contracts/study';
import {
  initial,
  move,
  reconcile,
  sessionSchema,
  shuffle,
  type FlashSession,
} from '../engine/session';
import { message } from '@/shared/utils/errors';
export function Flashcards({ id }: { id: string }) {
  const cards = useCards(id);
  const set = useDataset(id);
  if (cards === undefined && set === undefined) return <p>Loading…</p>;
  if (!set || !cards)
    return (
      <Empty title="Set unavailable">
        <Link to="/library">Back to library</Link>
      </Empty>
    );
  return <Player key={set.id + ':' + set.version} cards={cards} dataset={set} />;
}
function Player({ cards, dataset }: { cards: StudyCard[]; dataset: InstalledDataset }) {
  const [state, setState] = useState<FlashSession | null>(null);
  const [error, setError] = useState('');
  const key = 'flashcards:' + dataset.id;
  const initialCards = useRef(cards);
  useEffect(() => {
    let active = true;
    study
      .getSession(key)
      .then((saved) => {
        if (active) {
          const parsed = sessionSchema.safeParse(saved?.data);
          setState(
            parsed.success && saved?.version === dataset.version
              ? parsed.data
              : initial(initialCards.current),
          );
        }
      })
      .catch((e) => setError(message(e)));
    return () => {
      active = false;
    };
  }, [key, dataset.version]);
  // Persist only after loading. Writes are queued by IndexedDB.
  useEffect(() => {
    if (state)
      study
        .saveSession({
          id: key,
          moduleId: 'flashcards',
          datasetId: dataset.id,
          version: dataset.version,
          data: state,
          updatedAt: Date.now(),
        })
        .catch((e) => setError(message(e)));
  }, [state, key, dataset.id, dataset.version]);
  const change = useCallback(
    (f: (s: FlashSession) => FlashSession) =>
      setState((old) => {
        if (!old) return old;
        const r = reconcile(old, cards);
        return f({ ...old, order: r.order, current: r.current, flipped: r.flipped });
      }),
    [cards],
  );
  const flip = useCallback(() => change((s) => ({ ...s, flipped: !s.flipped })), [change]);
  const next = useCallback(
    (delta: number) => change((s) => move(s, cards, delta)),
    [cards, change],
  );
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('input,textarea,select,button,[role=dialog]')
      )
        return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        next(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        next(1);
      } else if (event.code === 'Space') {
        event.preventDefault();
        flip();
      }
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [flip, next]);
  if (!state) return error ? <Notice error>{error}</Notice> : <p>Loading session…</p>;
  const { eligible, current, flipped } = reconcile(state, cards);
  const card = cards.find((c) => c.id === current);
  const pos = eligible.indexOf(current!) + 1;
  const [first, second] = card ? sides(card, state.direction) : [null, null];
  return (
    <>
      <Heading title={dataset.name} subtitle="Flashcards" back="/module/flashcards" />
      {error && <Notice error>{error}</Notice>}
      <div className="toolbar">
        <div className="segmented">
          <button
            aria-pressed={state.direction === 'front'}
            onClick={() =>
              change((s) => ({ ...s, direction: 'front' as Direction, flipped: false }))
            }
          >
            Front first
          </button>
          <button
            aria-pressed={state.direction === 'back'}
            onClick={() =>
              change((s) => ({ ...s, direction: 'back' as Direction, flipped: false }))
            }
          >
            Back first
          </button>
        </div>
        <label className="sr-only" htmlFor="card-filter">
          Cards to review
        </label>
        <select
          id="card-filter"
          value={state.filter}
          onChange={(e) =>
            change((s) => ({
              ...s,
              filter: e.target.value as Filter,
              current: undefined,
              flipped: false,
            }))
          }
        >
          <option value="all">All cards</option>
          <option value="starred">Starred only</option>
          <option value="unstarred">Unstarred only</option>
        </select>
        <button className="button" onClick={() => change((s) => shuffle(s, cards))}>
          <Shuffle size={16} /> Shuffle
        </button>
      </div>
      {card && first && second ? (
        <>
          <div className="progress-line">
            <span>
              {pos} / {eligible.length}
            </span>
            <span>{cards.filter((c) => c.starred).length} starred</span>
          </div>
          <progress value={pos} max={eligible.length} />
          <div className="panel flashcard">
            <div className="flashcard-top">
              <span className="muted">
                {(state.direction === 'front') !== flipped ? 'Front' : 'Back'}
              </span>
              <StarButton
                starred={card.starred}
                onClick={() => {
                  study
                    .setStarred(dataset.id, card.id, !card.starred)
                    .catch((e) => setError(message(e)));
                }}
              />
            </div>
            <div
              className="flip-content"
              onClick={flip}
              onKeyDown={(e) => {
                if (e.target === e.currentTarget && (e.key === 'Enter' || e.code === 'Space')) {
                  e.preventDefault();
                  e.stopPropagation();
                  flip();
                }
              }}
              tabIndex={0}
              role="button"
              aria-label="Flip card"
            >
              <Side side={flipped ? second : first} media={dataset.media} />
              <span className="muted flip-hint">
                <RotateCw size={14} /> Tap to flip
              </span>
            </div>
          </div>
          {(flipped ? second : first).media?.length ? (
            <details className="panel">
              <summary>Enlarge images</summary>
              <Side side={{ media: (flipped ? second : first).media }} media={dataset.media} zoom />
            </details>
          ) : null}
          <div className="split">
            <button className="button" onClick={() => next(-1)}>
              <ChevronLeft size={19} /> Previous
            </button>
            <button className="button primary" onClick={() => next(1)}>
              Next <ChevronRight size={19} />
            </button>
          </div>
        </>
      ) : (
        <Empty title="No cards in this selection">
          <button
            className="button"
            onClick={() => change((s) => ({ ...s, filter: 'all', flipped: false }))}
          >
            Show all cards
          </button>
        </Empty>
      )}
      <Link className="button" to={'/module/tests/' + dataset.id}>
        Test this set
      </Link>
    </>
  );
}

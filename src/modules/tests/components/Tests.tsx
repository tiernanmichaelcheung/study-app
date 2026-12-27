import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, XCircle } from 'lucide-react';
import { study } from '@/platform/cards/service';
import type { InstalledDataset, StudyCard, Filter } from '@/platform/contracts/study';
import { useCards, useDataset } from '@/shared/hooks/useStudy';
import { Heading, Notice, Empty, StarButton } from '@/shared/components/Common';
import { Side } from '@/shared/components/Side';
import { message } from '@/shared/utils/errors';
import {
  defaultConfig,
  makeQuestions,
  evaluate,
  snapshotSchema,
  type TestSnapshot,
  type TestConfig,
  type QuestionType,
  type Response,
  type Answer,
} from '../engine/testEngine';

export function Tests({ id }: { id: string }) {
  const dataset = useDataset(id);
  const cards = useCards(id);
  if (dataset === undefined && cards === undefined) return <p>Loading…</p>;
  if (!dataset || !cards)
    return (
      <Empty title="Set unavailable">
        <Link to="/library">Back to library</Link>
      </Empty>
    );
  return <TestPlayer key={id} dataset={dataset} cards={cards} />;
}
function TestPlayer({ dataset, cards }: { dataset: InstalledDataset; cards: StudyCard[] }) {
  const sessionKey = 'tests:' + dataset.id;
  const [config, setConfig] = useState<TestConfig>(defaultConfig);
  const [snap, setSnap] = useState<TestSnapshot | null>(null);
  const [finished, setFinished] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [response, setResponse] = useState<Response | null>(null);
  const [feedback, setFeedback] = useState<Answer | null>(null);
  const [history, setHistory] = useState<
    { id: string; completedAt: number; correct: number; total: number; data: unknown }[]
  >([]);
  useEffect(() => {
    let active = true;
    Promise.all([study.getSession(sessionKey), study.getResults(dataset.id)])
      .then(([s, r]) => {
        if (!active) return;
        const parsed = snapshotSchema.safeParse(s?.data);
        if (parsed.success) {
          setSnap(parsed.data);
          setFinished(false);
        }
        setHistory(r);
        setReady(true);
      })
      .catch((e) => {
        setError(message(e));
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, [sessionKey, dataset.id]);
  const persist = async (s: TestSnapshot) => {
    await study.saveSession({
      id: sessionKey,
      moduleId: 'tests',
      datasetId: dataset.id,
      version: dataset.version,
      data: s,
      updatedAt: Date.now(),
    });
    setSnap(s);
  };
  const finish = async (s: TestSnapshot) => {
    await study.completeTest(
      {
        id: s.id,
        datasetId: dataset.id,
        completedAt: Date.now(),
        correct: s.answers.filter((a) => a.correct).length,
        total: s.questions.length,
        data: s,
      },
      sessionKey,
    );
    setSnap(s);
    setFinished(true);
    setFeedback(null);
    setHistory(await study.getResults(dataset.id));
  };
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
  const start = () =>
    run(async () => {
      const questions = makeQuestions(cards, config);
      if (!questions.length)
        throw new Error('No compatible questions. Select more cards or another question type.');
      setFinished(false);
      setResponse(null);
      setFeedback(null);
      await persist({
        id: crypto.randomUUID(),
        questions,
        answers: [],
        instant: config.instant,
        media: dataset.media,
      });
    });
  const submit = () => {
    if (!snap || response === null) return;
    const q = snap.questions[snap.answers.length];
    if (!q) return;
    const a = { questionId: q.id, value: response, correct: evaluate(q, response) };
    const updated = { ...snap, answers: [...snap.answers, a] };
    void run(async () => {
      await persist(updated);
      setResponse(null);
      if (snap.instant) setFeedback(a);
      else if (updated.answers.length === updated.questions.length) await finish(updated);
    });
  };
  const next = () =>
    run(async () => {
      if (!snap) return;
      setFeedback(null);
      if (snap.answers.length === snap.questions.length) await finish(snap);
    });
  const restart = (mistakes: boolean) =>
    run(async () => {
      if (!snap) return;
      const wrong = new Set(snap.answers.filter((a) => !a.correct).map((a) => a.questionId));
      const questions = mistakes ? snap.questions.filter((q) => wrong.has(q.id)) : snap.questions;
      if (!questions.length) return;
      setFinished(false);
      setResponse(null);
      setFeedback(null);
      await persist({ ...snap, id: crypto.randomUUID(), questions, answers: [] });
    });
  const reset = () =>
    run(async () => {
      await study.clearSession(sessionKey);
      setSnap(null);
      setFinished(false);
      setFeedback(null);
      setResponse(null);
    });
  const edit = <K extends keyof TestConfig>(key: K, value: TestConfig[K]) =>
    setConfig((c) => ({ ...c, [key]: value }));
  const stars = cards.filter((c) => c.starred).length;
  const available =
    config.filter === 'all'
      ? cards.length
      : config.filter === 'starred'
        ? stars
        : cards.length - stars;
  const current = snap?.questions[feedback ? snap.answers.length - 1 : snap.answers.length];
  const title = <Heading title={dataset.name} subtitle="Tests" back="/module/tests" />;
  if (!ready) return <p>Loading…</p>;
  if (!snap)
    return (
      <>
        {title}
        {error && <Notice error>{error}</Notice>}
        <div className="panel stack">
          <h2>Configure test</h2>
          <fieldset>
            <legend>Cards to include</legend>
            <div className="segmented wrap">
              {(
                [
                  ['all', 'All cards (' + cards.length + ')'],
                  ['starred', 'Starred only (' + stars + ')'],
                  ['unstarred', 'Unstarred only (' + (cards.length - stars) + ')'],
                ] as [Filter, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={config.filter === value}
                  onClick={() => edit('filter', value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <label>
            Direction
            <select
              value={config.direction}
              onChange={(e) => edit('direction', e.target.value as TestConfig['direction'])}
            >
              <option value="front">Front → Back</option>
              <option value="back">Back → Front</option>
              <option value="mixed">Mixed directions</option>
            </select>
          </label>
          <fieldset>
            <legend>Question types</legend>
            {(
              [
                ['choice', 'Multiple choice'],
                ['written', 'Written answers'],
                ['boolean', 'True or false'],
              ] as const
            ).map(([value, label]) => (
              <label className="check" key={value}>
                <input
                  type="checkbox"
                  checked={config.types.includes(value)}
                  onChange={(e) =>
                    edit(
                      'types',
                      e.target.checked
                        ? [...config.types, value]
                        : (config.types.filter((t) => t !== value) as QuestionType[]),
                    )
                  }
                />
                {label}
              </label>
            ))}
          </fieldset>
          <label>
            Number of questions
            <select
              value={config.count}
              onChange={(e) =>
                edit('count', e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
            >
              {[10, 25, 50, 100].map((n) => (
                <option key={n}>{n}</option>
              ))}
              <option value="all">All</option>
            </select>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={config.shuffle}
              onChange={(e) => edit('shuffle', e.target.checked)}
            />
            Shuffle questions
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={config.instant}
              onChange={(e) => edit('instant', e.target.checked)}
            />
            Show feedback after each question
          </label>
          <p className="muted">
            Up to {Math.min(available, config.count === 'all' ? available : config.count)}{' '}
            compatible questions. Distractors use the whole set.
          </p>
          <button
            className="button primary"
            disabled={busy || !available || !config.types.length}
            onClick={start}
          >
            Start test
          </button>
        </div>
        {history.length > 0 && (
          <div className="panel stack">
            <h2>Recent tests</h2>
            {history.slice(0, 10).map((r) => (
              <button
                className="history-row"
                key={r.id}
                onClick={() => {
                  const parsed = snapshotSchema.safeParse(r.data);
                  if (parsed.success) {
                    setSnap(parsed.data);
                    setFinished(true);
                  }
                }}
              >
                <span>{new Date(r.completedAt).toLocaleString()}</span>
                <strong>
                  {r.correct}/{r.total}
                </strong>
              </button>
            ))}
          </div>
        )}
      </>
    );
  if (finished)
    return (
      <>
        {title}
        {error && <Notice error>{error}</Notice>}
        <div className="panel stack result">
          <h2>Test results</h2>
          <div className="score">
            {Math.round(
              (snap.answers.filter((a) => a.correct).length / snap.questions.length) * 100,
            )}
            %
          </div>
          <p>
            {snap.answers.filter((a) => a.correct).length} of {snap.questions.length} correct
          </p>
          <div className="split">
            <button className="button" disabled={busy} onClick={() => restart(false)}>
              Retake
            </button>
            <button
              className="button primary"
              disabled={busy || snap.answers.every((a) => a.correct)}
              onClick={() => restart(true)}
            >
              Retry mistakes
            </button>
          </div>
          <button
            className="button"
            disabled={busy || snap.answers.every((a) => a.correct)}
            onClick={() =>
              run(() =>
                study.starMany(
                  dataset.id,
                  snap.answers
                    .filter((a) => !a.correct)
                    .map((a) => snap.questions.find((q) => q.id === a.questionId)!.cardId),
                ),
              )
            }
          >
            Star all mistakes
          </button>
          <button className="button" disabled={busy} onClick={reset}>
            New test
          </button>
        </div>
        <h2>Review answers</h2>
        {snap.questions.map((q, i) => {
          const a = snap.answers[i];
          const card = cards.find((c) => c.id === q.cardId);
          return (
            <div className="panel stack" key={q.id}>
              <div className="split">
                <span className={a?.correct ? 'success' : 'danger'}>
                  {a?.correct ? 'Correct' : 'Incorrect'}
                </span>
                {card && (
                  <StarButton
                    starred={card.starred}
                    onClick={() => run(() => study.setStarred(dataset.id, card.id, !card.starred))}
                  />
                )}
              </div>
              <Side side={q.prompt} media={snap.media} />
              <p className="muted">Your answer</p>
              {typeof a?.value === 'number' && q.options ? (
                <Side side={q.options[a.value]} media={snap.media} />
              ) : (
                <p>{a?.value === undefined ? 'Unanswered' : String(a.value)}</p>
              )}
              <p className="muted">Correct answer</p>
              <Side side={q.answer} media={snap.media} />
            </div>
          );
        })}
      </>
    );
  if (!current)
    return (
      <>
        {title}
        {error && <Notice error>{error}</Notice>}
        <div className="panel stack">
          <p>All questions answered.</p>
          <button
            className="button primary"
            disabled={busy}
            onClick={() => run(() => finish(snap))}
          >
            View results
          </button>
        </div>
      </>
    );
  const liveCard = cards.find((c) => c.id === current.cardId);
  const index = feedback ? snap.answers.length : snap.answers.length + 1;
  return (
    <>
      {title}
      {error && <Notice error>{error}</Notice>}
      <div className="progress-line">
        <span>
          Question {index} / {snap.questions.length}
        </span>
        <span>
          {current.type === 'choice'
            ? 'Multiple choice'
            : current.type === 'written'
              ? 'Written answer'
              : 'True or false'}
        </span>
      </div>
      <progress value={index} max={snap.questions.length} />
      <div className="panel stack">
        <div className="split">
          <span className="muted">Question</span>
          {liveCard && (
            <StarButton
              starred={liveCard.starred}
              onClick={() =>
                run(() => study.setStarred(dataset.id, liveCard.id, !liveCard.starred))
              }
            />
          )}
        </div>
        <Side side={current.prompt} media={snap.media} zoom />
        {current.type === 'choice' && (
          <div className="choices">
            {current.options!.map((option, i) => (
              <button
                className={'choice ' + ((feedback?.value ?? response) === i ? 'selected' : '')}
                key={i}
                disabled={!!feedback || busy}
                aria-pressed={(feedback?.value ?? response) === i}
                onClick={() => setResponse(i)}
              >
                <Side side={option} media={snap.media} />
              </button>
            ))}
          </div>
        )}
        {current.type === 'written' && (
          <label>
            Your answer
            <input
              autoComplete="off"
              value={
                typeof response === 'string' ? response : feedback ? String(feedback.value) : ''
              }
              disabled={!!feedback || busy}
              onChange={(e) => setResponse(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && typeof response === 'string' && response.trim()) submit();
              }}
              placeholder="Type answer…"
            />
          </label>
        )}
        {current.type === 'boolean' && (
          <>
            <p className="muted">Does this answer match?</p>
            <Side side={current.proposed!} media={snap.media} />
            <div className="split">
              <button
                className={'choice ' + ((feedback?.value ?? response) === true ? 'selected' : '')}
                disabled={!!feedback || busy}
                onClick={() => setResponse(true)}
              >
                True
              </button>
              <button
                className={'choice ' + ((feedback?.value ?? response) === false ? 'selected' : '')}
                disabled={!!feedback || busy}
                onClick={() => setResponse(false)}
              >
                False
              </button>
            </div>
          </>
        )}
        {feedback ? (
          <>
            <Notice>
              {feedback.correct ? (
                <>
                  <CheckCircle size={16} /> Correct!
                </>
              ) : (
                <>
                  <XCircle size={16} /> Incorrect
                </>
              )}
            </Notice>
            <p className="muted">Correct answer</p>
            <Side side={current.answer} media={snap.media} />
            <button className="button primary" disabled={busy} onClick={next}>
              {snap.answers.length === snap.questions.length ? 'Results' : 'Next question'}
            </button>
          </>
        ) : (
          <button
            className="button primary"
            disabled={
              busy || response === null || (typeof response === 'string' && !response.trim())
            }
            onClick={submit}
          >
            Submit answer
          </button>
        )}
      </div>
      <Link className="button" to="/module/tests">
        Save and exit
      </Link>
      <button
        className="button subtle"
        disabled={busy}
        onClick={() => {
          if (window.confirm('Discard this unfinished test?')) void reset();
        }}
      >
        Discard test
      </button>
    </>
  );
}

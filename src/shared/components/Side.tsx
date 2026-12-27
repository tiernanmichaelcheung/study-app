import { useEffect, useState } from 'react';
import { study } from '@/platform/cards/service';
import type { CardSide } from '@/platform/contracts/study';
function Picture({ hash, zoom }: { hash: string; zoom: boolean }) {
  const [url, setUrl] = useState('');
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let local = '';
    setUrl('');
    study
      .getMedia(hash)
      .then((blob) => {
        if (blob && !cancelled) {
          local = URL.createObjectURL(blob);
          setUrl(local);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (local) URL.revokeObjectURL(local);
    };
  }, [hash]);
  if (!url) return <span className="muted">Image unavailable or loading…</span>;
  return (
    <>
      {zoom ? (
        <button
          type="button"
          className="image-button"
          onClick={() => setOpen(true)}
          aria-label="Enlarge image"
        >
          <img src={url} alt="Study card image" />
        </button>
      ) : (
        <img src={url} alt="Study card image" />
      )}
      {open && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="Enlarged study image">
          <button className="close" onClick={() => setOpen(false)}>
            Close ×
          </button>
          <img src={url} alt="Enlarged study card" />
        </div>
      )}
    </>
  );
}
export function Side({
  side,
  media,
  zoom = false,
}: {
  side: CardSide;
  media: Record<string, string>;
  zoom?: boolean;
}) {
  return (
    <div className="card-side">
      {side.text && <div className="side-text">{side.text}</div>}
      {side.media?.map((path) =>
        media[path] ? (
          <Picture key={path} hash={media[path]} zoom={zoom} />
        ) : (
          <span key={path} className="muted">
            Image unavailable
          </span>
        ),
      )}
    </div>
  );
}

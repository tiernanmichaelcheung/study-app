import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Star } from 'lucide-react';
export function Heading({
  title,
  subtitle,
  back,
}: {
  title: string;
  subtitle?: string;
  back?: string;
}) {
  return (
    <header className="page-heading">
      {back && (
        <Link to={back} className="icon-button" aria-label="Back">
          <ArrowLeft size={20} />
        </Link>
      )}
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
    </header>
  );
}
export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <div role={error ? 'alert' : 'status'} className={'notice ' + (error ? 'error' : '')}>
      {children}
    </div>
  );
}
export function StarButton({ starred, onClick }: { starred: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={'icon-button ' + (starred ? 'starred' : '')}
      aria-pressed={starred}
      aria-label={starred ? 'Unstar card' : 'Star card'}
      onClick={onClick}
    >
      <Star size={23} fill={starred ? 'currentColor' : 'none'} />
    </button>
  );
}
export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="panel empty">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

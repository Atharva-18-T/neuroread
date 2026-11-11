import { Link } from 'react-router-dom';

/**
 * Honest placeholder for a route that exists in the navigation but is not
 * built yet. The plan deploys at M2 rather than at the end, so the live URL
 * necessarily has unfinished corners — this says which, and when, instead of
 * showing a 404 or a page pretending to work.
 */
export function MilestonePlaceholder({
  title,
  milestone,
  summary,
  willInclude,
}: {
  title: string;
  milestone: string;
  summary: string;
  willInclude: string[];
}) {
  return (
    <>
      <h1 className="text-3xl font-bold mb-1">{title}</h1>
      <p className="text-muted mb-7">{summary}</p>

      <div className="empty-state max-w-[640px] text-left">
        <p className="text-xs uppercase tracking-wider text-muted mb-2">Not built yet</p>
        <p className="text-lg font-semibold mb-3">Coming in {milestone}</p>
        <ul className="pl-5 list-disc text-base leading-relaxed text-muted mb-5">
          {willInclude.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <Link to="/dashboard" className="btn btn-secondary">
          Back to dashboard
        </Link>
      </div>
    </>
  );
}

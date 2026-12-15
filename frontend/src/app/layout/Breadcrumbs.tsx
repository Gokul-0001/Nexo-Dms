import { ChevronRight, Home } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Crumb } from '../navigation';

/** Dashboard › Marketing › Plans › Bloom Cafe. The last item is the current page. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={i} className={`flex min-w-0 items-center gap-1.5 ${last ? '' : 'shrink-0'}`}>
              {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/60" aria-hidden />}
              {c.to && !last ? (
                <Link to={c.to} className="flex items-center gap-1.5 text-muted-foreground transition hover:text-foreground">
                  {i === 0 && <Home className="size-4" />}
                  <span className={i === 0 ? 'hidden 2xl:inline' : ''}>{c.label}</span>
                </Link>
              ) : (
                <span
                  className={last ? 'truncate font-semibold text-foreground' : 'text-muted-foreground'}
                  aria-current={last ? 'page' : undefined}
                >
                  {i === 0 && <Home className="mr-1.5 inline size-4 align-[-3px]" />}
                  {c.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

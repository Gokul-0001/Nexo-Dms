import { useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Input, Select } from './input';
import { Avatar } from './page';

export interface PickPerson {
  id: string;
  name: string;
  /** Role or team, shown under the name and used by the group filter. */
  group: string;
}

/**
 * Choose several people from a long list: chosen people as chips on top, then search + group filter
 * and a scrolling checkbox list.
 */
export function PeoplePicker({
  people,
  value,
  onChange,
  label = 'People',
}: {
  people: PickPerson[];
  value: string[];
  onChange: (ids: string[]) => void;
  label?: string;
}) {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const groups = [...new Set(people.map((p) => p.group))].sort();
  const term = q.trim().toLowerCase();
  const shown = people.filter((p) => (!group || p.group === group) && (!term || `${p.name} ${p.group}`.toLowerCase().includes(term)));
  const chosen = value.map((id) => people.find((p) => p.id === id)).filter((p): p is PickPerson => !!p);
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  const allShownOn = shown.length > 0 && shown.every((p) => value.includes(p.id));

  return (
    <div className="mt-3">
      <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
        {label}
        <span className="font-normal">{chosen.length ? `${chosen.length} chosen` : 'No one chosen yet'}</span>
      </div>
      <div className="mt-1.5 overflow-hidden rounded-xl border border-border">
        {chosen.length > 0 && (
          <div className="flex max-h-[76px] flex-wrap gap-1.5 overflow-auto border-b border-border bg-muted/50 p-2">
            {chosen.map((p) => (
              <span
                key={p.id}
                className="flex items-center gap-1.5 rounded-full bg-card py-0.5 pr-1 pl-0.5 text-xs font-medium ring-1 ring-border"
              >
                <Avatar name={p.name} sm /> {p.name}
                <button
                  type="button"
                  aria-label={`Remove ${p.name}`}
                  onClick={() => toggle(p.id)}
                  className="grid size-5 place-items-center rounded-full text-muted-foreground hover:bg-danger/15 hover:text-danger"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="flex gap-2 p-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="h-9 pl-8" placeholder="Search by name or role" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {groups.length > 1 && (
            <Select className="h-9 w-auto max-w-[170px] py-0" value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Role">
              <option value="">All roles</option>
              {groups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </Select>
          )}
        </div>
        <div className="flex items-center justify-between border-y border-border bg-muted/50 px-3 py-1 text-[11px] text-muted-foreground">
          <span>
            {shown.length} {shown.length === 1 ? 'person' : 'people'}
          </span>
          {shown.length > 0 && (
            <button
              type="button"
              className="font-semibold text-primary hover:underline"
              onClick={() =>
                onChange(
                  allShownOn ? value.filter((id) => !shown.some((p) => p.id === id)) : [...new Set([...value, ...shown.map((p) => p.id)])],
                )
              }
            >
              {allShownOn ? 'Unselect these' : 'Select all these'}
            </button>
          )}
        </div>
        <ul className="m-0 max-h-52 list-none overflow-auto p-1">
          {shown.length === 0 && <li className="p-4 text-center text-xs text-muted-foreground">No one matches.</li>}
          {shown.map((p) => {
            const on = value.includes(p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => toggle(p.id)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left',
                    on ? 'bg-primary/10' : 'hover:bg-muted',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-4.5 shrink-0 place-items-center rounded border',
                      on ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/50',
                    )}
                  >
                    {on && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  <Avatar name={p.name} sm />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{p.name}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{p.group}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

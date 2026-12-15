import { Check } from 'lucide-react';
import { SERVICES } from '@/shared/config/services';
import { cn } from '@/shared/lib/cn';
import type { ServiceKey } from '@/shared/types';

/** Checkbox cards: a client can take many services. Add a service in shared/config/services.ts and it appears here. */
export function ServicePicker({ value, onChange }: { value: ServiceKey[]; onChange: (v: ServiceKey[]) => void }) {
  const toggle = (k: ServiceKey) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {SERVICES.map((s) => {
        const on = value.includes(s.key);
        return (
          <label
            key={s.key}
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition',
              on ? 'border-primary bg-accent' : 'border-border bg-muted hover:border-primary/50',
            )}
          >
            <input type="checkbox" className="peer sr-only" checked={on} onChange={() => toggle(s.key)} />
            <span
              className={cn(
                'mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2 transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary',
                on ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/50 bg-card',
              )}
            >
              {on && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <span className="min-w-0">
              <span className="block font-semibold text-foreground">{s.label}</span>
              <span className="block text-xs font-normal text-muted-foreground">{s.description}</span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

import { cn } from '@/shared/lib/cn';

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: [T, string][]; value: T; onChange: (t: T) => void }) {
  return (
    <div role="tablist" className="mb-4 flex gap-0.5 overflow-x-auto overflow-y-hidden border-b border-border">
      {tabs.map(([k, l]) => (
        <button
          key={k}
          role="tab"
          aria-selected={value === k}
          onClick={() => onChange(k)}
          className={cn(
            '-mb-px border-b-2 px-4 py-2.5 font-semibold whitespace-nowrap transition',
            value === k ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

/** Small button group for switching views (Month / Week / List). */
export function Segmented<T extends string>({ options, value, onChange }: { options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex overflow-hidden rounded-[10px] border border-border">
      {options.map(([k, l]) => (
        <button
          key={k}
          onClick={() => onChange(k)}
          className={cn(
            'px-3.5 py-1.5 font-semibold transition',
            value === k ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground',
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

/** Toggle chip, used for multi-select lists (days, team members, stages). */
export function Pill({
  active,
  disabled,
  className,
  children,
  ...props
}: { active?: boolean; disabled?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition',
        active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-muted hover:border-primary/60',
        disabled && 'cursor-not-allowed line-through opacity-40',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

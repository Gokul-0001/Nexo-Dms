import { useState } from 'react';
import { Copy, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import type { SocialAccount } from '@/shared/types';
import { uid } from '@/shared/lib/format';
import { useToast } from '@/shared/hooks/toast';
import { Button, Card, Empty, Input, Select } from '@/shared/ui';

export const PLATFORMS = [
  'Instagram',
  'Facebook',
  'YouTube',
  'LinkedIn',
  'X (Twitter)',
  'Threads',
  'Google Business',
  'Pinterest',
  'Other',
];

/** Password box with a show / hide eye. */
function PasswordInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        type={show ? 'text' : 'password'}
        autoComplete="new-password"
        placeholder="Password"
        className="pr-9"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        onClick={() => setShow(!show)}
        className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
        title={show ? 'Hide password' : 'Show password'}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

/** Rows of platform, username / handle and password, in the client form. */
export function SocialsEditor({ value, onChange }: { value: SocialAccount[]; onChange: (v: SocialAccount[]) => void }) {
  const patch = (id: string, p: Partial<SocialAccount>) => onChange(value.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const used = new Set(value.map((x) => x.platform));
  const add = () =>
    onChange([...value, { id: uid('soc'), platform: PLATFORMS.find((p) => !used.has(p)) ?? 'Other', handle: '', password: '' }]);
  return (
    <div className="mt-2.5 grid gap-2">
      {value.length > 0 && (
        <div className="grid grid-cols-[170px_1fr_1fr_36px] gap-2 px-0.5 text-xs font-semibold text-muted-foreground max-sm:hidden">
          <span>Platform</span>
          <span>Username / handle</span>
          <span>Password</span>
          <span />
        </div>
      )}
      {value.map((x) => (
        <div key={x.id} className="grid grid-cols-[170px_1fr_1fr_36px] items-center gap-2 max-sm:grid-cols-1">
          <Select value={x.platform} onChange={(e) => patch(x.id, { platform: e.target.value })}>
            {PLATFORMS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
          <Input placeholder="@username" value={x.handle} onChange={(e) => patch(x.id, { handle: e.target.value })} />
          <PasswordInput value={x.password} onChange={(password) => patch(x.id, { password })} />
          <button
            type="button"
            onClick={() => onChange(value.filter((y) => y.id !== x.id))}
            className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-danger/15 hover:text-danger"
            title="Remove account"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      <Button type="button" variant="secondary" size="sm" className="justify-self-start" onClick={add}>
        <Plus className="size-4" />
        Add social media account
      </Button>
    </div>
  );
}

/** "Social media" card in the Digital Marketing tab. Passwords stay hidden until someone allowed clicks the eye. */
export function SocialsList({ socials, canSeePasswords }: { socials: SocialAccount[]; canSeePasswords: boolean }) {
  const toast = useToast();
  const [shown, setShown] = useState<Set<string>>(new Set());
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${what} copied`);
    } catch {
      toast("Couldn't copy. Select the text instead.", true);
    }
  };
  const toggle = (id: string) =>
    setShown((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const iconBtn = 'grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground';
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0!">Social media</h3>
        <span className="text-xs text-muted-foreground">Add or change accounts with Edit client</span>
      </div>
      {socials.length === 0 ? (
        <Empty>No social media accounts added yet.</Empty>
      ) : (
        <ul className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {socials.map((x) => (
            <li key={x.id} className="rounded-xl border border-border bg-muted/60 p-3.5">
              <div className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{x.platform}</div>
              <div className="mt-1 flex items-center gap-1">
                <span className="min-w-0 flex-1 truncate font-semibold">{x.handle}</span>
                <button className={iconBtn} title="Copy username" onClick={() => copy(x.handle, 'Username')}>
                  <Copy className="size-3.5" />
                </button>
              </div>
              <div className="mt-1 flex items-center gap-1 text-sm">
                <span className="text-xs text-muted-foreground">Password</span>
                {!x.password ? (
                  <span className="flex-1 text-xs text-muted-foreground">— not saved</span>
                ) : canSeePasswords ? (
                  <>
                    <span className="min-w-0 flex-1 truncate font-mono">{shown.has(x.id) ? x.password : '••••••••'}</span>
                    <button className={iconBtn} title={shown.has(x.id) ? 'Hide' : 'Show'} onClick={() => toggle(x.id)}>
                      {shown.has(x.id) ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                    </button>
                    <button className={iconBtn} title="Copy password" onClick={() => copy(x.password, 'Password')}>
                      <Copy className="size-3.5" />
                    </button>
                  </>
                ) : (
                  <span className="flex-1 text-xs text-muted-foreground">Hidden · ask Admin</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

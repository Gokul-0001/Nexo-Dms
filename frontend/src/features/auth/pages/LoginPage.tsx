import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/shared/hooks/auth';
import { useTheme } from '@/shared/hooks/useTheme';
import { Button, Field, Input, Note } from '@/shared/ui';

const DEMO = [
  ['admin@nexo.com', 'Admin'],
  ['lead@nexo.com', 'Team Lead'],
  ['diya@nexo.com', 'Script writer'],
  ['rohit@nexo.com', 'Cameraman'],
  ['sana@nexo.com', 'Editor'],
  ['nisha@nexo.com', 'Social Media Manager'],
  ['priya@nexo.com', 'Finance'],
];

export function LoginPage() {
  const { login } = useAuth();
  useTheme();
  const nav = useNavigate();
  const [email, setEmail] = useState('admin@nexo.com');
  const [pw, setPw] = useState('demo123');
  const [err, setErr] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await login(email, pw);
      nav('/');
    } catch (x) {
      setErr((x as Error).message);
    }
  };
  return (
    <div className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_30%_20%,color-mix(in_oklab,var(--primary)_25%,transparent),transparent_55%)] p-4">
      <form className="w-full max-w-[400px] rounded-2xl border border-border bg-card p-7 shadow-2xl" onSubmit={submit}>
        <div className="mb-4 flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-xl font-extrabold text-white shadow-lg shadow-primary/30">
            N
          </div>
          <div className="leading-tight">
            <b className="block text-lg">NEXO</b>
            <small className="text-xs text-muted-foreground">Professional Manager</small>
          </div>
        </div>
        <h2 className="text-xl font-bold">Sign in</h2>
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Password">
          <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} required />
        </Field>
        {err && <Note tone="danger">{err}</Note>}
        <Button className="mt-4 w-full">Sign in</Button>
        <Note tone="info" className="mt-4">
          Demo mode. Password for all accounts: <b>demo123</b>
          <div className="mt-2 flex flex-wrap gap-2">
            {DEMO.map(([e, r]) => (
              <Button type="button" key={e} variant="secondary" size="sm" onClick={() => setEmail(e)}>
                {r}
              </Button>
            ))}
          </div>
        </Note>
      </form>
    </div>
  );
}

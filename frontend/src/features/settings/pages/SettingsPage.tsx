import { useEffect, useState } from 'react';
import { DAYS } from '@/features/marketing/constants';
import { PlanTemplate } from '@/features/marketing/types';
import { Settings } from '@/shared/types/index';
import { api } from '@/shared/api/index';
import { useAuth } from '@/shared/hooks/auth';
import { useQuery } from '@/shared/hooks/useQuery';
import { useToast } from '@/shared/hooks/toast';
import { Button, Card, Field, FormRow, Input, Note, PageHead, Pill, Tabs, useConfirm } from '@/shared/ui';

export function SettingsPage() {
  const q = useQuery(() => api.getSettings());
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [s, setS] = useState<Settings | null>(null);
  const [tab, setTab] = useState<'company' | 'templates' | 'data'>('company');
  useEffect(() => {
    if (q.data) setS(q.data);
  }, [q.data]);
  if (!s) return null;
  const edit = can('settings', 'edit');
  const setT = (i: number, p: Partial<PlanTemplate>) =>
    setS({ ...s, templates: s.templates.map((t, k) => (k === i ? { ...t, ...p } : t)) });
  const num = (i: number, k: 'posts' | 'reels' | 'stories' | 'totalCost' | 'adsAmount', label: string) => (
    <Field label={label}>
      <Input type="number" disabled={!edit} value={s.templates[i][k]} onChange={(e) => setT(i, { [k]: Number(e.target.value) })} />
    </Field>
  );
  return (
    <div>
      <PageHead title="Settings" sub="Company profile, plan templates and demo data.">
        {edit && tab !== 'data' && (
          <Button
            onClick={async () => {
              await api.saveSettings(s);
              toast('Settings saved');
            }}
          >
            Save settings
          </Button>
        )}
      </PageHead>
      <Tabs
        tabs={[
          ['company', 'Company'],
          ['templates', 'Plan templates'],
          ['data', 'Demo data'],
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'company' && (
        <Card>
          <h3>Company profile</h3>
          <Field label="Company name">
            <Input disabled={!edit} value={s.companyName} onChange={(e) => setS({ ...s, companyName: e.target.value })} />
          </Field>
          <FormRow>
            <Field label="Email">
              <Input disabled={!edit} value={s.email} onChange={(e) => setS({ ...s, email: e.target.value })} />
            </Field>
            <Field label="Phone">
              <Input disabled={!edit} value={s.phone} onChange={(e) => setS({ ...s, phone: e.target.value })} />
            </Field>
          </FormRow>
          <Field label="Address">
            <Input disabled={!edit} value={s.address} onChange={(e) => setS({ ...s, address: e.target.value })} />
          </Field>
        </Card>
      )}
      {tab === 'templates' && (
        <div>
          <Note tone="info" className="text-xs">
            These fill the plan form for Basic, Medium and Advanced. Custom plans start blank. Changing a template never alters existing
            plans.
          </Note>
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
            {s.templates.map((t, i) => (
              <Card key={t.type} className="mb-0">
                <h3>{t.type}</h3>
                <FormRow>
                  {num(i, 'reels', 'Reels')}
                  {num(i, 'posts', 'Posters')}
                  {num(i, 'stories', 'Stories')}
                </FormRow>
                <FormRow>
                  {num(i, 'totalCost', 'Service fee (₹)')}
                  {num(i, 'adsAmount', 'Ads budget (₹)')}
                </FormRow>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {DAYS.map((d) => (
                    <Pill
                      key={d}
                      disabled={!edit}
                      active={t.postingDays.includes(d)}
                      onClick={() =>
                        setT(i, { postingDays: t.postingDays.includes(d) ? t.postingDays.filter((x) => x !== d) : [...t.postingDays, d] })
                      }
                    >
                      {d}
                    </Pill>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
      {tab === 'data' && (
        <Card>
          <h3>Demo data</h3>
          <p className="text-muted-foreground">
            All data is stored in this browser only until the backend is connected. Reset restores the sample clients, plans and content.
          </p>
          {edit && (
            <Button
              variant="danger"
              onClick={() =>
                confirm.ask('Reset all data back to the demo sample? Your changes will be lost.', async () => {
                  await api.resetDemoData();
                  toast('Demo data restored');
                })
              }
            >
              Reset demo data
            </Button>
          )}
        </Card>
      )}
      {confirm.node}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Ads, Content, MarketingPlan } from '@/features/marketing/types';
import { ADS_NEXT } from '@/features/marketing/constants';
import { api } from '@/shared/api/index';
import { FORMAT_LABEL } from '@/features/marketing/lib/content';
import { money } from '@/shared/lib/format';
import { useToast } from '@/shared/hooks/toast';
import { Button, Card, Field, FormRow, Input, Note, Table, Td, Th, Tr } from '@/shared/ui';
import { RotateCcw } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { adsBalance, adsTotals } from '@/features/marketing/lib/payments';
import { fmtDate } from '@/shared/lib/dates';
import { AdsMoneyBox, RerunAdsModal } from './AdsMoney';

export function AdsTab({ c, plan, contents, edit }: { c: Content; plan?: MarketingPlan; contents: Content[]; edit: boolean }) {
  const [ads, setAds] = useState<Ads>(c.ads);
  const toast = useToast();
  useEffect(() => setAds(c.ads), [c.ads]);
  const dirty = JSON.stringify(ads) !== JSON.stringify(c.ads);
  const res = { reach: 0, impressions: 0, clicks: 0, spend: 0, leadsCount: 0, convertedCount: 0, notes: '', ...ads.results };
  const [rerun, setRerun] = useState(false);
  const left = adsBalance(plan, contents, c.id).left;
  const overLeft = (ads.amount || 0) > (c.ads.amount || 0) && (ads.amount || 0) > left;
  const runNo = (c.ads.runs?.length ?? 0) + 1;
  const tot = adsTotals(c);
  const set = (p: Partial<Ads>) => setAds({ ...ads, ...p });
  const stopped = ads.status === 'Completed';
  const showResults = ads.status === 'Running' || ads.status === 'Paused' || stopped;
  const NEXT_LABEL: Record<string, string> = {
    Running: c.ads.status === 'Paused' ? 'Resume' : 'Start running',
    Paused: 'Pause',
    Completed: 'Complete ads',
  };
  const move = async (to: Ads['status']) => {
    try {
      await api.saveAds(c.id, { ...ads, results: to === 'Completed' || showResults ? res : ads.results, status: to });
      toast(`Meta Ads: ${to}`);
    } catch (e) {
      toast((e as Error).message, true);
    }
  };
  const cpl = res.leadsCount > 0 ? Math.round(res.spend / res.leadsCount) : 0;
  const conv = res.convertedCount ?? 0;
  const convTooHigh = conv > res.leadsCount;
  const rate = res.leadsCount > 0 && !convTooHigh ? Math.round((conv / res.leadsCount) * 100) : null;
  const cpc = conv > 0 ? Math.round(res.spend / conv) : 0;
  const num = (v: string) => (v === '' ? 0 : Number(v));
  return (
    <div>
      {!ads.enabled && (
        <p className="py-6 text-center text-muted-foreground">
          Meta Ads is off for this {FORMAT_LABEL[c.format].toLowerCase()}. Turn on the <b>Meta Ads</b> switch at the top of the page to add
          the amount and schedule. While the ads run and when they stop, enter the number of leads and the amounts here.
        </p>
      )}
      {ads.enabled && (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="m-0">{runNo > 1 ? `Run ${runNo} (current)` : 'Current run'}</h3>
            {edit && c.ads.status === 'Completed' && !dirty && (
              <Button variant="secondary" size="sm" onClick={() => setRerun(true)}>
                <RotateCcw className="size-4" />
                Run again
              </Button>
            )}
          </div>
          <AdsSteps status={c.ads.status} />
          {edit && ADS_NEXT[c.ads.status].length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 p-3">
              {ADS_NEXT[c.ads.status].map((to) => (
                <Button key={to} size="sm" variant={to === 'Paused' ? 'secondary' : 'primary'} onClick={() => move(to)}>
                  {NEXT_LABEL[to] ?? to}
                </Button>
              ))}
              <span className="text-xs text-muted-foreground">
                {c.ads.status === 'Set up'
                  ? 'Start running once the ad is live on Meta.'
                  : 'Enter the leads count and amount spent below; they are needed to complete the ads.'}
              </span>
            </div>
          )}
          <AdsMoneyBox plan={plan} contents={contents} contentId={c.id} amount={ads.amount} className="mb-3" />
          <FormRow>
            <Field label="Ads amount for this run (₹)">
              <Input
                type="number"
                disabled={!edit}
                className={overLeft ? 'border-danger' : ''}
                value={ads.amount || ''}
                onChange={(e) => set({ amount: num(e.target.value) })}
              />
            </Field>
          </FormRow>
          <FormRow>
            <Field label="Starts">
              <Input type="datetime-local" disabled={!edit} value={ads.startAt} onChange={(e) => set({ startAt: e.target.value })} />
            </Field>
            <Field label="Ends">
              <Input type="datetime-local" disabled={!edit} value={ads.endAt} onChange={(e) => set({ endAt: e.target.value })} />
            </Field>
          </FormRow>
          {res.spend > (ads.amount || 0) && ads.amount > 0 && (
            <Note>
              Spent {money(res.spend)} is more than the {money(ads.amount)} given to this run.
            </Note>
          )}
          {ads.endAt && ads.startAt && ads.endAt < ads.startAt && <Note tone="danger">End must be after start.</Note>}
          {showResults && (
            <Card className="mt-3.5 bg-muted">
              <h3>Results</h3>
              <p className="text-xs text-muted-foreground">
                Leads count and amount spent are needed to complete the ads. Update converted as leads become customers.
              </p>
              <FormRow>
                <Field label={`Leads count${stopped ? ' *' : ''}`}>
                  <Input
                    type="number"
                    disabled={!edit}
                    value={res.leadsCount || ''}
                    onChange={(e) => set({ results: { ...res, leadsCount: num(e.target.value) } })}
                  />
                </Field>
                <Field label="Converted (became customers)">
                  <Input
                    type="number"
                    min={0}
                    disabled={!edit}
                    className={convTooHigh ? 'border-danger' : ''}
                    value={res.convertedCount || ''}
                    onChange={(e) => set({ results: { ...res, convertedCount: num(e.target.value) } })}
                  />
                </Field>
                <div>
                  <div className="text-xs font-semibold text-muted-foreground">Conversion rate</div>
                  <div className="mt-1.5 flex h-10 items-center rounded-[10px] border border-dashed border-border px-3 font-semibold">
                    {rate == null ? '—' : `${rate}%`}
                    {rate != null && (
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                        {conv} of {res.leadsCount}
                      </span>
                    )}
                  </div>
                </div>
              </FormRow>
              {convTooHigh && <Note tone="danger">Converted can’t be more than the leads count.</Note>}
              <FormRow>
                <Field label={`Ad amount spent (₹)${stopped ? ' *' : ''}`}>
                  <Input
                    type="number"
                    disabled={!edit}
                    value={res.spend || ''}
                    onChange={(e) => set({ results: { ...res, spend: num(e.target.value) } })}
                  />
                </Field>
                <div>
                  <div className="text-xs font-semibold text-muted-foreground">Cost per lead</div>
                  <div className="mt-1.5 flex h-10 items-center rounded-[10px] border border-dashed border-border px-3 font-semibold">
                    {cpl ? money(cpl) : '—'}
                  </div>
                </div>
              </FormRow>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Cost per customer (spent ÷ converted): <b className="text-foreground">{cpc ? money(cpc) : '—'}</b>
              </p>
              <FormRow>
                <Field label="Reach">
                  <Input
                    type="number"
                    disabled={!edit}
                    value={res.reach || ''}
                    onChange={(e) => set({ results: { ...res, reach: num(e.target.value) } })}
                  />
                </Field>
                <Field label="Impressions">
                  <Input
                    type="number"
                    disabled={!edit}
                    value={res.impressions || ''}
                    onChange={(e) => set({ results: { ...res, impressions: num(e.target.value) } })}
                  />
                </Field>
                <Field label="Clicks">
                  <Input
                    type="number"
                    disabled={!edit}
                    value={res.clicks || ''}
                    onChange={(e) => set({ results: { ...res, clicks: num(e.target.value) } })}
                  />
                </Field>
              </FormRow>
              <Field label="Notes">
                <Input disabled={!edit} value={res.notes} onChange={(e) => set({ results: { ...res, notes: e.target.value } })} />
              </Field>
            </Card>
          )}
          {(c.ads.runs?.length ?? 0) > 0 && (
            <div className="mt-5">
              <h3>All runs of this ad</h3>
              <div className="overflow-auto">
                <Table>
                  <thead>
                    <Tr>
                      <Th>Run</Th>
                      <Th>Dates</Th>
                      <Th className="text-right">Amount</Th>
                      <Th className="text-right">Spent</Th>
                      <Th className="text-right">Leads</Th>
                      <Th className="text-right">Converted</Th>
                      <Th className="text-right">Cost / lead</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {[
                      ...(c.ads.runs ?? []).map((r) => ({ ...r, label: `Run ${r.no}` })),
                      {
                        no: runNo,
                        amount: c.ads.amount,
                        startAt: c.ads.startAt,
                        endAt: c.ads.endAt,
                        results: c.ads.results,
                        label: `Run ${runNo} (current)`,
                      },
                    ].map((r) => (
                      <Tr key={r.no}>
                        <Td>
                          <b>{r.label}</b>
                        </Td>
                        <Td className="text-xs">
                          {fmtDate(r.startAt)} → {fmtDate(r.endAt)}
                        </Td>
                        <Td className="text-right">{money(r.amount)}</Td>
                        <Td className="text-right">{r.results?.spend ? money(r.results.spend) : '—'}</Td>
                        <Td className="text-right">{r.results?.leadsCount ?? '—'}</Td>
                        <Td className="text-right">{r.results ? (r.results.convertedCount ?? 0) : '—'}</Td>
                        <Td className="text-right">
                          {r.results?.leadsCount ? money(Math.round(r.results.spend / r.results.leadsCount)) : '—'}
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <Tr className="[&>td]:border-t-2 [&>td]:font-semibold">
                      <Td colSpan={2}>All runs ({tot.runs})</Td>
                      <Td className="text-right">{money(tot.amount)}</Td>
                      <Td className="text-right">{money(tot.spent)}</Td>
                      <Td className="text-right">{tot.leads}</Td>
                      <Td className="text-right">{tot.converted}</Td>
                      <Td className="text-right">{tot.leads ? money(Math.round(tot.spent / tot.leads)) : '—'}</Td>
                    </Tr>
                  </tfoot>
                </Table>
              </div>
            </div>
          )}
        </>
      )}
      {rerun && <RerunAdsModal c={c} plan={plan} contents={contents} onClose={() => setRerun(false)} />}
      {edit && dirty && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            onClick={async () => {
              try {
                await api.saveAds(c.id, showResults ? { ...ads, results: res } : ads);
                toast('Ads saved');
              } catch (e) {
                toast((e as Error).message, true);
              }
            }}
          >
            Save ads
          </Button>
          <Button variant="secondary" onClick={() => setAds(c.ads)}>
            Discard
          </Button>
        </div>
      )}
    </div>
  );
}

/** Not started → Set up → Running → Completed, with Paused shown on the Running step. */
function AdsSteps({ status }: { status: Ads['status'] }) {
  const steps = ['Not started', 'Set up', 'Running', 'Completed'];
  const cur = steps.indexOf(status === 'Paused' ? 'Running' : status);
  return (
    <ol className="mb-4 flex items-start">
      {steps.map((st, i) => {
        const done = i < cur || status === 'Completed';
        const now = i === cur && status !== 'Completed';
        return (
          <li key={st} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && (
              <span className={cn('absolute top-3 right-1/2 h-0.5 w-full -translate-y-1/2', i <= cur ? 'bg-success' : 'bg-border')} />
            )}
            <span
              className={cn(
                'relative z-10 grid size-6 place-items-center rounded-full border-2 text-[11px] font-bold',
                done
                  ? 'border-success bg-success text-white'
                  : now
                    ? 'border-primary bg-primary text-white'
                    : 'border-border bg-card text-muted-foreground',
              )}
            >
              {done ? '✓' : i + 1}
            </span>
            <span className={cn('mt-1.5 text-[11px]', now ? 'font-semibold text-primary' : 'text-muted-foreground')}>
              {st === 'Running' && status === 'Paused' ? 'Paused' : st}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

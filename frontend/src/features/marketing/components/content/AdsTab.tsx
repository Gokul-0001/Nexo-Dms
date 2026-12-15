import { useEffect, useState } from 'react';
import { Ads, Content } from '@/features/marketing/types';
import { ADS_STATUSES } from '@/features/marketing/constants';
import { api } from '@/shared/api/index';
import { FORMAT_LABEL } from '@/features/marketing/lib/content';
import { money } from '@/shared/lib/format';
import { useToast } from '@/shared/hooks/toast';
import { Button, Card, Field, FormRow, Input, Note, Select } from '@/shared/ui';

export function AdsTab({ c, edit, planAds, planUsed }: { c: Content; edit: boolean; planAds: number; planUsed: number }) {
  const [ads, setAds] = useState<Ads>(c.ads);
  const toast = useToast();
  useEffect(() => setAds(c.ads), [c.ads]);
  const dirty = JSON.stringify(ads) !== JSON.stringify(c.ads);
  const res = { reach: 0, impressions: 0, clicks: 0, spend: 0, leadsCount: 0, convertedCount: 0, smmAmount: 0, notes: '', ...ads.results };
  const over = ads.enabled && planUsed + res.spend > planAds;
  const set = (p: Partial<Ads>) => setAds({ ...ads, ...p });
  const stopped = ads.status === 'Ads stopped';
  const showResults = ads.status === 'Ads active' || stopped;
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
          <FormRow>
            <Field label="Approved ads amount (₹)">
              <Input type="number" disabled={!edit} value={ads.amount || ''} onChange={(e) => set({ amount: num(e.target.value) })} />
            </Field>
            <Field label="Status">
              <Select disabled={!edit} value={ads.status} onChange={(e) => set({ status: e.target.value as Ads['status'] })}>
                {ADS_STATUSES.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Select>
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
          {over && (
            <Note>
              Client ads budget exceeded: {money(planUsed + res.spend)} spent of {money(planAds)}.
            </Note>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Ads budget for this package: {money(planAds)} · spent so far on other content: {money(planUsed)} · remaining:{' '}
            {money(Math.max(0, planAds - planUsed - res.spend))}. Ad money is kept separate from Nexo's service fee.
          </p>
          {ads.endAt && ads.startAt && ads.endAt < ads.startAt && <Note tone="danger">End must be after start.</Note>}
          {showResults && (
            <Card className="mt-3.5 bg-muted">
              <h3>Results</h3>
              <p className="text-xs text-muted-foreground">
                Leads count, amount spent and SMM amount are required when the ads are stopped. Update converted as leads become customers.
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
                <Field label={`SMM manager amount (₹)${stopped ? ' *' : ''}`}>
                  <Input
                    type="number"
                    disabled={!edit}
                    value={res.smmAmount || ''}
                    onChange={(e) => set({ results: { ...res, smmAmount: num(e.target.value) } })}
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
        </>
      )}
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

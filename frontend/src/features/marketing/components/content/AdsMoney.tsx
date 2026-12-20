import { useState } from 'react';
import type { Content, MarketingPlan } from '@/features/marketing/types';
import { adsBalance } from '@/features/marketing/lib/payments';
import { api } from '@/shared/api/index';
import { addHours, toISO } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { useToast } from '@/shared/hooks/toast';
import { cn } from '@/shared/lib/cn';
import { Actions, Button, Field, FormRow, Input, Modal, Note } from '@/shared/ui';

/** Ads money for this plan: what the client paid, what other ads already use, and what this ad can use. */
export function AdsMoneyBox({
  plan,
  contents,
  contentId,
  amount,
  className,
}: {
  plan?: MarketingPlan;
  contents: Content[];
  /** Leave this content's current run out of "used", so its amount can be changed. */
  contentId?: string;
  /** The amount being entered, to show what would be left. */
  amount?: number;
  className?: string;
}) {
  const b = adsBalance(plan, contents, contentId);
  const after = b.left - (amount || 0);
  const avail = Math.max(0, b.left);
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-border bg-muted px-4 py-3',
        className,
      )}
    >
      <div>
        <div className="text-xs text-muted-foreground">Available ads budget</div>
        <div className={cn('text-xl font-bold', avail > 0 ? 'text-success' : 'text-danger')}>{money(avail)}</div>
      </div>
      <p className={cn('text-xs', after < 0 || avail <= 0 ? 'font-semibold text-danger' : 'text-muted-foreground')}>
        {avail <= 0
          ? "No ads budget left. Record the client's ads payment on the plan first."
          : amount && amount > 0
            ? after < 0
              ? `${money(amount)} is more than the available budget.`
              : `${money(after)} left after this ad`
            : 'Enter an amount up to this'}
      </p>
    </div>
  );
}

const plusDays = (start: string, days: number) => (start ? addHours(start, days * 24) : '');
const daysBetween = (a: string, b: string) =>
  a && b ? Math.max(1, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 864e5)) : 3;

/** Turn Meta Ads on for a content: amount (within the ads money left), start and number of days. */
export function AdsSetupModal({
  c,
  plan,
  contents,
  onClose,
  onDone,
}: {
  c: Content;
  plan?: MarketingPlan;
  contents: Content[];
  onClose: () => void;
  onDone?: () => void;
}) {
  const toast = useToast();
  const left = adsBalance(plan, contents, c.id).left;
  const [amount, setAmount] = useState(c.ads.amount ? String(c.ads.amount) : '');
  const [start, setStart] = useState(c.ads.startAt || c.publish.scheduledAt || toISO(new Date()));
  const [days, setDays] = useState(String(daysBetween(c.ads.startAt, c.ads.endAt)));
  const [err, setErr] = useState('');
  const n = Number(amount) || 0;
  const save = async () => {
    if (n <= 0) return setErr('Enter the ads amount.');
    if (n > left) return setErr(`Only ${money(Math.max(0, left))} of ads money is available for this plan.`);
    if (!start || !(Number(days) > 0)) return setErr('Set the start and the number of days.');
    try {
      await api.saveAds(c.id, { ...c.ads, enabled: true, amount: n, startAt: start, endAt: plusDays(start, Number(days)) });
      toast('Meta Ads turned on');
      onDone?.();
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <Modal title="Turn on Meta Ads" sub={c.name} onClose={onClose}>
      <AdsMoneyBox plan={plan} contents={contents} contentId={c.id} amount={n} className="mt-4" />
      <Field label="Ads amount for this content (₹)">
        <Input
          type="number"
          min={1}
          max={Math.max(0, left)}
          autoFocus
          value={amount}
          className={cn(n > left && 'border-danger')}
          onChange={(e) => setAmount(e.target.value)}
        />
      </Field>
      <FormRow>
        <Field label="Start">
          <Input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="Run for (days)">
          <Input type="number" min={1} value={days} onChange={(e) => setDays(e.target.value)} />
        </Field>
      </FormRow>
      {err && <Note tone="danger">{err}</Note>}
      <Actions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={left <= 0} onClick={save}>
          Turn on
        </Button>
      </Actions>
    </Modal>
  );
}

/** The client asks to run a stopped ad again: new amount and days. The finished run keeps its results. */
export function RerunAdsModal({
  c,
  plan,
  contents,
  onClose,
}: {
  c: Content;
  plan?: MarketingPlan;
  contents: Content[];
  onClose: () => void;
}) {
  const toast = useToast();
  // Once this run is closed, its amount counts as used, so "left" is the plan's left minus nothing more.
  const left = adsBalance(plan, contents).left;
  const [amount, setAmount] = useState(String(Math.max(0, Math.min(c.ads.amount || 0, left)) || ''));
  const [start, setStart] = useState(toISO(new Date()).slice(0, 11) + '10:00');
  const [days, setDays] = useState(String(daysBetween(c.ads.startAt, c.ads.endAt)));
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const n = Number(amount) || 0;
  const runNo = (c.ads.runs?.length ?? 0) + 2;
  const save = async () => {
    try {
      await api.rerunAds(c.id, { amount: n, startAt: start, endAt: plusDays(start, Number(days)), reason });
      toast(`Run ${runNo} set up`);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <Modal
      title={`Run this ad again (run ${runNo})`}
      sub="The finished run and its results are kept. The new run starts as Set up."
      onClose={onClose}
    >
      <AdsMoneyBox plan={plan} contents={contents} amount={n} className="mt-4" />
      <FormRow>
        <Field label="Ads amount for this run (₹)">
          <Input
            type="number"
            min={1}
            autoFocus
            value={amount}
            className={cn(n > left && 'border-danger')}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field label="Start">
          <Input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="Run for (days)">
          <Input type="number" min={1} value={days} onChange={(e) => setDays(e.target.value)} />
        </Field>
      </FormRow>
      <Field label="What the client asked for">
        <Input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Client asked to run it 5 more days for ₹2,000"
        />
      </Field>
      {err && <Note tone="danger">{err}</Note>}
      <Actions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={n <= 0 || n > left || !reason.trim() || !(Number(days) > 0)} onClick={save}>
          Start run {runNo}
        </Button>
      </Actions>
    </Modal>
  );
}

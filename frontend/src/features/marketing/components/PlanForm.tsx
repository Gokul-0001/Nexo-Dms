import { useEffect, useState } from 'react';
import { DAYS } from '@/features/marketing/constants';
import { MarketingPlan, PlanStatus, PlanType, Weekday } from '@/features/marketing/types';
import { api } from '@/shared/api/index';
import { planLabel, planStatus, planTotal } from '@/features/marketing/lib/plans';
import { addDays, today } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { useAll } from '@/shared/hooks/useAll';
import { useQuery } from '@/shared/hooks/useQuery';
import { useToast } from '@/shared/hooks/toast';
import { Actions, Button, Field, FormRow, Input, Modal, Note, Pill, Select, FormSection } from '@/shared/ui';

export function PlanForm({ onClose, edit, clientId }: { onClose: () => void; edit?: MarketingPlan; clientId?: string }) {
  const { clients, plans } = useAll();
  const tpl = useQuery(() => api.getSettings());
  const toast = useToast();
  const [cid, setCid] = useState(edit?.clientId ?? clientId ?? '');
  const [type, setType] = useState<PlanType>(edit?.type ?? 'Basic');
  const [f, setF] = useState({
    posts: edit?.posts ?? 0,
    reels: edit?.reels ?? 0,
    stories: edit?.stories ?? 0,
    totalCost: edit?.totalCost ?? 0,
    adsAmount: edit?.adsAmount ?? 0,
  });
  const [days, setDays] = useState<Weekday[]>(edit?.postingDays ?? []);
  const [note, setNote] = useState(edit?.note ?? '');
  const [start, setStart] = useState(edit?.startDate ?? today());
  const [end, setEnd] = useState(edit?.endDate ?? '');
  const [status, setStatus] = useState<PlanStatus>(edit?.status ?? 'Active');
  const [balanceDue, setBalanceDue] = useState('');
  const [err, setErr] = useState('');

  const apply = (t: PlanType) => {
    setType(t);
    const x = tpl.data?.templates.find((k) => k.type === t);
    if (x) {
      setF({ posts: x.posts, reels: x.reels, stories: x.stories, totalCost: x.totalCost, adsAmount: x.adsAmount });
      setDays(x.postingDays);
    } else if (!edit) {
      setF({ posts: 0, reels: 0, stories: 0, totalCost: 0, adsAmount: 0 });
      setDays([]);
    }
  };
  useEffect(() => {
    if (!edit && tpl.data) apply('Basic');
  }, [tpl.data]); // eslint-disable-line
  useEffect(() => {
    if (!edit && start && !end) {
      const d = new Date(start);
      d.setMonth(d.getMonth() + 1);
      d.setDate(d.getDate() - 1);
      setEnd(d.toISOString().slice(0, 10));
    }
  }, [start]); // eslint-disable-line
  const num = (k: keyof typeof f) => (
    <Input type="number" min={0} value={f[k] || ''} onChange={(e) => setF({ ...f, [k]: Number(e.target.value) })} />
  );
  const existing = plans.find((p) => p.clientId === cid && planStatus(p) === 'Active' && p.id !== edit?.id);

  const submit = async () => {
    if (!cid) return setErr('Choose a client');
    if (!start || !end) return setErr('Set start and end dates');
    if (end < start) return setErr('End date must be after the start date');
    if (type === 'Custom' && !note.trim()) return setErr('Add a short note describing this Custom plan');
    await api.savePlan({
      id: edit?.id,
      clientId: cid,
      type,
      note: type === 'Custom' ? note.trim() : '',
      ...f,
      postingDays: days,
      startDate: start,
      endDate: end,
      status,
      ...(edit
        ? {}
        : {
            balance: {
              amount: f.totalCost - Math.round(f.totalCost / 2),
              dueDate: balanceDue || addDays(start, 15),
              status: 'Pending' as const,
            },
          }),
    });
    toast(edit ? 'Plan updated' : 'Plan created. Work starts once the advance payment is received.');
    onClose();
  };
  return (
    <Modal
      title={edit ? 'Edit marketing plan' : 'Create marketing plan'}
      sub="Choose the client and package. Deliverables and fees fill in from your plan templates."
      onClose={onClose}
      wide
    >
      <FormSection title="Plan" />
      <FormRow>
        <Field label="Client">
          <Select disabled={!!edit} value={cid} onChange={(e) => setCid(e.target.value)}>
            <option value="">Choose…</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.businessName}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Plan type">
          <Select value={type} onChange={(e) => apply(e.target.value as PlanType)}>
            {['Basic', 'Medium', 'Advanced', 'Custom'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </Field>
      </FormRow>
      {type === 'Custom' && (
        <Field label="Custom plan note (shown with the plan)">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Festive season: reels and ads only" />
        </Field>
      )}
      {existing && <Note>This client already has an active plan ({planLabel(existing)}). You can still create another if needed.</Note>}
      <FormSection title="Monthly deliverables" />
      <FormRow>
        <Field label="Reels">{num('reels')}</Field>
        <Field label="Posters">{num('posts')}</Field>
        <Field label="Stories">{num('stories')}</Field>
      </FormRow>
      <FormSection title="Service fee & ads budget" />
      <FormRow>
        <Field label="Service fee (₹)">{num('totalCost')}</Field>
        <Field label="Ads budget (₹), paid by the client">{num('adsAmount')}</Field>
        <div>
          <div className="text-xs font-semibold text-muted-foreground">Total (fee + ads budget)</div>
          <div className="mt-1.5 flex h-10 items-center rounded-[10px] border border-dashed border-border px-3 font-semibold">
            {money(planTotal(f))}
          </div>
        </div>
      </FormRow>
      {f.adsAmount > 0 && (f.adsAmount < 2500 || f.adsAmount > 5000) && (
        <Note className="text-xs">The usual ads budget is ₹2,500 to ₹5,000. Check this amount was agreed with the client.</Note>
      )}
      {!edit && (
        <>
          <FormSection title="Payments (50 / 50)" />
          <FormRow>
            <div>
              <div className="text-xs font-semibold text-muted-foreground">Advance 50% · due on start</div>
              <div className="mt-1.5 flex h-10 items-center rounded-[10px] border border-dashed border-border px-3 font-semibold">
                {money(Math.round(f.totalCost / 2))}
              </div>
            </div>
            <Field label={`Second 50% (${money(f.totalCost - Math.round(f.totalCost / 2))}) due on`}>
              <Input type="date" value={balanceDue || (start ? addDays(start, 15) : '')} onChange={(e) => setBalanceDue(e.target.value)} />
            </Field>
          </FormRow>
          <p className="mt-1.5 text-xs text-muted-foreground">
            The calendar and all work stay locked until the advance is marked Received. The client then becomes Active.
          </p>
        </>
      )}
      <FormSection title="Schedule" />
      <FormRow>
        <Field label="Start date">
          <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="End date">
          <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
        <Field label="Status">
          <Select value={status} onChange={(e) => setStatus(e.target.value as PlanStatus)}>
            {['Draft', 'Active', 'Paused', 'Completed', 'Cancelled'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
      </FormRow>
      <div className="mt-4 text-xs font-semibold text-muted-foreground">Posting days</div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {DAYS.map((d) => (
          <Pill key={d} active={days.includes(d)} onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])}>
            {d}
          </Pill>
        ))}
      </div>
      {err && <Note tone="danger">{err}</Note>}
      <Actions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={submit}>{edit ? 'Save plan' : 'Create plan'}</Button>
      </Actions>
    </Modal>
  );
}

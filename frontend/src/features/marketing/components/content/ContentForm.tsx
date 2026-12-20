import { useEffect, useState } from 'react';
import { Ads, Content, ContentType, Format } from '@/features/marketing/types';
import { money } from '@/shared/lib/format';
import { adsBalance } from '@/features/marketing/lib/payments';
import { AdsMoneyBox } from './AdsMoney';
import {
  CONTENT_TYPES,
  FORMAT_LABEL,
  STAGE_NAMES,
  advanceReceived,
  defaultGeneralPost,
  defaultStages,
  stageKeysFor,
} from '@/features/marketing/lib/content';
import { REMINDERS } from '@/features/marketing/constants';
import { api } from '@/shared/api/index';
import { planQuota, planStatus } from '@/features/marketing/lib/plans';
import { toISO } from '@/shared/lib/dates';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useToast } from '@/shared/hooks/toast';
import { Actions, Button, Field, FormRow, Input, Modal, Note, Select, Switch, FormSection, Textarea } from '@/shared/ui';

/** Add or edit one calendar item: topic, format, category, General Post, publish date and the Ad requirement. */
export function ContentForm({
  onClose,
  edit,
  defaults,
}: {
  onClose: () => void;
  edit?: Content;
  defaults?: { date?: string; clientId?: string; planId?: string };
}) {
  const { clients, plans, members, roles, contents } = useAll();
  const { role } = useAuth();
  const toast = useToast();
  const activePlans = plans.filter((p) => planStatus(p) === 'Active' || p.id === edit?.planId);
  const [clientId, setClientId] = useState(edit?.clientId ?? defaults?.clientId ?? '');
  const [planId, setPlanId] = useState(edit?.planId ?? defaults?.planId ?? '');
  const [name, setName] = useState(edit?.name ?? '');
  const [format, setFormat] = useState<Format>(edit?.format ?? 'reel');
  const [contentType, setContentType] = useState<ContentType>(edit?.contentType ?? 'General');
  const pillar = edit?.pillar ?? ''; // pillar is no longer asked; the category covers it
  const [generalPost, setGeneralPost] = useState(edit?.generalPost ?? defaultGeneralPost(edit?.format ?? 'reel'));
  const [notes, setNotes] = useState(edit?.notes ?? '');
  const [managerId, setManagerId] = useState(edit?.managerId ?? '');
  const [at, setAt] = useState(edit?.publish.scheduledAt ?? `${defaults?.date ?? toISO(new Date()).slice(0, 10)}T18:00`);
  const [reminder, setReminder] = useState(edit?.publish.reminder ?? '1 day before');
  const [adsOn, setAdsOn] = useState(edit?.ads.enabled ?? false);
  const [amount, setAmount] = useState(edit?.ads.amount ?? 0);
  const [adsStart, setAdsStart] = useState(edit?.ads.startAt ?? '');
  const [adsEnd, setAdsEnd] = useState(edit?.ads.endAt ?? '');
  const [err, setErr] = useState('');

  const planOpts = activePlans.filter((p) => !clientId || p.clientId === clientId);
  const plan = plans.find((p) => p.id === planId);
  const leadIds = roles.filter((r) => r.level !== 'team').map((r) => r.id);
  const managers = members.filter((m) => m.active && leadIds.includes(m.roleId));
  const locked = !!plan && !advanceReceived(plan);
  const isAdmin = role?.level === 'admin';
  const adsLeft = adsBalance(plan, contents, edit?.id).left;
  const quota = plan ? planQuota(plan, contents) : null;
  const counter = quota ? { reel: quota.reels, poster: quota.posts, story: quota.stories }[format] : null;

  useEffect(() => {
    if (!planId && planOpts.length === 1) setPlanId(planOpts[0].id);
  }, [planOpts.length]); // eslint-disable-line
  useEffect(() => {
    if (!managerId && managers.length) setManagerId(managers.find((m) => m.roleId === 'r_lead')?.id ?? managers[0].id);
  }, [managers.length]); // eslint-disable-line

  const submit = async () => {
    if (!name.trim()) return setErr('Enter the topic');
    if (!plan) return setErr('Choose a client and plan');
    if (!at) return setErr('Choose the publish date and time');
    if (locked && !edit && !isAdmin) return setErr('The calendar opens once the advance payment is received.');
    if (adsOn && (!amount || !adsStart || !adsEnd)) return setErr('Fill ads amount, start and end');
    if (adsOn && amount > (edit?.ads.enabled ? edit.ads.amount : 0) && amount > adsLeft)
      return setErr(`Only ${money(Math.max(0, adsLeft))} of ads money is available for this plan.`);
    if (adsOn && adsEnd < adsStart) return setErr('Ads end must be after start');
    const ads: Ads = {
      ...(edit?.ads ?? { status: 'Not started', leads: [] }),
      enabled: adsOn,
      amount: adsOn ? amount : 0,
      startAt: adsOn ? adsStart : '',
      endAt: adsOn ? adsEnd : '',
    } as Ads;
    const fields = { name: name.trim(), pillar, format, contentType, generalPost, notes, managerId, ads };
    try {
      if (edit) {
        await api.saveContent({ ...edit, ...fields, publish: { ...edit.publish, scheduledAt: at, reminder } });
      } else {
        const smm = members.find((m) => m.active && m.roleId === 'r_smm');
        const stages = defaultStages(format, generalPost, at, smm?.id ?? managerId);
        await api.saveContent({
          code: '',
          planId: plan.id,
          clientId: plan.clientId,
          ...fields,
          teamIds: [managerId],
          stages,
          publish: {
            scheduledAt: at,
            reminder,
            status: 'Not prepared',
            platforms: [],
            caption: '',
            hashtags: '',
            liveLink: '',
            changes: [],
          },
        });
      }
      toast(edit ? 'Content updated' : 'Content added');
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const formatChanged = !!edit && (edit.format !== format || edit.generalPost !== generalPost);

  return (
    <Modal
      title={edit ? 'Edit content' : 'Add content'}
      sub={edit ? edit.code : 'One calendar item: topic, format, category and publish date. You assign the team on the content page.'}
      onClose={onClose}
      wide
    >
      {!edit && (
        <>
          <FormSection title="Client & plan" />
          <FormRow>
            <Field label="Client">
              <Select
                value={clientId}
                onChange={(e) => {
                  setClientId(e.target.value);
                  setPlanId('');
                }}
              >
                <option value="">Choose…</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.businessName}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Marketing plan">
              <Select value={planId} onChange={(e) => setPlanId(e.target.value)}>
                <option value="">Choose…</option>
                {planOpts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.type} plan{p.type === 'Custom' ? ' (Custom)' : ''} · {p.startDate}
                  </option>
                ))}
              </Select>
            </Field>
          </FormRow>
          {locked && (
            <Note tone={isAdmin ? 'warning' : 'danger'} className="mt-3 text-xs">
              The advance payment for this plan is not received yet, so the calendar is locked.
              {isAdmin ? ' As Admin you can still add content.' : ' Ask the Admin to record the advance first.'}
            </Note>
          )}
        </>
      )}
      <FormSection title="Content" />
      <Field label="Topic">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. New dessert launch reel" autoFocus />
      </Field>
      <FormRow>
        <Field label="Format">
          <Select
            value={format}
            onChange={(e) => {
              const f = e.target.value as Format;
              setFormat(f);
              if (!edit) setGeneralPost(defaultGeneralPost(f));
            }}
          >
            {(['reel', 'poster', 'story'] as const).map((k) => (
              <option key={k} value={k}>
                {FORMAT_LABEL[k]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Content category">
          <Select value={contentType} onChange={(e) => setContentType(e.target.value as ContentType)}>
            {CONTENT_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </Field>
      </FormRow>
      {counter && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          {counter.planned} of {counter.total} {FORMAT_LABEL[format].toLowerCase()}s planned in this package.
        </p>
      )}
      <div className="mt-3 flex items-center justify-between gap-2.5 rounded-xl border border-border bg-muted px-4 py-3">
        <div>
          <b>General Post</b>
          <div className="text-xs text-muted-foreground">
            ON for general posts with no shoot. The shoot schedule and shoot stages are skipped.
          </div>
        </div>
        <Switch on={generalPost} onChange={setGeneralPost} />
      </div>
      <Note tone={formatChanged ? 'warning' : 'info'} className="mt-3 text-xs">
        Stages:{' '}
        {stageKeysFor(format, generalPost)
          .map((k) => STAGE_NAMES[k])
          .join(' → ')}
        {formatChanged && '. Stages that are no longer needed will be removed; work on the other stages is kept.'}
      </Note>
      <FormRow>
        <Field label="Content manager">
          <Select value={managerId} onChange={(e) => setManagerId(e.target.value)}>
            {managers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
      </FormRow>
      <Field label="Notes (optional)">
        <Textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Idea, references, anything the team should know"
        />
      </Field>
      <FormSection title="Schedule" />
      <FormRow>
        <Field label="Publish date & time">
          <Input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
        </Field>
        <Field label="Reminder">
          <Select value={reminder} onChange={(e) => setReminder(e.target.value)}>
            {REMINDERS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        </Field>
      </FormRow>
      <FormSection title="Ad requirement" />
      <div className="mt-3 flex items-center justify-between gap-2.5 rounded-xl border border-border bg-muted px-4 py-3">
        <div>
          <b>Run Meta Ads on this content</b>
          <div className="text-xs text-muted-foreground">When ON, the approved creative is used for a Meta Ads campaign.</div>
        </div>
        <Switch
          on={adsOn}
          onChange={(v) => {
            setAdsOn(v);
            if (v && !adsStart) setAdsStart(at);
          }}
        />
      </div>
      {adsOn && (
        <>
          <AdsMoneyBox plan={plan} contents={contents} contentId={edit?.id} amount={amount} className="mt-3" />
          <Field label="Ads amount (₹)">
            <Input
              type="number"
              min={1}
              className={amount > adsLeft && amount > (edit?.ads.enabled ? edit.ads.amount : 0) ? 'border-danger' : ''}
              value={amount || ''}
              onChange={(e) => setAmount(Number(e.target.value))}
            />
          </Field>
          <FormRow>
            <Field label="Starts">
              <Input type="datetime-local" value={adsStart} onChange={(e) => setAdsStart(e.target.value)} />
            </Field>
            <Field label="Ends">
              <Input type="datetime-local" value={adsEnd} onChange={(e) => setAdsEnd(e.target.value)} />
            </Field>
          </FormRow>
        </>
      )}
      {err && <Note tone="danger">{err}</Note>}
      <Actions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={submit}>{edit ? 'Save changes' : 'Add content'}</Button>
      </Actions>
    </Modal>
  );
}

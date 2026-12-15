import { useState } from 'react';
import { Content, MarketingPlan, Platform } from '@/features/marketing/types';
import { GRACE_MS, publishDelay } from '@/features/marketing/lib/delay';
import { PLATFORMS, REMINDERS } from '@/features/marketing/constants';
import { STAGE_FLOW } from '@/features/marketing/lib/content';
import { api } from '@/shared/api/index';
import { durationText, fmtDT } from '@/shared/lib/dates';
import { useToast } from '@/shared/hooks/toast';
import { Actions, Badge, Button, Card, Field, FormRow, Input, Modal, Note, Pill, Select, Tag, Textarea } from '@/shared/ui';
import { StageStatusModal } from './StageStatusModal';

/** Stage 6: platform, caption, hashtags, schedule and the live link. The status is the Posting stage's status. */
export function PublishTab({ c, plan, edit }: { c: Content; plan?: MarketingPlan; edit: boolean }) {
  const [resched, setResched] = useState(false);
  const [at, setAt] = useState(c.publish.scheduledAt);
  const [reason, setReason] = useState('');
  const [changeTo, setChangeTo] = useState<string | null>(null);
  const p = c.publish;
  const [f, setF] = useState({ platforms: p.platforms, caption: p.caption, hashtags: p.hashtags, liveLink: p.liveLink });
  const toast = useToast();
  const d = publishDelay(c);
  const stage = c.stages.find((s) => s.key === 'publish');

  return (
    <div>
      <Card className="bg-muted">
        <FormRow center>
          <div>
            <div className="text-xs text-muted-foreground">Scheduled</div>
            <b>{fmtDT(p.scheduledAt)}</b>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Posting status</div>
            {stage && edit ? (
              <Select value={stage.status} onChange={(e) => setChangeTo(e.target.value)}>
                {STAGE_FLOW.publish.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Select>
            ) : (
              <Tag s={p.status} />
            )}
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Reminder</div>
            <Select disabled={!edit} value={p.reminder} onChange={(e) => api.updatePublish(c.id, { reminder: e.target.value })}>
              {REMINDERS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </div>
        </FormRow>
        {p.status === 'Posted' && (
          <div className="mt-2.5 text-xs">
            Posted at {fmtDT(p.postedAt)}{' '}
            {d > GRACE_MS ? <Badge tone="warning">{durationText(d)} late</Badge> : <Badge tone="success">on time</Badge>}
          </div>
        )}
        {p.status !== 'Posted' && d > GRACE_MS && (
          <Note tone="danger">Not posted: {durationText(d)} past the scheduled time. Set the status to Incomplete with the reason.</Note>
        )}
        {p.status === 'Incomplete' && stage?.history.at(-1)?.reason && <Note tone="danger">Reason: {stage.history.at(-1)?.reason}</Note>}
        {edit && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setAt(p.scheduledAt);
                setReason('');
                setResched(true);
              }}
            >
              Change date / time
            </Button>
          </div>
        )}
      </Card>

      <h3>Post details</h3>
      <div className="text-xs font-semibold text-muted-foreground">Platforms</div>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {PLATFORMS.map((pl: Platform) => {
          const on = f.platforms.includes(pl);
          return (
            <Pill
              key={pl}
              active={on}
              disabled={!edit}
              onClick={() => setF({ ...f, platforms: on ? f.platforms.filter((x) => x !== pl) : [...f.platforms, pl] })}
            >
              {pl}
            </Pill>
          );
        })}
      </div>
      <Field label="Caption">
        <Textarea rows={3} disabled={!edit} value={f.caption} onChange={(e) => setF({ ...f, caption: e.target.value })} />
      </Field>
      <FormRow>
        <Field label="Hashtags">
          <Input
            disabled={!edit}
            value={f.hashtags}
            onChange={(e) => setF({ ...f, hashtags: e.target.value })}
            placeholder="#brand #offer"
          />
        </Field>
        <Field label="Live post link (required for Posted)">
          <Input
            disabled={!edit}
            value={f.liveLink}
            onChange={(e) => setF({ ...f, liveLink: e.target.value })}
            placeholder="https://instagram.com/p/…"
          />
        </Field>
      </FormRow>
      {edit && (
        <div className="mt-3 flex justify-end">
          <Button
            size="sm"
            onClick={async () => {
              await api.updatePublish(c.id, f);
              toast('Post details saved');
            }}
          >
            Save post details
          </Button>
        </div>
      )}

      <h3>Date change history</h3>
      {p.changes.length === 0 ? (
        <div className="text-xs text-muted-foreground">No date changes.</div>
      ) : (
        p.changes.map((ch, i) => (
          <div className="border-b border-border py-1.5 text-xs" key={i}>
            {fmtDT(ch.from)} → <b>{fmtDT(ch.to)}</b> · {ch.reason || 'no reason'}{' '}
            <span className="text-muted-foreground">(changed {fmtDT(ch.at)})</span>
          </div>
        ))
      )}
      {resched && (
        <Modal title="Change publish date & time" onClose={() => setResched(false)}>
          <Field label="New date & time">
            <Input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
          </Field>
          <Field label="Reason">
            <Input value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <Actions>
            <Button variant="secondary" onClick={() => setResched(false)}>
              Cancel
            </Button>
            <Button
              disabled={!at || !reason.trim()}
              onClick={async () => {
                await api.updatePublish(c.id, { scheduledAt: at }, { to: at, reason });
                toast('Publish date updated');
                setResched(false);
              }}
            >
              Save
            </Button>
          </Actions>
        </Modal>
      )}
      {changeTo && stage && <StageStatusModal c={c} stage={stage} plan={plan} to={changeTo} onClose={() => setChangeTo(null)} />}
    </div>
  );
}

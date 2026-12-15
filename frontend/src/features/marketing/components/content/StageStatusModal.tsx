import { useState } from 'react';
import { ArrowRight, Clock } from 'lucide-react';
import { Content, MarketingPlan, Stage } from '@/features/marketing/types';
import { DONE_STATUS, REASON_STATUSES, lockReason, statusBlocker } from '@/features/marketing/lib/content';
import { api } from '@/shared/api/index';
import { useAuth } from '@/shared/hooks/auth';
import { useToast } from '@/shared/hooks/toast';
import { Actions, Button, Field, Input, Modal, Note, Tag } from '@/shared/ui';

/**
 * Confirms a stage status change. Shows why it can't happen yet (lock or missing work), lets an Admin override a
 * lock with a reason, and records the time automatically.
 */
export function StageStatusModal({
  c,
  stage,
  plan,
  to,
  onClose,
}: {
  c: Content;
  stage: Stage;
  plan?: MarketingPlan;
  to: string;
  onClose: () => void;
}) {
  const toast = useToast();
  const { role } = useAuth();
  const level = role?.level ?? 'team';
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const lock = lockReason(c, stage, plan);
  const override = !!lock && level === 'admin';
  const blocker = (lock && !override ? lock : null) ?? statusBlocker(c, stage, to, level);
  const needsReason = REASON_STATUSES.includes(to) || override;
  const reopening = stage.status === DONE_STATUS[stage.key];

  const save = async () => {
    if (needsReason && !reason.trim())
      return setErr(override ? 'Add a reason for moving a locked stage' : `Add a short reason for "${to}"`);
    try {
      await api.updateStage(c.id, stage.key, { status: to }, { type: 'Status', reason: reason.trim(), override });
      toast(`${stage.name}: ${to}`);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <Modal title={`Change ${stage.name} status`} sub={`${c.code} · ${c.name}`} onClose={onClose}>
      <div className="flex items-center justify-center gap-3 rounded-xl border border-border bg-muted py-4">
        <Tag s={stage.status} />
        <ArrowRight className="size-4 text-muted-foreground" />
        <Tag s={to} />
      </div>
      {blocker ? (
        <Note tone="danger" className="mt-3 text-xs">
          Can't change yet: {blocker}
        </Note>
      ) : (
        <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <Clock className="size-3.5 shrink-0" />
          {to === DONE_STATUS[stage.key]
            ? 'The completed date & time and your name will be recorded automatically.'
            : 'The date & time of this change and your name will be recorded automatically.'}
        </p>
      )}
      {override && !blocker && (
        <Note tone="warning" className="mt-3 text-xs">
          This stage is locked ({lock}). As Admin you can override it; the reason is kept in the activity.
        </Note>
      )}
      {reopening && !blocker && (
        <Note tone="warning" className="mt-3 text-xs">
          This stage is finished. Changing it will clear its completed date & time.
        </Note>
      )}
      {!blocker && (
        <Field label={needsReason ? 'Reason' : 'Note (optional)'}>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={needsReason ? 'Why?' : 'e.g. Approved by client on call'}
            autoFocus
          />
        </Field>
      )}
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      <Actions>
        <Button variant="secondary" onClick={onClose}>
          {blocker ? 'Close' : 'Cancel'}
        </Button>
        {!blocker && <Button onClick={save}>Change status</Button>}
      </Actions>
    </Modal>
  );
}

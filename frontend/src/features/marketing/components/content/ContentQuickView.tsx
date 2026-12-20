import { AlertTriangle, ArrowRight, Check } from 'lucide-react';
import { isDone, postingStatus } from '@/features/marketing/lib/content';
import { useNavigate } from 'react-router-dom';
import { useAll } from '@/shared/hooks/useAll';
import { fmtTime } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { cn } from '@/shared/lib/cn';
import { Actions, Badge, Button, Modal, Tag } from '@/shared/ui';
import { FORMAT_LABEL } from '../../lib/content';
import { GRACE_MS, currentStage, isDelayed, stageDelay } from '../../lib/delay';

/** Small popup from the calendar: the key facts about one content item and a link to its full page. */
export function ContentQuickView({ contentId, onClose }: { contentId: string; onClose: () => void }) {
  const nav = useNavigate();
  const { contents, clients, plans, members } = useAll();
  const c = contents.find((x) => x.id === contentId);
  if (!c) return null;
  const client = clients.find((x) => x.id === c.clientId);
  const plan = plans.find((x) => x.id === c.planId);
  const manager = members.find((m) => m.id === c.managerId);
  const pub = new Date(c.publish.scheduledAt);
  const stage = currentStage(c);

  return (
    <Modal title={c.name} sub={`${client?.businessName ?? ''} · ${plan?.type ?? ''} plan`} onClose={onClose}>
      <div className="mt-4 flex items-center gap-4 rounded-xl bg-primary/10 p-4 ring-1 ring-primary/30">
        <div className="text-center">
          <div className="text-4xl leading-none font-extrabold">{pub.getDate()}</div>
          <div className="mt-1 text-xs font-semibold text-primary uppercase">{pub.toLocaleDateString('en-IN', { month: 'short' })}</div>
        </div>
        <div>
          <div className="font-semibold">
            {pub.toLocaleDateString('en-IN', { weekday: 'long', month: 'long', year: 'numeric', day: 'numeric' })}
          </div>
          <div className="text-2xl font-bold text-primary">{fmtTime(c.publish.scheduledAt)}</div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Tag s="Planned">{FORMAT_LABEL[c.format]}</Tag>
        <Tag s={postingStatus(c)} />
        {isDelayed(c) && c.publish.status !== 'Posted' && <Badge tone="danger">Delayed</Badge>}
        <Badge tone={c.ads.enabled ? 'primary' : 'muted'}>Meta Ads {c.ads.enabled ? `· ${money(c.ads.amount)}` : 'off'}</Badge>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <div className="text-xs text-muted-foreground">Content manager</div>
          <b>{manager?.name ?? '—'}</b>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Current stage</div>
          <b>{stage.name}</b>
        </div>
      </div>

      <div className="mt-4 flex gap-1.5">
        {c.stages.map((s) => {
          const late = stageDelay(s) > GRACE_MS && !isDone(s);
          return (
            <div
              key={s.key}
              className={cn(
                'flex flex-1 flex-col items-center gap-1 rounded-lg border px-2 py-2 text-center text-xs leading-tight font-semibold',
                isDone(s)
                  ? 'border-success/40 bg-success/10 text-success'
                  : late
                    ? 'border-danger/40 bg-danger/10 text-danger'
                    : s.key === stage.key
                      ? 'border-primary/50 bg-primary/10 text-primary'
                      : 'border-border text-muted-foreground',
              )}
              title={s.status}
            >
              <span
                className={cn(
                  'grid size-5 place-items-center rounded-full',
                  isDone(s) ? 'bg-success text-white' : late ? 'bg-danger/15' : 'border border-current opacity-50',
                )}
              >
                {isDone(s) ? <Check className="size-3" strokeWidth={3} /> : late ? <AlertTriangle className="size-3" /> : null}
              </span>
              {s.name}
            </div>
          );
        })}
      </div>

      <Actions>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
        <Button onClick={() => nav('/marketing/content/' + c.id)}>
          Detail view
          <ArrowRight className="size-4" />
        </Button>
      </Actions>
    </Modal>
  );
}

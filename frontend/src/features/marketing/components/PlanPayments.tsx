import { useState } from 'react';
import { Lock } from 'lucide-react';
import type { Installment, MarketingPlan } from '@/features/marketing/types';
import type { Member } from '@/shared/types/index';
import { planTotal } from '@/features/marketing/lib/plans';
import { api } from '@/shared/api/index';
import { fmtDT, fmtDate, today } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { useToast } from '@/shared/hooks/toast';
import { Actions, Button, Card, Field, Input, Modal, Note, Tag } from '@/shared/ui';

type Which = 'advance' | 'balance';

/** The package's two 50% payments. Only Admin / Finance can change them; the Team Lead sees them. */
export function PlanPayments({ plan, members, canPay }: { plan: MarketingPlan; members: Member[]; canPay: boolean }) {
  const toast = useToast();
  const [receiving, setReceiving] = useState<Which | null>(null);
  const [ref, setRef] = useState({ method: 'UPI', reference: '' });
  const [due, setDue] = useState<{ which: Which; date: string } | null>(null);
  const name = (id?: string) => members.find((m) => m.id === id)?.name ?? '—';
  const run = async (which: Which, patch: Partial<Installment>, ok: string) => {
    try {
      await api.setInstallment(plan.id, which, patch);
      toast(ok);
      return true;
    } catch (e) {
      toast((e as Error).message, true);
      return false;
    }
  };
  const row = (which: Which, label: string, i: Installment) => {
    const overdue = i.status === 'Pending' && i.dueDate && i.dueDate < today();
    return (
      <div className="rounded-xl border border-border bg-muted p-4">
        <div className="flex items-center justify-between gap-2">
          <b>{label}</b>
          <Tag s={overdue ? 'Overdue' : i.status} />
        </div>
        <div className="mt-2 text-2xl font-bold">{money(i.amount)}</div>
        <div className="mt-1 text-xs text-muted-foreground">
          Due {fmtDate(i.dueDate)}
          {i.status === 'Received' && (
            <>
              {' '}
              · Received {fmtDT(i.receivedAt)} by {name(i.receivedBy)}
              {i.method && ` · ${i.method}`}
              {i.reference && ` · Ref ${i.reference}`}
            </>
          )}
        </div>
        {canPay && (
          <div className="mt-3 flex flex-wrap gap-2">
            {i.status === 'Pending' ? (
              <>
                <Button size="sm" variant="success" onClick={() => setReceiving(which)}>
                  Mark received
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setDue({ which, date: i.dueDate })}>
                  Change due date
                </Button>
              </>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => run(which, { status: 'Pending' }, 'Marked as pending')}>
                Undo received
              </Button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3>Payments</h3>
          <p className="text-xs text-muted-foreground">
            Service fee {money(plan.totalCost)} + ads budget {money(plan.adsAmount)} = total {money(planTotal(plan))}. Ads money is kept
            separate from the fee.
          </p>
        </div>
        {!canPay && <span className="text-xs text-muted-foreground">View only. Admin or Finance records payments.</span>}
      </div>
      {plan.advance.status !== 'Received' && (
        <Note tone="warning" className="mt-3 flex items-center gap-2 text-xs">
          <Lock className="size-3.5 shrink-0" />
          The calendar and all stages are locked until the advance is received.
        </Note>
      )}
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {row('advance', 'Advance 50%', plan.advance)}
        {row('balance', 'Second 50%', plan.balance)}
      </div>
      {receiving && (
        <Modal
          title={`Mark ${receiving === 'advance' ? 'advance' : 'second'} payment received`}
          sub={money(plan[receiving].amount)}
          onClose={() => setReceiving(null)}
        >
          <p className="text-xs text-muted-foreground">The received date & time and your name are recorded automatically.</p>
          <Field label="Payment mode">
            <Input value={ref.method} onChange={(e) => setRef({ ...ref, method: e.target.value })} placeholder="UPI, bank transfer, cash" />
          </Field>
          <Field label="Transaction reference (optional)">
            <Input value={ref.reference} onChange={(e) => setRef({ ...ref, reference: e.target.value })} />
          </Field>
          <Actions>
            <Button variant="secondary" onClick={() => setReceiving(null)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (await run(receiving, { status: 'Received', ...ref }, 'Payment recorded')) setReceiving(null);
              }}
            >
              Mark received
            </Button>
          </Actions>
        </Modal>
      )}
      {due && (
        <Modal title="Change due date" onClose={() => setDue(null)}>
          <Field label="Due date">
            <Input type="date" value={due.date} onChange={(e) => setDue({ ...due, date: e.target.value })} />
          </Field>
          <Actions>
            <Button variant="secondary" onClick={() => setDue(null)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (await run(due.which, { dueDate: due.date }, 'Due date updated')) setDue(null);
              }}
            >
              Save
            </Button>
          </Actions>
        </Modal>
      )}
    </Card>
  );
}

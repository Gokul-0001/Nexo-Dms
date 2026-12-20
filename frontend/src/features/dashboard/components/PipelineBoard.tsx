import { Link } from 'react-router-dom';
import type { Content, MarketingPlan, StageKey } from '@/features/marketing/types';
import type { Client } from '@/shared/types/index';
import { isDone, isStarted } from '@/features/marketing/lib/content';
import { isStageLate } from '@/features/marketing/lib/delay';
import { planQuota } from '@/features/marketing/lib/plans';
import { advanceReceived, serviceFee } from '@/features/marketing/lib/payments';
import { money } from '@/shared/lib/format';
import { today } from '@/shared/lib/dates';
import { cn } from '@/shared/lib/cn';
import { Card, Empty, Table, Td, Th, Tr } from '@/shared/ui';

type Cell = { tone: 'grey' | 'amber' | 'green' | 'red' | 'none'; text: string };

const TONE: Record<Cell['tone'], string> = {
  grey: 'bg-muted-foreground/15 text-muted-foreground',
  amber: 'bg-warning/20 text-warning',
  green: 'bg-success/20 text-success',
  red: 'bg-danger/20 text-danger',
  none: 'text-muted-foreground',
};

const COLS: [StageKey[], string][] = [
  [['script'], 'Script'],
  [['shoot'], 'Shoot'],
  [['edit', 'design'], 'Editing'],
  [['publish'], 'Posting'],
];

/** One stage column for one client: grey not started, amber in progress, green complete, red delayed. */
const stageCell = (items: Content[], keys: StageKey[], now: number): Cell => {
  const ss = items.flatMap((c) => c.stages.filter((s) => keys.includes(s.key)));
  if (!ss.length) return { tone: 'none', text: '—' };
  const done = ss.filter(isDone).length;
  const text = `${done}/${ss.length}`;
  if (ss.some((s) => isStageLate(s, now))) return { tone: 'red', text };
  if (done === ss.length) return { tone: 'green', text };
  if (ss.some(isStarted)) return { tone: 'amber', text };
  return { tone: 'grey', text };
};

const paymentCell = (p: MarketingPlan): Cell => {
  const fee = serviceFee(p);
  if (!advanceReceived(p)) return p.startDate < today() ? { tone: 'red', text: 'No advance' } : { tone: 'grey', text: 'Pending' };
  if (fee.due === 0) return { tone: 'green', text: 'Paid' };
  return p.balanceDueDate < today() ? { tone: 'red', text: `${money(fee.due)} due` } : { tone: 'amber', text: `${money(fee.due)} due` };
};

const adsCell = (items: Content[]): Cell => {
  const a = items.filter((c) => c.ads.enabled);
  if (!a.length) return { tone: 'none', text: '—' };
  const stopped = a.filter((c) => c.ads.status === 'Completed').length;
  const text = `${stopped}/${a.length}`;
  if (stopped === a.length) return { tone: 'green', text };
  if (a.some((c) => c.ads.status !== 'Not started')) return { tone: 'amber', text };
  return { tone: 'grey', text };
};

const Pill = ({ cell }: { cell: Cell }) => (
  <span className={cn('inline-flex min-w-14 justify-center rounded-md px-2 py-1 text-xs font-semibold', TONE[cell.tone])}>{cell.text}</span>
);

/** Client pipeline: one row per running package, one column per stage, coloured by status. */
export function PipelineBoard({
  plans,
  contents,
  clients,
  now,
}: {
  plans: MarketingPlan[];
  contents: Content[];
  clients: Client[];
  now: number;
}) {
  return (
    <Card>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3>Client pipeline</h3>
          <p className="text-xs text-muted-foreground">Done / total per stage for each running package.</p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Pill cell={{ tone: 'grey', text: 'Not started' }} />
          <Pill cell={{ tone: 'amber', text: 'In progress' }} />
          <Pill cell={{ tone: 'green', text: 'Complete' }} />
          <Pill cell={{ tone: 'red', text: 'Delayed' }} />
        </div>
      </div>
      {plans.length === 0 ? (
        <Empty>No running packages</Empty>
      ) : (
        <div className="mt-3 overflow-auto">
          <Table>
            <thead>
              <Tr>
                <Th>Client</Th>
                <Th>Payment</Th>
                {COLS.map(([, l]) => (
                  <Th key={l}>{l}</Th>
                ))}
                <Th>Meta Ads</Th>
                <Th>Reels</Th>
                <Th>Posters</Th>
                <Th>Stories</Th>
              </Tr>
            </thead>
            <tbody>
              {plans.map((p) => {
                const items = contents.filter((c) => c.planId === p.id);
                const q = planQuota(p, contents);
                const count = (v: { done: number; total: number }): Cell => ({
                  tone: v.done >= v.total && v.total > 0 ? 'green' : v.done > 0 ? 'amber' : 'grey',
                  text: `${v.done}/${v.total}`,
                });
                return (
                  <Tr key={p.id}>
                    <Td>
                      <Link className="font-semibold hover:text-primary" to={'/marketing/plans/' + p.id}>
                        {clients.find((c) => c.id === p.clientId)?.businessName}
                      </Link>
                      <div className="text-xs text-muted-foreground">{items.length} items</div>
                    </Td>
                    <Td>
                      <Pill cell={paymentCell(p)} />
                    </Td>
                    {COLS.map(([keys, l]) => (
                      <Td key={l}>
                        <Pill cell={stageCell(items, keys, now)} />
                      </Td>
                    ))}
                    <Td>
                      <Pill cell={adsCell(items)} />
                    </Td>
                    <Td>
                      <Pill cell={count(q.reels)} />
                    </Td>
                    <Td>
                      <Pill cell={count(q.posts)} />
                    </Td>
                    <Td>
                      <Pill cell={count(q.stories)} />
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </div>
      )}
    </Card>
  );
}

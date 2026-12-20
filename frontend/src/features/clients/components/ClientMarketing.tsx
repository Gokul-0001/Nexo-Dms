import { postingStatus } from '@/features/marketing/lib/content';
import { Link, useNavigate } from 'react-router-dom';
import { clientMarketingActive, planStatus } from '@/features/marketing/lib/plans';
import type { Content, MarketingPlan } from '@/features/marketing/types';
import { fmtDT, fmtDate } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import type { SocialAccount } from '@/shared/types';
import { SocialsList } from './Socials';
import { Button, Card, Empty, Note, Table, Tag, Td, Th, Tr, buttonVariants } from '@/shared/ui';

/** "Digital Marketing" tab on the client page (view only; plans and content are managed under Marketing). */
export function ClientMarketing({
  clientId,
  plans,
  contents,
  canCreatePlan,
  socials,
  canSeePasswords,
  onNewPlan,
}: {
  clientId: string;
  plans: MarketingPlan[];
  contents: Content[];
  canCreatePlan: boolean;
  socials: SocialAccount[];
  canSeePasswords: boolean;
  onNewPlan: () => void;
}) {
  const nav = useNavigate();
  const active = clientMarketingActive(clientId, plans);
  const recent = [...contents].sort((a, b) => b.publish.scheduledAt.localeCompare(a.publish.scheduledAt)).slice(0, 6);
  return (
    <div>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <h3 className="m-0!">Digital Marketing</h3>
            <Tag s={active ? 'Active' : 'Inactive'} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canCreatePlan && <Button onClick={onNewPlan}>+ New plan</Button>}
            <Link className={buttonVariants({ variant: 'secondary' })} to={'/marketing/calendar?client=' + clientId}>
              Open calendar
            </Link>
          </div>
        </div>
        {!active && <Note>No running marketing plan. Creating a new plan makes the client Active again. Past plans stay below.</Note>}
      </Card>

      <SocialsList socials={socials} canSeePasswords={canSeePasswords} />

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-5">
        <Card className="mb-0 xl:col-span-3">
          <h3>Plan history</h3>
          {plans.length === 0 ? (
            <Empty>No plans yet.</Empty>
          ) : (
            <div className="overflow-auto">
              <Table>
                <thead>
                  <Tr>
                    <Th>Plan</Th>
                    <Th>Period</Th>
                    <Th>Cost</Th>
                    <Th>Ads</Th>
                    <Th>Status</Th>
                  </Tr>
                </thead>
                <tbody>
                  {plans.map((p) => (
                    <Tr className="cursor-pointer hover:[&>td]:bg-muted" key={p.id} onClick={() => nav('/marketing/plans/' + p.id)}>
                      <Td>
                        <b>
                          {p.type} plan{p.type === 'Custom' ? ' (Custom)' : ''}
                        </b>
                        {p.note && <div className="text-xs text-muted-foreground">{p.note}</div>}
                      </Td>
                      <Td className="whitespace-nowrap">
                        {fmtDate(p.startDate)} → {fmtDate(p.endDate)}
                      </Td>
                      <Td>{money(p.totalCost)}</Td>
                      <Td>{money(p.adsAmount)}</Td>
                      <Td>
                        <Tag s={planStatus(p)} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card>
        <Card className="mb-0 xl:col-span-2">
          <h3>Recent content</h3>
          {recent.length === 0 ? (
            <Empty>No content yet.</Empty>
          ) : (
            <Table>
              <tbody>
                {recent.map((c) => (
                  <Tr className="cursor-pointer hover:[&>td]:bg-muted" key={c.id} onClick={() => nav('/marketing/content?open=' + c.id)}>
                    <Td>
                      <b>{c.name}</b>
                    </Td>
                    <Td className="text-xs whitespace-nowrap text-muted-foreground">{fmtDT(c.publish.scheduledAt)}</Td>
                    <Td>
                      <Tag s={postingStatus(c)} />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </div>
    </div>
  );
}

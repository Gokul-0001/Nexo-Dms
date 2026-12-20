import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FORMAT_LABEL, plannedOn, postingStatus } from '@/features/marketing/lib/content';
import { currentStage, isDelayed } from '@/features/marketing/lib/delay';
import { fmtDT } from '@/shared/lib/dates';
import { cn } from '@/shared/lib/cn';
import { X } from 'lucide-react';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useContentUI } from '@/features/marketing/components/content/useContentUI';
import { Badge, Button, Empty, Filters, Input, Pagination, Select, Table, Tag, Td, Th, Tr, usePagination } from '@/shared/ui';

/** `hideAdd`: the page shows its own Add content button (in the page header). */
export function ContentTable({ lockPlanId, lockClientId, hideAdd }: { lockPlanId?: string; lockClientId?: string; hideAdd?: boolean }) {
  const { clients, plans, contents, members } = useAll();
  const { can } = useAuth();
  const ui = useContentUI();
  const [sp, setSp] = useSearchParams();
  const [cf, setCf] = useState(lockClientId ?? '');
  const [pf, setPf] = useState(lockPlanId ?? '');
  const [tf, setTf] = useState('');
  const [sf, setSf] = useState('');
  const [q, setQ] = useState('');
  const [df, setDf] = useState('');
  const openId = sp.get('open');
  useEffect(() => {
    if (openId && contents.some((c) => c.id === openId)) {
      ui.open(openId);
      sp.delete('open');
      setSp(sp, { replace: true });
    }
  }, [openId, contents.length]); // eslint-disable-line
  const rows = contents
    .filter(
      (c) =>
        (!cf || c.clientId === cf) &&
        (!pf || c.planId === pf) &&
        (!tf || c.format === tf) &&
        (!q || c.name.toLowerCase().includes(q.toLowerCase())) &&
        (!df || plannedOn(c, df).length > 0) &&
        (!sf || (sf === 'delayed' ? isDelayed(c) : c.publish.status === sf)),
    )
    .sort((a, b) => a.publish.scheduledAt.localeCompare(b.publish.scheduledAt));
  const pg = usePagination(rows, [cf, pf, tf, sf, q, df].join('|'));
  return (
    <div>
      <Filters>
        <Input className="min-w-[180px]! flex-1" placeholder="Search content…" value={q} onChange={(e) => setQ(e.target.value)} />
        {!lockClientId && !lockPlanId && (
          <Select
            value={cf}
            onChange={(e) => {
              setCf(e.target.value);
              setPf('');
            }}
          >
            <option value="">All clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.businessName}
              </option>
            ))}
          </Select>
        )}
        {!lockPlanId && (
          <Select className="max-w-[200px]" value={pf} onChange={(e) => setPf(e.target.value)}>
            <option value="">All plans</option>
            {plans
              .filter((p) => !cf || p.clientId === cf)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {clients.find((c) => c.id === p.clientId)?.businessName} · {p.type}
                </option>
              ))}
          </Select>
        )}
        <Select value={tf} onChange={(e) => setTf(e.target.value)}>
          <option value="">All types</option>
          {Object.entries(FORMAT_LABEL).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </Select>
        <Select value={sf} onChange={(e) => setSf(e.target.value)}>
          <option value="">Any publish status</option>
          <option value="delayed">Delayed</option>
          <option>Scheduled</option>
          <option>Posted</option>
          <option>Not prepared</option>
          <option>Incomplete</option>
        </Select>
        <div className="relative">
          <Input
            type="date"
            className={cn('w-[160px]!', df && 'w-[185px]! pr-14')}
            title="Show content with work or posting due on this day"
            value={df}
            onChange={(e) => setDf(e.target.value)}
          />
          {df && (
            <button
              type="button"
              onClick={() => setDf('')}
              title="Clear date"
              className="absolute top-1/2 right-9 grid size-5 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        {!hideAdd && can('content', 'create') && (
          <Button
            className="ml-auto min-w-0! whitespace-nowrap"
            onClick={() => ui.add({ clientId: cf || lockClientId, planId: pf || lockPlanId })}
          >
            + Add content
          </Button>
        )}
      </Filters>
      {rows.length === 0 ? (
        <Empty>No content found.</Empty>
      ) : (
        <>
          <div className="overflow-auto">
            <Table>
              <thead>
                <Tr>
                  <Th>Content</Th>
                  <Th>Client</Th>
                  <Th>Publish</Th>
                  <Th>Current stage</Th>
                  <Th>Publish status</Th>
                  <Th>Ads</Th>
                </Tr>
              </thead>
              <tbody>
                {pg.pageRows.map((c) => {
                  const s = currentStage(c);
                  const m = members.find((x) => x.id === c.managerId);
                  return (
                    <Tr className="cursor-pointer hover:[&>td]:bg-muted" key={c.id} onClick={() => ui.open(c.id)}>
                      <Td>
                        <b>{c.name}</b>
                        <div className="text-xs text-muted-foreground">
                          {FORMAT_LABEL[c.format]} · {m?.name}
                        </div>
                        {df && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {plannedOn(c, df).map((x) => (
                              <Badge key={x.key} tone={x.done ? 'success' : 'warning'}>
                                {x.label} {x.done ? 'done' : 'due'}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </Td>
                      <Td>{clients.find((x) => x.id === c.clientId)?.businessName}</Td>
                      <Td>{fmtDT(c.publish.scheduledAt)}</Td>
                      <Td>
                        {s.name} <Tag s={s.status} />{' '}
                        {isDelayed(c) && c.publish.status !== 'Posted' && <Badge tone="danger">Delayed</Badge>}
                      </Td>
                      <Td>
                        <Tag s={postingStatus(c)} />
                      </Td>
                      <Td>{c.ads.enabled ? <Tag s={c.ads.status} /> : <span className="text-muted-foreground">—</span>}</Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
          <Pagination page={pg.page} pages={pg.pages} size={pg.size} total={pg.total} onPage={pg.setPage} onSize={pg.setSize} />
        </>
      )}
      {ui.node}
    </div>
  );
}

import { useState } from 'react';
import { api } from '@/shared/api/index';
import { fmtDT } from '@/shared/lib/dates';
import { useAll } from '@/shared/hooks/useAll';
import { useQuery } from '@/shared/hooks/useQuery';
import { Card, Empty, Filters, Input, PageHead, Pagination, Select, Table, Td, Th, Tr, usePagination } from '@/shared/ui';

export function ActivityPage() {
  const log = useQuery(() => api.listActivity());
  const { members } = useAll();
  const [u, setU] = useState('');
  const [e, setE] = useState('');
  const [q, setQ] = useState('');
  const rows = (log.data ?? []).filter(
    (a) => (!u || a.userId === u) && (!e || a.entity === e) && (!q || (a.action + a.detail).toLowerCase().includes(q.toLowerCase())),
  );
  const pg = usePagination(rows, u + '|' + e + '|' + q);
  const entities = [...new Set((log.data ?? []).map((a) => a.entity))];
  return (
    <div>
      <PageHead title="Activity Log" sub="Who changed what, and when." />
      <Filters>
        <Input className="min-w-[200px]! flex-1" placeholder="Search…" value={q} onChange={(x) => setQ(x.target.value)} />
        <Select value={u} onChange={(x) => setU(x.target.value)}>
          <option value="">Everyone</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </Select>
        <Select value={e} onChange={(x) => setE(x.target.value)}>
          <option value="">All areas</option>
          {entities.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </Select>
      </Filters>
      <Card>
        {rows.length === 0 ? (
          <Empty>No activity.</Empty>
        ) : (
          <>
            <div className="overflow-auto">
              <Table>
                <thead>
                  <Tr>
                    <Th>When</Th>
                    <Th>Who</Th>
                    <Th>Action</Th>
                    <Th>Area</Th>
                    <Th>Details</Th>
                  </Tr>
                </thead>
                <tbody>
                  {pg.pageRows.map((a) => (
                    <Tr key={a.id}>
                      <Td className="text-xs">{fmtDT(a.at)}</Td>
                      <Td>{members.find((m) => m.id === a.userId)?.name ?? a.userId}</Td>
                      <Td>
                        <b>{a.action}</b>
                      </Td>
                      <Td className="text-xs text-muted-foreground">{a.entity}</Td>
                      <Td>{a.detail}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
            <Pagination page={pg.page} pages={pg.pages} size={pg.size} total={pg.total} onPage={pg.setPage} onSize={pg.setSize} />
          </>
        )}
      </Card>
    </div>
  );
}

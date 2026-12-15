import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ClientFields } from '../components/ClientFields';
import { blankClient, validateClient } from '../lib/clientForm';
import { serviceLabel } from '@/shared/config/services';
import { api } from '@/shared/api/index';
import { clientActive } from '../lib/clientStatus';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useToast } from '@/shared/hooks/toast';
import {
  Actions,
  Button,
  Card,
  Empty,
  Input,
  Modal,
  Note,
  PageHead,
  Pagination,
  Select,
  Table,
  Tag,
  Td,
  Th,
  Tr,
  usePagination,
} from '@/shared/ui';

export function ClientList() {
  const { clients } = useAll();
  const { can } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [sf, setSf] = useState('');
  const [add, setAdd] = useState(false);
  const [v, setV] = useState(blankClient);
  const [err, setErr] = useState('');
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return clients
      .filter(
        (c) =>
          (!term || [c.code, c.shortCode, c.businessName, c.contactName, c.phone, c.email].join(' ').toLowerCase().includes(term)) &&
          (!sf || (sf === 'Active') === clientActive(c)),
      )
      .sort((x, y) => x.code.localeCompare(y.code));
  }, [clients, q, sf]);
  const pg = usePagination(rows, q + '|' + sf);
  const filtered = q !== '' || sf !== '';
  const save = async () => {
    const problem = validateClient(v, clients);
    if (problem) return setErr(problem);
    const c = await api.saveClient(v);
    toast('Client added and set to Active');
    setAdd(false);
    setV(blankClient);
    nav('/clients/' + c.id);
  };
  return (
    <div>
      <PageHead title="Clients" sub="General client details. Service details (like Marketing) live in each client's service section.">
        {can('clients', 'create') && (
          <Button
            onClick={() => {
              setErr('');
              setAdd(true);
            }}
          >
            + Add client
          </Button>
        )}
      </PageHead>
      <Card>
        <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search by client ID, name, short code, phone or email…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select className="w-auto min-w-[150px]" value={sf} onChange={(e) => setSf(e.target.value)}>
            <option value="">All statuses</option>
            <option>Active</option>
            <option>Inactive</option>
          </Select>
          {filtered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQ('');
                setSf('');
              }}
            >
              <X className="size-4" />
              Clear
            </Button>
          )}
        </div>
        {rows.length === 0 ? (
          <Empty>No clients match your search.</Empty>
        ) : (
          <>
            <div className="overflow-auto">
              <Table>
                <thead>
                  <Tr>
                    <Th>Client ID</Th>
                    <Th>Name</Th>
                    <Th>Phone</Th>
                    <Th>Email</Th>
                    <Th>Services</Th>
                    <Th>Status</Th>
                  </Tr>
                </thead>
                <tbody>
                  {pg.pageRows.map((c) => (
                    <Tr className="cursor-pointer hover:[&>td]:bg-muted" key={c.id} onClick={() => nav('/clients/' + c.id)}>
                      <Td className="font-mono text-xs font-semibold whitespace-nowrap text-primary">{c.code}</Td>
                      <Td>
                        <b>{c.businessName}</b>
                        <div className="text-xs text-muted-foreground">
                          {c.contactName} · {c.shortCode}
                        </div>
                      </Td>
                      <Td className="whitespace-nowrap">{c.phone}</Td>
                      <Td className="text-muted-foreground">{c.email}</Td>
                      <Td>
                        <div className="flex flex-wrap gap-1">
                          {c.services.map((k) => (
                            <Tag key={k} s="Planned">
                              {serviceLabel(k)}
                            </Tag>
                          ))}
                        </div>
                      </Td>
                      <Td>
                        <Tag s={clientActive(c) ? 'Active' : 'Inactive'} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
            <Pagination page={pg.page} pages={pg.pages} size={pg.size} total={pg.total} onPage={pg.setPage} onSize={pg.setSize} />
          </>
        )}
      </Card>
      {add && (
        <Modal title="Add client" wide onClose={() => setAdd(false)}>
          <ClientFields v={v} set={setV} />
          {err && <Note tone="danger">{err}</Note>}
          <Actions>
            <Button variant="secondary" onClick={() => setAdd(false)}>
              Cancel
            </Button>
            <Button onClick={save}>Save client</Button>
          </Actions>
        </Modal>
      )}
    </div>
  );
}

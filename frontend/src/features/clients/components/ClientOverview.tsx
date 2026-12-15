import { fmtDT, fmtDate } from '@/shared/lib/dates';
import { serviceLabel } from '@/shared/config/services';
import { useAll } from '@/shared/hooks/useAll';
import type { Client } from '@/shared/types';
import { Badge, Card, DetailGrid, Table, Td, Th, Tr } from '@/shared/ui';

/** General tab: every section is a full-width card, stacked in reading order. */
export function ClientOverview({ client, onOpenService }: { client: Client; onOpenService: (k: string) => void }) {
  const { members } = useAll();
  const history = client.statusHistory ?? [];
  const since = history[0];

  return (
    <div className="grid gap-4">
      <Card className="mb-0">
        <h3>Client details</h3>
        <DetailGrid
          className="mt-3 sm:grid-cols-2 xl:grid-cols-4"
          items={[
            { label: 'Business name', value: client.businessName },
            { label: 'Client name', value: client.contactName },
            { label: 'Client ID', value: <span className="font-mono">{client.code}</span> },
            { label: 'Short code', value: client.shortCode },
            {
              label: 'Client contact number',
              value: client.phone && (
                <a className="hover:text-primary" href={`tel:${client.phone}`}>
                  {client.phone}
                </a>
              ),
            },
            {
              label: 'Client email',
              value: client.email && (
                <a className="hover:text-primary" href={`mailto:${client.email}`}>
                  {client.email}
                </a>
              ),
            },
            { label: 'GST / tax ID', value: client.gst },
            { label: 'Added on', value: fmtDate(client.createdAt) },
            { label: 'Address', value: client.address, wide: true },
            { label: 'Notes', value: client.notes && <span className="whitespace-pre-wrap">{client.notes}</span>, wide: true },
          ]}
        />
      </Card>

      <Card className="mb-0">
        <h3>Client's team contact</h3>
        {client.teamContactName || client.teamContactPhone ? (
          <DetailGrid
            className="mt-3 sm:grid-cols-2 xl:grid-cols-4"
            items={[
              { label: 'Contact name', value: client.teamContactName },
              { label: 'Contact number', value: client.teamContactPhone },
            ]}
          />
        ) : (
          <p className="mt-2 text-muted-foreground">No team contact added. The client handles this work themselves.</p>
        )}
      </Card>

      <Card className="mb-0">
        <h3>Services taken</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {client.services.map((k) => (
            <button
              key={k}
              onClick={() => onOpenService(k)}
              className="flex items-center justify-between gap-2 rounded-xl border border-border bg-muted px-4 py-3 text-left transition hover:border-primary"
            >
              <b>{serviceLabel(k)}</b>
              <span className="text-xs font-semibold text-primary">Open</span>
            </button>
          ))}
        </div>
      </Card>

      <Card className="mb-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3>Status history</h3>
            <p className="mt-1 text-muted-foreground">
              {client.active ? 'Active' : 'Inactive'}
              {since ? ` since ${fmtDT(since.at)}` : ''}
            </p>
          </div>
        </div>
        {history.length > 0 && (
          <div className="mt-4 overflow-auto">
            <Table>
              <thead>
                <Tr>
                  <Th>Status</Th>
                  <Th>Date & time</Th>
                  <Th>Reason</Th>
                  <Th>Changed by</Th>
                </Tr>
              </thead>
              <tbody>
                {history.map((h, i) => (
                  <Tr key={i}>
                    <Td>
                      <Badge tone={h.active ? 'success' : 'muted'}>{h.active ? 'Active' : 'Inactive'}</Badge>
                    </Td>
                    <Td>{fmtDT(h.at)}</Td>
                    <Td>{h.reason || '—'}</Td>
                    <Td>{h.by === 'system' ? 'System' : (members.find((m) => m.id === h.by)?.name ?? '—')}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}

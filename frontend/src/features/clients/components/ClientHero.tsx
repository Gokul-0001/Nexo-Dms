import { Mail, Pencil, Phone, Trash2 } from 'lucide-react';
import { fmtDate } from '@/shared/lib/dates';
import { serviceLabel } from '@/shared/config/services';
import type { Client } from '@/shared/types';
import { Badge, Button, Switch, Tag, initials } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';

/** Full-width summary at the top of the client page: who they are, status and main actions. */
export function ClientHero({
  client,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
  onToggleStatus,
}: {
  client: Client;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
  /** Opens the Active/Inactive confirmation. */
  onToggleStatus: () => void;
}) {
  return (
    <div className="mb-4 overflow-hidden rounded-[14px] border border-border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-4 p-5">
        <div className="flex min-w-0 flex-wrap items-center gap-4">
          <div className="grid size-[72px] shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 text-2xl font-extrabold text-white">
            {initials(client.businessName)}
          </div>
          <div className="min-w-0 pb-0.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="truncate text-2xl font-bold">{client.businessName}</h1>
              <Tag s={client.active ? 'Active' : 'Inactive'} />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="font-mono font-semibold text-primary">{client.code}</span>
              <span>
                Short code <b className="text-foreground">{client.shortCode}</b>
              </span>
              <span>{client.contactName}</span>
              <span>Client since {fmtDate(client.createdAt)}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label
            className={cn(
              'flex h-10 items-center gap-2.5 rounded-xl border px-3.5 font-semibold',
              client.active ? 'border-success/40 bg-success/10 text-success' : 'border-border bg-muted text-muted-foreground',
            )}
            title={canEdit ? 'Change client status' : undefined}
          >
            {client.active ? 'Active' : 'Inactive'}
            <Switch on={client.active} disabled={!canEdit} onChange={onToggleStatus} />
          </label>
          {canEdit && (
            <Button onClick={onEdit}>
              <Pencil className="size-4" />
              Edit details
            </Button>
          )}
          {canDelete && (
            <Button variant="danger" onClick={onDelete}>
              <Trash2 className="size-4" />
              Delete
            </Button>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border bg-muted/40 px-5 py-3 text-sm">
        <a href={`tel:${client.phone}`} className="flex items-center gap-2 hover:text-primary">
          <Phone className="size-4 text-muted-foreground" />
          {client.phone}
        </a>
        {client.email && (
          <a href={`mailto:${client.email}`} className="flex items-center gap-2 hover:text-primary">
            <Mail className="size-4 text-muted-foreground" />
            {client.email}
          </a>
        )}
        <span className="ml-auto flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Services</span>
          {client.services.map((k) => (
            <Badge key={k} tone="primary">
              {serviceLabel(k)}
            </Badge>
          ))}
        </span>
      </div>
    </div>
  );
}

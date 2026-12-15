import { useState } from 'react';
import { api } from '@/shared/api/index';
import { toISO } from '@/shared/lib/dates';
import { useToast } from '@/shared/hooks/toast';
import type { Client } from '@/shared/types';
import { Actions, Button, Field, FormRow, Input, Modal, Note } from '@/shared/ui';

/** Confirms switching a client Active/Inactive and records the date, time and reason. */
export function ClientStatusModal({ client, onClose }: { client: Client; onClose: () => void }) {
  const toast = useToast();
  const target = !client.active;
  const [at, setAt] = useState(() => toISO(new Date()));
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');

  const save = async () => {
    if (!at) return setErr('Choose the date and time');
    if (!target && !reason.trim()) return setErr('Add a short reason for making the client Inactive');
    await api.setClientStatus(client.id, target, at, reason.trim());
    toast(target ? 'Client marked Active' : 'Client marked Inactive');
    onClose();
  };

  return (
    <Modal title={target ? 'Mark client as Active' : 'Mark client as Inactive'} onClose={onClose}>
      <Note tone={target ? 'info' : 'warning'} className="text-xs">
        {target
          ? `${client.businessName} will be shown as an active client.`
          : `${client.businessName} will be shown as inactive. Their plans and content stay as they are.`}
      </Note>
      <FormRow>
        <Field label={target ? 'Active from' : 'Inactive from'}>
          <Input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
        </Field>
      </FormRow>
      <Field label={target ? 'Reason (optional)' : 'Reason'}>
        <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Contract ended, paused by client" />
      </Field>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      <Actions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant={target ? 'primary' : 'danger'} onClick={save}>
          {target ? 'Mark Active' : 'Mark Inactive'}
        </Button>
      </Actions>
    </Modal>
  );
}

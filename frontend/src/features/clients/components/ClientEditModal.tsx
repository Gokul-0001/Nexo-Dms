import { useState } from 'react';
import { api } from '@/shared/api/index';
import { useToast } from '@/shared/hooks/toast';
import type { Client } from '@/shared/types';
import { Actions, Button, Modal, Note } from '@/shared/ui';
import { toDraft, validateClient } from '../lib/clientForm';
import { ClientFields } from './ClientFields';

export function ClientEditModal({ client, all, onClose }: { client: Client; all: Client[]; onClose: () => void }) {
  const toast = useToast();
  const [v, setV] = useState(toDraft(client));
  const [err, setErr] = useState('');
  const save = async () => {
    const problem = validateClient(v, all, client.id);
    setErr(problem);
    if (problem) return;
    await api.saveClient({ ...v, id: client.id });
    toast('Client saved');
    onClose();
  };
  return (
    <Modal title="Edit client" wide onClose={onClose}>
      <ClientFields v={v} set={setV} code={client.code} />
      {err && <Note tone="danger">{err}</Note>}
      <Actions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save}>Save changes</Button>
      </Actions>
    </Modal>
  );
}

import { useState } from 'react';
import { Permissions, Role, RoleLevel } from '@/shared/types/index';
import { PAGE_KEYS } from '@/shared/api/mock/seed';
import { api } from '@/shared/api/index';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useToast } from '@/shared/hooks/toast';
import {
  Actions,
  Badge,
  Button,
  Card,
  Empty,
  Field,
  Input,
  Modal,
  Note,
  PageHead,
  Select,
  Table,
  Td,
  Th,
  Tr,
  useConfirm,
} from '@/shared/ui';
import { cn } from '@/shared/lib/cn';

const ACTS = ['view', 'create', 'edit', 'delete'] as const;

export function RolesPage() {
  const { roles, members } = useAll();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [sel, setSel] = useState<string>('r_admin');
  const [draft, setDraft] = useState<Role | null>(null);
  const [nm, setNm] = useState<string | null>(null);
  const role = draft ?? roles.find((r) => r.id === sel) ?? roles[0];
  if (!role) return <Empty>No roles</Empty>;
  const locked = !!role.system || !can('roles', 'edit');
  const toggle = (k: keyof Permissions, a: (typeof ACTS)[number]) => {
    const p = { ...role.permissions, [k]: { ...role.permissions[k], [a]: !role.permissions[k][a] } };
    if (a !== 'view' && p[k][a]) p[k].view = true;
    if (a === 'view' && !p[k].view) {
      p[k] = { view: false, create: false, edit: false, delete: false };
    }
    setDraft({ ...role, permissions: p });
  };
  const pick = (id: string) => {
    setSel(id);
    setDraft(null);
  };
  return (
    <div>
      <PageHead title="Roles & Access" sub="Create roles and choose what each can see and do. Admin always has full access.">
        {can('roles', 'create') && <Button onClick={() => setNm('')}>+ New role</Button>}
      </PageHead>
      <div className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-[240px_1fr]">
        <Card className="p-2">
          {roles.map((r) => (
            <button
              key={r.id}
              onClick={() => pick(r.id)}
              className={cn(
                'mb-1 flex w-full items-center justify-between rounded-[10px] px-3 py-2 text-left font-medium transition',
                r.id === role.id ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-accent',
              )}
            >
              <span>{r.name}</span>
              <span className="text-xs opacity-70">{members.filter((m) => m.roleId === r.id).length}</span>
            </button>
          ))}
        </Card>
        <Card>
          <div className="mb-2.5 flex items-center justify-between gap-2.5">
            <h3 className="m-0">
              {role.name} {role.system && <Badge tone="muted">Built-in</Badge>}
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              {draft && (
                <Button
                  onClick={async () => {
                    await api.saveRole(draft);
                    setDraft(null);
                    toast('Role saved');
                  }}
                >
                  Save changes
                </Button>
              )}
              {draft && (
                <Button variant="secondary" onClick={() => setDraft(null)}>
                  Discard
                </Button>
              )}
              {!role.system && can('roles', 'delete') && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() =>
                    confirm.ask(`Delete role "${role.name}"?`, async () => {
                      try {
                        await api.deleteRole(role.id);
                        setSel('r_admin');
                        setDraft(null);
                        toast('Role deleted');
                      } catch (e) {
                        toast((e as Error).message, true);
                      }
                    })
                  }
                >
                  Delete role
                </Button>
              )}
            </div>
          </div>
          {role.system ? (
            <Note tone="info" className="text-xs">
              The Admin role has full access to everything and can't be restricted.
            </Note>
          ) : (
            <div className="mb-3">
              <Field label="Access level">
                <Select
                  disabled={locked}
                  value={role.level}
                  onChange={(e) => setDraft({ ...role, level: e.target.value as RoleLevel })}
                  className="max-w-md"
                >
                  <option value="lead">Team Lead / Manager: all clients, approves scripts, footage and final files</option>
                  <option value="team">Team: sees and works only on content they are part of</option>
                </Select>
              </Field>
            </div>
          )}
          <div className="overflow-auto">
            <Table className="[&_td]:text-center [&_td:first-child]:text-left [&_th]:text-center [&_th:first-child]:text-left">
              <thead>
                <Tr>
                  <Th>Page</Th>
                  {ACTS.map((a) => (
                    <Th key={a}>{a}</Th>
                  ))}
                </Tr>
              </thead>
              <tbody>
                {PAGE_KEYS.map(({ key, label }) => (
                  <Tr key={key}>
                    <Td>{label}</Td>
                    {ACTS.map((a) => (
                      <Td key={a}>
                        <Input type="checkbox" disabled={locked} checked={role.permissions[key][a]} onChange={() => toggle(key, a)} />
                      </Td>
                    ))}
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
          <div className="mt-2 text-xs text-muted-foreground">
            "View" shows the page in the sidebar. Create/Edit/Delete control the buttons inside it.
          </div>
        </Card>
      </div>
      {nm !== null && (
        <Modal title="New role" onClose={() => setNm(null)}>
          <Field label="Role name">
            <Input value={nm} onChange={(e) => setNm(e.target.value)} autoFocus placeholder="e.g. Cameraman" />
          </Field>
          <div className="mt-2 text-xs text-muted-foreground">The new role starts with Team Member access. Adjust it after creating.</div>
          <Actions>
            <Button variant="secondary" onClick={() => setNm(null)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!nm.trim()) return;
                const r = await api.saveRole({ name: nm.trim() });
                setNm(null);
                pick(r.id);
                toast('Role created');
              }}
            >
              Create
            </Button>
          </Actions>
        </Modal>
      )}
      {confirm.node}
    </div>
  );
}

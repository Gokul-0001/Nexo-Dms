import { useState } from 'react';
import { PageKey, Permissions, Role, RoleLevel } from '@/shared/types/index';
import { PAGE_KEYS } from '@/shared/api/mock/seed';
import { api } from '@/shared/api/index';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useToast } from '@/shared/hooks/toast';
import {
  Actions,
  Avatar,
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
import { ChevronRight, Crown, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react';

/** How each access level looks in the roles list. */
/** What the ticks mean on pages where it is not obvious. */
const PAGE_HINT: Partial<Record<PageKey, string>> = {
  tasks: 'Create: add tasks and assign people · Edit: edit and check anyone’s task · Delete: remove tasks',
};

const LEVEL: Record<RoleLevel, { label: string; group: string; icon: LucideIcon; tile: string }> = {
  admin: { label: 'Full access', group: 'Admin', icon: Crown, tile: 'bg-warning/15 text-warning' },
  lead: { label: 'Team Lead', group: 'Leads & managers', icon: ShieldCheck, tile: 'bg-primary/12 text-primary' },
  team: { label: 'Team member', group: 'Team roles', icon: UserRound, tile: 'bg-success/12 text-success' },
};
const LEVELS: RoleLevel[] = ['admin', 'lead', 'team'];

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
  const seen = (r: Role) => PAGE_KEYS.filter(({ key }) => r.permissions[key]?.view).length;
  const roleMembers = members.filter((m) => m.roleId === role.id);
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
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[300px_1fr]">
        {/* Roles list, grouped by access level. */}
        <Card className="!p-0 lg:sticky lg:top-20">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h3 className="m-0">Roles</h3>
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">{roles.length}</span>
          </div>
          <div className="p-2">
            {LEVELS.map((lv) => {
              const list = roles.filter((r) => r.level === lv);
              if (!list.length) return null;
              return (
                <div key={lv} className="mb-1">
                  <div className="px-2.5 pt-2 pb-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    {LEVEL[lv].group}
                  </div>
                  {list.map((r) => {
                    const Icon = LEVEL[r.level].icon;
                    const count = members.filter((m) => m.roleId === r.id).length;
                    const active = r.id === role.id;
                    return (
                      <button
                        key={r.id}
                        onClick={() => pick(r.id)}
                        className={cn(
                          'group relative mb-1 flex w-full items-center gap-3 rounded-xl border px-2.5 py-2 text-left transition',
                          active ? 'border-primary/40 bg-primary/10' : 'border-transparent hover:bg-muted',
                        )}
                      >
                        {active && <span className="absolute top-2 bottom-2 left-0 w-1 rounded-full bg-primary" />}
                        <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', LEVEL[r.level].tile)}>
                          <Icon className="size-4.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={cn('block text-sm leading-snug font-semibold', active && 'text-primary')}>{r.name}</span>
                          <span className="block text-xs text-muted-foreground">
                            {count} {count === 1 ? 'member' : 'members'} · {seen(r)} pages
                          </span>
                        </span>
                        <ChevronRight
                          className={cn(
                            'size-4 shrink-0 text-muted-foreground transition',
                            active ? 'text-primary' : 'opacity-0 group-hover:opacity-100',
                          )}
                        />
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </Card>
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <span className={cn('grid size-11 place-items-center rounded-xl', LEVEL[role.level].tile)}>
                {(() => {
                  const Icon = LEVEL[role.level].icon;
                  return <Icon className="size-5" />;
                })()}
              </span>
              <div>
                <h3 className="m-0 flex items-center gap-2">
                  {role.name} {role.system && <Badge tone="muted">Built-in</Badge>}
                </h3>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{LEVEL[role.level].label}</span>
                  <span>·</span>
                  <span>
                    Can see {seen(role)} of {PAGE_KEYS.length} pages
                  </span>
                  {roleMembers.length > 0 && (
                    <>
                      <span>·</span>
                      <span className="flex -space-x-1.5" title={roleMembers.map((m) => m.name).join(', ')}>
                        {roleMembers.slice(0, 4).map((m) => (
                          <Avatar key={m.id} name={m.name} sm />
                        ))}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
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
              <div className="rounded-xl border border-border bg-muted/60 p-3.5">
                <div className="text-sm font-semibold">Access level</div>
                <p className="mt-0.5 mb-2 text-xs text-muted-foreground">Decides which clients and content this role works on.</p>
                <Select
                  disabled={locked}
                  value={role.level}
                  onChange={(e) => setDraft({ ...role, level: e.target.value as RoleLevel })}
                  className="max-w-md"
                >
                  <option value="lead">Team Lead / Manager: all clients, approves scripts, footage and final files</option>
                  <option value="team">Team: sees and works only on content they are part of</option>
                </Select>
              </div>
            </div>
          )}
          <div className="overflow-auto">
            <Table className="[&_td]:text-center [&_td:first-child]:text-left [&_th]:text-center [&_th:first-child]:text-left">
              <thead>
                <Tr>
                  <Th>Page</Th>
                  {ACTS.map((a) => (
                    <Th key={a} className="w-[110px] capitalize">
                      {a}
                    </Th>
                  ))}
                </Tr>
              </thead>
              <tbody>
                {PAGE_KEYS.map(({ key, label }) => (
                  <Tr key={key}>
                    <Td>
                      {label}
                      {PAGE_HINT[key] && <div className="text-[11px] text-muted-foreground">{PAGE_HINT[key]}</div>}
                    </Td>
                    {ACTS.map((a) => (
                      <Td key={a}>
                        <input
                          type="checkbox"
                          aria-label={`${label}: ${a}`}
                          className="size-4 cursor-pointer accent-[var(--primary)] disabled:cursor-not-allowed"
                          disabled={locked}
                          checked={role.permissions[key][a]}
                          onChange={() => toggle(key, a)}
                        />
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

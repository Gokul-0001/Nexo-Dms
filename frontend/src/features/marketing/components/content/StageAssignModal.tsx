import { useState } from 'react';
import { Check } from 'lucide-react';
import { api } from '@/shared/api/index';
import { useToast } from '@/shared/hooks/toast';
import { cn } from '@/shared/lib/cn';
import { fmtDT } from '@/shared/lib/dates';
import type { Member, Role } from '@/shared/types';
import { Actions, Avatar, Button, Modal, Note } from '@/shared/ui';
import type { Content, Stage } from '../../types';
import { memberBusy } from '../../lib/availability';

/** Popup to choose who does one stage. Only people already on the content's team are listed. */
export function StageAssignModal({
  c,
  stage,
  team,
  roles,
  all,
  onClose,
  onAddTeam,
}: {
  c: Content;
  stage: Stage;
  team: Member[];
  roles: Role[];
  all: Content[];
  onClose: () => void;
  onAddTeam: () => void;
}) {
  const toast = useToast();
  const [picked, setPicked] = useState<string[]>(stage.assigneeIds);
  const roleOf = (m: Member) => roles.find((r) => r.id === m.roleId)?.name ?? '—';
  const toggle = (id: string) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  const save = async () => {
    await api.updateStage(c.id, stage.key, { assigneeIds: picked });
    toast(`${stage.name} assigned`);
    onClose();
  };
  const who = stage.key === 'shoot' ? 'cameraman' : stage.key === 'edit' ? 'editor' : 'people';

  return (
    <Modal title={`Assign ${stage.name}`} sub={`Pick the ${who} for this stage · planned ${fmtDT(stage.plannedAt)}`} onClose={onClose}>
      {team.length === 0 ? (
        <Note tone="info" className="mt-3 text-xs">
          This content has no team yet. Add team members first, then assign them here.
        </Note>
      ) : (
        <ul className="mt-3 grid gap-2">
          {team.map((m) => {
            const on = picked.includes(m.id);
            const busy = memberBusy(m, stage.key, stage.plannedAt, c.id, all);
            const blocked = !!busy && !stage.assigneeIds.includes(m.id);
            return (
              <li key={m.id}>
                <button
                  type="button"
                  disabled={blocked}
                  onClick={() => toggle(m.id)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition',
                    on ? 'border-primary bg-primary/10' : 'border-border bg-muted hover:border-primary/50',
                    blocked && 'cursor-not-allowed opacity-50 hover:border-border',
                  )}
                >
                  <Avatar name={m.name} sm />
                  <div className="min-w-0 flex-1">
                    <b>{m.name}</b>
                    <div className="text-xs text-muted-foreground">
                      {roleOf(m)} · {busy ?? 'Available'}
                    </div>
                  </div>
                  <span
                    className={cn(
                      'grid size-5 place-items-center rounded-md border',
                      on ? 'border-primary bg-primary text-white' : 'border-muted-foreground/40',
                    )}
                  >
                    {on && <Check className="size-3.5" />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <Actions>
        <Button variant="ghost" className="mr-auto" onClick={onAddTeam}>
          + Add team members
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={team.length === 0} onClick={save}>
          Assign
        </Button>
      </Actions>
    </Modal>
  );
}

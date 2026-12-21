import { useState, type ReactNode } from 'react';
import { Check, Copy, ExternalLink, Package, Plus, UserCheck, Video } from 'lucide-react';
import type { Content, EditWork, FootageType, ScriptWork, ShootCapture, ShootPlan, Stage } from '@/features/marketing/types';
import type { Client, Member } from '@/shared/types/index';
import { canChangeStatus, folderSuggestion } from '@/features/marketing/lib/content';
import { useAuth } from '@/shared/hooks/auth';
import { api } from '@/shared/api/index';
import { fmtDT } from '@/shared/lib/dates';
import { useToast } from '@/shared/hooks/toast';
import { Badge, Button, Field, FormRow, Input, Pill, Textarea } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';

type Common = { c: Content; s: Stage; members: Member[]; edit: boolean };
const nameOf = (members: Member[], id?: string) =>
  !id ? '—' : id === 'system' ? 'System' : (members.find((m) => m.id === id)?.name ?? '—');

/** Runs an API call, showing the server's message if it refuses. */
function useRun() {
  const toast = useToast();
  return async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      if (ok) toast(ok);
      return true;
    } catch (e) {
      toast((e as Error).message, true);
      return false;
    }
  };
}

const Section = ({ title, hint, children, right }: { title: string; hint?: string; children: ReactNode; right?: ReactNode }) => (
  <div className="mt-4 rounded-xl border border-border p-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 className="text-base font-semibold">{title}</h3>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
      {right}
    </div>
    {children}
  </div>
);

const LinkOut = ({ href }: { href?: string }) =>
  href ? (
    <a className="inline-flex items-center gap-1 break-all text-primary hover:underline" href={href} target="_blank" rel="noreferrer">
      {href}
      <ExternalLink className="size-3 shrink-0" />
    </a>
  ) : (
    <span className="text-muted-foreground">—</span>
  );

/** Stage 1: script document, references, and who approved it. */
function ScriptPanel({ c, s, members, edit: canEdit }: Common) {
  const run = useRun();
  // The script can be changed while it is being written; after review it is sent back to Writing for changes.
  const edit = canEdit && (s.status === 'Not started' || s.status === 'Writing');
  const [f, setF] = useState<ScriptWork>({ text: '', docLink: '', refLinks: '', ...s.script });
  return (
    <Section
      title="Script"
      hint={
        edit || !canEdit
          ? 'Link the script document (Google Doc), then send it for team review.'
          : 'In review. To change the script, the reviewer sends it back to Writing.'
      }
    >
      <FormRow>
        <Field label="Script document link">
          <Input
            disabled={!edit}
            value={f.docLink}
            onChange={(e) => setF({ ...f, docLink: e.target.value })}
            placeholder="https://docs.google.com/…"
          />
        </Field>
        <Field label="Reference links">
          <Input
            disabled={!edit}
            value={f.refLinks}
            onChange={(e) => setF({ ...f, refLinks: e.target.value })}
            placeholder="Reference reels, ideas"
          />
        </Field>
      </FormRow>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          {s.script?.approvedAt ? (
            <>
              Team approved by <b className="text-foreground">{nameOf(members, s.script.approvedBy)}</b> on {fmtDT(s.script.approvedAt)}
            </>
          ) : (
            'Not team approved yet'
          )}
        </span>
        {edit && (
          <Button size="sm" onClick={() => run(() => api.updateStage(c.id, s.key, { script: f }), 'Script saved')}>
            Save script
          </Button>
        )}
      </div>
    </Section>
  );
}

/** One availability check: a title, what it means, and Available / Not available buttons. */
function AvailCard({
  icon,
  title,
  hint,
  on,
  onChange,
  disabled,
  children,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  on: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  const opt = (v: boolean, label: string) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(v)}
      className={cn(
        'flex-1 rounded-md px-2 py-1.5 text-xs font-semibold transition disabled:cursor-default',
        on === v
          ? v
            ? 'bg-success text-white shadow-sm'
            : 'bg-warning text-background shadow-sm'
          : 'text-muted-foreground hover:bg-card hover:text-foreground',
      )}
    >
      {label}
    </button>
  );
  return (
    <div
      className={cn('flex flex-col rounded-xl border p-4 transition', on ? 'border-success/50 bg-success/5' : 'border-border bg-muted/60')}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-lg',
            on ? 'bg-success/15 text-success' : 'bg-card text-muted-foreground',
          )}
        >
          {icon}
        </span>
        <div className="min-w-0">
          <div className="font-semibold">{title}</div>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
      </div>
      <div className="mt-3 flex gap-1 rounded-lg border border-border bg-muted p-1">
        {opt(true, 'Available')}
        {opt(false, 'Not available')}
      </div>
      {children}
    </div>
  );
}

const Sub = ({ n, title, children }: { n: number; title: string; children: ReactNode }) => (
  <div className="mt-5">
    <div className="mb-1 flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
      <span className="grid size-5 place-items-center rounded-full bg-primary/15 text-[11px] text-primary">{n}</span>
      {title}
    </div>
    {children}
  </div>
);

/** Stage 3: when and where, who shoots, and the three availability checks. */
function SchedulePanel({ c, s, members, edit: canEdit, all }: Common & { all: Content[] }) {
  const run = useRun();
  // The plan is filled in while planning. Once confirmed it is locked; "Not ready · reschedule" opens it again.
  const edit = canEdit && (s.status === 'Not started' || s.status === 'Planning');
  const person = members.find((m) => m.id === s.assigneeIds[0]);
  const [f, setF] = useState<ShootPlan>({
    alternateAt: '',
    location: '',
    personName: '',
    personPhone: '',
    personAvailable: false,
    clientAvailable: false,
    equipmentAvailable: false,
    equipmentNote: '',
    estimatedCost: 0,
    coveredIds: [],
    ...s.plan,
  });
  const [shootAt, setShootAt] = useState(s.plannedAt ?? '');
  const others = all.filter((x) => x.clientId === c.clientId && x.id !== c.id && !x.generalPost);
  const missing = [
    !f.personAvailable && 'cameraman',
    !f.clientAvailable && 'client',
    !f.equipmentAvailable && !f.equipmentNote.trim() && 'equipment (or a reason)',
  ].filter(Boolean) as string[];
  const save = () =>
    run(async () => {
      await api.updateStage(c.id, s.key, { plan: f, ...(shootAt && shootAt !== s.plannedAt ? { plannedAt: shootAt } : {}) });
    }, 'Shoot plan saved');
  return (
    <Section
      title="Shoot plan"
      hint={
        edit || !canEdit
          ? 'Plan when and where, who shoots it, and confirm everyone and everything is ready.'
          : 'Confirmed. To change it, use "Not ready · reschedule".'
      }
      right={
        !edit && canEdit ? (
          <Badge tone="success">Confirmed</Badge>
        ) : missing.length === 0 ? (
          <Badge tone="success">Ready to approve</Badge>
        ) : (
          <Badge tone="warning">Waiting on {missing.join(', ')}</Badge>
        )
      }
    >
      <Sub n={1} title="When & where">
        <FormRow>
          <Field label="Shoot date & time">
            <Input type="datetime-local" disabled={!edit} value={shootAt} onChange={(e) => setShootAt(e.target.value)} />
          </Field>
          <Field label="Backup date & time (optional)">
            <Input
              type="datetime-local"
              disabled={!edit}
              value={f.alternateAt}
              onChange={(e) => setF({ ...f, alternateAt: e.target.value })}
            />
          </Field>
          <Field label="Location">
            <Input
              disabled={!edit}
              value={f.location}
              placeholder="e.g. Client outlet, MG Road"
              onChange={(e) => setF({ ...f, location: e.target.value })}
            />
          </Field>
        </FormRow>
      </Sub>

      <Sub n={2} title="Cameraman">
        <FormRow>
          <Field label="Cameraman name">
            <Input
              disabled={!edit}
              value={f.personName}
              placeholder={person?.name ?? 'Name'}
              onChange={(e) => setF({ ...f, personName: e.target.value })}
            />
          </Field>
          <Field label="Cameraman contact number">
            <Input
              disabled={!edit}
              value={f.personPhone}
              type="tel"
              placeholder={person?.phone ?? 'Contact number'}
              onChange={(e) => setF({ ...f, personPhone: e.target.value })}
            />
          </Field>
          <Field label="Estimated cost (₹)">
            <Input
              type="number"
              disabled={!edit}
              value={f.estimatedCost || ''}
              onChange={(e) => setF({ ...f, estimatedCost: Number(e.target.value) })}
            />
          </Field>
        </FormRow>
      </Sub>

      <Sub n={3} title="Availability check">
        <p className="mb-2.5 text-xs text-muted-foreground">
          All three must be confirmed before the shoot plan can be approved. If the equipment isn&apos;t ready, say why.
        </p>
        <div className="grid gap-3 lg:grid-cols-3">
          <AvailCard
            icon={<Video className="size-4" />}
            title="Cameraman"
            hint="Confirmed they're free on the shoot date."
            on={f.personAvailable}
            disabled={!edit}
            onChange={(v) => setF({ ...f, personAvailable: v })}
          />
          <AvailCard
            icon={<UserCheck className="size-4" />}
            title="Client"
            hint="The client or their team will be there."
            on={f.clientAvailable}
            disabled={!edit}
            onChange={(v) => setF({ ...f, clientAvailable: v })}
          />
          <AvailCard
            icon={<Package className="size-4" />}
            title="Equipment"
            hint="Camera, lights, mic and gimbal are ready."
            on={f.equipmentAvailable}
            disabled={!edit}
            onChange={(v) => setF({ ...f, equipmentAvailable: v, equipmentNote: v ? '' : f.equipmentNote })}
          >
            {!f.equipmentAvailable && (
              <div className="mt-3">
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">Why not available?</label>
                <Textarea
                  rows={2}
                  disabled={!edit}
                  value={f.equipmentNote}
                  placeholder="e.g. Gimbal under repair, renting one for the day"
                  className={cn(!f.equipmentNote.trim() && 'border-warning')}
                  onChange={(e) => setF({ ...f, equipmentNote: e.target.value })}
                />
              </div>
            )}
          </AvailCard>
        </div>
      </Sub>

      {others.length > 0 && (
        <Sub n={4} title="Other scripts shot the same day">
          <p className="mb-2 text-xs text-muted-foreground">
            Tick any other content for this client that will be shot in the same session.
          </p>
          <div className="flex flex-wrap gap-2">
            {others.map((o) => {
              const on = f.coveredIds.includes(o.id);
              return (
                <Pill
                  key={o.id}
                  active={on}
                  disabled={!edit}
                  onClick={() => setF({ ...f, coveredIds: on ? f.coveredIds.filter((x) => x !== o.id) : [...f.coveredIds, o.id] })}
                >
                  {o.code} · {o.name}
                </Pill>
              );
            })}
          </div>
        </Sub>
      )}
      {edit && (
        <div className="mt-5 flex justify-end border-t border-border pt-4">
          <Button size="sm" onClick={save}>
            Save shoot plan
          </Button>
        </div>
      )}
    </Section>
  );
}

const FOOTAGE: FootageType[] = ['Camera', 'AI / stock video', 'Voice'];

/** Stage 4: footage on Drive, checked by the Team Lead. */
function CapturePanel({ c, s, members, edit: canEdit, client }: Common & { client?: Client }) {
  const run = useRun();
  const edit = canEdit && (s.status === 'Ready to shoot' || s.status === 'Shooting');
  const [f, setF] = useState<ShootCapture>({ footageTypes: ['Camera'], driveLink: '', folderName: '', files: 0, ...s.capture });
  const suggestion = folderSuggestion(client?.businessName ?? 'Client', s.plannedAt);
  return (
    <Section
      title="Footage & Drive upload"
      hint="Upload to Drive in the standard folders and save the link, then press Footage uploaded. The Team Lead checks it."
    >
      <div className="mt-3 text-xs font-semibold text-muted-foreground">Footage type</div>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {FOOTAGE.map((t) => {
          const on = f.footageTypes.includes(t);
          return (
            <Pill
              key={t}
              active={on}
              disabled={!edit}
              onClick={() => setF({ ...f, footageTypes: on ? f.footageTypes.filter((x) => x !== t) : [...f.footageTypes, t] })}
            >
              {t}
            </Pill>
          );
        })}
      </div>
      <FormRow>
        <Field label="Drive folder link">
          <Input
            disabled={!edit}
            value={f.driveLink}
            onChange={(e) => setF({ ...f, driveLink: e.target.value })}
            placeholder="https://drive.google.com/…"
          />
        </Field>
        <Field label="Number of files">
          <Input type="number" disabled={!edit} value={f.files || ''} onChange={(e) => setF({ ...f, files: Number(e.target.value) })} />
        </Field>
      </FormRow>
      <Field label="Folder name">
        <Input
          disabled={!edit}
          value={f.folderName}
          onChange={(e) => setF({ ...f, folderName: e.target.value })}
          placeholder={suggestion}
        />
      </Field>
      <p className="mt-1.5 text-xs text-muted-foreground">
        Suggested: <code>{suggestion} / Script 1, Script 2… / Script document</code>
        {client?.driveLink && (
          <>
            {' '}
            · Client master folder: <LinkOut href={client.driveLink} />
          </>
        )}
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>
          Uploaded: {s.capture?.uploadedAt ? `${nameOf(members, s.capture.uploadedBy)}, ${fmtDT(s.capture.uploadedAt)}` : '—'} · Checked:{' '}
          {s.capture?.checkedAt ? `${nameOf(members, s.capture.checkedBy)}, ${fmtDT(s.capture.checkedAt)}` : '—'}
        </span>
        {edit && (
          <Button
            size="sm"
            onClick={() =>
              run(
                () => api.updateStage(c.id, s.key, { capture: { ...f, folderName: f.folderName || suggestion } }),
                'Footage details saved',
              )
            }
          >
            Save footage details
          </Button>
        )}
      </div>
    </Section>
  );
}

/** Stage 5: Before/After links, versions, team corrections, client approval and hand-off to the SMM. */
function EditPanel({ c, s, members, edit: canEdit, client }: Common & { client?: Client }) {
  const run = useRun();
  // Drafts are uploaded while editing; reviews send it back here for changes.
  const edit = canEdit && ['Not started', 'Editing', 'Designing'].includes(s.status);
  const toast = useToast();
  const w: EditWork = {
    beforeLink: '',
    afterLink: '',
    scriptLink: '',
    versions: [],
    corrections: [],
    client: 'Pending',
    clientNote: '',
    ...s.work,
  };
  const raw = c.stages.find((x) => x.key === 'shoot')?.capture?.driveLink ?? '';
  const scriptDoc = c.stages.find((x) => x.key === 'script')?.script?.docLink ?? '';
  const [links, setLinks] = useState({ beforeLink: w.beforeLink || raw, afterLink: w.afterLink, scriptLink: w.scriptLink || scriptDoc });
  const [ver, setVer] = useState({ link: '', notes: '' });
  const editor = members.find((m) => m.id === s.assigneeIds[0]);
  const isDesign = s.key === 'design';
  const message = `Hi ${editor?.name ?? '[Editor]'}, please ${isDesign ? 'design' : 'edit'} ${client?.businessName ?? ''} – ${c.code} ${c.name} (${c.format}).
Before (raw footage): ${links.beforeLink || '[Drive link]'}
After (save edited file here): ${links.afterLink || '[Drive link]'}
Script document: ${links.scriptLink || '[link]'}
Due: ${fmtDT(s.plannedAt)}
When finished, update the edited file link in the tracker. Thank you.`;
  // Every review: team changes, client changes and the client's approval, oldest first.
  const reviews = s.history.filter((h) => h.back === 'team' || h.back === 'client' || h.action === 'Client approved');

  return (
    <>
      <Section
        title={isDesign ? 'Design brief & folders' : 'Editing folders'}
        hint="Give the editor two Drive links (Before and After) with the script document."
      >
        <FormRow>
          <Field label="Before folder (raw)">
            <Input disabled={!edit} value={links.beforeLink} onChange={(e) => setLinks({ ...links, beforeLink: e.target.value })} />
          </Field>
          <Field label="After folder (output)">
            <Input disabled={!edit} value={links.afterLink} onChange={(e) => setLinks({ ...links, afterLink: e.target.value })} />
          </Field>
          <Field label="Script document">
            <Input disabled={!edit} value={links.scriptLink} onChange={(e) => setLinks({ ...links, scriptLink: e.target.value })} />
          </Field>
        </FormRow>
        <div className="mt-3 rounded-xl border border-border bg-muted p-3 text-xs whitespace-pre-line">{message}</div>
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              await navigator.clipboard?.writeText(message);
              toast('Message copied');
            }}
          >
            <Copy className="size-4" />
            Copy message for editor
          </Button>
          {edit && (
            <Button size="sm" onClick={() => run(() => api.updateStage(c.id, s.key, { work: links }), 'Links saved')}>
              Save links
            </Button>
          )}
        </div>
      </Section>

      <Section
        title={`Versions (${w.versions.length})`}
        hint="Every upload is kept as a new version. Earlier drafts are never overwritten."
      >
        {w.versions.length > 0 && (
          <ul className="mt-3 grid gap-2">
            {[...w.versions].reverse().map((v) => (
              <li key={v.no} className="rounded-xl border border-border bg-muted px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="primary">v{v.no}</Badge>
                  <LinkOut href={v.link} />
                  <span className="ml-auto text-xs text-muted-foreground">
                    {nameOf(members, v.by)} · {fmtDT(v.at)}
                  </span>
                </div>
                {v.notes && <div className="mt-1 text-xs">{v.notes}</div>}
              </li>
            ))}
          </ul>
        )}
        {edit && (
          <FormRow>
            <Field label="Edited file link">
              <Input
                value={ver.link}
                onChange={(e) => setVer({ ...ver, link: e.target.value })}
                placeholder="https://drive.google.com/file/…"
              />
            </Field>
            <Field label="Notes">
              <Input
                value={ver.notes}
                onChange={(e) => setVer({ ...ver, notes: e.target.value })}
                placeholder="e.g. Corrected colour grade"
              />
            </Field>
            <div className="!flex-none">
              <Button
                onClick={async () => {
                  if (await run(() => api.addEditVersion(c.id, s.key, ver), `Version ${w.versions.length + 1} added`))
                    setVer({ link: '', notes: '' });
                }}
              >
                <Plus className="size-4" />
                Add version
              </Button>
            </div>
          </FormRow>
        )}
      </Section>

      <Section
        title="Reviews"
        hint="Team and client feedback is recorded with the review buttons above. Client approval completes the stage and shares the final file with the Social Media Manager."
      >
        {reviews.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">No reviews yet.</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {reviews.map((h, i) => (
              <li key={i} className="rounded-xl border border-border bg-muted px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  {h.back === 'team' ? (
                    <Badge tone="warning">Team changes</Badge>
                  ) : h.back === 'client' ? (
                    <Badge tone="warning">Client changes</Badge>
                  ) : (
                    <Badge tone="success">Client approved</Badge>
                  )}
                  {h.reason && <span>{h.reason}</span>}
                  <span className="ml-auto text-xs text-muted-foreground">
                    {nameOf(members, h.by)} · {fmtDT(h.at)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
        {w.sharedWithSmmAt && (
          <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-success">
            <Check className="size-4" /> Final file shared with the Social Media Manager on {fmtDT(w.sharedWithSmmAt)}
          </p>
        )}
      </Section>
    </>
  );
}

/** Stage 6 summary; details are edited in the Publishing tab. */
function PostingPanel({ c, onOpenPublishing }: { c: Content; onOpenPublishing: () => void }) {
  const p = c.publish;
  return (
    <Section
      title="Posting details"
      hint="Caption, hashtags, platform and the live link are filled in the Publishing tab. Posted needs the live link."
      right={
        <Button size="sm" variant="secondary" onClick={onOpenPublishing}>
          Open Publishing tab
        </Button>
      }
    >
      <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <div className="text-xs text-muted-foreground">Platforms</div>
          {p.platforms.length ? p.platforms.join(', ') : '—'}
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Live link</div>
          <LinkOut href={p.liveLink} />
        </div>
        <div className="sm:col-span-2">
          <div className="text-xs text-muted-foreground">Caption</div>
          {p.caption || '—'}
        </div>
      </div>
    </Section>
  );
}

export function StageWork(all: Common & { all: Content[]; client?: Client; onOpenPublishing: () => void }) {
  const { user, role } = useAuth();
  // Submitted work is locked for the worker until it is sent back (the content manager, Team Lead and Admin can still edit).
  const locked = all.s.task?.state === 'submitted' && !canChangeStatus(all.c, user?.id ?? '', role?.level ?? 'team');
  const props = { ...all, edit: all.edit && !locked };
  const { s } = props;
  // Remount per stage so each form starts from that stage's saved values.
  if (s.key === 'script') return <ScriptPanel key={s.key} {...props} />;
  if (s.key === 'shoot')
    return (
      <>
        <SchedulePanel key={s.key + 'plan'} {...props} />
        {['Ready to shoot', 'Shooting', 'Files uploaded', 'Completed'].includes(s.status) && <CapturePanel key={s.key} {...props} />}
      </>
    );
  if (s.key === 'edit' || s.key === 'design') return <EditPanel key={s.key} {...props} />;
  return <PostingPanel c={props.c} onOpenPublishing={props.onOpenPublishing} />;
}

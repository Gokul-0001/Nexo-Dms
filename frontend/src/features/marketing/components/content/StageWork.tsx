import { useState, type ReactNode } from 'react';
import { Check, Copy, ExternalLink, Plus } from 'lucide-react';
import type {
  ClientResponse,
  Content,
  EditWork,
  FootageType,
  ScriptWork,
  ShootCapture,
  ShootPlan,
  Stage,
} from '@/features/marketing/types';
import type { Client, Member } from '@/shared/types/index';
import { folderSuggestion } from '@/features/marketing/lib/content';
import { api } from '@/shared/api/index';
import { fmtDT } from '@/shared/lib/dates';
import { useToast } from '@/shared/hooks/toast';
import { Badge, Button, Field, FormRow, Input, Pill, Tag } from '@/shared/ui';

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

const Check2 = ({ on, label, onChange, disabled }: { on: boolean; label: string; onChange: (v: boolean) => void; disabled?: boolean }) => (
  <label className="flex items-center gap-2 rounded-xl border border-border bg-muted px-3 py-2.5 font-semibold">
    <Input type="checkbox" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
);

/** Stage 1: script document, references, and who approved it. */
function ScriptPanel({ c, s, members, edit }: Common) {
  const run = useRun();
  const [f, setF] = useState<ScriptWork>({ text: '', docLink: '', refLinks: '', ...s.script });
  return (
    <Section title="Script" hint="Link the script document (Google Doc). Only the Team Lead or Admin can approve it.">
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
              Approved by <b className="text-foreground">{nameOf(members, s.script.approvedBy)}</b> on {fmtDT(s.script.approvedAt)}
            </>
          ) : (
            'Not approved yet'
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

/** Stage 3: shoot date, availability checks and what is needed. */
function SchedulePanel({ c, s, members, edit, all }: Common & { all: Content[] }) {
  const run = useRun();
  const shoot = c.stages.find((x) => x.key === 'shoot');
  const person = members.find((m) => m.id === s.assigneeIds[0]);
  const [f, setF] = useState<ShootPlan>({
    alternateAt: '',
    location: '',
    personName: '',
    personPhone: '',
    personAvailable: false,
    clientAvailable: false,
    uniformNeeded: false,
    cameraNeeded: true,
    estimatedCost: 0,
    coveredIds: [],
    ...s.plan,
  });
  const [shootAt, setShootAt] = useState(shoot?.plannedAt ?? '');
  const others = all.filter((x) => x.clientId === c.clientId && x.id !== c.id && !x.generalPost);
  const save = () =>
    run(async () => {
      await api.updateStage(c.id, s.key, { plan: f });
      if (shoot && shootAt && shootAt !== shoot.plannedAt) await api.updateStage(c.id, 'shoot', { plannedAt: shootAt });
    }, 'Shoot plan saved');
  return (
    <Section
      title="Shoot plan"
      hint="Propose the date, check availability with the cameraman and the client, and tick both. Approved needs both ticks."
    >
      <FormRow>
        <Field label="Shoot date & time">
          <Input type="datetime-local" disabled={!edit} value={shootAt} onChange={(e) => setShootAt(e.target.value)} />
        </Field>
        <Field label="Alternate date & time">
          <Input
            type="datetime-local"
            disabled={!edit}
            value={f.alternateAt}
            onChange={(e) => setF({ ...f, alternateAt: e.target.value })}
          />
        </Field>
        <Field label="Location">
          <Input disabled={!edit} value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} />
        </Field>
      </FormRow>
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
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <Check2 disabled={!edit} on={f.personAvailable} label="Cameraman available" onChange={(v) => setF({ ...f, personAvailable: v })} />
        <Check2 disabled={!edit} on={f.clientAvailable} label="Client available" onChange={(v) => setF({ ...f, clientAvailable: v })} />
        <Check2 disabled={!edit} on={f.uniformNeeded} label="Uniform needed" onChange={(v) => setF({ ...f, uniformNeeded: v })} />
        <Check2 disabled={!edit} on={f.cameraNeeded} label="Camera needed" onChange={(v) => setF({ ...f, cameraNeeded: v })} />
      </div>
      {others.length > 0 && (
        <>
          <div className="mt-4 text-xs font-semibold text-muted-foreground">Other scripts shot on the same day</div>
          <div className="mt-1.5 flex flex-wrap gap-2">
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
        </>
      )}
      {edit && (
        <div className="mt-3 flex justify-end">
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
function CapturePanel({ c, s, members, edit, client }: Common & { client?: Client }) {
  const run = useRun();
  const [f, setF] = useState<ShootCapture>({ footageTypes: ['Camera'], driveLink: '', folderName: '', files: 0, ...s.capture });
  const suggestion = folderSuggestion(client?.businessName ?? 'Client', s.plannedAt);
  return (
    <Section
      title="Footage & Drive upload"
      hint="Upload to Drive in the standard folders, save the link, then set Uploaded. The Team Lead checks and sets Checked."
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

const RESPONSES: ClientResponse[] = ['Changes requested', 'No changes', 'Approved'];

/** Stage 5: Before/After links, versions, team corrections, client approval and hand-off to the SMM. */
function EditPanel({ c, s, members, edit, client }: Common & { client?: Client }) {
  const run = useRun();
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
  const [corr, setCorr] = useState('');
  const [resp, setResp] = useState('');
  const editor = members.find((m) => m.id === s.assigneeIds[0]);
  const isDesign = s.key === 'design';
  const message = `Hi ${editor?.name ?? '[Editor]'}, please ${isDesign ? 'design' : 'edit'} ${client?.businessName ?? ''} – ${c.code} ${c.name} (${c.format}).
Before (raw footage): ${links.beforeLink || '[Drive link]'}
After (save edited file here): ${links.afterLink || '[Drive link]'}
Script document: ${links.scriptLink || '[link]'}
Due: ${fmtDT(s.plannedAt)}
When finished, update the edited file link in the tracker. Thank you.`;
  const approved = w.client === 'Approved' || w.client === 'No changes';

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
        title={`Team correction (${w.corrections.length} rounds)`}
        hint="If changes are needed, log them here. Repeat until the team is happy."
      >
        {w.corrections.length > 0 && (
          <ul className="mt-3 grid gap-2">
            {w.corrections.map((r) => (
              <li key={r.round} className="rounded-xl border border-border bg-muted px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="warning">Round {r.round}</Badge>
                  <span>{r.notes}</span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {nameOf(members, r.by)} · {fmtDT(r.at)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
        {edit && (
          <FormRow>
            <Field label="What needs to change">
              <Input value={corr} onChange={(e) => setCorr(e.target.value)} placeholder="e.g. Shorter intro, add logo at the end" />
            </Field>
            <div className="!flex-none">
              <Button
                variant="secondary"
                onClick={async () => {
                  if (await run(() => api.addCorrection(c.id, s.key, corr), 'Correction logged')) setCorr('');
                }}
              >
                Log correction
              </Button>
            </div>
          </FormRow>
        )}
      </Section>

      <Section
        title="Client approval & hand-off"
        hint="Send the corrected file to the client, record their answer, then share the final file with the Social Media Manager."
        right={<Tag s={w.client} />}
      >
        {w.clientAt && (
          <p className="mt-2 text-xs text-muted-foreground">
            Recorded {fmtDT(w.clientAt)}
            {w.clientNote && <span className="text-foreground"> · {w.clientNote}</span>}
          </p>
        )}
        {edit && (
          <>
            <Field label="Client's note (required for Changes requested)">
              <Input value={resp} onChange={(e) => setResp(e.target.value)} />
            </Field>
            <div className="mt-3 flex flex-wrap gap-2">
              {RESPONSES.map((r) => (
                <Button
                  key={r}
                  size="sm"
                  variant={r === 'Changes requested' ? 'secondary' : 'primary'}
                  onClick={async () => {
                    if (await run(() => api.setClientResponse(c.id, s.key, r, resp), `Client: ${r}`)) setResp('');
                  }}
                >
                  {r}
                </Button>
              ))}
            </div>
          </>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          {w.sharedWithSmmAt ? (
            <span className="flex items-center gap-1.5 font-semibold text-success">
              <Check className="size-4" /> Shared with the Social Media Manager on {fmtDT(w.sharedWithSmmAt)}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">
              Not shared with the Social Media Manager yet. Posting stays locked until it is.
            </span>
          )}
          {edit && !w.sharedWithSmmAt && (
            <Button size="sm" disabled={!approved} onClick={() => run(() => api.shareWithSmm(c.id, s.key), 'Shared with SMM')}>
              Share final file with SMM
            </Button>
          )}
        </div>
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

export function StageWork(props: Common & { all: Content[]; client?: Client; onOpenPublishing: () => void }) {
  const { s } = props;
  // Remount per stage so each form starts from that stage's saved values.
  if (s.key === 'script') return <ScriptPanel key={s.key} {...props} />;
  if (s.key === 'schedule') return <SchedulePanel key={s.key} {...props} />;
  if (s.key === 'shoot') return <CapturePanel key={s.key} {...props} />;
  if (s.key === 'edit' || s.key === 'design') return <EditPanel key={s.key} {...props} />;
  return <PostingPanel c={props.c} onOpenPublishing={props.onOpenPublishing} />;
}

import { Ads, Content, EditWork, PaymentKind, ShootPlan, Stage, StageEvent, StageKey } from '@/features/marketing/types';
import { Api, NewContent } from '@/shared/api/contract';
import { DB, buildSeed, defaultSettings } from '@/shared/api/mock/seed';
import { emit } from '@/shared/api/events';
import { addDays, stamp, toISO } from '@/shared/lib/dates';
import { uid } from '@/shared/lib/format';
import type { Invoice, RoleLevel } from '@/shared/types/index';
import {
  DONE,
  NOT_STARTED,
  SYSTEM_FIELDS,
  actionBlocker,
  advanceReceived,
  contentTeamIds,
  findAction,
  lockReason,
  syncStages,
} from '@/features/marketing/lib/content';
import { ADS_NEXT } from '@/features/marketing/constants';
import { upgradeContent } from './migrate';
import { adsBalance, serviceFee } from '@/features/marketing/lib/payments';
import { money } from '@/shared/lib/format';

const KEY = 'nexo-dms-db-v5';
let db: DB = load();

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return upgrade(JSON.parse(raw) as DB);
  } catch {
    /* ignore */
  }
  const s = buildSeed();
  localStorage.setItem(KEY, JSON.stringify(s));
  return s;
}

type OldInstallment = { amount: number; dueDate: string; status: string; receivedAt?: string; receivedBy?: string; method?: string };

/** Bring data saved by an older version up to the current shape, so an old browser copy never crashes a page. */
function upgrade(d: DB): DB {
  for (const p of d.plans) {
    const old = p as typeof p & { advance?: OldInstallment; balance?: OldInstallment };
    if (!Array.isArray(p.payments)) {
      p.payments = (['advance', 'balance'] as const)
        .filter((k) => old[k]?.status === 'Received')
        .map((k) => ({
          id: uid('pay'),
          kind: k,
          amount: old[k]!.amount,
          at: old[k]!.receivedAt ?? p.startDate,
          by: old[k]!.receivedBy ?? 'system',
          method: old[k]!.method ?? 'UPI',
          reference: '',
          proof: '',
          proofName: '',
          note: 'Recorded before screenshots were required',
        }));
    }
    if (!p.balanceDueDate) p.balanceDueDate = old.balance?.dueDate || (p.startDate ? addDays(p.startDate, 15) : '');
    delete old.advance;
    delete old.balance;
  }
  d.contents = d.contents.map(upgradeContent);
  return d;
}

const persist = () => {
  localStorage.setItem(KEY, JSON.stringify(db));
  emit();
};

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

const log = (action: string, entity: string, detail: string, entityId?: string) => {
  db.activity.unshift({ id: uid('act'), at: stamp(), userId: db.sessionUserId ?? 'system', action, entity, entityId, detail });
  db.activity = db.activity.slice(0, 500);
};

const nextInvoiceNo = () =>
  `INV-${String(Math.max(0, ...db.invoices.map((x) => Number(x.number.replace(/\D/g, '')) || 0)) + 1).padStart(3, '0')}`;

const PAY_LABEL: Record<PaymentKind, string> = { advance: 'Advance', balance: 'Remaining fee', ads: 'Ads budget' };

/**
 * Every plan has exactly one plan invoice. Older data: the first invoice made for a plan becomes its plan invoice,
 * any others stay as extra invoices. Returns true when something changed.
 */
function syncPlanInvoices(): boolean {
  let changed = false;
  for (const inv of db.invoices)
    if (!inv.kind) {
      const first = inv.planId && !db.invoices.some((x) => x !== inv && x.planId === inv.planId && x.kind === 'plan');
      inv.kind = first ? 'plan' : 'extra';
      if (first) inv.payments = []; // plan invoice payments live on the plan
      changed = true;
    }
  const before = db.invoices.length;
  db.invoices = db.invoices.filter((x) => x.kind !== 'plan' || db.plans.some((p) => p.id === x.planId));
  if (db.invoices.length !== before) changed = true;
  for (const p of db.plans)
    if (!db.invoices.some((x) => x.kind === 'plan' && x.planId === p.id)) {
      db.invoices.push({
        id: uid('i'),
        number: nextInvoiceNo(),
        kind: 'plan',
        clientId: p.clientId,
        planId: p.id,
        amount: 0,
        issueDate: p.startDate || toISO(new Date()).slice(0, 10),
        dueDate: '',
        payments: [],
        note: '',
      });
      changed = true;
    }
  return changed;
}

/** A plan invoice filled in from its plan: service fee and ads budget lines, the plan's payments, its due date. */
function withPlan(inv: Invoice): Invoice {
  if (inv.kind !== 'plan')
    return { ...inv, lines: inv.lines?.length ? inv.lines : [{ label: inv.note || 'Services', amount: inv.amount }] };
  const p = db.plans.find((x) => x.id === inv.planId);
  if (!p) return inv;
  const adsLine = Math.max(
    p.adsAmount || 0,
    (p.payments ?? []).filter((x) => x.kind === 'ads').reduce((s2, x) => s2 + x.amount, 0),
  );
  const lines = [
    { label: `Service fee · ${p.type} plan (${p.startDate} to ${p.endDate})`, amount: p.totalCost || 0 },
    // Ads money can be topped up beyond the planned budget, so the line is whichever is larger.
    ...(adsLine > 0
      ? [{ label: adsLine > (p.adsAmount || 0) ? 'Meta Ads budget (with top-ups)' : 'Meta Ads budget', amount: adsLine }]
      : []),
  ];
  return {
    ...inv,
    clientId: p.clientId,
    lines,
    amount: lines.reduce((s2, l) => s2 + l.amount, 0),
    issueDate: p.startDate || inv.issueDate,
    dueDate: p.balanceDueDate || p.endDate,
    payments: (p.payments ?? []).map((x) => ({
      id: x.id,
      date: x.at.slice(0, 10),
      amount: x.amount,
      method: x.method,
      note: x.note,
      reference: x.reference,
      proof: x.proof,
      proofName: x.proofName,
      by: x.by,
      label: PAY_LABEL[x.kind],
    })),
  };
}

/** Turning Meta Ads on moves it from Not started to Set up; turning it off before it runs puts it back. */
const adsReady = (ads: Ads): Ads =>
  ads.enabled && ads.status === 'Not started'
    ? { ...ads, status: 'Set up' }
    : !ads.enabled && ads.status === 'Set up'
      ? { ...ads, status: 'Not started' }
      : ads;

const content = (id: string) => {
  const c = db.contents.find((x) => x.id === id);
  if (!c) throw new Error('Content not found');
  return c;
};

const clientName = (id: string) => db.clients.find((c) => c.id === id)?.businessName ?? id;

const me = () => db.sessionUserId ?? 'system';
const now = () => stamp();

/** Access level of the signed-in member. */
const level = (): RoleLevel => {
  const m = db.members.find((x) => x.id === db.sessionUserId);
  return db.roles.find((r) => r.id === m?.roleId)?.level ?? 'team';
};
const canPay = () => {
  const m = db.members.find((x) => x.id === db.sessionUserId);
  const r = db.roles.find((x) => x.id === m?.roleId);
  return r?.level === 'admin' || !!r?.permissions.billing?.edit;
};

const stageOf = (c: Content, key: StageKey) => {
  const s = c.stages.find((x) => x.key === key);
  if (!s) throw new Error('Stage not found');
  return s;
};

const strip = <T extends object>(o: T | undefined, keys: readonly string[]) => {
  if (!o) return o;
  const out = { ...o } as Record<string, unknown>;
  keys.forEach((k) => delete out[k]);
  return out as Partial<T>;
};

const workOf = (s: Stage): EditWork =>
  (s.work ??= { beforeLink: '', afterLink: '', scriptLink: '', versions: [], corrections: [], client: 'Pending', clientNote: '' });

const note = (s: Stage, reason: string, type: StageEvent['type'] = 'Note') =>
  s.history.push({ at: now(), type, from: s.plannedAt, reason, by: me() });

/** The ads amount of a content's current run can't be more than the plan's ads money left. */
function checkAdsMoney(c: Content, next: Ads) {
  if (!next.enabled) return;
  const raising = !c.ads.enabled || (next.amount || 0) > (c.ads.amount || 0);
  if (!raising) return;
  const plan = db.plans.find((p) => p.id === c.planId);
  const b = adsBalance(plan, db.contents, c.id);
  if ((next.amount || 0) > b.left)
    throw new Error(
      b.paid <= 0
        ? 'No ads money has been received for this plan yet. Record the ads payment first.'
        : `Only ${money(Math.max(0, b.left))} of ads money is left for this plan (paid ${money(b.paid)}, already given ${money(b.used)}).`,
    );
}

const EMPTY_PLAN: ShootPlan = {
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
};

export const mockApi: Api = {
  async login(email, password) {
    const m = db.members.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.active);
    if (!m || password !== 'demo123') throw new Error('Invalid email or password');
    db.sessionUserId = m.id;
    log('Logged in', 'Auth', m.name);
    persist();
    return clone(m);
  },
  async logout() {
    db.sessionUserId = null;
    persist();
  },
  async currentUser() {
    const m = db.members.find((x) => x.id === db.sessionUserId);
    return m ? clone(m) : null;
  },

  async listClients() {
    return clone(db.clients);
  },
  async saveClient(c) {
    let rec = c.id ? db.clients.find((x) => x.id === c.id) : undefined;
    if (rec) {
      Object.assign(rec, c);
      log('Updated client', 'Client', c.businessName, rec.id);
    } else {
      rec = {
        shortCode: '',
        teamContactName: '',
        teamContactPhone: '',
        active: false,
        contactName: '',
        phone: '',
        email: '',
        address: '',
        gst: '',
        notes: '',
        services: ['marketing'],
        createdAt: toISO(new Date()),
        ...c,
        statusHistory: [{ active: c.active ?? false, at: toISO(new Date()), reason: 'Client added', by: db.sessionUserId ?? 'system' }],
        id: uid('c'),
        code: `CL-${String(Math.max(0, ...db.clients.map((x) => Number(x.code?.slice(3)) || 0)) + 1).padStart(4, '0')}`,
      } as any;
      db.clients.push(rec!);
      log('Added client', 'Client', c.businessName, rec!.id);
    }
    persist();
    return clone(rec!);
  },
  async setClientStatus(id, active, at, reason) {
    const rec = db.clients.find((x) => x.id === id);
    if (!rec) throw new Error('Client not found');
    rec.active = active;
    rec.statusHistory = [{ active, at, reason, by: db.sessionUserId ?? 'system' }, ...(rec.statusHistory ?? [])];
    log(active ? 'Marked client Active' : 'Marked client Inactive', 'Client', rec.businessName, id);
    persist();
    return clone(rec);
  },
  async deleteClient(id) {
    log('Deleted client', 'Client', clientName(id), id);
    db.clients = db.clients.filter((c) => c.id !== id);
    const pids = db.plans.filter((p) => p.clientId === id).map((p) => p.id);
    db.plans = db.plans.filter((p) => p.clientId !== id);
    db.contents = db.contents.filter((c) => !pids.includes(c.planId));
    persist();
  },

  async listPlans() {
    return clone(db.plans);
  },
  async savePlan(p) {
    let rec = p.id ? db.plans.find((x) => x.id === p.id) : undefined;
    if (rec) {
      // Payments are only changed through addPayment / removePayment.
      const safe = { ...p };
      delete safe.payments;
      Object.assign(rec, safe);
      log('Updated plan', 'Plan', `${rec.type} plan · ${clientName(rec.clientId)}`, rec.id);
    } else {
      rec = {
        type: 'Custom',
        note: '',
        posts: 0,
        reels: 0,
        stories: 0,
        adVideos: 0,
        totalCost: 0,
        adsAmount: 0,
        postingDays: [],
        startDate: '',
        endDate: '',
        status: 'Active',
        createdAt: toISO(new Date()),
        balanceDueDate: p.startDate ? addDays(p.startDate, 15) : '',
        ...p,
        payments: [],
        id: uid('p'),
      } as any;
      db.plans.push(rec!);
      // The client becomes Active when the advance is recorded (see recordPlanPayment), not when the plan is created.
      log('Created plan', 'Plan', `${rec!.type} plan · ${clientName(rec!.clientId)}`, rec!.id);
    }
    persist();
    return clone(rec!);
  },
  async setPlanStatus(id, status) {
    const p = db.plans.find((x) => x.id === id);
    if (!p) return;
    p.status = status;
    log(`Plan ${status.toLowerCase()}`, 'Plan', `${p.type} plan · ${clientName(p.clientId)}`, id);
    persist();
  },
  async recordPlanPayment(planId, x) {
    const p = db.plans.find((y) => y.id === planId);
    if (!p) throw new Error('Plan not found');
    if (!canPay()) throw new Error('Only Admin or Finance can record payments');
    const amount = Math.round(Number(x.amount) || 0);
    if (amount <= 0) throw new Error('Enter the amount received');
    if (!x.proof?.startsWith('data:image')) throw new Error('Upload the payment screenshot');
    const fee = serviceFee(p);
    if (x.kind === 'advance') {
      if (p.payments.some((y) => y.kind === 'advance'))
        throw new Error('The advance is already recorded. Add more as a remaining payment.');
      if (amount > fee.fee) throw new Error(`The advance can't be more than the service fee (${money(fee.fee)})`);
    }
    if (x.kind === 'balance') {
      if (!p.payments.some((y) => y.kind === 'advance')) throw new Error('Record the advance first');
      if (fee.due <= 0) throw new Error('The service fee is already fully paid');
      if (amount > fee.due) throw new Error(`Only ${money(fee.due)} of the service fee is left to pay`);
    }
    p.payments.push({
      id: uid('pay'),
      kind: x.kind,
      amount,
      method: x.method?.trim() || 'UPI',
      reference: x.reference?.trim() ?? '',
      proof: x.proof,
      proofName: x.proofName ?? 'screenshot',
      note: x.note?.trim() ?? '',
      at: now(),
      by: me(),
    });
    const label = { advance: 'Advance', balance: 'Remaining fee', ads: 'Ads money' }[x.kind];
    log(`${label} payment received`, 'Plan', `${clientName(p.clientId)} · ${money(amount)}`, p.id);
    const owner = db.clients.find((c) => c.id === p.clientId);
    if (x.kind === 'advance' && owner && !owner.active) {
      owner.active = true;
      owner.statusHistory = [{ active: true, at: now(), reason: 'Advance payment received', by: 'system' }, ...(owner.statusHistory ?? [])];
    }
    persist();
    return clone(p);
  },
  async removePlanPayment(planId, paymentId, reason) {
    const p = db.plans.find((y) => y.id === planId);
    if (!p) throw new Error('Plan not found');
    if (level() !== 'admin') throw new Error('Only Admin can remove a payment');
    if (!reason?.trim()) throw new Error('Give a reason for removing this payment');
    const x = p.payments.find((y) => y.id === paymentId);
    if (!x) throw new Error('Payment not found');
    if (x.kind === 'advance' && p.payments.some((y) => y.kind === 'balance')) throw new Error('Remove the remaining fee payments first');
    if (x.kind === 'ads') {
      const after = adsBalance({ ...p, payments: p.payments.filter((y) => y.id !== paymentId) }, db.contents);
      if (after.left < 0) throw new Error('This ads money is already given to campaigns. Lower those ads amounts first.');
    }
    p.payments = p.payments.filter((y) => y.id !== paymentId);
    log('Removed payment', 'Plan', `${clientName(p.clientId)} · ${money(x.amount)} · ${reason.trim()}`, p.id);
    persist();
    return clone(p);
  },
  async setBalanceDueDate(planId, date) {
    const p = db.plans.find((y) => y.id === planId);
    if (!p) throw new Error('Plan not found');
    if (!canPay()) throw new Error('Only Admin or Finance can change the due date');
    p.balanceDueDate = date;
    log('Changed remaining fee due date', 'Plan', `${clientName(p.clientId)} · ${date}`, p.id);
    persist();
    return clone(p);
  },
  async deletePlan(id) {
    const p = db.plans.find((x) => x.id === id);
    if (p) log('Deleted plan', 'Plan', `${p.type} plan · ${clientName(p.clientId)}`, id);
    db.plans = db.plans.filter((x) => x.id !== id);
    db.contents = db.contents.filter((c) => c.planId !== id);
    persist();
  },

  async listContent(f) {
    // Team roles only see the content they work on; Admin and Team Lead see everything.
    const mine = level() === 'team' ? (c: Content) => contentTeamIds(c).includes(db.sessionUserId ?? '') : () => true;
    return clone(
      db.contents.filter((c) => mine(c) && (!f?.clientId || c.clientId === f.clientId) && (!f?.planId || c.planId === f.planId)),
    );
  },
  async saveContent(c: NewContent) {
    if (c.ads) c = { ...c, ads: adsReady(c.ads) };
    let rec = c.id ? db.contents.find((x) => x.id === c.id) : undefined;
    if (rec) {
      const { stages: _s, ...rest } = c;
      void _s;
      if (rest.ads) checkAdsMoney(rec, rest.ads);
      Object.assign(rec, rest);
      rec.stages = syncStages(rec.stages, rec.format, rec.generalPost, rec.publish.scheduledAt, rec.managerId);
      log('Updated content', 'Content', rec.name, rec.id);
    } else {
      const plan = db.plans.find((p) => p.id === c.planId);
      if (!advanceReceived(plan) && level() !== 'admin') throw new Error('The calendar opens once the advance payment is received');
      if (c.ads?.enabled) checkAdsMoney({ ...(c as Content), id: '', ads: { ...c.ads, enabled: false } }, c.ads);
      const n = Math.max(0, ...db.contents.map((x) => Number(x.code?.slice(3)) || 0)) + 1;
      rec = { ...c, code: `CT-${String(n).padStart(4, '0')}`, id: uid('k'), createdAt: toISO(new Date()) } as Content;
      db.contents.push(rec);
      log('Added content', 'Content', `${rec.name} · ${clientName(rec.clientId)}`, rec.id);
    }
    persist();
    return clone(rec);
  },
  async deleteContent(id) {
    const c = db.contents.find((x) => x.id === id);
    if (c) log('Deleted content', 'Content', c.name, id);
    db.contents = db.contents.filter((x) => x.id !== id);
    persist();
  },
  async updateStage(contentId, key, patch, event) {
    const c = content(contentId);
    const s = stageOf(c, key);
    if (patch.status && patch.status !== s.status) throw new Error('Use the stage buttons to change the step');

    // Stage work fields are merged; anything the system sets itself is ignored.
    if (patch.script) s.script = { text: '', docLink: '', refLinks: '', ...s.script, ...strip(patch.script, SYSTEM_FIELDS.script) };
    if (patch.plan) s.plan = { ...EMPTY_PLAN, ...s.plan, ...patch.plan };
    if (patch.capture)
      s.capture = {
        footageTypes: [],
        driveLink: '',
        folderName: '',
        files: 0,
        ...s.capture,
        ...strip(patch.capture, SYSTEM_FIELDS.capture),
      };
    if (patch.work) Object.assign(workOf(s), strip(patch.work, SYSTEM_FIELDS.work));
    if (event) s.history.push({ at: now(), type: event.type, from: s.plannedAt, to: event.to, reason: event.reason, by: me() });

    if (patch.plannedAt) s.plannedAt = patch.plannedAt;
    if (patch.assigneeIds) s.assigneeIds = patch.assigneeIds;
    if (patch.notes != null) s.notes = patch.notes;
    if (patch.delayReason != null) s.delayReason = patch.delayReason;
    log(event ? `${event.type} ${s.name.toLowerCase()}` : `Updated ${s.name.toLowerCase()}`, 'Content', c.name, c.id);
    persist();
    return clone(c);
  },
  async stageAction(contentId, key, actionId, input) {
    const c = content(contentId);
    const s = stageOf(c, key);
    const a = findAction(key, actionId);
    if (!a) throw new Error('Unknown step');
    // Someone else may have moved the stage in the meantime: only the current step's buttons work.
    if (a.from !== s.status) throw new Error(`${s.name} is now at "${s.status}". Refresh and try again.`);
    const reason = input?.reason?.trim() ?? '';
    const lock =
      a.from === NOT_STARTED
        ? lockReason(
            c,
            s,
            db.plans.find((p) => p.id === c.planId),
          )
        : null;
    const override = !!lock && level() === 'admin' && !!input?.override;
    if (lock && !override) throw new Error(lock);
    if (override && !reason) throw new Error('Add a reason for starting a locked stage');
    if (a.id === 'reopen' && level() !== 'admin') throw new Error('Only Admin can reopen a finished stage');
    const blocker = actionBlocker(c, s, a, level(), me());
    if (blocker) throw new Error(blocker);
    if (a.back && !reason) throw new Error('Write the reason');

    const at = now();
    s.history.push({
      at,
      type: 'Status',
      from: s.plannedAt,
      reason,
      fromStatus: s.status,
      toStatus: a.to,
      by: me(),
      override: override || undefined,
      back: a.back,
      action: a.label,
    });
    s.status = a.to;
    // Times and names below are always set here, never typed in.
    if (a.to === DONE) {
      s.actualAt = at;
      s.delayReason = undefined;
    } else s.actualAt = undefined;

    if (key === 'script' && s.script) {
      if (a.id === 'teamOk') Object.assign(s.script, { approvedAt: at, approvedBy: me() });
      if (a.back) Object.assign(s.script, { approvedAt: undefined, approvedBy: undefined });
    }
    if (key === 'shoot') {
      const cap = (s.capture ??= { footageTypes: ['Camera'], driveLink: '', folderName: '', files: 0 });
      if (a.id === 'upload') Object.assign(cap, { uploadedAt: at, uploadedBy: me() });
      if (a.id === 'check') Object.assign(cap, { checkedAt: at, checkedBy: me() });
      if (a.id === 'fix') Object.assign(cap, { checkedAt: undefined, checkedBy: undefined });
    }
    if (key === 'edit' || key === 'design') {
      const w = workOf(s);
      if (a.id === 'teamBack') w.corrections.push({ round: w.corrections.length + 1, notes: reason, by: me(), at });
      if (a.id === 'teamOk') Object.assign(w, { client: 'Pending', clientNote: '', clientAt: undefined });
      if (a.id === 'clientBack')
        Object.assign(w, { client: 'Changes requested', clientNote: reason, clientAt: at, sharedWithSmmAt: undefined });
      // Client approval completes the stage and hands the final file to the Social Media Manager.
      if (a.id === 'clientOk') Object.assign(w, { client: 'Approved', clientNote: reason, clientAt: at, sharedWithSmmAt: at });
      if (a.id === 'reopen') w.sharedWithSmmAt = undefined;
    }
    if (key === 'publish') {
      c.publish.status = a.to === DONE ? 'Posted' : a.to === 'Scheduled' ? 'Scheduled' : 'Not prepared';
      c.publish.postedAt = a.to === DONE ? at : undefined;
    }
    log(`${s.name}: ${a.label}${reason ? ` · ${reason}` : ''}`, 'Content', c.name, c.id);
    persist();
    return clone(c);
  },
  async addEditVersion(contentId, key, v) {
    const c = content(contentId);
    const s = stageOf(c, key);
    if (!v.link.trim()) throw new Error('Paste the edited file link');
    const w = workOf(s);
    const no = w.versions.length + 1;
    w.versions.push({ no, link: v.link.trim(), notes: v.notes, by: me(), at: now() });
    note(s, `Version ${no} uploaded${v.notes ? `: ${v.notes}` : ''}`);
    log(`${s.name}: version ${no} uploaded`, 'Content', c.name, c.id);
    persist();
    return clone(c);
  },
  async updatePublish(contentId, patch, change) {
    const c = content(contentId);
    if (change) c.publish.changes.push({ at: now(), from: c.publish.scheduledAt, to: change.to, reason: change.reason });
    // Status and posted time change only through the Posting stage.
    Object.assign(c.publish, strip(patch, ['status', 'postedAt', 'changes']));
    if (change) {
      const ps = c.stages.find((x) => x.key === 'publish');
      if (ps) {
        ps.history.push({ at: now(), type: 'Rescheduled', from: ps.plannedAt, to: change.to, reason: change.reason, by: me() });
        ps.plannedAt = change.to;
      }
    }
    log(change ? 'Rescheduled publish' : 'Updated publishing details', 'Content', c.name, c.id);
    persist();
    return clone(c);
  },
  async saveAds(contentId, input) {
    const c = content(contentId);
    const ads = adsReady(input);
    checkAdsMoney(c, ads);
    // Steps go in order: Not started → Set up → Running ⇄ Paused → Completed.
    if (ads.enabled && ads.status !== c.ads.status && !ADS_NEXT[c.ads.status]?.includes(ads.status))
      throw new Error(`Meta Ads can't go from "${c.ads.status}" to "${ads.status}"`);
    if (ads.enabled && ads.status === 'Completed') {
      const r = ads.results;
      if (!r || r.leadsCount == null || !(r.spend > 0)) throw new Error('To complete the ads, enter the leads count and the amount spent');
    }
    const r = ads.results;
    if (r && (r.convertedCount ?? 0) > (r.leadsCount ?? 0)) throw new Error('Converted leads can’t be more than the total leads');
    if (r && (r.convertedCount ?? 0) < 0) throw new Error('Converted leads can’t be negative');
    const history = [...(c.ads.history ?? [])];
    if (ads.status !== c.ads.status)
      history.push({ at: now(), type: 'Status', from: ads.startAt, reason: '', fromStatus: c.ads.status, toStatus: ads.status, by: me() });
    c.ads = { ...ads, history };
    log(`Ads: ${ads.enabled ? ads.status : 'off'}`, 'Content', c.name, c.id);
    persist();
    return clone(c);
  },
  async rerunAds(contentId, run) {
    const c = content(contentId);
    if (!c.ads.enabled || c.ads.status !== 'Completed') throw new Error('An ad can be run again once it is completed');
    if (!run.reason?.trim()) throw new Error('Note what the client asked for');
    if (!run.startAt || !run.endAt || run.endAt <= run.startAt) throw new Error('Set the new start and end');
    const runs = [
      ...(c.ads.runs ?? []),
      {
        no: (c.ads.runs?.length ?? 0) + 1,
        amount: c.ads.amount,
        startAt: c.ads.startAt,
        endAt: c.ads.endAt,
        results: c.ads.results,
        closedAt: now(),
        closedBy: me(),
      },
    ];
    // The finished run now counts as used money; check the new amount against what is left.
    const next = { ...c.ads, runs, amount: Math.round(Number(run.amount) || 0) };
    if (next.amount <= 0) throw new Error('Enter the ads amount for the new run');
    const plan = db.plans.find((p) => p.id === c.planId);
    const b = adsBalance(
      plan,
      db.contents.map((x) => (x.id === c.id ? { ...x, ads: { ...next, enabled: false } } : x)),
    );
    if (next.amount > b.left)
      throw new Error(`Only ${money(Math.max(0, b.left))} of ads money is left for this plan. Record the client's new ads payment first.`);
    c.ads = {
      ...next,
      startAt: run.startAt,
      endAt: run.endAt,
      status: 'Set up',
      results: undefined,
      history: [
        ...(c.ads.history ?? []),
        {
          at: now(),
          type: 'Note',
          from: run.startAt,
          reason: `Run ${runs.length + 1} started: ${money(next.amount)}. ${run.reason.trim()}`,
          by: me(),
        },
      ],
    };
    log(`Ads run ${runs.length + 1}`, 'Content', `${c.name} · ${money(next.amount)}`, c.id);
    persist();
    return clone(c);
  },
  async saveLead(contentId, lead) {
    const c = content(contentId);
    const ex = lead.id ? c.ads.leads.find((l) => l.id === lead.id) : undefined;
    if (ex) Object.assign(ex, lead);
    else c.ads.leads.push({ phone: '', email: '', source: 'Meta lead form', status: 'New', notes: '', ...lead, id: uid('l') } as any);
    log('Saved lead', 'Content', `${lead.name} · ${c.name}`, c.id);
    persist();
    return clone(c);
  },
  async deleteLead(contentId, leadId) {
    const c = content(contentId);
    c.ads.leads = c.ads.leads.filter((l) => l.id !== leadId);
    persist();
    return clone(c);
  },

  async listMembers() {
    return clone(db.members);
  },
  async saveMember(m) {
    let rec = m.id ? db.members.find((x) => x.id === m.id) : undefined;
    if (rec) {
      Object.assign(rec, m);
      log('Updated member', 'Team', m.name, rec.id);
    } else {
      rec = { phone: '', roleId: 'r_editor', active: true, worksOn: [], unavailable: [], ...m, id: uid('m') } as any;
      db.members.push(rec!);
      log('Added member', 'Team', m.name, rec!.id);
    }
    persist();
    return clone(rec!);
  },
  async listRoles() {
    return clone(db.roles);
  },
  async saveRole(r) {
    let rec = r.id ? db.roles.find((x) => x.id === r.id) : undefined;
    if (rec) {
      if (rec.system) {
        rec.name = r.name;
      } else Object.assign(rec, r);
      log('Updated role', 'Roles', r.name, rec.id);
    } else {
      rec = { permissions: buildSeed().roles[3].permissions, level: 'team', ...r, id: uid('r') } as any;
      db.roles.push(rec!);
      log('Created role', 'Roles', r.name, rec!.id);
    }
    persist();
    return clone(rec!);
  },
  async deleteRole(id) {
    const r = db.roles.find((x) => x.id === id);
    if (!r || r.system) throw new Error('This role cannot be deleted');
    if (db.members.some((m) => m.roleId === id)) throw new Error('Role is assigned to members. Reassign them first.');
    db.roles = db.roles.filter((x) => x.id !== id);
    log('Deleted role', 'Roles', r.name, id);
    persist();
  },

  async listInvoices() {
    if (syncPlanInvoices()) persist();
    return clone(db.invoices.map(withPlan));
  },
  async saveInvoice(i) {
    syncPlanInvoices();
    let rec = i.id ? db.invoices.find((x) => x.id === i.id) : undefined;
    if (rec?.kind === 'plan') {
      // A plan invoice follows its plan; only the note can be changed here.
      rec.note = i.note ?? rec.note;
    } else {
      const lines = (i.lines ?? []).filter((l) => l.label?.trim() && l.amount > 0);
      const amount = lines.length ? lines.reduce((s2, l) => s2 + l.amount, 0) : Math.round(i.amount || 0);
      if (!i.clientId) throw new Error('Choose a client');
      if (amount <= 0) throw new Error('Add at least one line with an amount');
      if (rec) Object.assign(rec, { ...i, lines, amount, kind: 'extra' });
      else {
        rec = {
          issueDate: toISO(new Date()).slice(0, 10),
          dueDate: '',
          note: '',
          ...i,
          lines,
          amount,
          kind: 'extra',
          payments: [],
          number: nextInvoiceNo(),
          id: uid('i'),
        } as Invoice;
        db.invoices.push(rec);
      }
    }
    log(i.id ? 'Updated invoice' : 'Created invoice', 'Billing', `${rec.number} · ${clientName(rec.clientId)}`, rec.id);
    persist();
    return clone(withPlan(rec));
  },
  async addPayment(invoiceId, p) {
    const inv = db.invoices.find((x) => x.id === invoiceId);
    if (!inv) throw new Error('Invoice not found');
    if (inv.kind === 'plan') throw new Error("Record this invoice's payments in its payment cards (advance, remaining fee, ads budget)");
    if (!canPay()) throw new Error('Only Admin or Finance can record payments');
    const amount = Math.round(Number(p.amount) || 0);
    if (amount <= 0) throw new Error('Enter the amount received');
    if (!p.proof?.startsWith('data:image')) throw new Error('Upload the payment screenshot');
    const due = inv.amount - inv.payments.reduce((s2, x) => s2 + x.amount, 0);
    if (amount > due) throw new Error(`Only ${money(Math.max(0, due))} is left to pay on this invoice`);
    inv.payments.push({ ...p, amount, id: uid('pay'), by: me() });
    log('Recorded payment', 'Billing', `${inv.number} · ${money(amount)}`, inv.id);
    persist();
    return clone(inv);
  },
  async removePayment(invoiceId, paymentId, reason) {
    const inv = db.invoices.find((x) => x.id === invoiceId);
    if (!inv) throw new Error('Invoice not found');
    if (level() !== 'admin') throw new Error('Only Admin can remove a payment');
    if (!reason.trim()) throw new Error('Write the reason');
    const pay = inv.payments.find((x) => x.id === paymentId);
    inv.payments = inv.payments.filter((x) => x.id !== paymentId);
    log('Removed payment', 'Billing', `${inv.number} · ${money(pay?.amount ?? 0)} · ${reason.trim()}`, inv.id);
    persist();
    return clone(inv);
  },
  async deleteInvoice(id) {
    const inv = db.invoices.find((x) => x.id === id);
    if (inv?.kind === 'plan') throw new Error('This invoice belongs to a plan. It goes away only if the plan is deleted.');
    db.invoices = db.invoices.filter((x) => x.id !== id);
    if (inv) log('Deleted invoice', 'Billing', `${inv.number} · ${clientName(inv.clientId)}`, id);
    persist();
  },
  async listExpenses() {
    return clone(db.expenses);
  },
  async saveExpense(e) {
    let rec = e.id ? db.expenses.find((x) => x.id === e.id) : undefined;
    if (rec) Object.assign(rec, e);
    else {
      rec = { date: toISO(new Date()).slice(0, 10), category: 'Other', description: '', ...e, id: uid('e') } as any;
      db.expenses.push(rec!);
    }
    log('Saved expense', 'Expenses', `${rec!.category} · ₹${rec!.amount}`, rec!.id);
    persist();
    return clone(rec!);
  },
  async deleteExpense(id) {
    db.expenses = db.expenses.filter((x) => x.id !== id);
    persist();
  },

  async listActivity() {
    return clone(db.activity);
  },
  async getSettings() {
    return clone(db.settings);
  },
  async saveSettings(s) {
    db.settings = s;
    log('Updated settings', 'Settings', s.companyName);
    persist();
    return clone(s);
  },
  async saveTemplate(t) {
    const i = db.settings.templates.findIndex((x) => x.type === t.type);
    if (i >= 0) db.settings.templates[i] = t;
    else db.settings.templates.push(t);
    log('Updated plan template', 'Settings', t.type);
    persist();
  },
  async resetDemoData() {
    db = buildSeed();
    db.settings = defaultSettings();
    persist();
  },
};

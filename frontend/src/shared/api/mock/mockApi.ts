import { Content, EditWork, Installment, MarketingPlan, ShootPlan, Stage, StageEvent, StageKey } from '@/features/marketing/types';
import { Api, NewContent } from '@/shared/api/contract';
import { DB, buildSeed, defaultSettings } from '@/shared/api/mock/seed';
import { emit } from '@/shared/api/events';
import { addDays, toISO } from '@/shared/lib/dates';
import { uid } from '@/shared/lib/format';
import type { RoleLevel } from '@/shared/types/index';
import {
  DONE_STATUS,
  REASON_STATUSES,
  STAGE_FLOW,
  SYSTEM_FIELDS,
  advanceReceived,
  contentTeamIds,
  lockReason,
  statusBlocker,
  syncStages,
} from '@/features/marketing/lib/content';

const KEY = 'nexo-dms-db-v4';
let db: DB = load();

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DB;
  } catch {
    /* ignore */
  }
  const s = buildSeed();
  localStorage.setItem(KEY, JSON.stringify(s));
  return s;
}

const persist = () => {
  localStorage.setItem(KEY, JSON.stringify(db));
  emit();
};

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

const log = (action: string, entity: string, detail: string, entityId?: string) => {
  db.activity.unshift({ id: uid('act'), at: toISO(new Date()), userId: db.sessionUserId ?? 'system', action, entity, entityId, detail });
  db.activity = db.activity.slice(0, 500);
};

const content = (id: string) => {
  const c = db.contents.find((x) => x.id === id);
  if (!c) throw new Error('Content not found');
  return c;
};

const clientName = (id: string) => db.clients.find((c) => c.id === id)?.businessName ?? id;

const me = () => db.sessionUserId ?? 'system';
const now = () => toISO(new Date());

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

const EMPTY_PLAN: ShootPlan = {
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
};

const halfOf = (fee: number) => Math.round((fee || 0) / 2);
const installments = (p: Partial<MarketingPlan>): { advance: Installment; balance: Installment } => ({
  advance: { amount: halfOf(p.totalCost ?? 0), dueDate: p.startDate ?? '', status: 'Pending' },
  balance: {
    amount: (p.totalCost ?? 0) - halfOf(p.totalCost ?? 0),
    dueDate: p.startDate ? addDays(p.startDate, 15) : '',
    status: 'Pending',
  },
});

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
      const safe = { ...p };
      delete safe.advance;
      delete safe.balance;
      Object.assign(rec, safe);
      // Keep pending instalments in step with the fee.
      if (p.totalCost != null) {
        if (rec.advance.status === 'Pending') rec.advance.amount = halfOf(rec.totalCost);
        if (rec.balance.status === 'Pending') rec.balance.amount = rec.totalCost - rec.advance.amount;
      }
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
        ...installments(p),
        ...p,
        id: uid('p'),
      } as any;
      db.plans.push(rec!);
      // The client becomes Active when the advance is received (see setInstallment), not when the plan is created.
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
  async setInstallment(planId, which, patch) {
    const p = db.plans.find((x) => x.id === planId);
    if (!p) throw new Error('Plan not found');
    if (!canPay()) throw new Error('Only Admin or Finance can update payments');
    const i = p[which];
    const was = i.status;
    Object.assign(i, strip(patch, ['receivedAt', 'receivedBy']));
    if (i.status === 'Received' && was !== 'Received') {
      i.receivedAt = now();
      i.receivedBy = me();
    }
    if (i.status === 'Pending') {
      i.receivedAt = undefined;
      i.receivedBy = undefined;
    }
    const label = which === 'advance' ? 'Advance' : 'Balance';
    log(`${label} payment ${i.status.toLowerCase()}`, 'Plan', `${clientName(p.clientId)} · ₹${i.amount}`, p.id);
    const owner = db.clients.find((c) => c.id === p.clientId);
    if (which === 'advance' && i.status === 'Received' && was !== 'Received' && owner && !owner.active) {
      owner.active = true;
      owner.statusHistory = [{ active: true, at: now(), reason: 'Advance payment received', by: 'system' }, ...(owner.statusHistory ?? [])];
    }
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
    let rec = c.id ? db.contents.find((x) => x.id === c.id) : undefined;
    if (rec) {
      const { stages: _s, ...rest } = c;
      void _s;
      Object.assign(rec, rest);
      rec.stages = syncStages(rec.stages, rec.format, rec.generalPost, rec.publish.scheduledAt, rec.managerId);
      log('Updated content', 'Content', rec.name, rec.id);
    } else {
      const plan = db.plans.find((p) => p.id === c.planId);
      if (!advanceReceived(plan) && level() !== 'admin') throw new Error('The calendar opens once the advance payment is received');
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
    const before = s.status;
    const to = patch.status;
    const changed = !!to && to !== before;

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

    if (changed) {
      if (!STAGE_FLOW[key].includes(to)) throw new Error(`Unknown status: ${to}`);
      const lock = lockReason(
        c,
        s,
        db.plans.find((p) => p.id === c.planId),
      );
      const override = !!lock && level() === 'admin' && !!event?.override && !!event.reason.trim();
      if (lock && !override) throw new Error(lock);
      const blocker = statusBlocker(c, s, to, level());
      if (blocker) throw new Error(blocker);
      if ((REASON_STATUSES.includes(to) || override) && !event?.reason.trim()) throw new Error('A reason is required');
      s.history.push({
        at: now(),
        type: 'Status',
        from: s.plannedAt,
        reason: event?.reason ?? '',
        fromStatus: before,
        toStatus: to,
        by: me(),
        override: override || undefined,
      });
    } else if (event && event.type !== 'Status') {
      s.history.push({ at: now(), type: event.type, from: s.plannedAt, to: event.to, reason: event.reason, by: me() });
    }

    if (patch.plannedAt) s.plannedAt = patch.plannedAt;
    if (patch.assigneeIds) s.assigneeIds = patch.assigneeIds;
    if (patch.notes != null) s.notes = patch.notes;
    if (patch.delayReason != null) s.delayReason = patch.delayReason;

    if (changed) {
      s.status = to;
      // Times and names below are always set here, never typed in.
      if (to === DONE_STATUS[key]) s.actualAt = now();
      else if (before === DONE_STATUS[key]) s.actualAt = undefined;
      if (key === 'script') {
        if ((to === 'Approved' || to === 'Completed') && s.script && !s.script.approvedAt) {
          s.script.approvedAt = now();
          s.script.approvedBy = me();
        }
        if (['Planning', 'Prepared', 'Update requested'].includes(to) && s.script) {
          s.script.approvedAt = undefined;
          s.script.approvedBy = undefined;
        }
      }
      if (key === 'shoot' && s.capture) {
        if (to === 'Uploaded' && !s.capture.uploadedAt) {
          s.capture.uploadedAt = now();
          s.capture.uploadedBy = me();
        }
        if (to === 'Checked') {
          s.capture.checkedAt = now();
          s.capture.checkedBy = me();
        }
      }
      if (key === 'publish') {
        c.publish.status = to as Content['publish']['status'];
        c.publish.postedAt = to === 'Posted' ? now() : undefined;
      }
      if (to === DONE_STATUS[key]) s.delayReason = undefined;
    }
    log(
      changed
        ? `${s.name}: ${to}`
        : event && event.type !== 'Status'
          ? `${event.type} ${s.name.toLowerCase()}`
          : `Updated ${s.name.toLowerCase()}`,
      'Content',
      c.name,
      c.id,
    );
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
  async addCorrection(contentId, key, notes) {
    const c = content(contentId);
    const s = stageOf(c, key);
    if (!notes.trim()) throw new Error('Write what needs to change');
    const w = workOf(s);
    const round = w.corrections.length + 1;
    w.corrections.push({ round, notes: notes.trim(), by: me(), at: now() });
    note(s, `Correction round ${round}: ${notes.trim()}`);
    log(`${s.name}: correction round ${round}`, 'Content', c.name, c.id);
    persist();
    return clone(c);
  },
  async setClientResponse(contentId, key, response, text) {
    const c = content(contentId);
    const s = stageOf(c, key);
    const w = workOf(s);
    if (!w.versions.length) throw new Error('Upload the edited file first');
    if (response === 'Changes requested' && !text.trim()) throw new Error('Write the changes the client asked for');
    w.client = response;
    w.clientNote = text.trim();
    w.clientAt = now();
    if (response === 'Changes requested') w.sharedWithSmmAt = undefined;
    note(s, `Client: ${response}${text.trim() ? ` · ${text.trim()}` : ''}`);
    log(`${s.name}: client ${response.toLowerCase()}`, 'Content', c.name, c.id);
    persist();
    return clone(c);
  },
  async shareWithSmm(contentId, key) {
    const c = content(contentId);
    const s = stageOf(c, key);
    const w = workOf(s);
    if (!(w.client === 'Approved' || w.client === 'No changes')) throw new Error('The client has not approved the file yet');
    w.sharedWithSmmAt = now();
    note(s, 'Final file shared with the Social Media Manager');
    log(`${s.name}: shared with SMM`, 'Content', c.name, c.id);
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
  async saveAds(contentId, ads) {
    const c = content(contentId);
    if (ads.enabled && ads.status === 'Ads stopped') {
      const r = ads.results;
      if (!r || r.leadsCount == null || !(r.spend > 0) || r.smmAmount == null)
        throw new Error('When ads are stopped, enter the leads count, the amount spent and the SMM amount');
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
    return clone(db.invoices);
  },
  async saveInvoice(i) {
    let rec = i.id ? db.invoices.find((x) => x.id === i.id) : undefined;
    if (rec) Object.assign(rec, i);
    else {
      const n = db.invoices.length + 1;
      rec = {
        number: `INV-${String(n).padStart(3, '0')}`,
        issueDate: toISO(new Date()).slice(0, 10),
        dueDate: '',
        payments: [],
        note: '',
        ...i,
        id: uid('i'),
      } as any;
      db.invoices.push(rec!);
    }
    log('Saved invoice', 'Billing', `${rec!.number} · ${clientName(rec!.clientId)}`, rec!.id);
    persist();
    return clone(rec!);
  },
  async addPayment(invoiceId, p) {
    const inv = db.invoices.find((x) => x.id === invoiceId);
    if (!inv) throw new Error('Invoice not found');
    inv.payments.push({ ...p, id: uid('pay') });
    log('Recorded payment', 'Billing', `${inv.number} · ₹${p.amount}`, inv.id);
    persist();
    return clone(inv);
  },
  async deleteInvoice(id) {
    db.invoices = db.invoices.filter((x) => x.id !== id);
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

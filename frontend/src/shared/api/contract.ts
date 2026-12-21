import { ActivityEntry, Client, Expense, Invoice, Member, Payment, Role, Settings } from '@/shared/types/index';
import {
  Ads,
  Content,
  EditWork,
  PaymentEntry,
  Lead,
  MarketingPlan,
  PlanStatus,
  PlanTemplate,
  Publish,
  ScriptWork,
  ShootCapture,
  ShootPlan,
  Stage,
  StageEvent,
  StageKey,
  WorkTask,
} from '@/features/marketing/types';
import type { LeadStatus, Meeting, MeetingStatus, SalesLead } from '@/features/sales/types';
import type { Earning, PayProfile, PayRate, PayrollData, Payout } from '@/features/payroll/types';

export type TaskAct = 'start' | 'submit' | 'problem' | 'solved' | 'changes';
export type WorkAct = TaskAct | 'approve' | 'reopen';

export interface ContentFilter {
  clientId?: string;
  planId?: string;
}

/** Stage fields the screen may change; stage work is merged field by field. */
export type StagePatch = Partial<Omit<Stage, 'script' | 'plan' | 'capture' | 'work'>> & {
  script?: Partial<ScriptWork>;
  plan?: Partial<ShootPlan>;
  capture?: Partial<ShootCapture>;
  work?: Partial<EditWork>;
};

export type NewPayment = Pick<PaymentEntry, 'kind' | 'amount' | 'method' | 'reference' | 'proof' | 'proofName' | 'note'>;

export type NewContent = Omit<Content, 'id' | 'createdAt'> & { id?: string };

export interface Api {
  // ---- auth ----
  login(email: string, password: string): Promise<Member>;
  logout(): Promise<void>;
  currentUser(): Promise<Member | null>;

  // ---- clients ----
  listClients(): Promise<Client[]>;
  saveClient(c: Partial<Client> & { businessName: string }): Promise<Client>;
  /** Switch a client Active/Inactive, recording the date, time and reason. */
  setClientStatus(id: string, active: boolean, at: string, reason: string): Promise<Client>;
  deleteClient(id: string): Promise<void>;

  // ---- marketing plans ----
  listPlans(): Promise<MarketingPlan[]>;
  savePlan(p: Partial<MarketingPlan> & { clientId: string }): Promise<MarketingPlan>;
  setPlanStatus(id: string, status: PlanStatus): Promise<void>;
  /**
   * Record a payment received, with its screenshot. The time and person are set by the server.
   * Advance: one payment of what the client actually paid; it unlocks the work and makes the client Active.
   * Remaining: any amount up to what is still due. Ads: the client's ads money, any amount.
   */
  recordPlanPayment(planId: string, p: NewPayment): Promise<MarketingPlan>;
  /** Admin only: remove a payment recorded by mistake. A reason is required and logged. */
  removePlanPayment(planId: string, paymentId: string, reason: string): Promise<MarketingPlan>;
  /** When the remaining service fee is due. */
  setBalanceDueDate(planId: string, date: string): Promise<MarketingPlan>;
  deletePlan(id: string): Promise<void>;

  // ---- marketing content ----
  listContent(filter?: ContentFilter): Promise<Content[]>;
  saveContent(c: NewContent): Promise<Content>;
  deleteContent(id: string): Promise<void>;
  /**
   * Save stage details (deadline, owners, notes, script/shoot/edit work). The status never changes here:
   * use `stageAction`. Pass `event` to record a postpone or reschedule with its reason.
   */
  updateStage(
    contentId: string,
    key: StageKey,
    patch: StagePatch,
    event?: { type: Exclude<StageEvent['type'], 'Status'>; to?: string; reason: string },
  ): Promise<Content>;
  /**
   * Move a stage to its next (or previous) step by pressing one of its buttons (STAGE_ACTIONS). The server checks the
   * step is still current, the lock, the role and the required details, then records who and when. Send-backs need a
   * reason; `override` lets an Admin start a locked stage (with a reason).
   */
  stageAction(contentId: string, key: StageKey, actionId: string, input?: { reason?: string; override?: boolean }): Promise<Content>;
  /**
   * The worker's task buttons. start: begin the work (moves the stage to its working step). submit: hand the work to
   * the Team Lead (locks it until reviewed). problem / solved: report or clear a problem. changes: the content manager,
   * Team Lead or Admin sends submitted work back. Reasons are required for problem and changes.
   */
  taskAction(contentId: string, key: StageKey, act: TaskAct, note?: string): Promise<Content>;

  // Other work: tasks created by hand (Tasks page). Creating and assigning needs Tasks · Create in Roles & Access.
  listWorkTasks(): Promise<WorkTask[]>;
  /** Create (Tasks · Create) or edit (the creator, or Tasks · Edit) a task. */
  saveWorkTask(t: Partial<WorkTask> & { title: string }): Promise<WorkTask>;
  /**
   * start / submit / problem / solved: the people assigned. Submit finishes it straight away unless it needs checking.
   * approve / changes / reopen: the creator, Team Lead, Admin or anyone with Tasks · Edit.
   */
  workTaskAction(id: string, act: WorkAct, note?: string): Promise<WorkTask>;
  /** Tasks · Delete, or the creator while nobody has started it. */
  deleteWorkTask(id: string): Promise<void>;

  // Sales: leads and meetings. A converted lead stays here; clients are created separately on the Clients page.
  /** Everyone with Leads · View sees all leads. */
  listSalesLeads(): Promise<SalesLead[]>;
  /** Create (Leads · Create) or edit (Leads · Edit). Phone must be new. */
  saveSalesLead(l: Partial<SalesLead> & { name: string }): Promise<SalesLead>;
  /** Leads · Edit: change status (Lost needs a reason), add a note or call, set the next follow-up day. */
  updateSalesLead(
    id: string,
    u: { status?: LeadStatus; reason?: string; note?: string; kind?: 'note' | 'call'; nextFollowUp?: string },
  ): Promise<SalesLead>;
  /** Leads · Delete. */
  deleteSalesLead(id: string): Promise<void>;
  /** Team Lead and Admin see all; others see meetings they created or take part in. */
  listMeetings(): Promise<Meeting[]>;
  /** Create (Meetings · Create) or edit (its creator, Team Lead, Admin or Meetings · Edit). */
  saveMeeting(m: Partial<Meeting> & { title: string }): Promise<Meeting>;
  /** Mark Completed, Missed or Cancelled (a reason is needed to cancel), or back to Scheduled. */
  setMeetingStatus(id: string, status: MeetingStatus, outcome?: string): Promise<Meeting>;
  /** Its creator or Meetings · Delete. */
  deleteMeeting(id: string): Promise<void>;

  // Payroll: rate card, how each person is paid, what they earned and what we paid.
  /** Payroll · View or Payment Tracking · View. */
  getPayroll(): Promise<PayrollData>;
  /** Payroll · Edit. */
  savePayRate(r: Partial<PayRate> & { name: string }): Promise<PayRate>;
  deletePayRate(id: string): Promise<void>;
  /** Payroll · Edit: pay type, salary and rates for one person. */
  savePayProfile(p: PayProfile): Promise<PayProfile>;
  /** Payroll · Create (new) or Edit. Work amounts must sit inside the rate's range. */
  saveEarning(e: Partial<Earning> & { memberId: string }): Promise<Earning>;
  /** Payroll · Delete. */
  deleteEarning(id: string): Promise<void>;
  /** Adds the monthly salary line for everyone on a salary who does not have one for that month. Returns how many were added. */
  addMonthlySalaries(month: string): Promise<number>;
  /** Payment Tracking · Create: a payment or an advance. */
  savePayout(p: Partial<Payout> & { memberId: string; amount: number }): Promise<Payout>;
  /** Payment Tracking · Delete. */
  deletePayout(id: string): Promise<void>;
  /** Editing/design: add an edited file link as a new version (versions are never overwritten). */
  addEditVersion(contentId: string, key: StageKey, v: { link: string; notes: string }): Promise<Content>;
  updatePublish(contentId: string, patch: Partial<Publish>, change?: { to: string; reason: string }): Promise<Content>;
  /** The current run's amount can't be more than the plan's ads money left (paid − given to other campaigns). */
  saveAds(contentId: string, ads: Ads): Promise<Content>;
  /** Run a stopped ad again: the current run and its results are kept in `runs`, and a new run starts with this amount and dates. */
  rerunAds(contentId: string, run: { amount: number; startAt: string; endAt: string; reason: string }): Promise<Content>;
  saveLead(contentId: string, lead: Partial<Lead> & { name: string }): Promise<Content>;
  deleteLead(contentId: string, leadId: string): Promise<Content>;

  // ---- team ----
  listMembers(): Promise<Member[]>;
  saveMember(m: Partial<Member> & { name: string; email: string }): Promise<Member>;
  listRoles(): Promise<Role[]>;
  saveRole(r: Partial<Role> & { name: string }): Promise<Role>;
  deleteRole(id: string): Promise<void>;

  // ---- finance ----
  /** Every invoice. Each plan has its own invoice, kept in step with the plan (lines, due date, payments). */
  listInvoices(): Promise<Invoice[]>;
  /** Create or edit an extra invoice (one-off work). Plan invoices can only change their note. */
  saveInvoice(i: Partial<Invoice> & { clientId: string; amount: number }): Promise<Invoice>;
  /** Record a payment on an extra invoice; the screenshot is required. Plan invoices take payments on the plan (recordPlanPayment). */
  addPayment(invoiceId: string, p: Omit<Payment, 'id' | 'by'>): Promise<Invoice>;
  /** Admin only: remove a payment on an extra invoice recorded by mistake, with the reason. */
  removePayment(invoiceId: string, paymentId: string, reason: string): Promise<Invoice>;
  /** Extra invoices only; a plan invoice goes away with its plan. */
  deleteInvoice(id: string): Promise<void>;
  listExpenses(): Promise<Expense[]>;
  saveExpense(e: Partial<Expense> & { amount: number }): Promise<Expense>;
  deleteExpense(id: string): Promise<void>;

  // ---- misc ----
  listActivity(): Promise<ActivityEntry[]>;
  getSettings(): Promise<Settings>;
  saveSettings(s: Settings): Promise<Settings>;
  saveTemplate(t: PlanTemplate): Promise<void>;
  resetDemoData(): Promise<void>;
}

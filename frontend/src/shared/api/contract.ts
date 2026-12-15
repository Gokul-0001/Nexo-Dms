import { ActivityEntry, Client, Expense, Invoice, Member, Payment, Role, Settings } from '@/shared/types/index';
import {
  Ads,
  ClientResponse,
  Content,
  EditWork,
  Installment,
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
} from '@/features/marketing/types';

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
  /** Mark the advance or balance payment Received/Pending. Received time and person are set by the server. The advance makes the client Active. */
  setInstallment(planId: string, which: 'advance' | 'balance', patch: Partial<Installment>): Promise<MarketingPlan>;
  deletePlan(id: string): Promise<void>;

  // ---- marketing content ----
  listContent(filter?: ContentFilter): Promise<Content[]>;
  saveContent(c: NewContent): Promise<Content>;
  deleteContent(id: string): Promise<void>;
  updateStage(
    contentId: string,
    key: StageKey,
    patch: StagePatch,
    /**
     * A status change is always recorded at the server's current time. The server checks the stage lock and the
     * status rules (approvals, required links). Pass `event` for the reason; `override` lets an Admin move a locked stage.
     */
    event?: { type: StageEvent['type']; to?: string; reason: string; override?: boolean },
  ): Promise<Content>;
  /** Editing/design: add an edited file link as a new version (versions are never overwritten). */
  addEditVersion(contentId: string, key: StageKey, v: { link: string; notes: string }): Promise<Content>;
  /** Editing/design: log a team correction round. */
  addCorrection(contentId: string, key: StageKey, notes: string): Promise<Content>;
  /** Editing/design: record the client's response to the final file. */
  setClientResponse(contentId: string, key: StageKey, response: ClientResponse, note: string): Promise<Content>;
  /** Editing/design: share the approved file with the Social Media Manager. */
  shareWithSmm(contentId: string, key: StageKey): Promise<Content>;
  updatePublish(contentId: string, patch: Partial<Publish>, change?: { to: string; reason: string }): Promise<Content>;
  saveAds(contentId: string, ads: Ads): Promise<Content>;
  saveLead(contentId: string, lead: Partial<Lead> & { name: string }): Promise<Content>;
  deleteLead(contentId: string, leadId: string): Promise<Content>;

  // ---- team ----
  listMembers(): Promise<Member[]>;
  saveMember(m: Partial<Member> & { name: string; email: string }): Promise<Member>;
  listRoles(): Promise<Role[]>;
  saveRole(r: Partial<Role> & { name: string }): Promise<Role>;
  deleteRole(id: string): Promise<void>;

  // ---- finance ----
  listInvoices(): Promise<Invoice[]>;
  saveInvoice(i: Partial<Invoice> & { clientId: string; amount: number }): Promise<Invoice>;
  addPayment(invoiceId: string, p: Omit<Payment, 'id'>): Promise<Invoice>;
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

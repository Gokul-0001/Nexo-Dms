/**
 * Marketing domain, following the Nexo Social Media SOP:
 * package → calendar item → script → shoot → editing/design → posting, with Meta Ads alongside.
 * Every stage starts at Not started and ends at Completed (see STAGE_FLOW).
 */
export type StageKey = 'script' | 'shoot' | 'edit' | 'design' | 'publish';

export type PlanType = 'Basic' | 'Medium' | 'Advanced' | 'Custom';

export type PlanStatus = 'Draft' | 'Active' | 'Paused' | 'Completed' | 'Cancelled';

export type Weekday = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export interface PlanTemplate {
  type: Exclude<PlanType, 'Custom'>;
  /** Posters per month. */
  posts: number;
  reels: number;
  stories: number;
  /** Service fee (₹), Nexo's income. */
  totalCost: number;
  /** Ads budget (₹), paid by the client and kept separate from the fee. */
  adsAmount: number;
  postingDays: Weekday[];
}

/** What a recorded payment is for. Advance and remaining are parts of the service fee; ads is the client's ads money. */
export type PaymentKind = 'advance' | 'balance' | 'ads';

/** One payment received from the client, with the screenshot as proof. */
export interface PaymentEntry {
  id: string;
  kind: PaymentKind;
  amount: number;
  /** Set by the system when recorded. */
  at: string;
  by: string;
  method: string;
  reference: string;
  /** Screenshot of the payment (image data URL in the demo; a file URL once there is a backend). */
  proof: string;
  proofName: string;
  note: string;
}

export interface MarketingPlan {
  id: string;
  clientId: string;
  type: PlanType;
  note: string;
  /** Posters per month. */
  posts: number;
  reels: number;
  stories: number;
  /** Service fee (₹). */
  totalCost: number;
  /** Ads budget (₹), separate from the fee. Total = fee + ads budget. */
  adsAmount: number;
  postingDays: Weekday[];
  startDate: string;
  endDate: string;
  status: PlanStatus;
  /** Every payment received for this package: the advance, remaining fee payments and ads money. */
  payments: PaymentEntry[];
  /** When the remaining service fee is due. Defaults to 15 days after start, editable. */
  balanceDueDate: string;
  createdAt: string;
}

/** Format of a content item. */
export type Format = 'reel' | 'poster' | 'story';

export type ContentType =
  'General' | 'Promotional' | 'Offer' | 'Educational' | 'Brand Awareness' | 'Showcase' | 'Advertisement' | 'Festival';

/** Each stage has its own steps (see STAGE_FLOW). 'Skipped' is set by the system for General Posts. */
export type StageStatus = string;

/** One entry in a stage's activity: a status change, or a postpone/reschedule of its deadline. */
export interface StageEvent {
  /** When it happened. Always set by the system. */
  at: string;
  type: 'Status' | 'Postponed' | 'Skipped' | 'Rescheduled' | 'Note';
  /** Deadline when the event happened. */
  from: string;
  /** New deadline (postpone/reschedule). */
  to?: string;
  reason: string;
  fromStatus?: StageStatus;
  toStatus?: StageStatus;
  /** Member id, or 'system'. */
  by?: string;
  /** Admin moved a locked stage. */
  override?: boolean;
  /** A send-back: team changes, client changes, not ready / reschedule, or footage to fix. Counted as rounds. */
  back?: 'team' | 'client' | 'reschedule' | 'fix' | 'reopen';
  /** The button that was pressed, e.g. "Send for team review". */
  action?: string;
}

/** Stage 2: script. */
export interface ScriptWork {
  text: string;
  docLink: string;
  refLinks: string;
  approvedBy?: string;
  approvedAt?: string;
}

/** Shoot stage, Planning step: date, place, cameraman and the availability checks. */
export interface ShootPlan {
  alternateAt: string;
  location: string;
  personName: string;
  personPhone: string;
  personAvailable: boolean;
  clientAvailable: boolean;
  /** Camera, lights, mic and the rest are ready for the shoot. */
  equipmentAvailable: boolean;
  /** Why the equipment is not available, and what is being done about it. */
  equipmentNote: string;
  estimatedCost: number;
  /** Other content items (same client) shot on the same day. */
  coveredIds: string[];
}

export type FootageType = 'Camera' | 'AI / stock video' | 'Voice';

/** Shoot stage, Shooting / Files uploaded steps: footage on Drive. */
export interface ShootCapture {
  footageTypes: FootageType[];
  driveLink: string;
  folderName: string;
  files: number;
  uploadedBy?: string;
  uploadedAt?: string;
  checkedBy?: string;
  checkedAt?: string;
}

export interface EditVersion {
  no: number;
  link: string;
  notes: string;
  by: string;
  at: string;
}

export interface Correction {
  round: number;
  notes: string;
  by: string;
  at: string;
}

export type ClientResponse = 'Pending' | 'Changes requested' | 'No changes' | 'Approved';

/** Editing (or poster design): folders, versions, team changes and client feedback. */
export interface EditWork {
  beforeLink: string;
  afterLink: string;
  scriptLink: string;
  /** Never overwritten: every upload is a new version. */
  versions: EditVersion[];
  corrections: Correction[];
  client: ClientResponse;
  clientNote: string;
  clientAt?: string;
  sharedWithSmmAt?: string;
}

/**
 * The worker's own progress on a stage. The worker updates this with buttons; the stage status itself is changed
 * only by the content manager, Team Lead or Admin.
 */
export interface StageTask {
  state: 'working' | 'submitted' | 'blocked' | 'changes';
  /** When this state was set. */
  at: string;
  /** Who set it (member id). */
  by: string;
  /** Submit note, problem, or the changes asked for. */
  note?: string;
}

export interface Stage {
  key: StageKey;
  name: string;
  status: StageStatus;
  assigneeIds: string[];
  /** Deadline: complete this stage by. */
  plannedAt: string;
  /** Completed time, set by the system. */
  actualAt?: string;
  notes: string;
  /** Written reason while the stage is past its deadline. */
  delayReason?: string;
  history: StageEvent[];
  /** What the person doing the work has done on their task (start, submit, problem). Not the stage status. */
  task?: StageTask;
  script?: ScriptWork;
  plan?: ShootPlan;
  capture?: ShootCapture;
  work?: EditWork;
}

export type PublishStatus = 'Not prepared' | 'Scheduled' | 'Posted' | 'Incomplete';

export type Platform = 'Instagram' | 'Facebook' | 'YouTube' | 'Other';

export interface PublishChange {
  at: string;
  from: string;
  to: string;
  reason: string;
}

/** Stage 6 details. Its status mirrors the Posting stage. */
export interface Publish {
  scheduledAt: string;
  reminder: string;
  status: PublishStatus;
  platforms: Platform[];
  caption: string;
  hashtags: string;
  liveLink: string;
  postedAt?: string;
  changes: PublishChange[];
}

export type LeadStatus = 'New' | 'Contacted' | 'Qualified' | 'Converted' | 'Lost';

export interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string;
  source: string;
  status: LeadStatus;
  notes: string;
}

export type AdsStatus = 'Not started' | 'Set up' | 'Running' | 'Paused' | 'Completed';

export interface AdsResults {
  reach: number;
  impressions: number;
  clicks: number;
  /** Ad amount spent (₹). Required to complete. */
  spend: number;
  /** Leads count. Required to complete. */
  leadsCount: number;
  /** How many of those leads became customers. Can't be more than the leads count. */
  convertedCount?: number;
  notes: string;
}

/** An earlier run of the same ad, kept with its own results when the client asks to run it again. */
export interface AdsRun {
  no: number;
  amount: number;
  startAt: string;
  endAt: string;
  results?: AdsResults;
  /** When it was closed to start the next run. */
  closedAt: string;
  closedBy: string;
}

/** Stage 7: Meta Ads for this content (the Ad requirement toggle). The fields below are the current run. */
export interface Ads {
  enabled: boolean;
  amount: number;
  startAt: string;
  endAt: string;
  status: AdsStatus;
  results?: AdsResults;
  leads: Lead[];
  history?: StageEvent[];
  /** Earlier runs of this ad, oldest first. */
  runs?: AdsRun[];
}

export interface Content {
  id: string;
  /** Human-friendly Content ID, e.g. CT-0001. */
  code: string;
  planId: string;
  clientId: string;
  /** Topic / title. */
  name: string;
  pillar: string;
  format: Format;
  contentType: ContentType;
  /** ON: festival/general post, no shoot needed (shoot stages are skipped). */
  generalPost: boolean;
  managerId: string;
  /** People working on this content (the content manager is always part of it). Stage owners are picked from here. */
  teamIds?: string[];
  notes?: string;
  stages: Stage[];
  publish: Publish;
  ads: Ads;
  createdAt: string;
}

/**
 * Other work: a task created by hand and given to people, separate from the content stages.
 * It can be for a client (e.g. "Collect logo files from Bloom Cafe") or general (e.g. "Update the portfolio").
 */
export type WorkTaskState = 'todo' | 'working' | 'submitted' | 'changes' | 'blocked' | 'done';
export type WorkPriority = 'Low' | 'Normal' | 'High' | 'Urgent';

export interface WorkTask {
  id: string;
  title: string;
  details: string;
  /** Empty for general work not tied to a client. */
  clientId?: string;
  assigneeIds: string[];
  createdBy: string;
  createdAt: string;
  /** Deadline. */
  dueAt: string;
  priority: WorkPriority;
  /** The person who created it (or a Team Lead) checks the work before it counts as done. */
  check: boolean;
  state: WorkTaskState;
  /** Reason for the last change: changes asked, problem reported, or the submit note. */
  note?: string;
  doneAt?: string;
  history: { at: string; by: string; action: string; note?: string }[];
}

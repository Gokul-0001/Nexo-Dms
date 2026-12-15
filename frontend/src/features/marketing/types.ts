/**
 * Marketing domain, following the Nexo Social Media SOP:
 * package → calendar item → script → shoot schedule → shoot & upload → editing/design → posting, with Meta Ads alongside.
 */
export type StageKey = 'script' | 'schedule' | 'shoot' | 'edit' | 'design' | 'publish';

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

export type InstallmentStatus = 'Pending' | 'Received';

/** One of the two 50% payments of a package. */
export interface Installment {
  amount: number;
  dueDate: string;
  status: InstallmentStatus;
  /** Set by the system when marked Received. */
  receivedAt?: string;
  receivedBy?: string;
  method?: string;
  reference?: string;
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
  /** 50% before work starts. Work stays locked until it is Received. */
  advance: Installment;
  /** Remaining 50%. Due date defaults to 15 days after start, editable per client. */
  balance: Installment;
  createdAt: string;
}

/** Format of a content item. */
export type Format = 'reel' | 'poster' | 'story';

export type ContentType =
  'General' | 'Promotional' | 'Offer' | 'Educational' | 'Brand Awareness' | 'Showcase' | 'Advertisement' | 'Festival';

/** Each stage has its own status list (see STAGE_FLOW). 'Skipped' is set by the system for General Posts. */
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
}

/** Stage 2: script. */
export interface ScriptWork {
  text: string;
  docLink: string;
  refLinks: string;
  approvedBy?: string;
  approvedAt?: string;
}

/** Stage 3: shoot schedule. */
export interface ShootPlan {
  alternateAt: string;
  location: string;
  personName: string;
  personPhone: string;
  personAvailable: boolean;
  clientAvailable: boolean;
  uniformNeeded: boolean;
  cameraNeeded: boolean;
  estimatedCost: number;
  /** Other content items (same client) shot on the same day. */
  coveredIds: string[];
}

export type FootageType = 'Camera' | 'AI / stock video' | 'Voice';

/** Stage 4: shoot captured and Drive upload. */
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

/** Stage 5: editing (or poster design), team correction and client approval. */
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

export type AdsStatus = 'Not done' | 'Set up' | 'Ads active' | 'Ads stopped';

export interface AdsResults {
  reach: number;
  impressions: number;
  clicks: number;
  /** Ad amount spent (₹). Required when stopped. */
  spend: number;
  /** Leads count. Required when stopped. */
  leadsCount: number;
  /** How many of those leads became customers. Can't be more than the leads count. */
  convertedCount?: number;
  /** SMM manager amount (₹). Required when stopped. */
  smmAmount: number;
  notes: string;
}

/** Stage 7: Meta Ads for this content (the Ad requirement toggle). */
export interface Ads {
  enabled: boolean;
  amount: number;
  startAt: string;
  endAt: string;
  status: AdsStatus;
  results?: AdsResults;
  leads: Lead[];
  history?: StageEvent[];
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

// Sales: leads and meetings. Kept apart from Clients: a converted lead stays a lead; clients are created separately.

export type LeadStatus = 'New' | 'Contacted' | 'Interested' | 'Proposal sent' | 'Negotiation' | 'Converted' | 'Lost';
export type LeadPriority = 'High' | 'Medium' | 'Low';

/** One line in a lead's timeline: a note, a call, a status change or a follow-up. */
export interface LeadEvent {
  at: string;
  by: string;
  kind: 'created' | 'note' | 'call' | 'status' | 'followup' | 'edit' | 'meeting';
  text: string;
}

export interface SalesLead {
  id: string;
  /** LD-0001 */
  code: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  city: string;
  status: LeadStatus;
  source: string;
  priority: LeadPriority;
  /** Keys from LEAD_SERVICES. */
  services: string[];
  /** Expected budget in ₹, 0 when unknown. */
  budget: number;
  /** Sales person who owns the lead. */
  ownerId: string;
  /** Next follow-up day, YYYY-MM-DD ('' when none). The owner gets a reminder on that day. */
  nextFollowUp: string;
  notes: string;
  meetingNotes: string;
  specialNotes: string;
  /** Why it was lost, when status is Lost. */
  lostReason?: string;
  convertedAt?: string;
  createdAt: string;
  createdBy: string;
  history: LeadEvent[];
}

export type MeetingKind = 'Meeting' | 'Call';
export type MeetingCategory = 'Client' | 'Team' | 'Project review' | 'Sales' | 'Follow-up';
export type MeetingStatus = 'Scheduled' | 'Completed' | 'Cancelled' | 'Missed';
/** Who the meeting is with: someone outside, a lead, a client, or only our team. */
export type MeetingWith = 'outside' | 'lead' | 'client' | 'team';

export interface Meeting {
  id: string;
  title: string;
  kind: MeetingKind;
  category: MeetingCategory;
  with: MeetingWith;
  leadId?: string;
  clientId?: string;
  contactName: string;
  phone: string;
  /** Local YYYY-MM-DDTHH:mm */
  at: string;
  /** Minutes. */
  duration: number;
  agenda: string;
  link: string;
  /** Minutes before the start to remind, 0 = no reminder. */
  reminder: number;
  /** Team members taking part. */
  attendeeIds: string[];
  status: MeetingStatus;
  /** What was decided, written when it is completed (or why it was cancelled / missed). */
  outcome?: string;
  createdBy: string;
  createdAt: string;
}

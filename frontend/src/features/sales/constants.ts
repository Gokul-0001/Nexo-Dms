import {
  Clapperboard,
  Code,
  Globe,
  Image,
  MapPin,
  Megaphone,
  PenTool,
  Search,
  Server,
  ShoppingCart,
  SignalHigh,
  SignalLow,
  SignalMedium,
  Smartphone,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import type { LeadPriority, LeadStatus, MeetingCategory, MeetingStatus } from './types';

export const LEAD_STATUSES: LeadStatus[] = ['New', 'Contacted', 'Interested', 'Proposal sent', 'Negotiation', 'Converted', 'Lost'];
/** Still being worked on (not Converted or Lost). */
export const OPEN_STATUSES: LeadStatus[] = ['New', 'Contacted', 'Interested', 'Proposal sent', 'Negotiation'];

export const LEAD_STATUS_TONE: Record<LeadStatus, string> = {
  New: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
  Contacted: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
  Interested: 'bg-violet-500/15 text-violet-600 dark:text-violet-300',
  'Proposal sent': 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
  Negotiation: 'bg-orange-500/15 text-orange-600 dark:text-orange-300',
  Converted: 'bg-success/15 text-success',
  Lost: 'bg-muted text-muted-foreground',
};
export const LEAD_STATUS_DOT: Record<LeadStatus, string> = {
  New: 'bg-sky-500',
  Contacted: 'bg-indigo-500',
  Interested: 'bg-violet-500',
  'Proposal sent': 'bg-amber-500',
  Negotiation: 'bg-orange-500',
  Converted: 'bg-success',
  Lost: 'bg-muted-foreground',
};

export const LEAD_PRIORITIES: LeadPriority[] = ['High', 'Medium', 'Low'];
export const PRIORITY_STYLE: Record<LeadPriority, { on: string; dot: string; text: string; icon: LucideIcon; hint: string }> = {
  High: {
    on: 'border-danger bg-danger/12 text-danger',
    dot: 'bg-danger',
    text: 'text-danger',
    icon: SignalHigh,
    hint: 'Ready to start soon',
  },
  Medium: {
    on: 'border-warning bg-warning/12 text-warning',
    dot: 'bg-warning',
    text: 'text-warning',
    icon: SignalMedium,
    hint: 'Interested, still deciding',
  },
  Low: {
    on: 'border-sky-500 bg-sky-500/12 text-sky-600 dark:text-sky-300',
    dot: 'bg-sky-500',
    text: 'text-sky-600 dark:text-sky-300',
    icon: SignalLow,
    hint: 'Just exploring',
  },
};

export const LEAD_SOURCES = ['WhatsApp', 'Instagram', 'Facebook', 'Google', 'Website', 'Referral', 'Phone call', 'Walk-in', 'Other'];

export const LEAD_SERVICES: { key: string; label: string; icon: LucideIcon }[] = [
  { key: 'gmb', label: 'Google My Business', icon: MapPin },
  { key: 'web', label: 'Website Development', icon: Globe },
  { key: 'dm', label: 'Digital Marketing', icon: Megaphone },
  { key: 'seo', label: 'SEO, AEO, GEO', icon: Search },
  { key: 'editing', label: 'Editing Services', icon: Clapperboard },
  { key: 'logo', label: 'Logo', icon: PenTool },
  { key: 'ecom', label: 'Ecommerce Site', icon: ShoppingCart },
  { key: 'app', label: 'Application Development', icon: Smartphone },
  { key: 'software', label: 'Software Development', icon: Code },
  { key: 'automation', label: 'Automations', icon: Workflow },
  { key: 'server', label: 'Server', icon: Server },
  { key: 'poster', label: 'Poster Design', icon: Image },
];
export const serviceName = (k: string) => LEAD_SERVICES.find((s) => s.key === k)?.label ?? k;

export const MEETING_CATEGORIES: MeetingCategory[] = ['Client', 'Team', 'Project review', 'Sales', 'Follow-up'];
export const CATEGORY_STYLE: Record<MeetingCategory, { chip: string; dot: string }> = {
  Client: { chip: 'bg-sky-500/15 text-sky-600 dark:text-sky-300', dot: 'bg-sky-500' },
  Team: { chip: 'bg-teal-500/15 text-teal-600 dark:text-teal-300', dot: 'bg-teal-500' },
  'Project review': { chip: 'bg-violet-500/15 text-violet-600 dark:text-violet-300', dot: 'bg-violet-500' },
  Sales: { chip: 'bg-amber-500/15 text-amber-600 dark:text-amber-300', dot: 'bg-amber-500' },
  'Follow-up': { chip: 'bg-rose-500/15 text-rose-600 dark:text-rose-300', dot: 'bg-rose-500' },
};

export const MEETING_STATUSES: MeetingStatus[] = ['Scheduled', 'Completed', 'Cancelled', 'Missed'];
export const MEETING_STATUS_TONE: Record<MeetingStatus, string> = {
  Scheduled: 'bg-primary/12 text-primary',
  Completed: 'bg-success/15 text-success',
  Cancelled: 'bg-muted text-muted-foreground',
  Missed: 'bg-danger/15 text-danger',
};

export const DURATIONS = [15, 30, 45, 60, 90, 120];
export const REMINDERS: [number, string][] = [
  [0, 'No reminder'],
  [10, '10 minutes before'],
  [30, '30 minutes before'],
  [60, '1 hour before'],
  [1440, '1 day before'],
];

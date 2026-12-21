import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarDays,
  Check,
  ChevronRight,
  Clapperboard,
  ClipboardList,
  Clock,
  CreditCard,
  FileText,
  IndianRupee,
  Pencil,
  Phone,
  Mail,
  Target,
  Trash2,
  TrendingUp,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Plus,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  User,
  UserCog,
  Users,
  Video,
  Wallet,
  Banknote,
  HandCoins,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/shared/lib/cn';

const ICONS: Record<string, LucideIcon> = {
  dash: LayoutDashboard,
  clients: Users,
  plans: ClipboardList,
  calendar: CalendarDays,
  content: Clapperboard,
  ads: Megaphone,
  tasks: ListChecks,
  members: UserCog,
  roles: ShieldCheck,
  billing: Receipt,
  expenses: Wallet,
  reports: BarChart3,
  activity: Activity,
  settings: Settings,
  logout: LogOut,
  sun: Sun,
  moon: Moon,
  bell: Bell,
  search: Search,
  plus: Plus,
  menu: Menu,
  chev: ChevronRight,
  alert: AlertTriangle,
  check: Check,
  user: User,
  card: CreditCard,
  money: IndianRupee,
  leads: Target,
  meetings: Video,
  payroll: Banknote,
  payments: HandCoins,
  clock: Clock,
  trend: TrendingUp,
  file: FileText,
  edit: Pencil,
  phone: Phone,
  mail: Mail,
  trash: Trash2,
};

/** Soft colour per icon, used for the sticker-style tiles. */
const TONES: Record<string, string> = {
  dash: 'bg-blue-500/15 text-blue-600 dark:text-blue-300',
  clients: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
  plans: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
  calendar: 'bg-yellow-500/15 text-yellow-700 dark:text-yellow-300',
  content: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
  ads: 'bg-orange-500/15 text-orange-600 dark:text-orange-300',
  tasks: 'bg-teal-500/15 text-teal-600 dark:text-teal-300',
  members: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300',
  roles: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-300',
  billing: 'bg-lime-500/15 text-lime-700 dark:text-lime-300',
  expenses: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
  reports: 'bg-blue-500/15 text-blue-600 dark:text-blue-300',
  activity: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
  money: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
  leads: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300',
  meetings: 'bg-violet-500/15 text-violet-600 dark:text-violet-300',
  payroll: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
  payments: 'bg-teal-500/15 text-teal-600 dark:text-teal-300',
  clock: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
  trend: 'bg-blue-500/15 text-blue-600 dark:text-blue-300',
  alert: 'bg-red-500/15 text-red-600 dark:text-red-300',
  file: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
  settings: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
};

export function Icon({ n, className }: { n: string; className?: string }) {
  const Cmp = ICONS[n] ?? Activity;
  return <Cmp className={cn('size-[18px] shrink-0', className)} strokeWidth={1.9} aria-hidden="true" />;
}

/** Rounded colour tile around an icon (the "sticker" look). `active` makes it white-on-primary. */
export function IconTile({
  n,
  size = 'md',
  active,
  className,
}: {
  n: string;
  size?: 'sm' | 'md' | 'lg';
  active?: boolean;
  className?: string;
}) {
  const dims = { sm: 'size-7 rounded-lg', md: 'size-9 rounded-xl', lg: 'size-11 rounded-2xl' }[size];
  return (
    <span
      className={cn(
        'inline-grid shrink-0 place-items-center',
        dims,
        active ? 'bg-white/20 text-white' : (TONES[n] ?? 'bg-muted text-muted-foreground'),
        className,
      )}
    >
      <Icon n={n} className={size === 'lg' ? 'size-6' : size === 'sm' ? 'size-4' : 'size-5'} />
    </span>
  );
}

import { ActivityEntry, Client, Expense, Invoice, Member, PageKey, Permissions, Role, Settings } from '@/shared/types/index';
import {
  Ads,
  Content,
  ContentType,
  Format,
  MarketingPlan,
  PaymentKind,
  Stage,
  StageEvent,
  StageKey,
  WorkTask,
} from '@/features/marketing/types';
import { addHours, toDay, toISO } from '@/shared/lib/dates';
import type { Meeting, SalesLead } from '@/features/sales/types';
import { buildSalesSeed } from './seedSales';
import { buildPayrollSeed } from './seedPayroll';
import type { PayrollData } from '@/features/payroll/types';
import { DEFAULT_PILLARS, DONE, STAGE_ACTIONS, STAGE_FLOW, defaultStages } from '@/features/marketing/lib/content';

export const PAGE_KEYS: { key: PageKey; label: string }[] = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'clients', label: 'Clients' },
  { key: 'leads', label: 'Leads · Leads' },
  { key: 'meetings', label: 'Leads · Meetings & Calls' },
  { key: 'plans', label: 'Marketing · Plans' },
  { key: 'calendar', label: 'Marketing · Calendar' },
  { key: 'content', label: 'Marketing · Content' },
  { key: 'ads', label: 'Marketing · Ads & Leads' },
  { key: 'tasks', label: 'Marketing · Tasks' },
  { key: 'members', label: 'Team · Members' },
  { key: 'roles', label: 'Team · Roles & Access' },
  { key: 'billing', label: 'Billing' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'payroll', label: 'Payroll · Payroll' },
  { key: 'payments', label: 'Payroll · Payment Tracking' },
  { key: 'reports', label: 'Reports' },
  { key: 'activity', label: 'Activity Log' },
  { key: 'settings', label: 'Settings' },
];

export const perms = (spec: Partial<Record<PageKey, string>> | 'all'): Permissions => {
  const out = {} as Permissions;
  for (const { key } of PAGE_KEYS) {
    const s = spec === 'all' ? 'vced' : (spec[key] ?? '');
    out[key] = { view: s.includes('v'), create: s.includes('c'), edit: s.includes('e'), delete: s.includes('d') };
  }
  return out;
};

/** Sales team: works on leads and meetings only. */
export const SALES_ROLE = (): Role => ({
  id: 'r_sales',
  name: 'Sales Executive',
  level: 'team',
  permissions: perms({ dashboard: 'v', leads: 'vce', meetings: 'vce' }),
});

export interface DB {
  members: Member[];
  roles: Role[];
  clients: Client[];
  plans: MarketingPlan[];
  contents: Content[];
  invoices: Invoice[];
  /** Other work created on the Tasks page. */
  tasks: WorkTask[];
  /** Sales leads. Separate from clients. */
  leads: SalesLead[];
  meetings: Meeting[];
  /** Pay rates, pay setup, earnings and payouts for our people. */
  payroll: PayrollData;
  expenses: Expense[];
  activity: ActivityEntry[];
  settings: Settings;
  sessionUserId: string | null;
}

export const defaultSettings = (): Settings => ({
  companyName: 'NEXO',
  email: 'hello@nexo.com',
  phone: '',
  address: '',
  templates: [
    { type: 'Basic', posts: 4, reels: 8, stories: 8, totalCost: 15000, adsAmount: 2500, postingDays: ['Tue', 'Thu'] },
    {
      type: 'Medium',
      posts: 6,
      reels: 12,
      stories: 12,
      totalCost: 20000,
      adsAmount: 3500,
      postingDays: ['Mon', 'Wed', 'Fri'],
    },
    {
      type: 'Advanced',
      posts: 10,
      reels: 16,
      stories: 20,
      totalCost: 30000,
      adsAmount: 5000,
      postingDays: ['Mon', 'Wed', 'Fri'],
    },
  ],
});

/** A stand-in payment screenshot for the demo data. */
function demoProof(amount: number, kind: PaymentKind, date: string) {
  const label = { advance: 'Advance', balance: 'Service fee', ads: 'Ads budget' }[kind];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="640" viewBox="0 0 360 640">
<rect width="360" height="640" fill="#f4f6fb"/><rect x="24" y="80" width="312" height="420" rx="18" fill="#fff" stroke="#dfe3ec"/>
<circle cx="180" cy="160" r="36" fill="#16a34a"/><path d="M163 160l12 12 22-24" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<text x="180" y="240" font-family="Arial" font-size="18" fill="#475569" text-anchor="middle">Payment successful</text>
<text x="180" y="290" font-family="Arial" font-size="34" font-weight="700" fill="#0f172a" text-anchor="middle">&#8377;${amount.toLocaleString('en-IN')}</text>
<text x="180" y="340" font-family="Arial" font-size="15" fill="#64748b" text-anchor="middle">To NEXO Digital · ${label}</text>
<text x="180" y="370" font-family="Arial" font-size="15" fill="#64748b" text-anchor="middle">${date}</text>
<text x="180" y="560" font-family="Arial" font-size="12" fill="#94a3b8" text-anchor="middle">Demo screenshot</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function buildSeed(): DB {
  const now = new Date();
  const D = (n: number) => toDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));
  const T = (n: number, hh: number, mm = 0) => `${D(n)}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;

  const team = { dashboard: 'v', calendar: 'v', content: 've', tasks: 'v', meetings: 'v' };
  const roles: Role[] = [
    { id: 'r_admin', name: 'Admin', system: true, level: 'admin', permissions: perms('all') },
    {
      id: 'r_lead',
      name: 'Team Lead / Manager',
      level: 'lead',
      permissions: perms({
        dashboard: 'v',
        clients: 'vce',
        plans: 'vced',
        calendar: 'vced',
        content: 'vced',
        ads: 'vced',
        tasks: 'vced',
        leads: 'vced',
        meetings: 'vced',
        members: 'v',
        reports: 'v',
        activity: 'v',
        billing: 'v',
        expenses: 'v',
      }),
    },
    { id: 'r_script', name: 'Script Writer', level: 'team', permissions: perms(team) },
    { id: 'r_shoot', name: 'Shoot Coordinator / Cameraman', level: 'team', permissions: perms(team) },
    { id: 'r_editor', name: 'Editor / Designer', level: 'team', permissions: perms(team) },
    { id: 'r_smm', name: 'Social Media Manager', level: 'team', permissions: perms({ ...team, ads: 'vce' }) },
    { id: 'r_ads', name: 'Ads Specialist', level: 'team', permissions: perms({ ...team, ads: 'vce' }) },
    {
      id: 'r_finance',
      name: 'Finance',
      level: 'team',
      permissions: perms({
        dashboard: 'v',
        clients: 'v',
        plans: 'v',
        billing: 'vced',
        expenses: 'vced',
        reports: 'v',
        meetings: 'v',
        payroll: 'vced',
        payments: 'vced',
      }),
    },
    SALES_ROLE(),
  ];

  const mem = (id: string, name: string, roleId: string, worksOn: StageKey[], unavailable: string[] = []): Member => ({
    id,
    name,
    email: `${name.toLowerCase()}@nexo.com`,
    phone: '98' + Math.floor(10000000 + Math.random() * 89999999),
    roleId,
    active: true,
    worksOn,
    unavailable,
  });
  const members: Member[] = [
    mem('m_aarav', 'Aarav', 'r_admin', ['publish']),
    mem('m_vikram', 'Vikram', 'r_lead', ['script', 'shoot', 'publish']),
    mem('m_diya', 'Diya', 'r_script', ['script']),
    mem('m_karan', 'Karan', 'r_shoot', ['shoot'], [D(2)]),
    mem('m_rohit', 'Rohit', 'r_shoot', ['shoot']),
    mem('m_meera', 'Meera', 'r_editor', ['edit']),
    mem('m_sana', 'Sana', 'r_editor', ['edit']),
    mem('m_isha', 'Isha', 'r_editor', ['design']),
    mem('m_nisha', 'Nisha', 'r_smm', ['publish']),
    mem('m_arjun', 'Arjun', 'r_ads', []),
    mem('m_priya', 'Priya', 'r_finance', []),
    mem('m_rahul', 'Rahul', 'r_sales', []),
  ];
  members[0].email = 'admin@nexo.com';
  members[1].email = 'lead@nexo.com';

  let clientNo = 0;
  const cl = (
    id: string,
    businessName: string,
    shortCode: string,
    active: boolean,
    contactName: string,
    phone: string,
    email: string,
    address: string,
    team: [string, string] = ['', ''],
  ): Client => ({
    id,
    shortCode,
    active,
    teamContactName: team[0],
    teamContactPhone: team[1],
    code: `CL-${String(++clientNo).padStart(4, '0')}`,
    businessName,
    contactName,
    phone,
    email,
    address,
    gst: '',
    notes: '',
    pillars: [...DEFAULT_PILLARS],
    driveLink: `https://drive.google.com/drive/folders/nexo-${shortCode.toLowerCase()}`,
    services: ['marketing'],
    createdAt: D(-120),
  });
  const social = (platform: string, handle: string): NonNullable<Client['socials']>[number] => ({
    id: `soc_${platform.toLowerCase().replace(/\W/g, '')}_${handle.replace(/\W/g, '')}`,
    platform,
    handle,
    password: 'Demo@1234',
  });
  const clients: Client[] = [
    cl('c_bloom', 'Bloom Cafe', 'BLOOM', true, 'Ritika Shah', '98765 43210', 'ritika@bloomcafe.in', 'MG Road, Pune', [
      'Sameer Patil (cafe manager)',
      '98220 11223',
    ]),
    cl('c_fitzone', 'FitZone Gym', 'FITZONE', false, 'Manoj Rao', '99887 76655', 'manoj@fitzone.in', 'Koramangala, Bengaluru'),
    cl('c_urban', 'Urban Salon', 'URBAN', true, 'Neha Jain', '91234 56789', 'neha@urbansalon.in', 'Bandra, Mumbai'),
  ];
  clients[0].socials = [
    social('Instagram', '@bloomcafe.pune'),
    social('Facebook', 'Bloom Cafe Pune'),
    social('Google Business', 'Bloom Cafe, MG Road'),
  ];
  clients[2].socials = [social('Instagram', '@urbansalon.bandra'), social('YouTube', '@UrbanSalonMumbai')];

  const plan = (
    id: string,
    clientId: string,
    type: MarketingPlan['type'],
    note: string,
    q: [number, number, number],
    fee: number,
    ads: number,
    days: MarketingPlan['postingDays'],
    st: number,
    e: number,
    status: MarketingPlan['status'],
    pays: [PaymentKind, number, number][],
  ): MarketingPlan => {
    return {
      id,
      clientId,
      type,
      note,
      posts: q[0],
      reels: q[1],
      stories: q[2],
      totalCost: fee,
      adsAmount: ads,
      postingDays: days,
      startDate: D(st),
      endDate: D(e),
      status,
      balanceDueDate: D(st + 15),
      payments: pays.map(([kind, amount, day], i) => ({
        id: `${id}_pay${i + 1}`,
        kind,
        amount,
        at: T(st + day, 11),
        by: i % 2 ? 'm_priya' : 'm_aarav',
        method: i % 3 === 2 ? 'Bank transfer' : 'UPI',
        reference: `UTR${(483920 + i * 7713 + fee).toString().slice(0, 6)}`,
        proof: demoProof(amount, kind, D(st + day)),
        proofName: `payment-${i + 1}.png`,
        note: '',
      })),
      createdAt: D(st),
    };
  };
  const plans: MarketingPlan[] = [
    plan('p_bloom2', 'c_bloom', 'Basic', '', [4, 8, 8], 15000, 2500, ['Tue', 'Thu'], -90, -60, 'Completed', [
      ['advance', 7500, 0],
      ['ads', 2500, 0],
      ['balance', 7500, 15],
    ]),
    // Paid less than half up front, then part of the rest; extra ads money later for a second run.
    plan('p_bloom', 'c_bloom', 'Medium', '', [6, 12, 12], 20000, 3500, ['Mon', 'Wed', 'Fri'], -13, 17, 'Active', [
      ['advance', 8000, 0],
      ['ads', 3500, 0],
      ['balance', 5000, 9],
      ['ads', 3000, 10],
    ]),
    plan('p_fit', 'c_fitzone', 'Medium', '', [6, 12, 12], 20000, 3500, ['Mon', 'Thu'], -170, -140, 'Completed', [
      ['advance', 10000, 0],
      ['ads', 3500, 1],
      ['balance', 10000, 14],
    ]),
    plan('p_fit2', 'c_fitzone', 'Basic', '', [4, 8, 8], 15000, 2500, ['Tue', 'Fri'], 2, 32, 'Active', []),
    plan('p_urban', 'c_urban', 'Custom', 'Festive season: more reels', [4, 14, 10], 24000, 5000, ['Tue', 'Fri'], -20, 10, 'Active', [
      ['advance', 12000, 0],
      ['ads', 5000, 0],
      ['balance', 6000, 8],
      ['balance', 6000, 16],
    ]),
  ];

  /** Fill a stage with work that matches its status, plus the status history that led there. */
  const fill = (c: Content, sg: Stage, status: string, who: string[], lateH: number): Stage => {
    const flow = STAGE_FLOW[sg.key];
    const idx = Math.max(0, flow.indexOf(status));
    const by = who[0] ?? 'm_vikram';
    const nowISO = toISO(now);
    const past = (t: string) => (t > nowISO ? addHours(nowISO, -2) : t);
    const done = status === DONE;
    const end = done ? addHours(sg.plannedAt, lateH) : past(addHours(sg.plannedAt, -4));
    const step = (i: number) => past(addHours(end, -(idx - i) * 6));
    const history: StageEvent[] = flow.slice(0, idx).map((from, i) => ({
      at: step(i + 1),
      type: 'Status',
      from: sg.plannedAt,
      reason: '',
      fromStatus: from,
      toStatus: flow[i + 1],
      action: STAGE_ACTIONS[sg.key].find((a) => a.from === from && a.to === flow[i + 1] && !a.back)?.label,
      by: flow[i + 1] === 'Client review' || (sg.key === 'shoot' && flow[i + 1] === DONE) ? 'm_vikram' : by,
    }));
    const out: Stage = { ...sg, status, assigneeIds: who.length ? who : sg.assigneeIds, history, actualAt: done ? step(idx) : undefined };
    const at = (s: string) => history.find((h) => h.toStatus === s)?.at;
    if (sg.key === 'script')
      out.script = {
        text: idx > 0 ? `Hook: ${c.name}.\nShot 1: wide intro.\nShot 2: close-ups.\nCTA: Visit us today.` : '',
        docLink: idx > 0 ? `https://docs.google.com/document/d/${c.id}-script` : '',
        refLinks: '',
        approvedBy: idx >= 3 ? 'm_vikram' : undefined,
        approvedAt: idx >= 3 ? at('Client review') : undefined,
      };
    if (sg.key === 'shoot' && idx >= 1)
      out.plan = {
        alternateAt: '',
        location: 'Client outlet',
        personName: '',
        personPhone: '',
        personAvailable: idx >= 1,
        clientAvailable: idx >= 2,
        equipmentAvailable: idx >= 2,
        equipmentNote: '',
        estimatedCost: 1500,
        coveredIds: [],
      };
    if (sg.key === 'shoot' && idx >= 4)
      out.capture = {
        footageTypes: ['Camera'],
        driveLink: `https://drive.google.com/drive/folders/${c.id}-raw`,
        folderName: `Nexo Footage / ${c.clientId} / ${sg.plannedAt.slice(0, 10)}`,
        files: 24,
        uploadedBy: by,
        uploadedAt: at('Files uploaded'),
        checkedBy: idx >= 5 ? 'm_vikram' : undefined,
        checkedAt: idx >= 5 ? at(DONE) : undefined,
      };
    if (sg.key === 'edit' || sg.key === 'design') {
      out.work = {
        beforeLink: `https://drive.google.com/drive/folders/${c.id}-raw`,
        afterLink: `https://drive.google.com/drive/folders/${c.id}-edited`,
        scriptLink: `https://docs.google.com/document/d/${c.id}-script`,
        versions:
          idx >= 2
            ? [{ no: 1, link: `https://drive.google.com/file/d/${c.id}-v1`, notes: 'First draft', by, at: at('Team review') ?? step(2) }]
            : [],
        corrections: [],
        client: idx >= 4 ? 'Approved' : 'Pending',
        clientNote: '',
        clientAt: idx >= 4 ? step(4) : undefined,
        sharedWithSmmAt: idx >= 4 ? step(4) : undefined,
      };
    }
    return out;
  };

  let contentNo = 0;
  const mk = (
    id: string,
    planId: string,
    clientId: string,
    name: string,
    format: Format,
    generalPost: boolean,
    pillar: string,
    contentType: ContentType,
    pubOffsetDays: number,
    hh: number,
    statuses: Partial<Record<StageKey, string>>,
    who: Partial<Record<StageKey, string[]>>,
    ads?: Partial<Ads> & { amount: number },
    lateH = 0,
  ): Content => {
    const publishAt = T(pubOffsetDays, hh);
    const base: Content = {
      id,
      code: `CT-${String(++contentNo).padStart(4, '0')}`,
      planId,
      clientId,
      name,
      pillar,
      format,
      contentType,
      generalPost,
      managerId: 'm_vikram',
      teamIds: [],
      stages: [],
      createdAt: D(-14),
      publish: {
        scheduledAt: publishAt,
        reminder: '1 day before',
        status: 'Not prepared',
        platforms: [],
        caption: '',
        hashtags: '',
        liveLink: '',
        changes: [],
      },
      ads: ads
        ? { enabled: true, startAt: addHours(publishAt, 1), endAt: addHours(publishAt, 73), status: 'Set up', leads: [], ...ads }
        : { enabled: false, amount: 0, startAt: '', endAt: '', status: 'Not started', leads: [] },
    };
    base.stages = defaultStages(format, generalPost, publishAt, 'm_nisha').map((sg) =>
      fill(
        base,
        sg,
        statuses[sg.key] ?? STAGE_FLOW[sg.key][0],
        who[sg.key] ?? (sg.key === 'publish' ? ['m_nisha'] : []),
        sg.key === 'edit' ? lateH : 0,
      ),
    );
    const pub = base.stages.find((x) => x.key === 'publish')!;
    base.publish.status = pub.status === DONE ? 'Posted' : pub.status === 'Scheduled' ? 'Scheduled' : 'Not prepared';
    if (pub.status !== 'Not started') {
      base.publish.platforms = ['Instagram', 'Facebook'];
      base.publish.caption = `${name} ✨`;
      base.publish.hashtags = '#nexo #local';
    }
    if (pub.status === DONE) {
      base.publish.liveLink = `https://instagram.com/p/${id}`;
      base.publish.postedAt = pub.actualAt;
    }
    if (base.id === 'k11') pub.delayReason = 'Client asked to hold the post';
    base.teamIds = [...new Set(base.stages.flatMap((x) => x.assigneeIds))];
    return base;
  };

  const DONE_ALL = { script: DONE, shoot: DONE, edit: DONE, design: DONE, publish: DONE };
  const contents: Content[] = [
    mk(
      'k1',
      'p_bloom',
      'c_bloom',
      'Winter menu reel',
      'reel',
      false,
      'Product',
      'Promotional',
      -9,
      18,
      DONE_ALL,
      { script: ['m_diya'], shoot: ['m_karan'], edit: ['m_meera'] },
      {
        amount: 2500,
        status: 'Completed',
        results: {
          reach: 18400,
          impressions: 31200,
          clicks: 620,
          spend: 2480,
          leadsCount: 14,
          convertedCount: 5,
          notes: 'Strong weekend response',
        },
        runs: [
          {
            no: 1,
            amount: 1000,
            startAt: T(-16, 10),
            endAt: T(-14, 10),
            results: {
              reach: 7200,
              impressions: 11800,
              clicks: 210,
              spend: 990,
              leadsCount: 6,
              convertedCount: 2,
              notes: 'Test run',
            },
            closedAt: T(-13, 12),
            closedBy: 'm_nisha',
          },
        ],
        leads: [
          { id: 'l1', name: 'Ankit Mehta', phone: '90000 11111', email: '', source: 'Meta lead form', status: 'Converted', notes: '' },
          { id: 'l2', name: 'Sneha P', phone: '90000 22222', email: '', source: 'Meta lead form', status: 'Contacted', notes: '' },
        ],
      },
      3,
    ),
    mk('k2', 'p_bloom', 'c_bloom', 'Christmas offer poster', 'poster', true, 'Offers', 'Offer', -5, 11, DONE_ALL, {
      script: ['m_diya'],
      design: ['m_isha'],
    }),
    mk(
      'k3',
      'p_bloom',
      'c_bloom',
      'Barista behind-the-scenes',
      'reel',
      false,
      'Behind the scenes',
      'Brand Awareness',
      -2,
      17,
      { script: DONE, shoot: 'Planning' },
      { script: ['m_diya'], shoot: ['m_karan'], edit: ['m_sana'] },
    ),
    mk(
      'k4',
      'p_bloom',
      'c_bloom',
      'New dessert reel',
      'reel',
      false,
      'Product',
      'Showcase',
      2,
      18,
      { script: DONE, shoot: 'Shooting' },
      { script: ['m_diya'], shoot: ['m_rohit'], edit: ['m_meera'] },
      { amount: 1500 },
    ),
    mk(
      'k5',
      'p_bloom',
      'c_bloom',
      'Weekend brunch poster',
      'poster',
      true,
      'Offers',
      'Promotional',
      4,
      10,
      { script: DONE, design: 'Designing' },
      { script: ['m_diya'], design: ['m_isha'] },
    ),
    mk(
      'k6',
      'p_bloom',
      'c_bloom',
      'Gift card announcement',
      'story',
      true,
      'Offers',
      'General',
      6,
      12,
      { script: 'Team review' },
      { script: ['m_diya'] },
    ),
    mk(
      'k7',
      'p_bloom',
      'c_bloom',
      'New Year countdown reel',
      'reel',
      false,
      'Festival',
      'Festival',
      16,
      20,
      {},
      { script: ['m_diya'] },
      { amount: 1000 },
    ),
    mk(
      'k8',
      'p_urban',
      'c_urban',
      'Bridal makeover reel',
      'reel',
      false,
      'Customer stories',
      'Showcase',
      1,
      19,
      { script: DONE, shoot: DONE, edit: 'Editing' },
      { script: ['m_diya'], shoot: ['m_rohit'], edit: ['m_sana'] },
      { amount: 2500, status: 'Running' },
    ),
    mk(
      'k9',
      'p_urban',
      'c_urban',
      'Hair spa offer ad',
      'reel',
      false,
      'Offers',
      'Advertisement',
      5,
      18,
      { script: 'Client review' },
      { script: ['m_diya'], shoot: ['m_karan'] },
      { amount: 2000 },
    ),
    mk('k10', 'p_urban', 'c_urban', 'Salon tour poster', 'poster', true, 'Behind the scenes', 'Brand Awareness', -7, 12, DONE_ALL, {
      script: ['m_diya'],
      design: ['m_isha'],
    }),
    mk(
      'k11',
      'p_urban',
      'c_urban',
      'Diwali greetings story',
      'story',
      true,
      'Festival',
      'Festival',
      -1,
      9,
      { script: DONE, edit: DONE, publish: 'Preparing' },
      { script: ['m_diya'], edit: ['m_meera'] },
    ),
  ];

  const inv = (
    id: string,
    number: string,
    clientId: string,
    planId: string,
    amount: number,
    issue: number,
    due: number,
    paid: number,
  ): Invoice => ({
    id,
    number,
    clientId,
    planId,
    amount,
    issueDate: D(issue),
    dueDate: D(due),
    note: '',
    payments: paid ? [{ id: id + 'p', date: D(issue + 2), amount: paid, method: 'UPI', note: '' }] : [],
  });
  const invoices: Invoice[] = [
    inv('i1', 'INV-001', 'c_bloom', 'p_bloom2', 15000, -90, -75, 15000),
    inv('i2', 'INV-002', 'c_fitzone', 'p_fit', 20000, -170, -155, 20000),
    inv('i3', 'INV-003', 'c_bloom', 'p_bloom', 20000, -13, 2, 10000),
    inv('i4', 'INV-004', 'c_urban', 'p_urban', 24000, -20, -5, 24000),
  ];
  const ex = (
    id: string,
    d: number,
    category: string,
    description: string,
    amount: number,
    clientId?: string,
    planId?: string,
  ): Expense => ({ id, date: D(d), category, description, amount, clientId, planId });
  const expenses: Expense[] = [
    ex('e1', -9, 'Ads spend', 'Winter menu reel ads', 2480, 'c_bloom', 'p_bloom'),
    ex('e2', -5, 'Ads spend', 'Christmas offer ads', 1490, 'c_bloom', 'p_bloom'),
    ex('e3', -10, 'Equipment', 'Lighting rental', 3500, 'c_bloom', 'p_bloom'),
    ex('e4', -3, 'Freelancer', 'Voice-over artist', 2000, 'c_urban', 'p_urban'),
    ex('e5', -20, 'Software', 'Editing software subscription', 1800),
  ];

  const activity: ActivityEntry[] = [
    {
      id: 'a1',
      at: T(-13, 10, 12),
      userId: 'm_aarav',
      action: 'Created plan',
      entity: 'Plan',
      entityId: 'p_bloom',
      detail: 'Advanced plan for Bloom Cafe',
    },
    {
      id: 'a2',
      at: T(-4, 9, 40),
      userId: 'm_vikram',
      action: 'Postponed shoot',
      entity: 'Content',
      entityId: 'k3',
      detail: 'Barista behind-the-scenes: cameraman unavailable',
    },
  ];

  // Other work, made on the Tasks page.
  const tasks: WorkTask[] = [
    {
      id: 't1',
      title: 'Collect new logo and brand colours',
      details: 'Ask Ritika for the logo files (PNG + AI) and the brand colour codes for the new menu designs.',
      clientId: 'c_bloom',
      assigneeIds: ['m_nisha'],
      createdBy: 'm_vikram',
      createdAt: T(-2, 10),
      dueAt: T(1, 18),
      priority: 'High',
      check: false,
      state: 'todo',
      history: [{ at: T(-2, 10), by: 'm_vikram', action: 'Created the task' }],
    },
    {
      id: 't2',
      title: 'Update the agency portfolio reel',
      details: 'Add the best 5 clips from December work. Keep it under 45 seconds.',
      assigneeIds: ['m_sana'],
      createdBy: 'm_aarav',
      createdAt: T(-4, 11),
      dueAt: T(3, 17),
      priority: 'Normal',
      check: true,
      state: 'working',
      history: [
        { at: T(-4, 11), by: 'm_aarav', action: 'Created the task' },
        { at: T(-3, 10), by: 'm_sana', action: 'Started work' },
      ],
    },
    {
      id: 't3',
      title: 'Renewal call with Urban Salon',
      details: 'Plan ends this month. Share results and the renewal offer.',
      clientId: 'c_urban',
      assigneeIds: ['m_vikram'],
      createdBy: 'm_aarav',
      createdAt: T(-1, 9),
      dueAt: T(2, 12),
      priority: 'Urgent',
      check: false,
      state: 'todo',
      history: [{ at: T(-1, 9), by: 'm_aarav', action: 'Created the task' }],
    },
  ];

  const { leads, meetings } = buildSalesSeed();

  return {
    members,
    roles,
    clients,
    plans,
    contents,
    invoices,
    tasks,
    leads,
    meetings,
    payroll: buildPayrollSeed(),
    expenses,
    activity,
    settings: defaultSettings(),
    sessionUserId: null,
  };
}

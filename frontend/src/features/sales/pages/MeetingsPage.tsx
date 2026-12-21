import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Phone, Plus, Search, Video, X } from 'lucide-react';
import type { Meeting } from '../types';
import { CATEGORY_STYLE, MEETING_CATEGORIES, MEETING_STATUSES, MEETING_STATUS_TONE } from '../constants';
import { meetingEnd, needsUpdate, withText } from '../lib/sales';
import { MeetingForm } from '../components/MeetingForm';
import { MeetingView } from '../components/MeetingView';
import { api } from '@/shared/api/index';
import { addDays, fmtDT, fmtTime, toDay, toISO, today } from '@/shared/lib/dates';
import { cn } from '@/shared/lib/cn';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useQuery } from '@/shared/hooks/useQuery';
import {
  Avatar,
  Button,
  Card,
  Empty,
  Filters,
  Input,
  PageHead,
  Pagination,
  Segmented,
  Select,
  StatCard,
  StatGrid,
  Table,
  Td,
  Th,
  Tr,
  usePagination,
} from '@/shared/ui';

const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function MeetingsPage() {
  const meetingsQ = useQuery(() => api.listMeetings());
  const leadsQ = useQuery(() => api.listSalesLeads());
  const { clients, members } = useAll();
  const { can } = useAuth();
  const [now] = useState(() => Date.now());
  const t = today();
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [day, setDay] = useState(t);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [kind, setKind] = useState('');
  const [status, setStatus] = useState('');
  const [withF, setWithF] = useState('');
  const [person, setPerson] = useState('');
  const [adding, setAdding] = useState<Partial<Meeting> | null>(null);
  const [openId, setOpenId] = useState('');

  const all = useMemo(() => meetingsQ.data ?? [], [meetingsQ.data]);
  const leadName = (id?: string) => (leadsQ.data ?? []).find((l) => l.id === id)?.name ?? 'Lead';
  const clientName = (id?: string) => clients.find((c) => c.id === id)?.businessName ?? 'Client';
  const name = (id: string) => members.find((m) => m.id === id)?.name ?? '—';
  const who = (m: Meeting) => withText(m, leadName, clientName);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return all
      .filter(
        (m) =>
          (!cat || m.category === cat) &&
          (!kind || m.kind === kind) &&
          (!status || (status === 'update' ? needsUpdate(m, now) : m.status === status)) &&
          (!withF || m.with === withF) &&
          (!person || m.attendeeIds.includes(person)) &&
          (!term || `${m.title} ${m.agenda} ${who(m)} ${m.contactName}`.toLowerCase().includes(term)),
      )
      .sort((a, b) => a.at.localeCompare(b.at));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, q, cat, kind, status, withF, person, now, leadsQ.data, clients]);
  const filtered = !!(q || cat || kind || status || withF || person);
  const clear = () => {
    setQ('');
    setCat('');
    setKind('');
    setStatus('');
    setWithF('');
    setPerson('');
  };

  // Numbers (all meetings I can see, not the filters).
  const todays = all.filter((m) => m.at.slice(0, 10) === t && m.status !== 'Cancelled').sort((a, b) => a.at.localeCompare(b.at));
  const upcoming = all.filter((m) => m.status === 'Scheduled' && new Date(m.at).getTime() > now).sort((a, b) => a.at.localeCompare(b.at));
  const week = upcoming.filter((m) => m.at.slice(0, 10) <= addDays(t, 7));
  const toUpdate = all.filter((m) => needsUpdate(m, now));
  const thisMonth = all.filter((m) => m.at.slice(0, 7) === t.slice(0, 7));
  const done = thisMonth.filter((m) => m.status === 'Completed');

  // Month grid, Monday first.
  const first = new Date(month);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
  const lastRow = cells.slice(35).every((d) => d.getMonth() !== month.getMonth()) ? 35 : 42;
  const byDay = new Map<string, Meeting[]>();
  for (const m of shown) byDay.set(m.at.slice(0, 10), [...(byDay.get(m.at.slice(0, 10)) ?? []), m]);
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const dayList = byDay.get(day) ?? [];

  const pg = usePagination([...shown].reverse(), [q, cat, kind, status, withF, person, view].join('|'));
  const opened = all.find((m) => m.id === openId);
  const mayAdd = can('meetings', 'create');

  return (
    <div>
      <PageHead
        title="Meetings & Calls"
        sub={`${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · client, team, project review, sales and follow-ups`}
      >
        {mayAdd && (
          <Button onClick={() => setAdding({})}>
            <Plus className="size-4" /> Schedule meeting
          </Button>
        )}
      </PageHead>

      <StatGrid>
        <StatCard
          icon="calendar"
          label="Today"
          value={todays.length}
          tone={todays.length ? 'warning' : 'default'}
          hint={todays[0] ? `First at ${fmtTime(todays[0].at)}` : undefined}
        />
        <StatCard icon="clock" label="Upcoming" value={week.length} hint="in the next 7 days" />
        <StatCard
          icon="alert"
          label="Need an update"
          value={toUpdate.length}
          tone={toUpdate.length ? 'danger' : 'default'}
          hint="time over, still Scheduled"
        />
        <StatCard icon="check" label="Completed this month" value={done.length} tone="success" hint={`of ${thisMonth.length} this month`} />
      </StatGrid>

      {todays.length > 0 && (
        <Card>
          <div className="flex items-center gap-2">
            <h3 className="m-0">Today</h3>
            <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning">{todays.length}</span>
            <span className="ml-auto text-xs text-muted-foreground">
              {todays.filter((m) => m.status === 'Completed').length} done ·{' '}
              {todays.filter((m) => m.status === 'Scheduled' && new Date(m.at).getTime() > now).length} still to come
            </span>
          </div>
          <MeetingList list={todays} who={who} name={name} now={now} onOpen={setOpenId} className="mt-3" />
        </Card>
      )}

      <Card>
        <Filters className="items-center">
          <div className="relative !min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="w-full pl-9"
              placeholder="Search meetings, lead, client or contact"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All categories</option>
            {MEETING_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">Meetings & calls</option>
            <option>Meeting</option>
            <option>Call</option>
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All status</option>
            <option value="update">Need an update</option>
            {MEETING_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Select value={withF} onChange={(e) => setWithF(e.target.value)}>
            <option value="">With anyone</option>
            <option value="lead">Leads</option>
            <option value="client">Clients</option>
            <option value="team">Our team only</option>
            <option value="outside">Outside contacts</option>
          </Select>
          <Select value={person} onChange={(e) => setPerson(e.target.value)}>
            <option value="">Any person</option>
            {members
              .filter((m) => m.active && all.some((x) => x.attendeeIds.includes(m.id)))
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </Select>
          {filtered && (
            <Button variant="ghost" size="sm" className="!min-w-0" onClick={clear}>
              <X className="size-4" /> Clear
            </Button>
          )}
          <span className="ml-auto !min-w-0">
            <Segmented
              value={view}
              onChange={setView}
              options={[
                ['calendar', 'Calendar'],
                ['list', 'List'],
              ]}
            />
          </span>
        </Filters>

        {view === 'calendar' ? (
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <Button variant="secondary" size="icon" aria-label="Previous month" onClick={() => shift(-1)}>
                  <ChevronLeft className="size-4" />
                </Button>
                <b className="min-w-[160px] text-center text-lg">{month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</b>
                <Button variant="secondary" size="icon" aria-label="Next month" onClick={() => shift(1)}>
                  <ChevronRight className="size-4" />
                </Button>
                {(month.getMonth() !== new Date().getMonth() || day !== t) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const d = new Date();
                      setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                      setDay(t);
                    }}
                  >
                    Today
                  </Button>
                )}
                <span className="ml-auto hidden flex-wrap gap-3 text-xs text-muted-foreground md:flex">
                  {MEETING_CATEGORIES.map((c) => (
                    <span key={c} className="flex items-center gap-1">
                      <span className={cn('size-2 rounded-full', CATEGORY_STYLE[c].dot)} /> {c}
                    </span>
                  ))}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {WD.map((w) => (
                  <div key={w} className="pb-1 text-center text-xs font-semibold text-muted-foreground">
                    {w}
                  </div>
                ))}
                {cells.slice(0, lastRow).map((d) => {
                  const k = toDay(d);
                  const items = byDay.get(k) ?? [];
                  const out = d.getMonth() !== month.getMonth();
                  return (
                    <button
                      key={k}
                      onClick={() => setDay(k)}
                      onDoubleClick={() => mayAdd && setAdding({ at: `${k}T10:00` })}
                      className={cn(
                        'flex min-h-[96px] min-w-0 flex-col gap-1 rounded-xl border bg-muted/70 p-1.5 text-left transition max-md:min-h-[64px]',
                        out && 'opacity-40',
                        k === day ? 'border-primary ring-2 ring-primary/30' : 'border-transparent hover:border-border',
                      )}
                    >
                      <span
                        className={cn(
                          'grid size-6 place-items-center rounded-full text-xs font-bold',
                          k === t && 'bg-primary text-primary-foreground',
                        )}
                      >
                        {d.getDate()}
                      </span>
                      {items.slice(0, 2).map((m) => (
                        <span
                          key={m.id}
                          className={cn(
                            'flex min-w-0 items-center gap-1 rounded-md bg-card px-1 py-0.5 text-[11px] max-md:hidden',
                            m.status === 'Cancelled' && 'line-through opacity-60',
                          )}
                        >
                          <span className={cn('size-1.5 shrink-0 rounded-full', CATEGORY_STYLE[m.category].dot)} />
                          <span className="shrink-0 text-muted-foreground">{fmtTime(m.at)}</span>
                          <span className="truncate font-medium">{m.title}</span>
                        </span>
                      ))}
                      {items.length > 2 && (
                        <span className="pl-1 text-[11px] text-muted-foreground max-md:hidden">+{items.length - 2} more</span>
                      )}
                      {items.length > 0 && (
                        <span className="flex gap-0.5 md:hidden">
                          {items.slice(0, 4).map((m) => (
                            <span key={m.id} className={cn('size-1.5 rounded-full', CATEGORY_STYLE[m.category].dot)} />
                          ))}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* The chosen day */}
              <div className="mt-4 rounded-xl border border-border p-3.5">
                <div className="flex items-center gap-2">
                  <b>{new Date(`${day}T00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</b>
                  {day === t && <span className="rounded-full bg-primary/12 px-2 py-0.5 text-xs font-semibold text-primary">Today</span>}
                  <span className="text-xs text-muted-foreground">
                    {dayList.length ? `${dayList.length} scheduled` : 'Nothing scheduled'}
                  </span>
                  {mayAdd && (
                    <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setAdding({ at: `${day}T10:00` })}>
                      <Plus className="size-4" /> Add on this day
                    </Button>
                  )}
                </div>
                {dayList.length > 0 && <MeetingList list={dayList} who={who} name={name} now={now} onOpen={setOpenId} className="mt-2.5" />}
              </div>
            </div>

            {/* Side: upcoming and how meetings went this month */}
            <div className="grid content-start gap-4">
              <div className="rounded-xl bg-muted/70 p-3.5">
                <b className="text-sm">Upcoming</b>
                {upcoming.length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">No upcoming meetings.</p>
                ) : (
                  <ul className="m-0 mt-2 grid list-none gap-1.5 p-0">
                    {upcoming.slice(0, 6).map((m) => (
                      <li key={m.id}>
                        <button
                          onClick={() => setOpenId(m.id)}
                          className="flex w-full items-start gap-2 rounded-lg bg-card p-2 text-left hover:ring-1 hover:ring-primary"
                        >
                          <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', CATEGORY_STYLE[m.category].dot)} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{m.title}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {fmtDT(m.at)} · {who(m)}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded-xl bg-muted/70 p-3.5">
                <b className="text-sm">This month</b>
                <div className="mt-2.5 grid gap-2.5">
                  {MEETING_STATUSES.map((s) => {
                    const n = thisMonth.filter((m) => m.status === s).length;
                    return (
                      <div key={s}>
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">{s}</span>
                          <b>{n}</b>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-card">
                          <div
                            className={cn(
                              'h-full rounded-full',
                              s === 'Completed'
                                ? 'bg-success'
                                : s === 'Scheduled'
                                  ? 'bg-primary'
                                  : s === 'Missed'
                                    ? 'bg-danger'
                                    : 'bg-muted-foreground',
                            )}
                            style={{ width: `${thisMonth.length ? (n / thisMonth.length) * 100 : 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : shown.length === 0 ? (
          <Empty>{all.length ? 'No meetings match these filters.' : 'No meetings yet.'}</Empty>
        ) : (
          <>
            <div className="overflow-auto">
              <Table>
                <thead>
                  <Tr>
                    <Th>When</Th>
                    <Th>Meeting</Th>
                    <Th>Category</Th>
                    <Th>With</Th>
                    <Th>Our people</Th>
                    <Th>Status</Th>
                  </Tr>
                </thead>
                <tbody>
                  {pg.pageRows.map((m) => (
                    <Tr key={m.id} className="cursor-pointer hover:[&>td]:bg-muted" onClick={() => setOpenId(m.id)}>
                      <Td className="whitespace-nowrap">
                        <b className="block text-sm">{fmtDT(m.at)}</b>
                        <span className="text-xs text-muted-foreground">{m.duration} min</span>
                      </Td>
                      <Td>
                        <span className="flex items-center gap-1.5 font-semibold">
                          {m.kind === 'Meeting' ? (
                            <Video className="size-3.5 text-muted-foreground" />
                          ) : (
                            <Phone className="size-3.5 text-muted-foreground" />
                          )}
                          {m.title}
                        </span>
                      </Td>
                      <Td>
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
                            CATEGORY_STYLE[m.category].chip,
                          )}
                        >
                          {m.category}
                        </span>
                      </Td>
                      <Td className="text-sm">{who(m)}</Td>
                      <Td>
                        <div className="flex -space-x-2" title={m.attendeeIds.map(name).join(', ')}>
                          {m.attendeeIds.slice(0, 4).map((id) => (
                            <Avatar key={id} name={name(id)} sm />
                          ))}
                        </div>
                      </Td>
                      <Td>
                        <StatusPill m={m} now={now} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
            <Pagination
              page={pg.page}
              pages={pg.pages}
              size={pg.size}
              total={pg.total}
              onPage={pg.setPage}
              onSize={pg.setSize}
              unit="meetings"
            />
          </>
        )}
      </Card>

      {adding && <MeetingForm defaults={adding} onClose={() => setAdding(null)} />}
      {opened && <MeetingView key={opened.id} m={opened} leadName={leadName} now={now} onClose={() => setOpenId('')} />}
    </div>
  );
}

function StatusPill({ m, now }: { m: Meeting; now: number }) {
  return needsUpdate(m, now) ? (
    <span className="rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-warning">Needs update</span>
  ) : (
    <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', MEETING_STATUS_TONE[m.status])}>
      {m.status}
    </span>
  );
}

/**
 * Agenda list for one day: one slim row per meeting, in time order, scrolling after about six rows.
 * The next meeting still to come is marked "Next"; finished ones are dimmed.
 */
function MeetingList({
  list,
  who,
  name,
  now,
  onOpen,
  className,
}: {
  list: Meeting[];
  who: (m: Meeting) => string;
  name: (id: string) => string;
  now: number;
  onOpen: (id: string) => void;
  className?: string;
}) {
  const nextId = list.find((m) => m.status === 'Scheduled' && new Date(m.at).getTime() > now)?.id;
  return (
    <ul className={cn('m-0 max-h-[340px] list-none divide-y divide-border overflow-auto rounded-xl border border-border p-0', className)}>
      {list.map((m) => {
        const past = m.status !== 'Scheduled' || meetingEnd(m) < now;
        const end = toISO(new Date(meetingEnd(m)));
        return (
          <li key={m.id}>
            <button
              onClick={() => onOpen(m.id)}
              className={cn(
                'grid w-full grid-cols-[92px_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 text-left transition hover:bg-muted md:grid-cols-[92px_minmax(0,1.4fr)_minmax(0,1fr)_auto_auto]',
                m.id === nextId && 'bg-primary/5',
              )}
            >
              <span className={cn('flex items-center gap-2 whitespace-nowrap', past && 'opacity-60')}>
                <span className={cn('h-8 w-1 shrink-0 rounded-full', CATEGORY_STYLE[m.category].dot)} />
                <span className="leading-tight">
                  <b className="block text-sm">{fmtTime(m.at)}</b>
                  <span className="text-[11px] text-muted-foreground">to {fmtTime(end)}</span>
                </span>
              </span>
              <span className={cn('min-w-0', past && 'opacity-70')}>
                <span className="flex items-center gap-1.5 text-sm font-semibold">
                  {m.kind === 'Meeting' ? (
                    <Video className="size-3.5 shrink-0 text-muted-foreground" />
                  ) : (
                    <Phone className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="truncate">{m.title}</span>
                  {m.id === nextId && (
                    <span className="shrink-0 rounded bg-primary px-1.5 text-[10px] font-bold text-primary-foreground uppercase">Next</span>
                  )}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {m.category} · {who(m)}
                </span>
              </span>
              <span className="hidden min-w-0 items-center gap-2 md:flex" title={m.attendeeIds.map(name).join(', ')}>
                <span className="flex shrink-0 -space-x-2">
                  {m.attendeeIds.slice(0, 3).map((id) => (
                    <Avatar key={id} name={name(id)} sm />
                  ))}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {m.attendeeIds.length > 3 ? `+${m.attendeeIds.length - 3} more` : m.attendeeIds.map(name).join(', ')}
                </span>
              </span>
              <span className="hidden text-xs text-muted-foreground md:block">{m.duration} min</span>
              <StatusPill m={m} now={now} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

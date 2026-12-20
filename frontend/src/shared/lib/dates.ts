const p2 = (n: number) => String(n).padStart(2, '0');

export const toISO = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;

export const toDay = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;

export const today = () => toDay(new Date());
/** Current local time with seconds and milliseconds, for records (keeps changes made in the same minute in order). */
export const stamp = (d = new Date()) => `${toISO(d)}:${p2(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, '0')}`;

export const dayOf = (s: string) => s.slice(0, 10);

export const timeOf = (s: string) => s.slice(11, 16);

export const addDays = (s: string, n: number) => {
  const d = new Date(s);
  d.setDate(d.getDate() + n);
  return s.length > 10 ? toISO(d) : toDay(d);
};

export const addHours = (s: string, n: number) => toISO(new Date(new Date(s).getTime() + n * 36e5));

export const fmtDate = (s?: string) =>
  s ? new Date(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export const fmtDay = (s?: string) => (s ? new Date(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—');

export const fmtTime = (s?: string) =>
  s && s.length > 10 ? new Date(s).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';

export const fmtDT = (s?: string) => (s ? `${fmtDay(s)}, ${fmtTime(s)}` : '—');

export const durationText = (ms: number) => {
  const m = Math.round(Math.abs(ms) / 6e4);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  const r = h % 24;
  return r ? `${d}d ${r}h` : `${d}d`;
};

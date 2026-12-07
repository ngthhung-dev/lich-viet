import { solarToLunar, jdFromDate, jdToDate, type LunarDate } from './lunar.ts';
import { HOLIDAYS, holidaysOn, type Holiday } from './holidays.ts';
import {
  parseIso, isoDate, pad, PRIORITY_LABEL, eventTimes, noteTimes, noteLeads, leadLabel, holidayTimes, ramTimes, type AppData, type PersonalEvent, type Note,
} from './model.ts';

export interface DayInfo {
  day: number;
  month: number;
  year: number;
  lunar: LunarDate;
}

export function dayInfo(day: number, month: number, year: number): DayInfo {
  return { day, month, year, lunar: solarToLunar(day, month, year) };
}

function daysInSolarMonth(month: number, year: number): number {
  return new Date(year, month, 0).getDate();
}

function isLastLunarDay(d: DayInfo): boolean {
  const n = jdToDate(jdFromDate(d.day, d.month, d.year) + 1);
  return solarToLunar(n.day, n.month, n.year).day === 1;
}

/** Sự kiện cá nhân có rơi vào ngày d không. */
export function eventOccursOn(e: PersonalEvent, d: DayInfo): boolean {
  if (e.calendar === 'solar') {
    if (e.repeat === 'none') return e.day === d.day && e.month === d.month && e.year === d.year;
    if (e.repeat === 'yearly' && e.month !== d.month) return false;
    if (e.repeat === 'yearly' && e.year > d.year) return false;
    const last = daysInSolarMonth(d.month, d.year);
    return e.day === d.day || (e.day > last && d.day === last);
  }
  const l = d.lunar;
  const dayMatch = e.day === l.day || (e.day === 30 && l.day === 29 && isLastLunarDay(d));
  if (!dayMatch) return false;
  if (e.repeat === 'none') return e.month === l.month && e.year === l.year && !!e.leap === l.leap;
  if (e.repeat === 'yearly') return e.month === l.month && !l.leap && l.year >= e.year;
  return true; // monthly theo âm
}

/** Số năm kể từ năm gốc (cho sự kiện lặp hằng năm). */
export function eventAge(e: PersonalEvent, d: DayInfo): number {
  if (e.repeat !== 'yearly' || !e.year) return 0;
  return (e.calendar === 'lunar' ? d.lunar.year : d.year) - e.year;
}

export function eventDateLabel(e: PersonalEvent): string {
  const base = `${e.day}/${e.month}`;
  if (e.calendar === 'lunar') {
    if (e.repeat === 'monthly') return `ngày ${e.day} âm hằng tháng`;
    return `${base}${e.leap ? ' nhuận' : ''} âm${e.repeat === 'none' ? ' năm ' + e.year : ''}`;
  }
  if (e.repeat === 'monthly') return `ngày ${e.day} hằng tháng`;
  return e.repeat === 'none' ? `${base}/${e.year}` : base;
}

// ---------- Ghi chú lặp lại ----------

export function isRepeating(n: Note): boolean {
  return !!n.date && !!n.repeat && n.repeat.kind !== 'none';
}

/** Ghi chú có rơi vào ngày d không (tính cả các lần lặp, từ ngày hiện tại của ghi chú trở đi). */
export function noteOccursOn(n: Note, d: DayInfo): boolean {
  if (!n.date) return false;
  const iso = isoDate(d.day, d.month, d.year);
  if (!isRepeating(n)) return iso === n.date;
  const r = n.repeat!;
  if (iso < n.date) return false;
  if (r.until && iso > r.until) return false;
  const a = parseIso(r.start && r.start <= n.date ? r.start : n.date);
  switch (r.kind) {
    case 'daily':
      return true;
    case 'weekly': {
      const wds = r.weekdays && r.weekdays.length ? r.weekdays : [new Date(a.year, a.month - 1, a.day).getDay()];
      return wds.includes(new Date(d.year, d.month - 1, d.day).getDay());
    }
    case 'everyN': {
      const step = Math.max(1, Math.floor(r.interval || 1));
      return (jdFromDate(d.day, d.month, d.year) - jdFromDate(a.day, a.month, a.year)) % step === 0;
    }
    case 'monthly': {
      const last = daysInSolarMonth(d.month, d.year);
      return d.day === a.day || (a.day > last && d.day === last);
    }
    case 'lunarMonthly': {
      const ld = solarToLunar(a.day, a.month, a.year).day;
      return d.lunar.day === ld || (ld === 30 && d.lunar.day === 29 && isLastLunarDay(d));
    }
    case 'yearly': {
      if (d.month !== a.month) return false;
      const last = daysInSolarMonth(d.month, d.year);
      return d.day === a.day || (a.day > last && d.day === last);
    }
  }
  return false;
}

/** Lần lặp kế tiếp sau ngày hiện tại của ghi chú ("YYYY-MM-DD"), hoặc null nếu đã hết. */
export function nextNoteDate(n: Note): string | null {
  if (!n.date || !isRepeating(n)) return null;
  const a = parseIso(n.date);
  const start = jdFromDate(a.day, a.month, a.year);
  const maxDays = n.repeat!.kind === 'everyN' ? Math.max(1, n.repeat!.interval || 1) + 1 : 400;
  for (let i = 1; i <= maxDays; i++) {
    const s = jdToDate(start + i);
    const iso = isoDate(s.day, s.month, s.year);
    if (n.repeat!.until && iso > n.repeat!.until) return null;
    if (noteOccursOn(n, dayInfo(s.day, s.month, s.year))) return iso;
  }
  return null;
}

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function noteRepeatLabel(n: Note): string {
  if (!isRepeating(n)) return '';
  const r = n.repeat!;
  const a = parseIso(r.start && r.start <= n.date! ? r.start : n.date!);
  let s = '';
  switch (r.kind) {
    case 'daily': s = 'Hằng ngày'; break;
    case 'weekly': {
      const wds = r.weekdays && r.weekdays.length ? r.weekdays : [new Date(a.year, a.month - 1, a.day).getDay()];
      s = 'Hằng tuần: ' + [1, 2, 3, 4, 5, 6, 0].filter((w) => wds.includes(w)).map((w) => WD[w]).join(', ');
      break;
    }
    case 'everyN': s = `Mỗi ${Math.max(1, r.interval || 1)} ngày`; break;
    case 'monthly': s = `Ngày ${a.day} hằng tháng`; break;
    case 'lunarMonthly': s = `Ngày ${solarToLunar(a.day, a.month, a.year).day} âm hằng tháng`; break;
    case 'yearly': s = `Hằng năm ${a.day}/${a.month}`; break;
  }
  if (r.until) {
    const u = parseIso(r.until);
    s += ` (đến ${u.day}/${u.month}/${u.year})`;
  }
  return s;
}

export interface DayItems {
  holidays: Holiday[];
  events: PersonalEvent[];
  notes: Note[];
}

export function itemsOn(data: AppData, d: DayInfo): DayItems {
  const iso = isoDate(d.day, d.month, d.year);
  return {
    holidays: holidaysOn(d.day, d.month, d.year),
    events: data.events.filter((e) => eventOccursOn(e, d)),
    notes: data.notes.filter((n) => n.date === iso || (isRepeating(n) && !n.done && noteOccursOn(n, d))),
  };
}

// ---------- Tính các lần nhắc sắp tới ----------

export interface Reminder {
  key: string;
  at: number;
  title: string;
  body: string;
}

function atTime(day: number, month: number, year: number, hhmm: string): number {
  const [h, m] = (hhmm || '08:00').split(':').map(Number);
  return new Date(year, month - 1, day, h || 0, m || 0, 0, 0).getTime();
}

function whenText(k: number): string {
  if (k === 0) return 'Hôm nay';
  if (k === 1) return 'Ngày mai';
  return `Còn ${k} ngày`;
}

function lunarText(l: LunarDate): string {
  return `${l.day}/${l.month}${l.leap ? ' nhuận' : ''} âm lịch`;
}

/** Các lần nhắc của ghi chú cho một ngày: mỗi giờ × mỗi mốc nhắc trước. Mốc "đúng giờ" giữ khóa cũ. */
function noteReminders(n: Note, t: { day: number; month: number; year: number }, iso: string, suffix: string): Reminder[] {
  const prio = n.priority ? ' (' + PRIORITY_LABEL[n.priority].toLowerCase() + ')' : '';
  const text = n.text.length > 180 ? n.text.slice(0, 180) + '…' : n.text;
  const out: Reminder[] = [];
  for (const tm of noteTimes(n)) {
    const at = atTime(t.day, t.month, t.year, tm);
    for (const lead of noteLeads(n)) {
      out.push({
        key: `n:${n.id}:${iso}:${tm}${lead ? '-' + lead : ''}`,
        at: at - lead * 60000,
        title: lead ? `Còn ${leadLabel(lead)}: Nhắc việc${prio}${suffix}` : `Nhắc việc${prio}${suffix}`,
        body: lead ? `Lúc ${tm} ${pad(t.day)}/${pad(t.month)} · ${text}` : text,
      });
    }
  }
  return out;
}

/**
 * Các lần nhắc có thời điểm trong khoảng [from, to] (ms).
 * Duyệt các ngày đích từ `from` tới `to` + số ngày nhắc trước lớn nhất.
 */
export function remindersBetween(data: AppData, from: number, to: number): Reminder[] {
  const s = data.settings;
  const out: Reminder[] = [];
  const maxBefore = Math.max(
    1,
    ...data.events.flatMap((e) => e.remindDays),
    ...(s.holidayRemind ? s.holidayRemindDays : [0]),
    ...data.notes.map((n) => Math.ceil(Math.max(...noteLeads(n)) / 1440)),
  );
  const start = new Date(from);
  const startJd = jdFromDate(start.getDate(), start.getMonth() + 1, start.getFullYear());
  const days = Math.ceil((to - from) / 86400000) + maxBefore + 1;
  const push = (r: Reminder) => {
    if (r.at >= from && r.at <= to) out.push(r);
  };

  for (let i = 0; i <= days; i++) {
    const t = jdToDate(startJd + i);
    const d = dayInfo(t.day, t.month, t.year);
    const iso = isoDate(t.day, t.month, t.year);
    const fireDate = (k: number) => jdToDate(startJd + i - k);

    for (const e of data.events) {
      if (!eventOccursOn(e, d)) continue;
      const age = eventAge(e, d);
      for (const k of e.remindDays) {
        const f = fireDate(k);
        const extra = age > 0 ? ` (${age} năm)` : '';
        // Giờ đầu giữ khóa cũ để không nhắc lại những lần đã nhắc; các giờ sau thêm "@giờ".
        eventTimes(e).forEach((tm, ti) => push({
          key: `e:${e.id}:${iso}:${k}${ti ? '@' + tm : ''}`,
          at: atTime(f.day, f.month, f.year, tm),
          title: `${whenText(k)}: ${e.title}${extra}`,
          body: `${t.day}/${t.month}/${t.year} (${lunarText(d.lunar)})${e.note ? ' · ' + e.note : ''}`,
        }));
      }
    }

    if (s.holidayRemind) {
      for (const h of holidaysOn(t.day, t.month, t.year)) {
        if (s.holidayMuted.includes(h.id)) continue;
        if (s.holidayMajorOnly && !h.major) continue;
        for (const k of s.holidayRemindDays) {
          const f = fireDate(k);
          holidayTimes(s).forEach((tm, ti) => push({
            key: `h:${h.id}:${iso}:${k}${ti ? '@' + tm : ''}`,
            at: atTime(f.day, f.month, f.year, tm),
            title: `${whenText(k)}: ${h.name}`,
            body: `${t.day}/${t.month}/${t.year} (${lunarText(d.lunar)})${h.dayOff ? ' · Ngày nghỉ lễ' : ''}`,
          }));
        }
      }
    }

    for (const n of data.notes) {
      if (!n.remind || n.done || !isRepeating(n) || !noteOccursOn(n, d)) continue;
      noteReminders(n, t, iso, ` · ${noteRepeatLabel(n)}`).forEach(push);
    }

    if (s.remindRam) {
      if (d.lunar.day === 1 || d.lunar.day === 15) {
        const name = d.lunar.day === 1 ? 'Mùng 1' : 'Rằm';
        const ks = s.ramRemindDayBefore ? [0, 1] : [0];
        for (const k of ks) {
          const f = fireDate(k);
          ramTimes(s).forEach((tm, ti) => push({
            key: `r:${iso}:${k}${ti ? '@' + tm : ''}`,
            at: atTime(f.day, f.month, f.year, tm),
            title: `${whenText(k)}: ${name} tháng ${d.lunar.month}${d.lunar.leap ? ' nhuận' : ''} âm lịch`,
            body: `${t.day}/${t.month}/${t.year}`,
          }));
        }
      }
    }
  }

  for (const n of data.notes) {
    if (!n.remind || n.done || !n.date || isRepeating(n)) continue;
    noteReminders(n, parseIso(n.date), n.date, '').forEach(push);
  }

  out.sort((a, b) => a.at - b.at);
  return out;
}

/** Danh sách ngày lễ + sự kiện sắp tới (để hiện ở trang chủ). */
export function upcoming(data: AppData, fromDay: DayInfo, days: number) {
  const startJd = jdFromDate(fromDay.day, fromDay.month, fromDay.year);
  const list: { date: DayInfo; offset: number; label: string; kind: 'holiday' | 'event' | 'note'; dayOff?: boolean; time?: string; id?: string }[] = [];
  // Ghi chú / nhắc nhở lặp lại (hằng ngày, hằng tuần…) chỉ hiện lần gần nhất để không lấp đầy danh sách.
  const seenNote = new Set<string>();
  for (let i = 0; i <= days; i++) {
    const t = jdToDate(startJd + i);
    const d = dayInfo(t.day, t.month, t.year);
    const iso = isoDate(t.day, t.month, t.year);
    const day: typeof list = [];
    for (const e of data.events) {
      if (eventOccursOn(e, d)) {
        const age = eventAge(e, d);
        day.push({ date: d, offset: i, label: e.title + (age > 0 ? ` (${age} năm)` : ''), kind: 'event' });
      }
    }
    for (const h of holidaysOn(t.day, t.month, t.year)) {
      day.push({ date: d, offset: i, label: h.name, kind: 'holiday', dayOff: h.dayOff });
    }
    const notes: typeof list = [];
    for (const n of data.notes) {
      if (n.done || !n.date || seenNote.has(n.id)) continue;
      if (!(n.date === iso || (isRepeating(n) && noteOccursOn(n, d)))) continue;
      seenNote.add(n.id);
      notes.push({ date: d, offset: i, label: n.text.split('\n')[0].slice(0, 120) || '(Ghi chú trống)', kind: 'note', time: n.remind ? noteTimes(n)[0] : undefined, id: n.id });
    }
    notes.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
    list.push(...day, ...notes);
  }
  return list;
}

export { HOLIDAYS };

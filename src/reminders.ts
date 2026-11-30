import { solarToLunar, jdFromDate, jdToDate, type LunarDate } from './lunar.ts';
import { HOLIDAYS, holidaysOn, type Holiday } from './holidays.ts';
import { parseIso, isoDate, type AppData, type PersonalEvent, type Note } from './model.ts';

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
    notes: data.notes.filter((n) => n.date === iso),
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
        push({
          key: `e:${e.id}:${iso}:${k}`,
          at: atTime(f.day, f.month, f.year, e.remindTime),
          title: `${whenText(k)}: ${e.title}${extra}`,
          body: `${t.day}/${t.month}/${t.year} (${lunarText(d.lunar)})${e.note ? ' · ' + e.note : ''}`,
        });
      }
    }

    if (s.holidayRemind) {
      for (const h of holidaysOn(t.day, t.month, t.year)) {
        if (s.holidayMuted.includes(h.id)) continue;
        if (s.holidayMajorOnly && !h.major) continue;
        for (const k of s.holidayRemindDays) {
          const f = fireDate(k);
          push({
            key: `h:${h.id}:${iso}:${k}`,
            at: atTime(f.day, f.month, f.year, s.holidayRemindTime),
            title: `${whenText(k)}: ${h.name}`,
            body: `${t.day}/${t.month}/${t.year} (${lunarText(d.lunar)})${h.dayOff ? ' · Ngày nghỉ lễ' : ''}`,
          });
        }
      }
    }

    if (s.remindRam) {
      if (d.lunar.day === 1 || d.lunar.day === 15) {
        const name = d.lunar.day === 1 ? 'Mùng 1' : 'Rằm';
        const ks = s.ramRemindDayBefore ? [0, 1] : [0];
        for (const k of ks) {
          const f = fireDate(k);
          push({
            key: `r:${iso}:${k}`,
            at: atTime(f.day, f.month, f.year, s.ramRemindTime),
            title: `${whenText(k)}: ${name} tháng ${d.lunar.month}${d.lunar.leap ? ' nhuận' : ''} âm lịch`,
            body: `${t.day}/${t.month}/${t.year}`,
          });
        }
      }
    }
  }

  for (const n of data.notes) {
    if (!n.remind || n.done || !n.date) continue;
    const p = parseIso(n.date);
    push({
      key: `n:${n.id}:${n.date}:${n.time ?? ''}`,
      at: atTime(p.day, p.month, p.year, n.time || '08:00'),
      title: 'Nhắc việc',
      body: n.text.length > 180 ? n.text.slice(0, 180) + '…' : n.text,
    });
  }

  out.sort((a, b) => a.at - b.at);
  return out;
}

/** Danh sách ngày lễ + sự kiện sắp tới (để hiện ở trang chủ). */
export function upcoming(data: AppData, fromDay: DayInfo, days: number) {
  const startJd = jdFromDate(fromDay.day, fromDay.month, fromDay.year);
  const list: { date: DayInfo; offset: number; label: string; kind: 'holiday' | 'event'; dayOff?: boolean }[] = [];
  for (let i = 0; i <= days; i++) {
    const t = jdToDate(startJd + i);
    const d = dayInfo(t.day, t.month, t.year);
    for (const e of data.events) {
      if (eventOccursOn(e, d)) {
        const age = eventAge(e, d);
        list.push({ date: d, offset: i, label: e.title + (age > 0 ? ` (${age} năm)` : ''), kind: 'event' });
      }
    }
    for (const h of holidaysOn(t.day, t.month, t.year)) {
      list.push({ date: d, offset: i, label: h.name, kind: 'holiday', dayOff: h.dayOff });
    }
  }
  return list;
}

export { HOLIDAYS };

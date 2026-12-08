// Dữ liệu cho widget (Windows và Android): hôm nay + các việc sắp tới (ngày nhớ, ghi chú, ngày lễ).
import { resolveColors, widgetSize, widgetLayout, clockLayout, WIDGET_TOKENS, SIZE_LIMITS } from './theme.ts';
import { widgetLook } from './widget-look.ts';
import { solarToLunar, yearCanChi, dayCanChi, jdFromDate, jdToDate, lunarMonthName } from './lunar.ts';
import { holidaysOn } from './holidays.ts';
import { dayInfo, eventOccursOn, eventAge, noteOccursOn, isRepeating } from './reminders.ts';
import { isoDate, noteTimes, pad, type AppData } from './model.ts';

export type WidgetKind = 'event' | 'note' | 'holiday';

export interface WidgetItem {
  /** Số ngày kể từ hôm nay (0 = hôm nay). */
  offset: number;
  /** "YYYY-MM-DD" */
  date: string;
  /** "HH:mm" với ghi chú có giờ. */
  time?: string;
  label: string;
  kind: WidgetKind;
  /** Ngày âm "d/m" (với ngày nhớ theo âm lịch). */
  lunar?: string;
  important?: boolean;
  /** Id gốc (để widget Android lọc trùng việc lặp). */
  id?: string;
  /** Việc lặp lại. */
  rep?: boolean;
}

export interface WidgetToday {
  day: number;
  month: number;
  year: number;
  weekday: string;
  lunarDay: number;
  lunarMonth: number;
  lunarText: string;
  /** "Tháng Mười", "Tháng Chạp"… */
  lunarMonthText: string;
  /** "Năm Bính Ngọ" */
  lunarYearText: string;
  /** "Tháng Kỷ Hợi" */
  canChi: string;
  holidays: string[];
}

const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

export function widgetToday(now = new Date()): WidgetToday {
  const d = now.getDate(), m = now.getMonth() + 1, y = now.getFullYear();
  const l = solarToLunar(d, m, y);
  return {
    day: d, month: m, year: y,
    weekday: WEEKDAYS[now.getDay()],
    lunarDay: l.day, lunarMonth: l.month,
    lunarText: `${l.day} tháng ${lunarMonthName(l.month, l.leap)} năm ${yearCanChi(l.year)}`,
    lunarMonthText: `Tháng ${lunarMonthName(l.month, l.leap)}`,
    lunarYearText: `Năm ${yearCanChi(l.year)}`,
    canChi: `Ngày ${dayCanChi(d, m, y)}`,
    holidays: holidaysOn(d, m, y).map((h) => h.name),
  };
}

/** Các việc trong `days` ngày tới (bắt đầu từ ngày thứ `from`), sắp theo ngày/giờ; tối đa `max` mục. Ngày lễ chỉ lấy ngày lễ lớn. */
export function widgetItems(data: AppData, now = new Date(), days = 30, max = 12, dedupe = true, from = 0): WidgetItem[] {
  const startJd = jdFromDate(now.getDate(), now.getMonth() + 1, now.getFullYear());
  const nowHm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const out: WidgetItem[] = [];
  // Việc lặp (tập thể dục hằng ngày, giỗ hằng tháng…) chỉ hiện lần gần nhất để danh sách không bị lấp đầy.
  const seen = new Set<string>();
  const once = (key: string) => !dedupe || (seen.has(key) ? false : (seen.add(key), true));
  for (let i = from; i <= days && out.length < max * 3; i++) {
    const t = jdToDate(startJd + i);
    const d = dayInfo(t.day, t.month, t.year);
    const iso = isoDate(t.day, t.month, t.year);
    for (const e of data.events) {
      if (!eventOccursOn(e, d) || !once('e' + e.id)) continue;
      const age = eventAge(e, d);
      out.push({
        offset: i, date: iso, kind: 'event', id: 'e' + e.id, rep: e.repeat !== 'none',
        label: e.title + (age > 0 ? ` (${age} năm)` : ''),
        lunar: e.calendar === 'lunar' ? `${d.lunar.day}/${d.lunar.month}` : undefined,
      });
    }
    for (const n of data.notes) {
      if (n.done || !n.date) continue;
      if (!(n.date === iso || (isRepeating(n) && noteOccursOn(n, d)))) continue;
      const times = noteTimes(n);
      // Việc lặp hôm nay đã qua hết giờ: hiện lần kế tiếp thay vì lần đã qua.
      if (dedupe && i === 0 && isRepeating(n) && n.remind && !times.some((x) => x >= nowHm)) continue;
      if (!once('n' + n.id)) continue;
      // Hôm nay: chỉ giờ chưa qua; ghi chú không nhắc thì không có giờ.
      const time = n.remind ? (i === 0 ? times.find((x) => x >= nowHm) ?? times[times.length - 1] : times[0]) : undefined;
      out.push({ offset: i, date: iso, time, kind: 'note', label: n.text.split('\n')[0].slice(0, 120), important: (n.priority ?? 0) > 0, id: 'n' + n.id, rep: isRepeating(n) });
    }
    for (const h of holidaysOn(t.day, t.month, t.year)) {
      if (!h.major) continue;
      out.push({ offset: i, date: iso, kind: 'holiday', label: h.name, id: 'h' + h.id + iso });
    }
  }
  const rank: Record<WidgetKind, number> = { event: 0, holiday: 1, note: 2 };
  out.sort((a, b) => a.offset - b.offset || (a.time ?? '').localeCompare(b.time ?? '') || rank[a.kind] - rank[b.kind]);
  return out.slice(0, max);
}

/** "Hôm nay", "Ngày mai", "T4 10/12". */
export function widgetWhen(it: WidgetItem): string {
  if (it.offset === 0) return 'Hôm nay';
  if (it.offset === 1) return 'Ngày mai';
  const [y, m, d] = it.date.split('-').map(Number);
  const wd = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(y, m - 1, d).getDay()];
  return `${wd} ${d}/${m}`;
}

/** Gói dữ liệu cho widget Android: việc trong 45 ngày tới (cả các lần lặp) + tên ngày lễ theo ngày. */
export function androidWidgetPayload(data: AppData, now = new Date()): string {
  // 45 ngày đầu: mọi lần lặp (widget tự bỏ lần đã qua khi app lâu chưa mở); xa hơn tới 1 năm: mỗi việc một lần, đủ số dòng người dùng chọn.
  const items = [...widgetItems(data, now, 45, 80, false), ...widgetItems(data, now, 365, SIZE_LIMITS.mobile.rows[1], true, 46)].map(({ offset: _o, ...rest }) => rest);
  const holidays: Record<string, string[]> = {};
  const startJd = jdFromDate(now.getDate(), now.getMonth() + 1, now.getFullYear());
  for (let i = 0; i <= 45; i++) {
    const t = jdToDate(startJd + i);
    const names = holidaysOn(t.day, t.month, t.year).map((h) => h.name);
    if (names.length) holidays[isoDate(t.day, t.month, t.year)] = names;
  }
  const lk = widgetLook(data.settings, 'mobile');
  const sets = lk.colors;
  const style = {
    theme: data.settings.theme,
    light: resolveColors(WIDGET_TOKENS, sets, 'light'),
    dark: resolveColors(WIDGET_TOKENS, sets, 'dark'),
    ...widgetSize(lk.size, 'mobile'),
    layout: widgetLayout(lk.layout),
    clockLayout: clockLayout(lk.clock),
  };
  return JSON.stringify({ v: 1, made: now.getTime(), items, holidays, style });
}

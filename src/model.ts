// Kiểu dữ liệu và lưu trữ. Dữ liệu là một object JSON, lưu qua adapter của từng nền tảng.
import type { ColorSets, WidgetSize, WidgetLayout, ClockLayout } from './theme.ts';
import type { WidgetLook } from './widget-look.ts';

export type CalendarKind = 'solar' | 'lunar';
export type Repeat = 'none' | 'yearly' | 'monthly';

/** Ngày quan trọng cá nhân (giỗ, sinh nhật, kỷ niệm...). */
export interface PersonalEvent {
  id: string;
  title: string;
  calendar: CalendarKind;
  day: number;
  month: number;
  /** Năm gốc (năm âm nếu calendar = lunar). Dùng cho sự kiện một lần và để tính "lần thứ mấy". */
  year: number;
  leap?: boolean;
  repeat: Repeat;
  /** Nhắc trước bao nhiêu ngày, ví dụ [0, 1, 7]. */
  remindDays: number[];
  /** Giờ nhắc "HH:mm" (giờ đầu tiên, giữ để tương thích dữ liệu cũ). */
  remindTime: string;
  /** Các giờ nhắc trong ngày, ví dụ ["07:00", "18:00"]. */
  remindTimes?: string[];
  note?: string;
  color?: string;
  /** Lần sửa cuối (ms), dùng khi đồng bộ giữa các máy. */
  updatedAt?: number;
}

export type NoteRepeatKind = 'none' | 'daily' | 'weekly' | 'everyN' | 'monthly' | 'lunarMonthly' | 'yearly';

export interface NoteRepeat {
  kind: NoteRepeatKind;
  /** Các thứ trong tuần (0 = Chủ nhật ... 6 = Thứ bảy) khi kind = weekly. */
  weekdays?: number[];
  /** Số ngày giữa hai lần khi kind = everyN. */
  interval?: number;
  /** Ngày kết thúc "YYYY-MM-DD" (tính cả ngày này); trống = lặp mãi. */
  until?: string;
  /** Ngày gốc của chuỗi lặp, giữ nguyên khi chuyển sang lần kế tiếp (ví dụ ngày 31 hằng tháng không bị trôi về 28). */
  start?: string;
}

export type Priority = 0 | 1 | 2;

export const PRIORITY_LABEL: Record<Priority, string> = { 0: 'Bình thường', 1: 'Quan trọng', 2: 'Rất quan trọng' };

/** Ghi chú / việc cần làm. */
export interface Note {
  id: string;
  text: string;
  /** Ngày gắn ghi chú "YYYY-MM-DD" (dương), có thể trống. Với việc lặp: ngày của lần hiện tại. */
  date?: string;
  repeat?: NoteRepeat;
  /** Số lần đã hoàn thành (việc lặp). */
  doneCount?: number;
  /** Giờ nhắc "HH:mm" (chỉ khi có ngày; giờ đầu tiên). */
  time?: string;
  /** Các giờ nhắc trong ngày (nếu nhắc nhiều lần). */
  times?: string[];
  /** Nhắc trước bao nhiêu phút so với mỗi giờ nhắc, ví dụ [0, 15, 1440]; trống = đúng giờ. */
  leads?: number[];
  remind: boolean;
  done: boolean;
  pinned?: boolean;
  /** Mức độ quan trọng: 0 bình thường, 1 quan trọng, 2 rất quan trọng. */
  priority?: Priority;
  /** Thứ tự do người dùng kéo thả (nhỏ đứng trước). */
  order?: number;
  createdAt: number;
  updatedAt: number;
}

export interface Settings {
  /** Thứ tự danh sách Nhắc nhở: theo ngày nhắc (mặc định) hay tự kéo thả. */
  noteSort?: 'date' | 'manual';
  holidayRemind: boolean;
  /** Chỉ nhắc ngày lễ lớn (major) hay mọi ngày lễ. */
  holidayMajorOnly: boolean;
  holidayRemindDays: number[];
  holidayRemindTime: string;
  holidayRemindTimes?: string[];
  /** Id các ngày lễ đã tắt nhắc. */
  holidayMuted: string[];
  /** Nhắc mùng 1 và rằm hằng tháng. */
  remindRam: boolean;
  ramRemindTime: string;
  ramRemindTimes?: string[];
  /** Nhắc trước 1 ngày cho mùng 1 / rằm (để chuẩn bị). */
  ramRemindDayBefore: boolean;
  weekStartsMonday: boolean;
  theme: 'auto' | 'light' | 'dark';
  autoStart: boolean;
  /** Đã xem hướng dẫn lần đầu chưa. */
  guideSeen: boolean;
  /** Màu tùy chỉnh của app (theo chế độ Sáng / Tối). */
  colors?: ColorSets;
  // ---- Thuộc tính widget trên tài khoản (đồng bộ), tách riêng Windows và điện thoại ----
  /** Màu widget Windows (bản cũ: dùng chung cả điện thoại). */
  widgetColors?: ColorSets;
  /** Màu widget điện thoại (chưa có thì lấy theo widgetColors). */
  widgetColorsMobile?: ColorSets;
  /** Bố trí widget Lịch trên điện thoại (chưa có thì lấy theo widgetLayout). */
  widgetLayoutMobile?: Partial<WidgetLayout>;
  /** Kích thước widget Windows. */
  widgetDesktop?: Partial<WidgetSize>;
  /** Kích thước widget điện thoại. */
  widgetMobile?: Partial<WidgetSize>;
  /** Bố trí widget Windows (bản cũ: dùng chung cả điện thoại). */
  widgetLayout?: Partial<WidgetLayout>;
  /** Bố trí widget Đồng hồ (Android). */
  widgetClockLayout?: Partial<ClockLayout>;
  /** Các mục menu chuột phải của widget Windows đã bật/tắt (id -> hiện). */
  widgetMenu?: Record<string, boolean>;
  // ---- Riêng từng máy (không đồng bộ) ----
  /** true = widget máy này dùng thuộc tính trên tài khoản; false / chưa đặt = thuộc tính riêng lưu trên máy. */
  widgetSync?: boolean;
  /** Thuộc tính widget riêng của máy này (khi không đồng bộ). */
  widgetOwn?: WidgetLook;
}

export interface AppData {
  /** Phiên bản cấu trúc dữ liệu (2: mặc định giao diện Theo hệ thống). */
  version: number;
  events: PersonalEvent[];
  notes: Note[];
  settings: Settings;
  /** Id các lần nhắc đã hiện (chỉ dùng cho desktop/web). */
  fired: string[];
  /** Lần sửa cuối của phần cài đặt nhắc (đồng bộ giữa các máy). */
  settingsUpdatedAt?: number;
  /** Trạng thái đồng bộ của máy này (không đưa vào bản sao lưu). */
  sync?: SyncState;
}

export interface SyncState {
  /** Tài khoản đang đồng bộ. */
  uid: string;
  email?: string;
  /** Dấu vân tay nội dung từng mục lần đồng bộ gần nhất (theo id tài liệu trên máy chủ). */
  hashes: Record<string, string>;
  settingsHash?: string;
  /** Dấu vân tay lúc đóng dấu thời gian sửa (để biết mục có bị sửa tiếp hay không). */
  pending?: Record<string, string>;
  settingsPending?: string;
  lastSync?: number;
}

export const DEFAULT_SETTINGS: Settings = {
  holidayRemind: true,
  holidayMajorOnly: true,
  holidayRemindDays: [0, 1],
  holidayRemindTime: '08:00',
  holidayMuted: [],
  remindRam: true,
  ramRemindTime: '07:00',
  ramRemindDayBefore: true,
  weekStartsMonday: true,
  theme: 'auto',
  autoStart: true,
  guideSeen: false,
};

export const DATA_VERSION = 2;

export function emptyData(): AppData {
  return { version: DATA_VERSION, events: [], notes: [], settings: { ...DEFAULT_SETTINGS }, fired: [] };
}

export function normalize(raw: unknown): AppData {
  const d = emptyData();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Partial<AppData>;
  if (Array.isArray(r.events)) d.events = r.events.filter((e) => e && typeof e.title === 'string');
  if (Array.isArray(r.notes)) d.notes = r.notes.filter((n) => n && typeof n.text === 'string');
  if (r.settings && typeof r.settings === 'object') d.settings = { ...DEFAULT_SETTINGS, ...r.settings };
  if (Array.isArray(r.fired)) d.fired = r.fired.slice(-500);
  if (typeof r.settingsUpdatedAt === 'number') d.settingsUpdatedAt = r.settingsUpdatedAt;
  if (r.sync && typeof r.sync === 'object' && typeof r.sync.uid === 'string') {
    d.sync = { ...r.sync, hashes: r.sync.hashes && typeof r.sync.hashes === 'object' ? r.sync.hashes : {} };
  }
  // Dữ liệu từ bản cũ (trước 1.0.5) lưu sẵn giao diện "Sáng" mặc định -> chuyển sang "Theo hệ thống" một lần.
  if ((typeof r.version === 'number' ? r.version : 1) < 2) d.settings.theme = 'auto';
  return d;
}

// ---------- Nhiều giờ nhắc trong ngày ----------

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Chuẩn hóa danh sách giờ: bỏ giờ sai/trùng, sắp xếp tăng dần; trống thì dùng `fallback`. */
export function cleanTimes(list: (string | undefined)[] | undefined, fallback = '08:00'): string[] {
  const out = [...new Set((list ?? []).filter((t): t is string => !!t && TIME_RE.test(t)))].sort();
  return out.length ? out : [fallback];
}

export function eventTimes(e: PersonalEvent): string[] {
  return cleanTimes(e.remindTimes?.length ? e.remindTimes : [e.remindTime]);
}

export function noteTimes(n: Note): string[] {
  return cleanTimes(n.times?.length ? n.times : [n.time]);
}

/** Nhắc trước tối đa 30 ngày. */
export const MAX_LEAD = 30 * 1440;

/** Các mốc nhắc trước (phút) của ghi chú: bỏ trùng/sai, tăng dần; trống = [0] (đúng giờ). */
export function noteLeads(n: Pick<Note, 'leads'>): number[] {
  const out = [...new Set((n.leads ?? []).filter((x) => Number.isInteger(x) && x >= 0 && x <= MAX_LEAD))].sort((a, b) => a - b);
  return out.length ? out : [0];
}

/** "15 phút", "1 giờ 30 phút", "2 ngày", "Đúng giờ". */
export function leadLabel(min: number): string {
  if (!min) return 'Đúng giờ';
  const d = Math.floor(min / 1440), hh = Math.floor((min % 1440) / 60), mm = min % 60;
  return [d ? `${d} ngày` : '', hh ? `${hh} giờ` : '', mm ? `${mm} phút` : ''].filter(Boolean).join(' ');
}

export function holidayTimes(s: Settings): string[] {
  return cleanTimes(s.holidayRemindTimes?.length ? s.holidayRemindTimes : [s.holidayRemindTime]);
}

export function ramTimes(s: Settings): string[] {
  return cleanTimes(s.ramRemindTimes?.length ? s.ramRemindTimes : [s.ramRemindTime], '07:00');
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function pad(n: number): string {
  return n < 10 ? '0' + n : String(n);
}

export function isoDate(day: number, month: number, year: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function parseIso(s: string): { day: number; month: number; year: number } {
  const [y, m, d] = s.split('-').map(Number);
  return { day: d, month: m, year: y };
}

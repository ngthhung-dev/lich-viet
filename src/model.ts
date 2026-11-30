// Kiểu dữ liệu và lưu trữ. Dữ liệu là một object JSON, lưu qua adapter của từng nền tảng.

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
  /** Giờ nhắc "HH:mm". */
  remindTime: string;
  note?: string;
  color?: string;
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

/** Ghi chú / việc cần làm. */
export interface Note {
  id: string;
  text: string;
  /** Ngày gắn ghi chú "YYYY-MM-DD" (dương), có thể trống. Với việc lặp: ngày của lần hiện tại. */
  date?: string;
  repeat?: NoteRepeat;
  /** Số lần đã hoàn thành (việc lặp). */
  doneCount?: number;
  /** Giờ nhắc "HH:mm" (chỉ khi có ngày). */
  time?: string;
  remind: boolean;
  done: boolean;
  pinned?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Settings {
  holidayRemind: boolean;
  /** Chỉ nhắc ngày lễ lớn (major) hay mọi ngày lễ. */
  holidayMajorOnly: boolean;
  holidayRemindDays: number[];
  holidayRemindTime: string;
  /** Id các ngày lễ đã tắt nhắc. */
  holidayMuted: string[];
  /** Nhắc mùng 1 và rằm hằng tháng. */
  remindRam: boolean;
  ramRemindTime: string;
  /** Nhắc trước 1 ngày cho mùng 1 / rằm (để chuẩn bị). */
  ramRemindDayBefore: boolean;
  weekStartsMonday: boolean;
  theme: 'auto' | 'light' | 'dark';
  autoStart: boolean;
  /** Đã xem hướng dẫn lần đầu chưa. */
  guideSeen: boolean;
}

export interface AppData {
  /** Phiên bản cấu trúc dữ liệu (2: mặc định giao diện Theo hệ thống). */
  version: number;
  events: PersonalEvent[];
  notes: Note[];
  settings: Settings;
  /** Id các lần nhắc đã hiện (chỉ dùng cho desktop/web). */
  fired: string[];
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
  // Dữ liệu từ bản cũ (trước 1.0.5) lưu sẵn giao diện "Sáng" mặc định -> chuyển sang "Theo hệ thống" một lần.
  if ((typeof r.version === 'number' ? r.version : 1) < 2) d.settings.theme = 'auto';
  return d;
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

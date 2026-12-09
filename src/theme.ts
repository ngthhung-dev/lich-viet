// Màu tùy chỉnh cho giao diện app và widget (mỗi màu kèm độ trong suốt, riêng cho chế độ Sáng / Tối).
export type ThemeMode = 'light' | 'dark';
/** Khóa màu -> '#rrggbbaa'. Chỉ lưu những màu người dùng đã đổi. */
export type ColorMap = Record<string, string>;
export interface ColorSets { light?: ColorMap; dark?: ColorMap }

export interface ColorToken {
  key: string;
  label: string;
  group: string;
  /** Biến CSS tương ứng (bỏ trống nếu ghép vào biến khác, ví dụ màu chuyển của thanh trên). */
  css?: string;
  light: string;
  dark: string;
  /** Màu dùng cho chữ: luôn đục (bỏ qua độ trong suốt đã lưu), không có thanh kéo độ đậm. */
  solid?: boolean;
  /** Độ đậm thấp nhất cho phép (chữ, biểu tượng: không cho mờ hẳn mà biến mất). */
  minAlpha?: number;
  /** Chưa đổi thì lấy theo màu khác (ví dụ chữ giờ theo chữ phần đầu). */
  follow?: string;
  /** Chỉ có trên widget Android ('mobile'). */
  only?: 'mobile';
}

// Màu chữ mà trong suốt thì chữ chìm vào nền (đã gặp: vuốt cuộn trên điện thoại chạm trúng thanh độ đậm).
const SOLID_APP = new Set(['text', 'muted', 'topText', 'accent', 'onAccent', 'accent2', 'red', 'sat', 'gold']);
// Widget: mọi màu chỉnh được độ trong suốt; chữ và biểu tượng giữ tối thiểu 30% để không biến mất.
const TEXT_WIDGET = new Set(['headText', 'clock', 'wd', 'day', 'my', 'lunar', 'lunarSub', 'wx', 'wxTemp', 'wxLabel', 'wxHL', 'title', 'text',
  'textEvent', 'textHol', 'textNote', 'muted', 'when', 'time', 'accent', 'holLine', 'event', 'hol', 'note']);

export const APP_TOKENS: ColorToken[] = [
  { group: 'Nền và chữ', key: 'bg', label: 'Nền trang', css: '--bg', light: '#f4f7fcff', dark: '#0b1120ff' },
  { group: 'Nền và chữ', key: 'card', label: 'Nền thẻ, hộp thoại', css: '--card', light: '#ffffffff', dark: '#141b2dff' },
  { group: 'Nền và chữ', key: 'text', label: 'Chữ chính', css: '--text', light: '#0f172aff', dark: '#e8edf7ff' },
  { group: 'Nền và chữ', key: 'muted', label: 'Chữ phụ', css: '--muted', light: '#64748bff', dark: '#94a3b8ff' },
  { group: 'Nền và chữ', key: 'line', label: 'Đường viền, kẻ ô', css: '--line', light: '#e3e9f2ff', dark: '#243049ff' },
  { group: 'Nền và chữ', key: 'backdrop', label: 'Lớp mờ sau hộp thoại', css: '--backdrop', light: '#0f172a73', dark: '#00000099' },
  { group: 'Thanh trên cùng', key: 'top1', label: 'Màu đầu (trái)', light: '#f77f48ff', dark: '#8a2e14ff' },
  { group: 'Thanh trên cùng', key: 'top2', label: 'Màu giữa', light: '#ee5a33ff', dark: '#9b2c1aff' },
  { group: 'Thanh trên cùng', key: 'top3', label: 'Màu cuối (phải)', light: '#d9342aff', dark: '#7f1d1dff' },
  { group: 'Thanh trên cùng', key: 'topText', label: 'Chữ và biểu tượng', css: '--top-text', light: '#ffffffff', dark: '#ffffffff' },
  { group: 'Màu nhấn', key: 'accent', label: 'Nút, ngày đang chọn', css: '--accent', light: '#dc4426ff', dark: '#ff8a63ff' },
  { group: 'Màu nhấn', key: 'accentSoft', label: 'Nền nhạt (hôm nay, mục chọn)', css: '--accent-soft', light: '#fff0eaff', dark: '#3a1a12ff' },
  { group: 'Màu nhấn', key: 'onAccent', label: 'Chữ trên nút nhấn', css: '--on-accent', light: '#ffffffff', dark: '#0b1120ff' },
  { group: 'Màu nhấn', key: 'accent2', label: 'Nhắc nhở, đồng bộ', css: '--accent-2', light: '#0d9488ff', dark: '#2dd4bfff' },
  { group: 'Màu nhấn', key: 'accent2Soft', label: 'Nền nhạt nhắc nhở', css: '--accent-2-soft', light: '#e3f6f3ff', dark: '#10302eff' },
  { group: 'Ngày đặc biệt', key: 'red', label: 'Ngày lễ, Chủ nhật, rất quan trọng', css: '--red', light: '#e11d48ff', dark: '#fb7185ff' },
  { group: 'Ngày đặc biệt', key: 'redSoft', label: 'Nền nhạt màu đỏ', css: '--red-soft', light: '#ffe8eeff', dark: '#3a1622ff' },
  { group: 'Ngày đặc biệt', key: 'sat', label: 'Thứ Bảy', css: '--sat', light: '#4f46e5ff', dark: '#a5b4fcff' },
  { group: 'Ngày đặc biệt', key: 'gold', label: 'Ngày nhớ, mùng 1/rằm, quan trọng', css: '--gold', light: '#d97706ff', dark: '#fbbf24ff' },
  { group: 'Ngày đặc biệt', key: 'goldSoft', label: 'Nền nhạt màu vàng', css: '--gold-soft', light: '#fff4e0ff', dark: '#33280fff' },
];

export const WIDGET_TOKENS: ColorToken[] = [
  { group: 'Khung', key: 'bg', label: 'Nền widget', css: '--w-bg', light: '#ffffffff', dark: '#141b2dff' },
  { group: 'Khung', key: 'line', label: 'Viền, nền khi rê chuột', css: '--w-line', light: '#0f172a14', dark: '#ffffff14' },
  { group: 'Phần đầu (ngày hôm nay)', key: 'head1', label: 'Nền: màu đầu (trái)', light: '#f77f48ff', dark: '#8a2e14ff' },
  { group: 'Phần đầu (ngày hôm nay)', key: 'head2', label: 'Nền: màu cuối (phải)', light: '#d9342aff', dark: '#7f1d1dff' },
  { group: 'Phần đầu (ngày hôm nay)', key: 'headText', label: 'Chữ phần đầu (chung, các mục dưới mặc định theo màu này)', css: '--w-head-text', light: '#ffffffff', dark: '#ffffffff' },
  { group: 'Phần đầu (ngày hôm nay)', key: 'clock', label: 'Giờ (widget Đồng hồ)', css: '--w-clock', light: '#ffffffff', dark: '#ffffffff', follow: 'headText', only: 'mobile' },
  { group: 'Phần đầu (ngày hôm nay)', key: 'wd', label: 'Thứ', css: '--w-wd', light: '#ffffffff', dark: '#ffffffff', follow: 'headText' },
  { group: 'Phần đầu (ngày hôm nay)', key: 'day', label: 'Số ngày dương lịch', css: '--w-day', light: '#ffffffff', dark: '#ffffffff', follow: 'headText' },
  { group: 'Phần đầu (ngày hôm nay)', key: 'my', label: 'Tháng năm dương lịch (widget Đồng hồ: dòng ngày)', css: '--w-my', light: '#ffffffff', dark: '#ffffffff', follow: 'headText' },
  { group: 'Phần đầu (ngày hôm nay)', key: 'lunar', label: 'Số ngày âm lịch (widget Đồng hồ: dòng âm lịch)', css: '--w-lunar', light: '#fcd34dff', dark: '#fcd34dff' },
  { group: 'Phần đầu (ngày hôm nay)', key: 'lunarSub', label: 'Tháng, năm âm lịch', css: '--w-lunar-sub', light: '#ffffffff', dark: '#ffffffff', follow: 'headText' },
  { group: 'Thời tiết', key: 'wx', label: 'Chữ thời tiết (chung), tên nơi, biểu tượng vị trí', css: '--w-wx', light: '#ffffffff', dark: '#ffffffff', follow: 'headText' },
  { group: 'Thời tiết', key: 'wxTemp', label: 'Nhiệt độ hiện tại', css: '--w-wx-temp', light: '#ffffffff', dark: '#ffffffff', follow: 'wx' },
  { group: 'Thời tiết', key: 'wxLabel', label: 'Mô tả (nắng, mưa...)', css: '--w-wx-label', light: '#ffffffff', dark: '#ffffffff', follow: 'wx' },
  { group: 'Thời tiết', key: 'wxHL', label: 'Nhiệt độ thấp / cao', css: '--w-wx-hl', light: '#ffffffff', dark: '#ffffffff', follow: 'wx' },
  { group: 'Danh sách', key: 'title', label: 'Chữ "Sắp tới", tiêu đề ngày', css: '--w-title', light: '#64748bff', dark: '#94a3b8ff', follow: 'muted' },
  { group: 'Danh sách', key: 'holLine', label: 'Dòng ngày lễ hôm nay', css: '--w-hol-line', light: '#e11d48ff', dark: '#fb7185ff', follow: 'hol' },
  { group: 'Danh sách', key: 'text', label: 'Chữ chính (chung, tên các mục)', css: '--w-text', light: '#0f172aff', dark: '#e8edf7ff' },
  { group: 'Danh sách', key: 'textEvent', label: 'Tên ngày nhớ', css: '--w-text-event', light: '#0f172aff', dark: '#e8edf7ff', follow: 'text' },
  { group: 'Danh sách', key: 'textHol', label: 'Tên ngày lễ', css: '--w-text-hol', light: '#0f172aff', dark: '#e8edf7ff', follow: 'text' },
  { group: 'Danh sách', key: 'textNote', label: 'Tên nhắc nhở, ghi chú', css: '--w-text-note', light: '#0f172aff', dark: '#e8edf7ff', follow: 'text' },
  { group: 'Danh sách', key: 'muted', label: 'Chữ phụ (chung, dòng trống)', css: '--w-muted', light: '#64748bff', dark: '#94a3b8ff' },
  { group: 'Danh sách', key: 'when', label: 'Cột ngày', css: '--w-when', light: '#64748bff', dark: '#94a3b8ff', follow: 'muted' },
  { group: 'Danh sách', key: 'time', label: 'Giờ nhắc, ngày âm bên phải', css: '--w-time', light: '#64748bff', dark: '#94a3b8ff', follow: 'muted' },
  { group: 'Danh sách', key: 'accent', label: 'Ngày hôm nay (cột ngày, tiêu đề), nút "Xem thêm"', css: '--w-accent', light: '#dc4426ff', dark: '#ff8a63ff' },
  { group: 'Danh sách', key: 'event', label: 'Biểu tượng ngày nhớ', css: '--w-event', light: '#7c3aedff', dark: '#c4b5fdff' },
  { group: 'Danh sách', key: 'hol', label: 'Biểu tượng ngày lễ', css: '--w-hol', light: '#e11d48ff', dark: '#fb7185ff' },
  { group: 'Danh sách', key: 'note', label: 'Biểu tượng nhắc nhở, ghi chú', css: '--w-note', light: '#0d9488ff', dark: '#2dd4bfff' },
];

/** Bộ màu nhanh: đổi màu nhấn và thanh trên / phần đầu widget. */
export const PRESETS: { name: string; c: [string, string, string]; isDefault?: boolean }[] = [
  { name: 'Cam đỏ (mặc định)', c: ['#f77f48', '#ee5a33', '#d9342a'], isDefault: true },
  { name: 'Xanh dương', c: ['#2563eb', '#4f46e5', '#7c3aed'] },
  { name: 'Xanh lá', c: ['#059669', '#0d9488', '#0891b2'] },
  { name: 'Hồng', c: ['#db2777', '#e11d48', '#f97316'] },
  { name: 'Cam', c: ['#ea580c', '#d97706', '#ca8a04'] },
  { name: 'Đỏ', c: ['#b91c1c', '#dc2626', '#e11d48'] },
  { name: 'Tím', c: ['#7c3aed', '#9333ea', '#c026d3'] },
  { name: 'Xám', c: ['#334155', '#475569', '#64748b'] },
];

const HEX = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i;

export function isColor(v: unknown): v is string {
  return typeof v === 'string' && HEX.test(v);
}

/** '#rrggbb' và độ đậm 0–1 -> '#rrggbbaa'. */
export function toHex8(rgb: string, alpha: number): string {
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255);
  return rgb.slice(0, 7).toLowerCase() + a.toString(16).padStart(2, '0');
}

export function splitColor(c: string): { rgb: string; alpha: number } {
  const m = HEX.exec(c);
  if (!m) return { rgb: '#000000', alpha: 1 };
  return { rgb: '#' + m[1].toLowerCase(), alpha: m[2] ? parseInt(m[2], 16) / 255 : 1 };
}

/** '#rrggbbaa' -> 'rgba(r, g, b, a)' cho CSS. */
export function cssColor(c: string): string {
  const { rgb, alpha } = splitColor(c);
  const n = parseInt(rgb.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${+alpha.toFixed(3)})`;
}

/** Màu đầy đủ (mặc định + đã đổi) cho một chế độ. */
export function resolveColors(tokens: ColorToken[], sets: ColorSets | undefined, mode: ThemeMode): ColorMap {
  const own = sets?.[mode] ?? {};
  const out: ColorMap = {};
  for (const t of tokens) {
    const c = rawColor(t, tokens, own, mode);
    const { rgb, alpha } = splitColor(c);
    out[t.key] = t.solid ? toHex8(rgb, 1) : t.minAlpha && alpha < t.minAlpha ? toHex8(rgb, t.minAlpha) : c;
  }
  return out;
}

const byKey = (tokens: ColorToken[], k: string) => tokens.find((x) => x.key === k);

/** Màu đã đổi, trực tiếp hoặc qua chuỗi "theo màu khác" (ví dụ nhiệt độ theo chữ thời tiết, chữ thời tiết theo chữ phần đầu). */
function changed(t: ColorToken | undefined, tokens: ColorToken[], own: ColorMap, depth = 0): boolean {
  if (!t || depth > 5) return false;
  return isColor(own[t.key]) || (!!t.follow && changed(byKey(tokens, t.follow), tokens, own, depth + 1));
}

function rawColor(t: ColorToken, tokens: ColorToken[], own: ColorMap, mode: ThemeMode, depth = 0): string {
  if (isColor(own[t.key])) return own[t.key];
  const f = t.follow ? byKey(tokens, t.follow) : undefined;
  if (f && depth < 5 && changed(f, tokens, own)) return rawColor(f, tokens, own, mode, depth + 1);
  return t[mode];
}

/** Đặt biến CSS cho những màu đã đổi (các màu khác giữ theo file CSS). */
function applyVars(el: HTMLElement, tokens: ColorToken[], sets: ColorSets | undefined, mode: ThemeMode) {
  const own = sets?.[mode] ?? {};
  const c = resolveColors(tokens, sets, mode);
  for (const t of tokens) {
    if (!t.css) continue;
    if (changed(t, tokens, own)) el.style.setProperty(t.css, cssColor(c[t.key]));
    else el.style.removeProperty(t.css);
  }
}

export function applyAppColors(el: HTMLElement, sets: ColorSets | undefined, mode: ThemeMode) {
  applyVars(el, APP_TOKENS, sets, mode);
  const own = sets?.[mode] ?? {};
  if (['top1', 'top2', 'top3'].some((k) => isColor(own[k]))) {
    const c = resolveColors(APP_TOKENS, sets, mode);
    el.style.setProperty('--top-grad', `linear-gradient(120deg, ${cssColor(c.top1)} 0%, ${cssColor(c.top2)} 55%, ${cssColor(c.top3)} 100%)`);
  } else el.style.removeProperty('--top-grad');
}

export function applyWidgetColors(el: HTMLElement, sets: ColorSets | undefined, mode: ThemeMode) {
  applyVars(el, WIDGET_TOKENS, sets, mode);
  const c = resolveColors(WIDGET_TOKENS, sets, mode);
  el.style.setProperty('--w-head', `linear-gradient(120deg, ${cssColor(c.head1)} 0%, ${cssColor(c.head2)} 100%)`);
}

/** Kích thước widget: tỉ lệ phóng to và số dòng việc sắp tới. */
export interface WidgetSize { scale: number; rows: number }
export const WIDGET_SIZE_DESKTOP: WidgetSize = { scale: 1, rows: 7 };
export const WIDGET_SIZE_MOBILE: WidgetSize = { scale: 1, rows: 5 };
export const SIZE_LIMITS = {
  desktop: { scale: [0.7, 1.8], rows: [1, 20] },
  mobile: { scale: [0.8, 1.5], rows: [1, 20] },
} as const;

export function widgetSize(v: Partial<WidgetSize> | undefined, kind: 'desktop' | 'mobile'): WidgetSize {
  const d = kind === 'desktop' ? WIDGET_SIZE_DESKTOP : WIDGET_SIZE_MOBILE;
  const lim = SIZE_LIMITS[kind];
  const clamp = (x: unknown, [lo, hi]: readonly [number, number], def: number) =>
    typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : def;
  return { scale: clamp(v?.scale, lim.scale, d.scale), rows: Math.round(clamp(v?.rows, lim.rows, d.rows)) };
}

/** Bố trí widget: thứ tự các phần, thành phần ẩn, vị trí số ngày, khoảng cách dòng. */
export type WidgetPart = 'head' | 'hol' | 'list';
export interface WidgetLayout {
  order: WidgetPart[];
  /** Thành phần ẩn: phần (head, hol, list) hoặc chi tiết (day, weekday, month, lunar, title, when, icon, time, open). */
  hide: string[];
  dayPos: 'left' | 'right' | 'top';
  compact: boolean;
}
export const WIDGET_PARTS: { key: WidgetPart; label: string }[] = [
  { key: 'head', label: 'Ngày hôm nay' },
  { key: 'hol', label: 'Ngày lễ hôm nay' },
  { key: 'list', label: 'Danh sách sắp tới' },
];
export const WIDGET_DETAILS: { key: string; label: string; part: WidgetPart; desktopOnly?: boolean }[] = [
  { part: 'head', key: 'day', label: 'Số ngày lớn' },
  { part: 'head', key: 'weekday', label: 'Thứ' },
  { part: 'head', key: 'month', label: 'Tháng, năm' },
  { part: 'head', key: 'lunar', label: 'Ngày âm lịch' },
  { part: 'head', key: 'weather', label: 'Thời tiết (theo vị trí hiện tại)' },
  { part: 'head', key: 'open', label: 'Nút mở app', desktopOnly: true },
  { part: 'list', key: 'title', label: 'Menu sắp tới' },
  { part: 'list', key: 'when', label: 'Cột ngày (Hôm nay, T4 10/12…)' },
  { part: 'list', key: 'icon', label: 'Biểu tượng loại việc' },
  { part: 'list', key: 'time', label: 'Giờ / ngày âm bên phải' },
];
/** Bố trí widget Đồng hồ (Android): chỉ ẩn / hiện từng thành phần. */
export interface ClockLayout { hide: string[] }
export const CLOCK_DETAILS: { key: string; label: string; group: 'head' | 'part' | 'list' }[] = [
  { group: 'head', key: 'clock', label: 'Đồng hồ' },
  { group: 'head', key: 'date', label: 'Thứ, ngày dương lịch' },
  { group: 'head', key: 'lunar', label: 'Ngày âm lịch' },
  { group: 'head', key: 'weather', label: 'Thời tiết (theo vị trí hiện tại)' },
  { group: 'part', key: 'hol', label: 'Ngày lễ hôm nay' },
  { group: 'part', key: 'list', label: 'Danh sách sắp tới' },
  { group: 'list', key: 'count', label: 'Đếm ngược (còn 3 ngày)' },
  { group: 'list', key: 'icon', label: 'Biểu tượng loại việc' },
  { group: 'list', key: 'time', label: 'Giờ / ngày âm bên phải' },
];
export function clockLayout(v: Partial<ClockLayout> | undefined): ClockLayout {
  const known = CLOCK_DETAILS.map((d) => d.key);
  return { hide: Array.isArray(v?.hide) ? v!.hide.filter((k, i, a) => known.includes(k) && a.indexOf(k) === i) : [] };
}

export const DEFAULT_LAYOUT: WidgetLayout = { order: ['head', 'hol', 'list'], hide: [], dayPos: 'left', compact: false };

export function widgetLayout(v: Partial<WidgetLayout> | undefined): WidgetLayout {
  const parts = WIDGET_PARTS.map((p) => p.key);
  const order = Array.isArray(v?.order) ? v!.order.filter((p, i, a) => parts.includes(p) && a.indexOf(p) === i) : [];
  for (const p of parts) if (!order.includes(p)) order.push(p);
  const known = [...parts, ...WIDGET_DETAILS.map((d) => d.key)] as string[];
  return {
    order,
    hide: Array.isArray(v?.hide) ? v!.hide.filter((k) => known.includes(k)) : [],
    dayPos: v?.dayPos === 'right' || v?.dayPos === 'top' ? v.dayPos : 'left',
    compact: v?.compact === true,
  };
}

/**
 * Bản cũ cho chọn "0 dòng" để ẩn danh sách, trùng với việc bỏ "Danh sách sắp tới" trong Bố trí.
 * Đổi sang cách mới: ẩn danh sách trong bố trí, số dòng về mặc định. Trả về true nếu có đổi.
 */
export function migrateZeroRows(s: { widgetDesktop?: Partial<WidgetSize>; widgetMobile?: Partial<WidgetSize>; widgetLayout?: Partial<WidgetLayout> }): boolean {
  let changed = false;
  for (const k of ['widgetDesktop', 'widgetMobile'] as const) {
    if (s[k]?.rows !== 0) continue;
    const { rows: _r, ...rest } = s[k]!;
    s[k] = rest;
    const lay = widgetLayout(s.widgetLayout);
    if (!lay.hide.includes('list')) s.widgetLayout = { ...lay, hide: [...lay.hide, 'list'] };
    changed = true;
  }
  return changed;
}

for (const t of APP_TOKENS) if (SOLID_APP.has(t.key)) t.solid = true;
for (const t of WIDGET_TOKENS) if (TEXT_WIDGET.has(t.key)) t.minAlpha = 0.3;

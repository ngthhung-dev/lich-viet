// Menu chuột phải của widget Windows: các mục có thể bật/tắt trong Cài đặt (mục "ẩn" mặc định tắt).

export interface WidgetMenuEntry {
  id: string;
  label: string;
  /** Hiện sẵn khi chưa chỉnh. */
  def: boolean;
}

export const WIDGET_MENU: WidgetMenuEntry[] = [
  { id: 'done', label: 'Hoàn thành nhắc nhở (bấm chuột phải đúng vào mục đó)', def: true },
  { id: 'postpone', label: 'Dời nhắc nhở sang ngày mai', def: true },
  { id: 'edit', label: 'Sửa mục đang chọn', def: true },
  { id: 'quickDone', label: 'Danh sách "Hoàn thành nhanh" các việc chưa xong', def: true },
  { id: 'newReminder', label: 'Thêm nhắc nhở', def: true },
  { id: 'newEvent', label: 'Thêm ngày nhớ (giỗ, sinh nhật, kỷ niệm…)', def: true },
  { id: 'openApp', label: 'Mở Lịch Việt', def: true },
  { id: 'openNotes', label: 'Mở danh sách nhắc nhở', def: false },
  { id: 'openEvents', label: 'Mở danh sách ngày nhớ', def: false },
  { id: 'copyDate', label: 'Sao chép ngày hôm nay (dương + âm lịch)', def: false },
  { id: 'custom', label: 'Tùy chỉnh widget: ẩn/hiện phần, cỡ chữ, số dòng, kiểu gọn', def: true },
  { id: 'mode', label: 'Chuyển gắn nền / cửa sổ nổi', def: false },
  { id: 'move', label: 'Đổi vị trí, đổi cỡ', def: true },
  { id: 'settings', label: 'Cài đặt widget', def: true },
  { id: 'hide', label: 'Ẩn widget', def: false },
];

/** Mục có hiện trong menu không (cfg: các mục người dùng đã bật/tắt). */
export function menuShown(cfg: Record<string, boolean> | undefined, id: string): boolean {
  const v = cfg?.[id];
  if (typeof v === 'boolean') return v;
  return WIDGET_MENU.find((e) => e.id === id)?.def ?? true;
}

/** Mô tả một mục menu gửi sang tiến trình chính (Electron dựng menu gốc của Windows). */
export interface MenuSpec {
  id?: string;
  label?: string;
  /** Tên icon (MENU_ICONS); trước khi gửi được đổi thành `icons`. */
  icon?: MenuIcon;
  /** Ảnh PNG (data URL) của icon theo tỉ lệ màn hình 1; 1.25; 1.5; 2. */
  icons?: string[];
  type?: 'normal' | 'separator' | 'checkbox' | 'radio';
  checked?: boolean;
  enabled?: boolean;
  submenu?: MenuSpec[];
}

/** Việc widget nhờ cửa sổ chính làm (cửa sổ chính giữ dữ liệu và đồng bộ). */
export type WidgetAction =
  | { type: 'done' | 'postpone' | 'editNote'; id: string }
  | { type: 'editEvent'; id: string }
  /** Mở trang Lịch tại ngày date ("YYYY-MM-DD"; không có = hôm nay). */
  | { type: 'openDay'; date?: string }
  | { type: 'newNote' | 'newReminder' | 'newEvent' | 'openNotes' | 'openEvents' | 'openWidgetSettings' }
  | { type: 'look'; widgetLayout?: unknown; widgetDesktop?: unknown };

/** Icon cho menu chuột phải (nét 24x24, cùng kiểu với icon trong app). Màu: tên màu hoặc 'text' (theo màu chữ menu). */
export const MENU_ICONS = {
  note: { color: 'text', d: '<path d="M5 3.5h10l4 4v13H5z"/><path d="M15 3.5v4h4M8.5 12h7M8.5 16h5"/>' },
  star: { color: 'text', d: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>' },
  done: { color: '#22c55e', d: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16.5 9.5"/>' },
  postpone: { color: '#f59e0b', d: '<rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4M9 15h6M13 12.5l2.5 2.5-2.5 2.5"/>' },
  edit: { color: 'text', d: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z"/>' },
  checklist: { color: '#22c55e', d: '<path d="M4 6.5l1.5 1.5L8.5 5M4 12.5l1.5 1.5 3-3M4 18.5l1.5 1.5 3-3M11.5 6.5H20M11.5 12.5H20M11.5 18.5H20"/>' },
  addNote: { color: '#3b82f6', d: '<path d="M13 3.5H5v17h14V9.5"/><path d="M8.5 12h7M8.5 16h5M18 2v6M15 5h6"/>' },
  addStar: { color: '#a855f7', d: '<path d="M10.5 3.5l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L3.3 8.8l5-.7z"/><path d="M19 13v8M15 17h8"/>' },
  addBell: { color: '#3b82f6', d: '<path d="M6 9a6 6 0 0 1 8.5-5.5M18 11c0 6 3 8 3 8H3s3-2 3-9M10.3 21.5a1.9 1.9 0 0 0 3.4 0M19 2v6M16 5h6"/>' },
  open: { color: 'text', d: '<path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>' },
  list: { color: 'text', d: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>' },
  copy: { color: 'text', d: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5"/>' },
  sliders: { color: 'text', d: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>' },
  layers: { color: 'text', d: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>' },
  move: { color: 'text', d: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>' },
  gear: { color: 'text', d: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M4.2 6.5l2.6 1.5M17.2 16l2.6 1.5M4.2 17.5L6.8 16M17.2 8l2.6-1.5"/><circle cx="12" cy="12" r="7"/>' },
  hide: { color: '#f43f5e', d: '<path d="M3 3l18 18M10.6 5.1A9.8 9.8 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3 3.9M6.6 6.6A16.5 16.5 0 0 0 2.5 12S6 19 12 19a9.4 9.4 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>' },
  dayPos: { color: 'text', d: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M10 4v16M5.5 9h2M5.5 13h2"/>' },
  textSize: { color: 'text', d: '<path d="M3 19l5-13 5 13M4.8 14.5h6.4M15 19l3-8 3 8M15.9 16.5h4.2"/>' },
  rows: { color: 'text', d: '<path d="M4 5h16M4 10h16M4 15h16M4 20h10"/>' },
  checkOn: { color: '#3b82f6', d: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 12.3l2.8 2.8L16.3 9.5"/>' },
  checkOff: { color: 'text', d: '<rect x="3.5" y="3.5" width="17" height="17" rx="4" opacity=".55"/>' },
  radioOn: { color: '#3b82f6', d: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.8" fill="currentColor"/>' },
  radioOff: { color: 'text', d: '<circle cx="12" cy="12" r="8.5" opacity=".55"/>' },
  fit: { color: 'text', d: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>' },
} as const;
export type MenuIcon = keyof typeof MENU_ICONS;

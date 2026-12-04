// Menu chuột phải của widget Windows: các mục có thể bật/tắt trong Cài đặt (mục "ẩn" mặc định tắt).

export interface WidgetMenuEntry {
  id: string;
  label: string;
  /** Hiện sẵn khi chưa chỉnh. */
  def: boolean;
}

export const WIDGET_MENU: WidgetMenuEntry[] = [
  { id: 'done', label: 'Hoàn thành ghi chú, nhắc nhở (bấm chuột phải đúng vào mục đó)', def: true },
  { id: 'postpone', label: 'Dời ghi chú, nhắc nhở sang ngày mai', def: true },
  { id: 'edit', label: 'Sửa mục đang chọn', def: true },
  { id: 'quickDone', label: 'Danh sách "Hoàn thành nhanh" các việc chưa xong', def: true },
  { id: 'newNote', label: 'Thêm ghi chú', def: true },
  { id: 'newReminder', label: 'Thêm nhắc nhở', def: true },
  { id: 'openApp', label: 'Mở Lịch Việt', def: true },
  { id: 'openNotes', label: 'Mở danh sách ghi chú', def: false },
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
  type?: 'normal' | 'separator' | 'checkbox' | 'radio';
  checked?: boolean;
  enabled?: boolean;
  submenu?: MenuSpec[];
}

/** Việc widget nhờ cửa sổ chính làm (cửa sổ chính giữ dữ liệu và đồng bộ). */
export type WidgetAction =
  | { type: 'done' | 'postpone' | 'editNote'; id: string }
  | { type: 'editEvent'; id: string }
  | { type: 'newNote' | 'newReminder' | 'openNotes' | 'openEvents' | 'openWidgetSettings' }
  | { type: 'look'; widgetLayout?: unknown; widgetDesktop?: unknown };

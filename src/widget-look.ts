// Thuộc tính widget (màu, bố trí, cỡ chữ / số dòng, menu) theo loại thiết bị: Windows ('desktop') và điện thoại ('mobile').
// Mặc định mỗi máy lưu riêng (settings.widgetOwn, không đồng bộ). Bật "Đồng bộ" thì máy dùng bộ trên tài khoản,
// vẫn tách riêng Windows với điện thoại.
import type { Settings } from './model.ts';
import type { ColorSets, WidgetSize, WidgetLayout, ClockLayout } from './theme.ts';

export type WidgetDevice = 'desktop' | 'mobile';

export interface WidgetLook {
  colors?: ColorSets;
  size?: Partial<WidgetSize>;
  layout?: Partial<WidgetLayout>;
  /** Bố trí widget Đồng hồ (chỉ điện thoại). */
  clock?: Partial<ClockLayout>;
  /** Menu chuột phải (chỉ Windows). */
  menu?: Record<string, boolean>;
}

const copy = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

/** Bộ thuộc tính trên tài khoản của một loại thiết bị. */
function synced(s: Settings, k: WidgetDevice): WidgetLook {
  return k === 'desktop'
    ? { colors: s.widgetColors, size: s.widgetDesktop, layout: s.widgetLayout, menu: s.widgetMenu }
    : { colors: s.widgetColorsMobile ?? s.widgetColors, size: s.widgetMobile, layout: s.widgetLayoutMobile ?? s.widgetLayout, clock: s.widgetClockLayout };
}

/** Thuộc tính widget đang dùng cho loại thiết bị k (theo chế độ đồng bộ / riêng máy). */
export function widgetLook(s: Settings, k: WidgetDevice): WidgetLook {
  if (s.widgetSync) return synced(s, k);
  // Máy chưa có bộ riêng (lần đầu sau khi cập nhật): lấy theo bộ trên tài khoản để widget không đổi.
  return s.widgetOwn ?? synced(s, k);
}

/** Đổi một phần thuộc tính widget của loại thiết bị k. */
export function setWidgetLook(s: Settings, k: WidgetDevice, patch: Partial<WidgetLook>) {
  if (!s.widgetSync) {
    s.widgetOwn = { ...(s.widgetOwn ?? copy(synced(s, k))), ...patch };
    return;
  }
  if ('colors' in patch) { if (k === 'desktop') s.widgetColors = patch.colors; else s.widgetColorsMobile = patch.colors; }
  if ('size' in patch) { if (k === 'desktop') s.widgetDesktop = patch.size; else s.widgetMobile = patch.size; }
  if ('layout' in patch) { if (k === 'desktop') s.widgetLayout = patch.layout; else s.widgetLayoutMobile = patch.layout; }
  if ('clock' in patch && k === 'mobile') s.widgetClockLayout = patch.clock;
  if ('menu' in patch && k === 'desktop') s.widgetMenu = patch.menu;
}

/**
 * Bật / tắt đồng bộ thuộc tính widget của máy này.
 * Tắt: chép bộ đang dùng thành bộ riêng của máy (widget không đổi). Bật: dùng bộ trên tài khoản; nếu tài khoản
 * chưa có bộ cho loại thiết bị này thì đưa bộ riêng của máy lên.
 */
export function setWidgetSync(s: Settings, k: WidgetDevice, on: boolean) {
  if (!!s.widgetSync === on) return;
  const cur = copy(widgetLook(s, k));
  s.widgetSync = on;
  if (!on) { s.widgetOwn = cur; return; }
  const acc = k === 'desktop' ? s.widgetColors ?? s.widgetLayout ?? s.widgetDesktop : s.widgetColorsMobile ?? s.widgetLayoutMobile ?? s.widgetMobile ?? s.widgetClockLayout;
  if (acc === undefined) setWidgetLook(s, k, cur);
}

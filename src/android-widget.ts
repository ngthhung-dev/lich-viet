// Gửi dữ liệu cho widget màn hình chính Android (plugin LichWidget viết trong MainActivity).
import { Capacitor, registerPlugin } from '@capacitor/core';
import { androidWidgetPayload } from './widget-data.ts';
import type { AppData } from './model.ts';

interface LichWidgetPlugin {
  update(o: { json: string }): Promise<void>;
  canPin(): Promise<{ supported: boolean }>;
  pin(o?: { kind?: 'clock' | 'list' }): Promise<{ requested: boolean }>;
  installed(): Promise<{ list: number; clock: number }>;
  openPermissions(): Promise<void>;
  weatherStatus(): Promise<WeatherStatus>;
  requestLocation(): Promise<WeatherStatus>;
  openLocationSettings(): Promise<void>;
  refreshWeather(): Promise<void>;
  addListener(ev: 'open', cb: (e: { route: string }) => void): Promise<{ remove(): Promise<void> }>;
}

/** Thời tiết trên widget Android: quyền vị trí và dữ liệu đang hiện. */
export interface WeatherStatus {
  granted: boolean; precise?: boolean; temp?: number; label?: string; place?: string;
  /** Vị trí (định vị) của máy đang bật; src = 'device' | 'ip' | ''; widget = có widget hiện thời tiết. */
  locOn?: boolean; src?: string; widget?: boolean;
  /** Lý do lần định vị gần nhất không ra vị trí của máy: noperm | off | nofix | bg | ''. */
  locErr?: string;
}

const LichWidget = registerPlugin<LichWidgetPlugin>('LichWidget');
let last = '';

export function updateAndroidWidget(data: AppData) {
  if (Capacitor.getPlatform() !== 'android') return;
  const json = androidWidgetPayload(data);
  // Bỏ qua khi nội dung không đổi (trừ dấu thời gian).
  const sig = json.replace(/"made":\d+,/, '');
  if (sig === last) return;
  last = sig;
  LichWidget.update({ json }).catch((err) => { last = ''; console.warn('widget', err); });
}

/** Launcher có cho ghim widget từ trong app không. */
export async function canPinAndroidWidget(): Promise<boolean> {
  try { return (await LichWidget.canPin()).supported; } catch { return false; }
}

/** Nhờ launcher thêm widget ra màn hình chính; false khi launcher từ chối. */
export async function pinAndroidWidget(kind: 'clock' | 'list' = 'list'): Promise<boolean> {
  try { return (await LichWidget.pin({ kind })).requested; } catch { return false; }
}

/** Widget đang đặt trên màn hình chính: số widget Lịch / Đồng hồ (null khi không phải Android). */
export async function androidWidgetsInstalled(): Promise<{ list: number; clock: number } | null> {
  if (Capacitor.getPlatform() !== 'android') return null;
  try { return await LichWidget.installed(); } catch { return null; }
}

export function openAndroidAppPermissions() {
  LichWidget.openPermissions().catch(() => {});
}

export async function androidWeatherStatus(): Promise<WeatherStatus | null> {
  try { return await LichWidget.weatherStatus(); } catch { return null; }
}

/**
 * Bấm widget Android: route = "day" | "day/YYYY-MM-DD" | "events" | "notes" (trang cần mở).
 * Lần bấm làm app khởi động được giữ lại tới lúc gọi hàm này.
 */
export function onAndroidWidgetOpen(cb: (route: string) => void) {
  if (Capacitor.getPlatform() !== 'android') return;
  LichWidget.addListener('open', (e) => cb(e.route)).catch(() => {});
}

export function openAndroidLocationSettings() {
  LichWidget.openLocationSettings().catch(() => {});
}

export function refreshAndroidWeather() {
  LichWidget.refreshWeather().catch(() => {});
}

/** Xin quyền vị trí chính xác (hộp thoại của Android) rồi lấy thời tiết mới. */
export async function requestAndroidLocation(): Promise<WeatherStatus | null> {
  try { return await LichWidget.requestLocation(); } catch { return null; }
}

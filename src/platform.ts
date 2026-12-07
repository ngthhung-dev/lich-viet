// Lớp nền tảng: lưu dữ liệu và hiện thông báo trên Windows (Electron), Android/iOS (Capacitor) và trình duyệt.
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { LocalNotifications } from '@capacitor/local-notifications';
import { App } from '@capacitor/app';
import { remindersBetween, type Reminder } from './reminders.ts';
import { normalize, type AppData } from './model.ts';
import { updateAndroidWidget } from './android-widget.ts';
import type { MenuSpec, WidgetAction } from './widget-menu.ts';

interface DesktopBridge {
  load(): Promise<string | null>;
  save(json: string): Promise<void>;
  notify(title: string, body: string): void;
  getAutoStart(): Promise<boolean>;
  setAutoStart(on: boolean): Promise<void>;
  saveFile(name: string, content: string): Promise<boolean>;
  openFile(): Promise<string | null>;
  version(): Promise<string>;
  onShown(cb: () => void): void;
  latestRelease(): Promise<ReleaseInfo>;
  installUpdate(url: string): Promise<void>;
  onUpdateProgress(cb: (p: number) => void): () => void;
  // Widget màn hình nền (có từ 1.0.12; bản cũ không có nên để tùy chọn).
  widgetGet?(): Promise<WidgetPrefs>;
  widgetSet?(p: Partial<Omit<WidgetPrefs, 'embedSupported'>> & { x?: number; y?: number; fit?: boolean }): Promise<WidgetPrefs>;
  widgetResize?(height: number, width?: number, inset?: { l: number; t: number; r: number; b: number }): void;
  widgetBounds?(b: { x: number; y: number; width: number; height: number }): void;
  widgetOpenApp?(): void;
  // Bấm đúp trên widget (từ 1.0.53): mở trang thời tiết; widget gắn nền nhận bấm đúp qua tiến trình chính.
  widgetOpenWeather?(): void;
  onWidgetDblClick?(cb: (p: { fx: number; fy: number }) => void): void;
  onDataChanged?(cb: () => void): void;
  onWidgetPrefs?(cb: () => void): void;
  // Menu chuột phải của widget (từ 1.0.14).
  widgetMenu?(spec: MenuSpec[]): Promise<string | null>;
  widgetAction?(a: WidgetAction): void;
  onWidgetAction?(cb: (a: WidgetAction) => void): void;
  onWidgetContext?(cb: (p: { x: number; y: number; shift: boolean }) => void): void;
  onWidgetWheel?(cb: (p: { delta: number }) => void): void;
  onWidgetHover?(cb: (p: { x: number; y: number } | null) => void): void;
  copyText?(text: string): void;
  weatherGet?(): Promise<import('./weather.ts').Weather | null>;
  onWeather?(cb: (w: import('./weather.ts').Weather) => void): void;
  /** Ghi nhật ký chẩn đoán (chỉ khi có file cờ trong %TEMP%). */
  debugLog?(s: string): void;
}

export interface WidgetPrefs {
  enabled: boolean;
  /** desktop: nằm dưới icon màn hình nền; float: cửa sổ nổi kéo được. */
  mode: 'desktop' | 'float';
  onTop: boolean;
  /** Đang ở chế độ đổi vị trí. */
  moving: boolean;
  embedSupported: boolean;
  /** Khung widget người dùng kéo (DIP, gồm cả viền thẻ); null = tự vừa nội dung. */
  w?: number | null;
  h?: number | null;
}

export interface ReleaseInfo {
  version: string;
  name: string;
  notes: string;
  page: string;
  publishedAt: string;
  installer: { name: string; url: string; size: number } | null;
}

declare global {
  interface Window {
    lichApp?: DesktopBridge;
  }
}

export const desktop = window.lichApp;
export const isNative = Capacitor.isNativePlatform();
export const platformName: 'windows' | 'android' | 'ios' | 'web' = desktop
  ? 'windows'
  : (Capacitor.getPlatform() as 'android' | 'ios' | 'web');

const KEY = 'lich-am-duong-data';

export async function loadData(): Promise<AppData> {
  let raw: string | null = null;
  try {
    if (desktop) raw = await desktop.load();
    else if (isNative) raw = (await Preferences.get({ key: KEY })).value;
    else raw = localStorage.getItem(KEY);
  } catch (err) {
    console.error('Không đọc được dữ liệu', err);
  }
  try {
    return normalize(raw ? JSON.parse(raw) : null);
  } catch {
    return normalize(null);
  }
}

export async function saveData(data: AppData): Promise<void> {
  const json = JSON.stringify(data);
  if (desktop) await desktop.save(json);
  else if (isNative) await Preferences.set({ key: KEY, value: json });
  else localStorage.setItem(KEY, json);
}

// ---------- Thông báo ----------

function hashId(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
  return Math.abs(h) % 2000000000 || 1;
}

export async function ensureNotifyPermission(): Promise<boolean> {
  if (desktop) return true;
  if (isNative) {
    let p = await LocalNotifications.checkPermissions();
    if (p.display !== 'granted') p = await LocalNotifications.requestPermissions();
    return p.display === 'granted';
  }
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  return (await Notification.requestPermission()) === 'granted';
}

function showNow(r: Reminder) {
  if (desktop) desktop.notify(r.title, r.body);
  else if ('Notification' in window && Notification.permission === 'granted') new Notification(r.title, { body: r.body });
}

/**
 * Bộ lập lịch nhắc:
 * - Điện thoại: đăng ký sẵn các thông báo 45 ngày tới với hệ điều hành (báo cả khi app đã tắt).
 * - Windows/web: app chạy nền, kiểm tra mỗi 20 giây và hiện các lần nhắc tới hạn trong ngày chưa hiện.
 */
export class Scheduler {
  private timer: number | undefined;
  private getData: () => AppData;
  private persist: () => void;
  private lastNativeSync = '';

  constructor(getData: () => AppData, persist: () => void) {
    this.getData = getData;
    this.persist = persist;
  }

  async start() {
    await ensureNotifyPermission().catch(() => false);
    if (isNative) {
      await this.syncNative();
      App.addListener('resume', () => this.syncNative());
    } else {
      this.tick();
      this.timer = window.setInterval(() => this.tick(), 20000);
    }
  }

  /** Gọi sau mỗi lần dữ liệu thay đổi. */
  refresh() {
    if (isNative) this.syncNative();
    else this.tick();
  }

  private tick() {
    const data = this.getData();
    const now = Date.now();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = remindersBetween(data, today.getTime(), now).filter((r) => !data.fired.includes(r.key));
    if (!due.length) return;
    // Nhiều lần nhắc cùng lúc (ví dụ mở máy muộn): gộp bớt để không bắn hàng loạt thông báo.
    if (due.length > 3) {
      showNow({ key: '', at: now, title: `Bạn có ${due.length} lời nhắc hôm nay`, body: due.map((r) => r.title).join('\n') });
    } else {
      due.forEach(showNow);
    }
    data.fired.push(...due.map((r) => r.key));
    if (data.fired.length > 500) data.fired.splice(0, data.fired.length - 500);
    this.persist();
  }

  private async syncNative() {
    const data = this.getData();
    updateAndroidWidget(data);
    const now = Date.now();
    const list = remindersBetween(data, now + 5000, now + 45 * 86400000).slice(0, 60);
    const sig = JSON.stringify(list.map((r) => [r.key, r.at, r.title, r.body]));
    if (sig === this.lastNativeSync) return;
    this.lastNativeSync = sig;
    try {
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length) {
        await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
      }
      if (!list.length) return;
      await LocalNotifications.schedule({
        notifications: list.map((r) => ({
          id: hashId(r.key),
          title: r.title,
          body: r.body,
          schedule: { at: new Date(r.at), allowWhileIdle: true },
        })),
      });
    } catch (err) {
      this.lastNativeSync = '';
      console.error('Không đặt được thông báo', err);
    }
  }

  stop() {
    if (this.timer) window.clearInterval(this.timer);
  }
}

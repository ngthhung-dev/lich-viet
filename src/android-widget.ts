// Gửi dữ liệu cho widget màn hình chính Android (plugin LichWidget viết trong MainActivity).
import { Capacitor, registerPlugin } from '@capacitor/core';
import { androidWidgetPayload } from './widget-data.ts';
import type { AppData } from './model.ts';

interface LichWidgetPlugin {
  update(o: { json: string }): Promise<void>;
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

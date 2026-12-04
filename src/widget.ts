// Widget trên màn hình nền (bản Windows): hôm nay dương/âm, ngày lễ, ngày nhớ và ghi chú sắp tới.
import './widget.css';
import { h, icon } from './dom.ts';
import { loadData, desktop, type WidgetPrefs } from './platform.ts';
import { widgetToday, widgetItems, widgetWhen, type WidgetItem } from './widget-data.ts';
import type { AppData } from './model.ts';
import { applyWidgetColors, widgetSize, type ThemeMode } from './theme.ts';

const root = document.getElementById('widget')!;
let data: AppData;
let prefs: WidgetPrefs | null = null;

function applyTheme() {
  const t = data.settings.theme;
  const mode: ThemeMode = t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t;
  document.documentElement.dataset.theme = mode;
  applyWidgetColors(document.documentElement, data.settings.widgetColors, mode);
}

function itemRow(it: WidgetItem) {
  const ico = it.kind === 'event' ? icon('star', 13) : it.kind === 'holiday' ? icon('flag', 13) : icon(it.time ? 'bell' : 'note', 13);
  return h('li', { class: `w-item ${it.kind}` + (it.important ? ' important' : '') + (it.offset === 0 ? ' today' : '') },
    h('span', { class: 'w-when' }, widgetWhen(it)),
    h('span', { class: 'w-ico' }, ico),
    h('span', { class: 'w-label', title: it.label }, it.label),
    it.time ? h('span', { class: 'w-time' }, it.time) : it.lunar ? h('span', { class: 'w-time' }, it.lunar + ' âm') : null,
  );
}

function render() {
  const now = new Date();
  const t = widgetToday(now);
  const size = widgetSize(data.settings.widgetDesktop, 'desktop');
  const items = size.rows ? widgetItems(data, now, 30, size.rows) : [];
  const floating = !prefs || prefs.mode === 'float' || prefs.moving;
  document.documentElement.style.setProperty('--w-scale', String(size.scale));
  document.body.classList.toggle('embedded', !floating);
  root.replaceChildren(...[
    prefs?.moving
      ? h('div', { class: 'w-move' }, h('span', null, 'Kéo phần đầu để dời chỗ'),
        h('button', { onclick: () => desktop?.widgetSet?.({ moving: false }) }, 'Xong'))
      : null,
    h('div', { class: 'w-card' }, ...[
      h('div', { class: 'w-head' },
        h('div', { class: 'w-day' }, String(t.day)),
        h('div', { class: 'w-date' },
          h('b', null, t.weekday),
          h('span', null, `Tháng ${t.month}, ${t.year}`),
          h('span', { class: 'w-lunar' }, `Âm lịch: ${t.lunarText}`),
          h('span', { class: 'w-muted' }, t.canChi)),
        h('button', { class: 'w-open', title: 'Mở Lịch Việt', onclick: () => desktop?.widgetOpenApp?.() }, icon('open', 14)),
      ),
      t.holidays.length ? h('div', { class: 'w-hol' }, t.holidays.join(' · ')) : null,
      size.rows ? h('div', { class: 'w-sec' }, 'Sắp tới') : null,
      !size.rows ? null : items.length
        ? h('ul', { class: 'w-list', onclick: () => desktop?.widgetOpenApp?.() }, items.map(itemRow))
        : h('p', { class: 'w-empty' }, 'Không có ngày nhớ hay ghi chú nào trong 30 ngày tới.'),
    ].filter((x) => !!x) as HTMLElement[]),
  ].filter((x): x is HTMLDivElement => !!x));
  // Báo kích thước để cửa sổ widget ôm vừa nội dung.
  // setTimeout thay cho requestAnimationFrame: widget nằm dưới cửa sổ khác thì khung hình không được vẽ.
  setTimeout(() => {
    const r = root.getBoundingClientRect();
    desktop?.widgetResize?.(Math.ceil(r.height), Math.ceil(r.width));
  }, 0);
}

async function reload() {
  prefs = (await desktop?.widgetGet?.().catch(() => null)) ?? null;
  data = await loadData();
  applyTheme();
  render();
}

async function start() {
  await reload();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyTheme(); render(); });
  desktop?.onDataChanged?.(() => reload());
  desktop?.onWidgetPrefs?.(async () => { prefs = (await desktop!.widgetGet!().catch(() => null)) ?? prefs; render(); });
  // Cập nhật mỗi phút (qua ngày mới, ghi chú đã qua giờ).
  let lastMin = new Date().getMinutes();
  setInterval(() => {
    const m = new Date().getMinutes();
    if (m !== lastMin) { lastMin = m; render(); }
  }, 5000);
}

start();

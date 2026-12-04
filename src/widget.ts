// Widget trên màn hình nền (bản Windows): hôm nay dương/âm, ngày lễ, ngày nhớ và ghi chú sắp tới.
import './widget.css';
import { h, icon } from './dom.ts';
import { loadData, desktop } from './platform.ts';
import { widgetToday, widgetItems, widgetWhen, type WidgetItem } from './widget-data.ts';
import type { AppData } from './model.ts';

const root = document.getElementById('widget')!;
let data: AppData;

function applyTheme() {
  const t = data.settings.theme;
  document.documentElement.dataset.theme = t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t;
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
  const items = widgetItems(data, now, 30, 7);
  root.replaceChildren(
    h('div', { class: 'w-card' },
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
      h('div', { class: 'w-sec' }, 'Sắp tới'),
      items.length
        ? h('ul', { class: 'w-list', onclick: () => desktop?.widgetOpenApp?.() }, items.map(itemRow))
        : h('p', { class: 'w-empty' }, 'Không có ngày nhớ hay ghi chú nào trong 30 ngày tới.'),
    ),
  );
  // Báo kích thước để cửa sổ widget ôm vừa nội dung.
  requestAnimationFrame(() => desktop?.widgetResize?.(Math.ceil(root.getBoundingClientRect().height)));
}

async function reload() {
  data = await loadData();
  applyTheme();
  render();
}

async function start() {
  await reload();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyTheme(); });
  desktop?.onDataChanged?.(() => reload());
  // Cập nhật mỗi phút (qua ngày mới, ghi chú đã qua giờ).
  let lastMin = new Date().getMinutes();
  setInterval(() => {
    const m = new Date().getMinutes();
    if (m !== lastMin) { lastMin = m; render(); }
  }, 5000);
}

start();

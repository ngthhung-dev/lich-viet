// Widget trên màn hình nền (bản Windows): hôm nay dương/âm, ngày lễ, ngày nhớ và ghi chú sắp tới.
import './widget.css';
import { h, icon } from './dom.ts';
import { loadData, desktop, type WidgetPrefs } from './platform.ts';
import { widgetToday, widgetItems, widgetWhen, type WidgetItem } from './widget-data.ts';
import type { AppData } from './model.ts';
import { applyWidgetColors, widgetSize, widgetLayout, type ThemeMode, type WidgetPart } from './theme.ts';

const root = document.getElementById('widget')!;
let data: AppData;
let prefs: WidgetPrefs | null = null;
/** Xem trước trong Cài đặt (iframe): dữ liệu do trang cha gửi qua postMessage. */
const preview = new URLSearchParams(location.search).has('preview');
let previewKind: 'desktop' | 'mobile' = 'desktop';
let previewMode: ThemeMode | null = null;

function applyTheme() {
  const t = data.settings.theme;
  const mode: ThemeMode = previewMode ?? (t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t);
  document.documentElement.dataset.theme = mode;
  applyWidgetColors(document.documentElement, data.settings.widgetColors, mode);
}

function itemRow(it: WidgetItem, show: (k: string) => boolean) {
  const ico = it.kind === 'event' ? icon('star', 13) : it.kind === 'holiday' ? icon('flag', 13) : icon(it.time ? 'bell' : 'note', 13);
  const extra = it.time ?? (it.lunar ? it.lunar + ' âm' : '');
  return h('li', { class: `w-item ${it.kind}` + (it.important ? ' important' : '') + (it.offset === 0 ? ' today' : '') }, ...[
    show('when') ? h('span', { class: 'w-when' }, widgetWhen(it)) : null,
    show('icon') ? h('span', { class: 'w-ico' }, ico) : null,
    h('span', { class: 'w-label', title: it.label }, it.label),
    show('time') && extra ? h('span', { class: 'w-time' }, extra) : null,
  ].filter((x) => !!x) as HTMLElement[]);
}

function render() {
  const now = new Date();
  const t = widgetToday(now);
  const kind = preview ? previewKind : 'desktop';
  const size = widgetSize(kind === 'desktop' ? data.settings.widgetDesktop : data.settings.widgetMobile, kind);
  const lay = widgetLayout(data.settings.widgetLayout);
  const show = (k: string) => !lay.hide.includes(k);
  const items = size.rows && show('list') ? widgetItems(data, now, 30, size.rows) : [];
  const floating = preview || !prefs || prefs.mode === 'float' || prefs.moving;
  document.documentElement.style.setProperty('--w-scale', String(size.scale));
  document.body.classList.toggle('embedded', !floating);
  document.body.classList.toggle('compact', lay.compact);
  const open = (ev?: Event) => { ev?.stopPropagation(); if (!preview) desktop?.widgetOpenApp?.(); };

  const dateLines = [
    show('weekday') ? h('b', null, t.weekday) : null,
    show('month') ? h('span', null, `Tháng ${t.month}, ${t.year}`) : null,
    show('lunar') ? h('span', { class: 'w-lunar' }, `Âm lịch: ${t.lunarText}`) : null,
    show('canchi') ? h('span', { class: 'w-muted' }, t.canChi) : null,
  ].filter((x) => !!x) as HTMLElement[];
  const parts: Record<WidgetPart, HTMLElement | null> = {
    head: !show('head') ? null : h('div', { class: `w-head day-${lay.dayPos}` }, ...[
      show('day') ? h('div', { class: 'w-day' }, String(t.day)) : null,
      dateLines.length ? h('div', { class: 'w-date' }, ...dateLines) : null,
      show('open') && kind === 'desktop' ? h('button', { class: 'w-open', title: 'Mở Lịch Việt', onclick: open }, icon('open', 14)) : null,
    ].filter((x) => !!x) as HTMLElement[]),
    hol: show('hol') && t.holidays.length ? h('div', { class: 'w-hol' }, t.holidays.join(' · ')) : null,
    list: !show('list') || !size.rows ? null : h('div', { class: 'w-part-list' }, ...[
      show('title') ? h('div', { class: 'w-sec' }, 'Sắp tới') : null,
      items.length
        ? h('ul', { class: 'w-list', onclick: () => open() }, items.map((it) => itemRow(it, show)))
        : h('p', { class: 'w-empty' }, 'Không có ngày nhớ hay ghi chú nào trong 30 ngày tới.'),
    ].filter((x) => !!x) as HTMLElement[]),
  };
  const body = lay.order.map((p) => parts[p]).filter((x) => !!x) as HTMLElement[];
  root.replaceChildren(...[
    prefs?.moving && !preview
      ? h('div', { class: 'w-move' }, h('span', null, 'Kéo phần đầu để dời chỗ'),
        h('button', { onclick: () => desktop?.widgetSet?.({ moving: false }) }, 'Xong'))
      : null,
    h('div', { class: 'w-card' + (body.length ? '' : ' w-blank') }, ...(body.length ? body : [h('p', { class: 'w-empty' }, 'Đã ẩn hết các phần của widget.')])),
  ].filter((x) => !!x) as HTMLElement[]);
  // Báo kích thước để cửa sổ widget ôm vừa nội dung.
  // setTimeout thay cho requestAnimationFrame: widget nằm dưới cửa sổ khác thì khung hình không được vẽ.
  setTimeout(() => {
    const r = root.getBoundingClientRect();
    if (preview) parent.postMessage({ type: 'lich-preview-size', width: Math.ceil(r.width), height: Math.ceil(r.height) }, '*');
    else desktop?.widgetResize?.(Math.ceil(r.height), Math.ceil(r.width));
  }, 0);
}

async function reload() {
  prefs = (await desktop?.widgetGet?.().catch(() => null)) ?? null;
  data = await loadData();
  applyTheme();
  render();
}

async function start() {
  if (preview) {
    // Chỉ nhận tin từ chính trang chứa (cùng nguồn).
    addEventListener('message', (ev: MessageEvent) => {
      if (ev.source !== parent || ev.data?.type !== 'lich-preview') return;
      data = ev.data.data as AppData;
      previewKind = ev.data.kind === 'mobile' ? 'mobile' : 'desktop';
      previewMode = ev.data.mode === 'dark' ? 'dark' : 'light';
      applyTheme();
      render();
    });
    parent.postMessage({ type: 'lich-preview-ready' }, '*');
    return;
  }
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

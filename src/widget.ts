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
  // Khung người dùng kéo (DIP màn hình); khi đang kéo thì dùng kích thước tạm.
  const boxW = preview ? null : drag?.w ?? prefs?.w ?? null;
  const boxH = preview ? null : drag?.h ?? prefs?.h ?? null;
  const rows = boxH ? 30 : size.rows; // khung cố định: hiện vừa đủ số dòng lọt khung (cắt bớt bên dưới)
  const items = rows && show('list') ? widgetItems(data, now, 30, rows) : [];
  const floating = preview || !prefs || prefs.mode === 'float' || prefs.moving;
  document.body.classList.toggle('floating', floating && !preview);
  document.body.classList.toggle('moving', !!prefs?.moving && !preview);
  document.body.classList.toggle('fixed-w', !!boxW);
  document.body.classList.toggle('fixed-h', !!boxH);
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
    list: !show('list') || !rows ? null : h('div', { class: 'w-part-list' }, ...[
      show('title') ? h('div', { class: 'w-sec' }, 'Sắp tới') : null,
      items.length
        ? h('ul', { class: 'w-list', onclick: () => open() }, items.map((it) => itemRow(it, show)))
        : h('p', { class: 'w-empty' }, 'Không có ngày nhớ hay ghi chú nào trong 30 ngày tới.'),
    ].filter((x) => !!x) as HTMLElement[]),
  };
  const body = lay.order.map((p) => parts[p]).filter((x) => !!x) as HTMLElement[];
  root.replaceChildren(...[
    h('div', { class: 'w-card' + (body.length ? '' : ' w-blank') }, ...(body.length ? body : [h('p', { class: 'w-empty' }, 'Đã ẩn hết các phần của widget.')])),
    // Thanh đổi vị trí nằm đè lên đáy thẻ (không chiếm chỗ) để khung lúc dời chỗ trùng khít với lúc gắn nền.
    prefs?.moving && !preview
      ? h('div', { class: 'w-move' }, h('span', null, 'Kéo để dời chỗ · kéo góc, cạnh để đổi cỡ'),
        h('button', { onclick: () => desktop?.widgetSet?.({ moving: false }) }, 'Xong'))
      : null,
  ].filter((x) => !!x) as HTMLElement[]);
  const card = root.querySelector<HTMLElement>('.w-card')!;
  // Kích thước CSS bên trong vùng phóng to = DIP màn hình / tỉ lệ.
  card.style.width = boxW ? `${boxW / size.scale}px` : '';
  // Bề rộng vùng widget theo khung (gồm lề 6px mỗi bên) để thanh "Đổi vị trí" không làm cửa sổ rộng ra.
  root.style.width = boxW ? `${boxW / size.scale + 12}px` : '';
  card.style.height = boxH ? `${boxH / size.scale}px` : '';
  if (boxH) fitRows(card);
  // Báo kích thước để cửa sổ widget ôm vừa nội dung.
  // setTimeout thay cho requestAnimationFrame: widget nằm dưới cửa sổ khác thì khung hình không được vẽ.
  setTimeout(() => {
    if (drag) return; // đang kéo: cửa sổ do thao tác kéo quyết định
    // Cộng lề của body (cửa sổ thường chừa 3px cho tay nắm) ở cả hai phía.
    const r = root.getBoundingClientRect();
    const width = Math.ceil(r.right + r.left), height = Math.ceil(r.bottom + r.top);
    if (preview) { parent.postMessage({ type: 'lich-preview-size', width, height }, '*'); return; }
    // Khoảng từ mép cửa sổ tới thẻ: để hít sát mép màn hình theo mép thẻ (không theo lề trong suốt).
    const c = card.getBoundingClientRect();
    desktop?.widgetResize?.(height, width, { l: c.left, t: c.top, r: width - c.right, b: height - c.bottom });
  }, 0);
}

/** Khung cố định: bỏ các dòng không lọt hết chiều cao danh sách. */
function fitRows(card: HTMLElement) {
  const list = card.querySelector<HTMLElement>('.w-list');
  if (!list) return;
  const bottom = card.getBoundingClientRect().bottom - 4;
  const lis = [...list.children] as HTMLElement[];
  for (let i = lis.length - 1; i >= 0; i--) {
    if (lis[i].getBoundingClientRect().bottom <= bottom) break;
    lis[i].remove();
  }
}

// ---------- Kéo cạnh / góc để đổi khung (khi widget là cửa sổ thường) ----------
type Dir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
/** Khung tạm trong lúc kéo (DIP màn hình). */
let drag: { w: number | null; h: number | null } | null = null;

function setupResize() {
  const box = h('div', { class: 'w-handles' });
  for (const d of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as Dir[]) {
    const el = h('div', { class: `w-rs w-rs-${d}` });
    el.addEventListener('pointerdown', (ev) => startDrag(ev, el, d));
    box.append(el);
  }
  document.body.append(box);
}

function startDrag(ev: PointerEvent, el: HTMLElement, d: Dir) {
  if (ev.button !== 0 || !document.body.classList.contains('floating')) return;
  ev.preventDefault();
  el.setPointerCapture(ev.pointerId);
  const card = root.querySelector<HTMLElement>('.w-card')!.getBoundingClientRect();
  const st = { sx: ev.screenX, sy: ev.screenY, wx: window.screenX, wy: window.screenY, ww: innerWidth, wh: innerHeight, cw: card.width, ch: card.height };
  const horiz = d.includes('e') || d.includes('w');
  const vert = d.includes('n') || d.includes('s');
  drag = { w: prefs?.w ?? null, h: prefs?.h ?? null };
  let frame = 0;
  const move = (e: PointerEvent) => {
    const dx = e.screenX - st.sx, dy = e.screenY - st.sy;
    const w = horiz ? Math.min(1000, Math.max(180, st.cw + (d.includes('e') ? dx : -dx))) : st.cw;
    const hh = vert ? Math.min(1200, Math.max(90, st.ch + (d.includes('s') ? dy : -dy))) : st.ch;
    drag = { w: horiz ? Math.round(w) : drag!.w, h: vert ? Math.round(hh) : drag!.h };
    const dw = w - st.cw, dh = hh - st.ch;
    desktop?.widgetBounds?.({
      x: st.wx - (d.includes('w') ? dw : 0), y: st.wy - (d.includes('n') ? dh : 0),
      width: st.ww + dw, height: st.wh + dh,
    });
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => render());
  };
  const up = () => {
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', up);
    cancelAnimationFrame(frame);
    const save: { w?: number | null; h?: number | null; x: number; y: number } = { x: window.screenX, y: window.screenY };
    if (horiz) save.w = drag!.w;
    if (vert) save.h = drag!.h;
    if (prefs) prefs = { ...prefs, ...save };
    drag = null;
    render();
    desktop?.widgetSet?.(save);
  };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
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
  setupResize();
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

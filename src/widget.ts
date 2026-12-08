// Widget trên màn hình nền (bản Windows): hôm nay dương/âm, ngày lễ, ngày nhớ và nhắc nhở sắp tới.
import './widget.css';
import { h, icon } from './dom.ts';
import { loadData, desktop, type WidgetPrefs } from './platform.ts';
import { widgetToday, widgetItems, widgetWhen, type WidgetItem } from './widget-data.ts';
import type { AppData } from './model.ts';
import { applyWidgetColors, widgetSize, widgetLayout, clockLayout, SIZE_LIMITS, type ThemeMode, type WidgetPart, type WidgetLayout } from './theme.ts';
import { menuShown, MENU_ICONS, type MenuSpec, type MenuIcon, type WidgetAction } from './widget-menu.ts';
import { isRepeating } from './reminders.ts';
import { centerBigNumber } from './big-number.ts';
import { isoDate, parseIso, type Note } from './model.ts';
import { solarToLunar, yearCanChi } from './lunar.ts';
import { widgetLook } from './widget-look.ts';
import { weatherKind, weatherLabel, weatherSvg, weatherFresh, isRainy, rainLevel, RAIN_CYCLE_S, RAIN_DROPS, shortPlace, type Weather } from './weather.ts';

const root = document.getElementById('widget')!;
let data: AppData;
let prefs: WidgetPrefs | null = null;
/** Xem trước trong Cài đặt (iframe): dữ liệu do trang cha gửi qua postMessage. */
const preview = new URLSearchParams(location.search).has('preview');
let previewKind: 'desktop' | 'mobile' | 'clock' = 'desktop';
let previewMode: ThemeMode | null = null;
/** Thời tiết hiện tại (tiến trình chính gửi sang). Bản xem trước trong Cài đặt dùng dữ liệu mẫu. */
let wx: Weather | null = null;
const SAMPLE_WX: Weather = { temp: 28, code: 2, day: true, hi: 31, lo: 24, place: 'Hà Nội', at: 0 };
const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>';

/** Cột thời tiết ở giữa phần đầu: vị trí, hình mặt trời / trăng / mây + nhiệt độ, mô tả, cao / thấp trong ngày. */
function weatherBox(w: Weather) {
  const kind = weatherKind(w.code);
  const label = weatherLabel(w.code);
  const place = shortPlace(w.place);
  const hl = Number.isFinite(w.hi) && Number.isFinite(w.lo);
  const ico = h('span', { class: 'w-wx-ico' });
  ico.innerHTML = weatherSvg(kind, w.day);
  const pin = h('span', { class: 'w-wx-pin' });
  pin.innerHTML = PIN;
  return h('div', { class: 'w-wx', title: [[w.place, w.region].filter(Boolean).join(', '), label,
    w.src === 'ip' ? 'Vị trí đoán theo mạng: bật Dịch vụ vị trí của Windows để lấy đúng phường / xã' : '', hl ? `Thấp nhất ${Math.round(w.lo!)}°, cao nhất ${Math.round(w.hi!)}°` : ''].filter(Boolean).join(' · ') },
    place ? h('div', { class: 'w-wx-place' }, pin, h('span', null, place)) : null,
    h('div', { class: 'w-wx-now' }, ico, h('span', { class: 'w-wx-temp' }, `${Math.round(w.temp)}°`)),
    h('div', { class: 'w-wx-label' }, label),
    hl ? h('div', { class: 'w-wx-hl' }, arrow(false), `${Math.round(w.lo!)}°`, arrow(true), `${Math.round(w.hi!)}°`) : null);
}

/** Mũi tên lên (cao nhất) / xuống (thấp nhất). */
function arrow(up: boolean) {
  const s = h('span', { class: 'w-wx-arr' });
  s.innerHTML = `<svg viewBox="0 0 10 12" aria-hidden="true"><path d="${up ? 'M5 1L1 6h2.6v5h2.8V6H9z' : 'M5 11L1 6h2.6V1h2.8v5H9z'}" fill="currentColor"/></svg>`;
  return s;
}

/** Lớp hạt mưa / tuyết rơi phủ lên phần đầu (chỉ khi trời mưa, dông, tuyết). */
function weatherFx(w: Weather) {
  const kind = weatherKind(w.code);
  if (!isRainy(kind) && kind !== 'snow') return null;
  // Mưa nhẹ / mưa phùn rơi chậm và thưa; mưa to, dông rơi nhanh và dày.
  const lv = kind === 'snow' ? 0 : rainLevel(w.code) || 2;
  // Số hạt nhìn thấy trong khung phần đầu (bằng bản Android): nhẹ 20, vừa 30, to / dông 40.
  const n = kind === 'snow' ? 16 : RAIN_DROPS[lv];
  // Thời gian một lượt rơi bằng bản Android; mỗi hạt lệch tối đa ±10% cho tự nhiên (trung bình vẫn bằng).
  const cycle = RAIN_CYCLE_S[lv];
  const [base, spread] = kind === 'snow' ? [3.5, 2.5] : [cycle * 0.9, cycle * 0.2];
  const layer = h('div', { class: `w-fx ${kind}`, 'aria-hidden': 'true' });
  // Vị trí, độ dài, tốc độ ngẫu nhiên nhưng cố định theo chỉ số để vẽ lại mỗi phút không bị giật.
  const rnd = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < n; i++) {
    const d = h('i');
    const dur = base + rnd(i, 3) * spread;
    d.style.left = `${(rnd(i, 1) * 100).toFixed(1)}%`;
    d.style.animationDelay = `${(-rnd(i, 2) * dur).toFixed(2)}s`;
    d.style.animationDuration = `${dur.toFixed(2)}s`;
    d.style.opacity = (0.35 + rnd(i, 4) * 0.5).toFixed(2);
    layer.append(d);
  }
  return layer;
}

/** Thuộc tính widget đang dùng: widget Windows, hoặc widget điện thoại khi xem trước trong Cài đặt của app Android. */
const look = () => widgetLook(data.settings, preview && previewKind !== 'desktop' ? 'mobile' : 'desktop');

function applyTheme() {
  const t = data.settings.theme;
  const mode: ThemeMode = previewMode ?? (t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t);
  document.documentElement.dataset.theme = mode;
  applyWidgetColors(document.documentElement, look().colors, mode);
}

function itemRow(it: WidgetItem, show: (k: string) => boolean) {
  const ico = it.kind === 'event' ? icon('star', 13) : it.kind === 'holiday' ? icon('flag', 13) : icon(it.time ? 'bell' : 'note', 13);
  const extra = it.time ?? (it.lunar ? it.lunar + ' âm' : '');
  return h('li', { 'data-id': it.id, 'data-key': `${it.id}@${it.date}`, class: `w-item ${it.kind}` + (it.important ? ' important' : '') + (it.offset === 0 ? ' today' : '') }, ...[
    show('when') ? h('span', { class: 'w-when' }, widgetWhen(it)) : null,
    show('icon') ? h('span', { class: 'w-ico' }, ico) : null,
    h('span', { class: 'w-label', 'data-text': it.label }, it.label), // chữ dài tự chạy khi rê chuột, không cần tooltip
    show('time') && extra ? h('span', { class: 'w-time' }, extra) : null,
  ].filter((x) => !!x) as HTMLElement[]);
}

/** Số nhỏ hơn 10 thêm số 0 (8 -> 08), như widget Đồng hồ trên Android. */
/** Số dòng Sắp tới trong khung xem trước ở Cài đặt. */
const PREVIEW_ROWS = 5;
const p2 = (n: number) => String(n).padStart(2, '0');

/**
 * Xem trước widget Android "Đồng hồ, thời tiết và lịch" (LichClockWidget.java): giờ, ngày dương / âm, thời tiết,
 * ngày lễ hôm nay, việc sắp tới gom theo ngày. Chỉ dùng trong Cài đặt.
 */
function renderClock() {
  const now = new Date();
  const t = widgetToday(now);
  const size = widgetSize(look().size, 'mobile');
  const cl = clockLayout(look().clock);
  const show = (k: string) => !cl.hide.includes(k);
  document.documentElement.style.setProperty('--w-scale', String(size.scale));
  document.body.classList.remove('compact', 'fixed-w', 'fixed-h', 'embedded');
  const l = solarToLunar(t.day, t.month, t.year);
  const w = show('weather') ? (weatherFresh(wx) ? wx : SAMPLE_WX) : null;
  const keep = (xs: (HTMLElement | null)[]) => xs.filter((x) => !!x) as HTMLElement[];
  const left = keep([
    show('clock') ? h('div', { class: 'ck-clock' }, `${p2(now.getHours())}:${p2(now.getMinutes())}`) : null,
    show('date') ? h('div', { class: 'ck-date' }, `${t.weekday}, ${p2(t.day)}/${p2(t.month)}/${t.year}`) : null,
    show('lunar') ? h('div', { class: 'ck-lunar' }, `${p2(l.day)}/${p2(l.month)}${l.leap ? ' nhuận' : ''} Năm ${yearCanChi(l.year)}`) : null,
  ]);
  const head = left.length || w ? h('div', { class: 'w-head ck-head' }, ...keep([
    w ? weatherFx(w) : null,
    h('div', { class: 'ck-left' }, ...left),
    w ? weatherBox(w) : null,
  ])) : null;
  const hol = show('hol') && t.holidays.length ? h('div', { class: 'w-hol ck-hol' }, t.holidays.join(' · ')) : null;
  let list: HTMLElement | null = null;
  if (show('list')) {
    const items = widgetItems(data, now, 365, Math.max(1, Math.min(PREVIEW_ROWS, size.rows)));
    const ul = h('ul', { class: 'w-list ck-list' });
    let last = '';
    for (const it of items) {
      if (it.date !== last) {
        last = it.date;
        const [y, m, d] = it.date.split('-').map(Number);
        const wd = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(y, m - 1, d).getDay()];
        const title = it.offset === 0 ? 'Hôm nay' : it.offset === 1 ? 'Ngày mai'
          : `${wd} ${p2(d)}/${p2(m)}${y !== t.year ? '/' + y : ''}` + (show('count') ? ` · còn ${it.offset} ngày` : '');
        ul.append(h('li', { class: 'ck-day' + (it.offset === 0 ? ' today' : '') }, title));
      }
      ul.append(itemRow(it, (k) => k === 'icon' || k === 'time' ? show(k) : false));
    }
    list = items.length ? h('div', { class: 'w-scroll' }, ul) : h('p', { class: 'w-empty' }, 'Không có ngày nhớ hay nhắc nhở nào trong 1 năm tới.');
  }
  const body = keep([head, hol, list]);
  root.classList.add('ck');
  root.classList.toggle('has-wx', !!w && !!head);
  root.replaceChildren(h('div', { class: 'w-card' + (body.length ? '' : ' w-blank') }, ...(body.length ? body : [h('p', { class: 'w-empty' }, 'Đã ẩn hết các phần của widget.')])));
  setTimeout(() => {
    const r = root.getBoundingClientRect();
    parent.postMessage({ type: 'lich-preview-size', width: Math.ceil(r.right + r.left), height: Math.ceil(r.bottom + r.top) }, '*');
  }, 0);
}

function render() {
  if (preview && previewKind === 'clock') { renderClock(); return; }
  root.classList.remove('ck');
  const now = new Date();
  const t = widgetToday(now);
  const kind: 'desktop' | 'mobile' = preview && previewKind === 'mobile' ? 'mobile' : 'desktop';
  const size = widgetSize(look().size, kind);
  const lay = widgetLayout(look().layout);
  const show = (k: string) => !lay.hide.includes(k);
  // Khung người dùng kéo (DIP màn hình); khi đang kéo thì dùng kích thước tạm.
  const boxW = preview ? null : drag?.w ?? prefs?.w ?? null;
  const boxH = preview ? null : drag?.h ?? prefs?.h ?? null;
  // Đúng số dòng người dùng chọn (tìm xa tới 1 năm cho đủ); khung cố định thấp hơn thì danh sách cuộn trong khung.
  // Xem trước trong Cài đặt: tối đa 5 dòng cho gọn (widget thật vẫn đủ số dòng đã chọn).
  const rows = preview ? Math.min(PREVIEW_ROWS, size.rows) : size.rows;
  const items = rows && show('list') ? widgetItems(data, now, 365, rows) : [];
  const floating = preview || !prefs || prefs.mode === 'float' || prefs.moving;
  document.body.classList.toggle('floating', floating && !preview);
  document.body.classList.toggle('moving', !!prefs?.moving && !preview);
  document.body.classList.toggle('fixed-w', !!boxW);
  document.body.classList.toggle('fixed-h', !!boxH);
  document.documentElement.style.setProperty('--w-scale', String(size.scale));
  document.body.classList.toggle('embedded', !floating);
  document.body.classList.toggle('compact', lay.compact);
  const open = (ev?: Event) => { ev?.stopPropagation(); if (!preview) desktop?.widgetOpenApp?.(); };

  // Phần đầu giống thẻ "Hôm nay" trong app: bên trái dương lịch (thứ, số ngày lớn, tháng năm),
  // bên phải âm lịch (số ngày âm lớn, tháng, năm), ngăn bằng vạch đứt.
  const keep = (xs: (HTMLElement | null)[]) => xs.filter((x) => !!x) as HTMLElement[];
  const solar = keep([
    show('weekday') ? h('div', { class: 'w-wd' }, `${t.weekday} · Hôm nay`) : null,
    show('day') ? h('div', { class: 'w-day' }, String(t.day)) : null,
    show('month') ? h('div', { class: 'w-my' }, `Tháng ${t.month} Năm ${t.year}`) : null,
  ]);
  const lunar = keep([
    ...(show('lunar') ? [
      h('div', { class: 'w-lnum' }, String(t.lunarDay)),
      h('div', { class: 'w-lmonth' }, t.lunarMonthText),
      h('div', { class: 'w-lyear' }, t.lunarYearText),
    ] : []),
  ]);
  const w = show('weather') ? (preview ? (weatherFresh(wx) ? wx : SAMPLE_WX) : weatherFresh(wx) ? wx : null) : null;
  const parts: Record<WidgetPart, HTMLElement | null> = {
    head: !show('head') ? null : h('div', { class: `w-head day-${lay.dayPos}` + (solar.length && lunar.length ? ' two' : '') + (w ? ' has-wx' : '') }, ...keep([
      w ? weatherFx(w) : null,
      solar.length ? h('div', { class: 'w-date' }, ...solar) : null,
      w ? weatherBox(w) : null,
      lunar.length ? h('div', { class: 'w-lunarbox' }, ...lunar) : null,
      show('open') && kind === 'desktop' ? h('button', { class: 'w-open', title: 'Mở Lịch Việt', onclick: open }, icon('open', 14)) : null,
    ])),
    hol: show('hol') && t.holidays.length ? h('div', { class: 'w-hol' }, t.holidays.join(' · ')) : null,
    list: !show('list') || !rows ? null : h('div', { class: 'w-part-list' }, ...[
      show('title') ? h('div', { class: 'w-sec' }, 'Sắp tới') : null,
      items.length
        ? h('div', { class: 'w-scroll' },
          h('ul', { class: 'w-list', onscroll: () => scrollHints() }, items.map((it) => itemRow(it, show))),
          // Không hiện thanh cuộn: chỉ có mũi tên báo còn nội dung phía trên / dưới (bấm để cuộn một trang).
          h('button', { class: 'w-more up', title: 'Cuộn lên', tabindex: -1, onclick: (e: Event) => { e.stopPropagation(); scrollPage(-1); } }, icon('up', 14)),
          h('button', { class: 'w-more down', title: 'Cuộn xuống', tabindex: -1, onclick: (e: Event) => { e.stopPropagation(); scrollPage(1); } }, icon('down', 14)))
        : h('p', { class: 'w-empty' }, 'Không có ngày nhớ hay nhắc nhở nào trong 1 năm tới.'),
    ].filter((x) => !!x) as HTMLElement[]),
  };
  const body = lay.order.map((p) => parts[p]).filter((x) => !!x) as HTMLElement[];
  root.classList.toggle('has-wx', !!w && !!parts.head);
  // Vẽ lại (mỗi phút, đổi dữ liệu) giữ nguyên chỗ đang cuộn.
  const keepScroll = root.querySelector('.w-list')?.scrollTop ?? 0;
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
  const list = card.querySelector<HTMLElement>('.w-list');
  if (list) list.scrollTop = keepScroll;
  // Gắn nền: widget không nhận được "chuột rời đi" nên tooltip của Windows hiện lên là kẹt mãi -> bỏ hết tooltip.
  if (!floating) root.querySelectorAll('[title]').forEach((e) => e.removeAttribute('title'));
  scrollHints();
  centerBigNumber(root.querySelector('.w-date'), root.querySelector('.w-day'), [root.querySelector('.w-wd'), root.querySelector('.w-my')]);
  // Vẽ lại giữ chữ chạy ở dòng đang rê chuột.
  if (hoverId) { const id = hoverId; hoverId = null; hoverItem(root.querySelector<HTMLElement>(`.w-item[data-key="${CSS.escape(id)}"]`)); }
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

// ---------- Chữ chạy: dòng bị cắt (…) thì rê chuột vào là chữ chạy sang trái, lặp liên tục ----------

let hoverId: string | null = null;

function stopMarquee() {
  for (const el of root.querySelectorAll<HTMLElement>('.w-label.marquee')) {
    el.classList.remove('marquee');
    el.textContent = el.dataset.text ?? '';
  }
  root.querySelectorAll('.w-item.hover').forEach((x) => x.classList.remove('hover'));
}

/**
 * Chữ trong `el` có bị cắt ("…") không. Đo phần lẻ pixel: scrollWidth/clientWidth làm tròn nên chữ lố
 * một chút (155,22px trong ô 155px) vẫn bị cắt mà trông như vừa khít, chữ chạy không bật.
 */
function isCut(el: HTMLElement): boolean {
  const r = document.createRange();
  r.selectNodeContents(el);
  const cs = getComputedStyle(el);
  const box = el.getBoundingClientRect().width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
  return r.getBoundingClientRect().width > box + 0.01 || el.scrollWidth > el.clientWidth;
}

/** Bề rộng chữ (cho nhật ký chẩn đoán). */
function textWidth(el: HTMLElement): number {
  const r = document.createRange();
  r.selectNodeContents(el);
  return Math.round(r.getBoundingClientRect().width * 100) / 100;
}

/** Rê chuột tới dòng `li` (null: rời khỏi danh sách). */
function hoverItem(li: HTMLElement | null) {
  const id = li?.dataset.key ?? null; // một việc lặp có thể hiện nhiều dòng cùng id: phân biệt theo ngày
  if (id === hoverId && (!li || li.classList.contains('hover'))) return;
  stopMarquee();
  hoverId = id;
  if (!li) return;
  li.classList.add('hover');
  const label = li.querySelector<HTMLElement>('.w-label');
  if (!label || !isCut(label)) return;
  const text = label.dataset.text ?? '';
  const gap = 36;
  const run = h('span', { class: 'w-mq' }, h('span', null, text), h('span', { style: `padding-left:${gap}px` }, text));
  label.replaceChildren(run);
  label.classList.add('marquee');
  const dist = (run.firstChild as HTMLElement).offsetWidth + gap;
  run.style.setProperty('--mq-dist', `-${dist}px`);
  // Tốc độ đều ~45px/giây, nghỉ ngắn ở đầu mỗi vòng.
  run.style.animationDuration = `${Math.max(3, dist / 45 + 1)}s`;
}

/** Vị trí từ tiến trình chính: tỉ lệ trên khung cửa sổ (fx, fy) → tọa độ trang. */
/**
 * Bấm đúp lên widget: ngày dương / âm -> trang Lịch hôm nay; ngày nhớ -> trang Ngày quan trọng; nhắc nhở / ghi chú ->
 * trang Nhắc nhở; ngày lễ, Tết -> trang Lịch tại ngày đó; thời tiết -> trang thời tiết trong trình duyệt.
 */
let lastDbl = 0;
function onDouble(el: Element | null) {
  if (preview || !el || !desktop || Date.now() - lastDbl < 600) return; // widget gắn nền có thể nhận cả 2 đường
  const li = el.closest<HTMLElement>('.w-item');
  let done = true;
  if (li) {
    if (li.classList.contains('event')) desktop.widgetAction?.({ type: 'openEvents' });
    else if (li.classList.contains('holiday')) desktop.widgetAction?.({ type: 'openDay', date: (li.dataset.key ?? '').split('@').pop() });
    else desktop.widgetAction?.({ type: 'openNotes' });
  } else if (el.closest('.w-wx')) {
    desktop.widgetOpenWeather?.();
  } else if (el.closest('.w-head, .w-hol')) {
    desktop.widgetAction?.({ type: 'openDay' });
  } else done = false;
  if (done) lastDbl = Date.now();
}

function toPage(p: { x?: number; y?: number; fx?: number; fy?: number }) {
  if (typeof p.fx === 'number' && typeof p.fy === 'number') return { x: p.fx * innerWidth, y: p.fy * innerHeight };
  return { x: p.x ?? 0, y: p.y ?? 0 };
}

/** Nhật ký chẩn đoán chữ chạy (tiến trình chính chỉ ghi khi có file cờ %TEMP%\lichviet-debug-hover). */
let debugLast = 0;
function debugHover(src: string, x: number, y: number, li: HTMLElement | null, raw?: unknown) {
  if (!desktop?.debugLog || Date.now() - debugLast < 200) return;
  debugLast = Date.now();
  const items = [...root.querySelectorAll<HTMLElement>('.w-item')];
  const lab = li?.querySelector<HTMLElement>('.w-label');
  desktop.debugLog(JSON.stringify({ src, x: Math.round(x), y: Math.round(y), raw, iw: innerWidth, ih: innerHeight, dpr: devicePixelRatio,
    row: li ? items.indexOf(li) : -1, hoverRow: items.findIndex((e) => e.classList.contains('hover')),
    mq: items.findIndex((e) => e.querySelector('.marquee')), sw: lab?.scrollWidth, tw: lab ? textWidth(lab) : undefined, cw: lab?.clientWidth }));
}

/** Chuột ở tọa độ (x, y) trong cửa sổ widget (null: ra ngoài). */
function hoverAt(p: { x: number; y: number } | null) {
  const el = p ? document.elementFromPoint(p.x, p.y) : null;
  hoverItem(el?.closest<HTMLElement>('.w-item') ?? null);
}

// ---------- Cuộn danh sách (khung cố định có nhiều việc hơn chỗ hiện) ----------

/** Bật mũi tên / làm mờ mép theo việc còn nội dung phía trên, phía dưới. */
function scrollHints() {
  const list = root.querySelector<HTMLElement>('.w-list');
  const box = list?.parentElement;
  if (!list || !box) return;
  const up = list.scrollTop > 2;
  const down = list.scrollTop + list.clientHeight < list.scrollHeight - 2;
  box.classList.toggle('can-up', up);
  box.classList.toggle('can-down', down);
}

/** Cuộn một trang (dir: -1 lên, 1 xuống). */
function scrollPage(dir: number) {
  const list = root.querySelector<HTMLElement>('.w-list');
  if (list) list.scrollBy({ top: dir * Math.max(40, list.clientHeight - 30), behavior: 'smooth' });
}

/** Cuộn bằng con lăn khi widget gắn nền (tiến trình chính bắt con lăn và báo về). */
function wheel(delta: number) {
  const list = root.querySelector<HTMLElement>('.w-list');
  if (!list || list.scrollHeight <= list.clientHeight) return;
  // Một nấc con lăn (120) ~ 2 dòng.
  list.scrollBy({ top: (-delta / 120) * 52, behavior: 'smooth' });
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

// ---------- Menu chuột phải ----------

/** Ghi chú chưa xong cho "Hoàn thành nhanh": việc có ngày (quá hạn, sắp tới) trước, rồi việc không ngày. */
function openNotes(now: Date): Note[] {
  const limit = new Date(now.getTime() + 30 * 864e5);
  const until = isoDate(limit.getDate(), limit.getMonth() + 1, limit.getFullYear());
  const prio = (n: Note) => -(n.priority ?? 0) - (n.pinned ? 0.5 : 0);
  return data.notes
    .filter((n) => !n.done && (!n.date || n.date <= until))
    .sort((a, b) => (a.date ? 0 : 1) - (b.date ? 0 : 1) || (a.date ?? '').localeCompare(b.date ?? '')
      || (a.time ?? '').localeCompare(b.time ?? '') || prio(a) - prio(b))
    .slice(0, 15);
}

/** "Hôm nay", "Ngày mai", "Quá hạn 2/12", "T4 10/12" hoặc "" (không ngày). */
function noteWhen(n: Note, now: Date): string {
  if (!n.date) return '';
  const p = parseIso(n.date);
  const off = Math.round((new Date(p.year, p.month - 1, p.day).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 864e5);
  if (off < 0) return `Quá hạn ${p.day}/${p.month}`;
  return widgetWhen({ offset: off, date: n.date, label: '', kind: 'note' }) + (n.remind && n.time ? ' ' + n.time : '');
}

const cut = (t: string, n = 42) => { const s = t.split('\n')[0].trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

type ItemFn = (label: string, icon: MenuIcon, run: () => void, extra?: Partial<MenuSpec>) => MenuSpec;

/** Ảnh PNG của icon menu theo các tỉ lệ màn hình 1; 1.25; 1.5; 2 (vẽ SVG lên canvas, lưu đệm). */
const ICON_SCALES = [1, 1.25, 1.5, 2];
const iconCache = new Map<string, string[]>();
async function iconPngs(name: MenuIcon, dark: boolean): Promise<string[]> {
  const key = name + (dark ? 'd' : 'l');
  const hit = iconCache.get(key);
  if (hit) return hit;
  const ic = MENU_ICONS[name];
  const color = ic.color === 'text' ? (dark ? '#e8e8e8' : '#2b2b2b') : ic.color;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" color="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ic.d}</svg>`;
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const out = ICON_SCALES.map((sc) => {
    const px = Math.round(16 * sc);
    const c = document.createElement('canvas');
    c.width = c.height = px;
    c.getContext('2d')!.drawImage(img, 0, 0, px, px);
    return c.toDataURL('image/png');
  });
  iconCache.set(key, out);
  return out;
}

/** Đổi tên icon trong menu thành ảnh PNG để tiến trình chính gắn vào menu gốc. */
async function withIcons(spec: MenuSpec[], dark: boolean): Promise<MenuSpec[]> {
  return Promise.all(spec.map(async (m) => {
    const out: MenuSpec = { ...m };
    if (m.icon) { out.icons = await iconPngs(m.icon, dark).catch(() => undefined); delete out.icon; }
    if (m.submenu) out.submenu = await withIcons(m.submenu, dark);
    return out;
  }));
}

/** Mở menu chuột phải; target: phần tử dưới con trỏ, all: giữ Shift (hiện mọi mục, kể cả mục đã ẩn). */
async function openMenu(target: Element | null, all: boolean) {
  if (preview || !desktop?.widgetMenu || !data) return;
  const now = new Date();
  const on = (id: string) => all || menuShown(look().menu, id);
  const rid = target?.closest<HTMLElement>('.w-item')?.dataset.id ?? '';
  const note = rid.startsWith('n') ? data.notes.find((n) => n.id === rid.slice(1)) : undefined;
  const event = rid.startsWith('e') ? data.events.find((e) => e.id === rid.slice(1)) : undefined;
  const runs = new Map<string, () => void>();
  const item: ItemFn = (label, icon, run, extra = {}) => {
    const id = 'm' + runs.size;
    runs.set(id, run);
    // Ô chọn / nút chọn: vẽ trạng thái bằng icon (cùng cột với icon các mục khác, không lệch hàng).
    const ic = extra.type === 'checkbox' ? (extra.checked ? 'checkOn' : 'checkOff')
      : extra.type === 'radio' ? (extra.checked ? 'radioOn' : 'radioOff') : icon;
    return { id, label, ...extra, type: 'normal', checked: undefined, icon: ic };
  };
  const act = (a: WidgetAction) => () => desktop!.widgetAction?.(a);
  const sep: MenuSpec = { type: 'separator' };
  const spec: MenuSpec[] = [];
  const group = (items: (MenuSpec | null)[]) => {
    const list = items.filter((x): x is MenuSpec => !!x);
    if (!list.length) return;
    if (spec.length && spec[spec.length - 1].type !== 'separator') spec.push(sep);
    spec.push(...list);
  };

  // Mục đang trỏ chuột.
  if (note) {
    const rep = isRepeating(note);
    const acts = [
      on('done') ? item(rep ? 'Xong lần này' : 'Hoàn thành', 'done', act({ type: 'done', id: note.id })) : null,
      on('postpone') && !rep ? item('Dời sang ngày mai', 'postpone', act({ type: 'postpone', id: note.id })) : null,
      on('edit') ? item('Sửa…', 'edit', act({ type: 'editNote', id: note.id })) : null,
    ];
    if (acts.some(Boolean)) group([{ label: cut(note.text), icon: 'note', enabled: false }, ...acts]);
  } else if (event && on('edit')) {
    group([{ label: cut(event.title), icon: 'star', enabled: false }, item('Sửa ngày nhớ…', 'edit', act({ type: 'editEvent', id: event.id }))]);
  }

  if (on('quickDone')) {
    const list = openNotes(now);
    group([{
      label: `Hoàn thành nhanh${list.length ? ` (${list.length})` : ''}`,
      icon: 'checklist',
      submenu: list.length
        ? list.map((n) => {
          const w = noteWhen(n, now);
          return item(`${w ? w + '  ·  ' : ''}${cut(n.text, 38)}${isRepeating(n) ? '  (lần này)' : ''}`, 'done', act({ type: 'done', id: n.id }));
        })
        : [{ label: 'Không có việc nào chưa xong', enabled: false }],
    }]);
  }
  group([
    on('newReminder') ? item('Thêm nhắc nhở…', 'addBell', act({ type: 'newReminder' })) : null,
    on('newEvent') ? item('Thêm ngày nhớ…', 'addStar', act({ type: 'newEvent' })) : null,
  ]);
  group([
    on('openApp') ? item('Mở Lịch Việt', 'open', () => desktop!.widgetOpenApp?.()) : null,
    on('openNotes') ? item('Mở danh sách nhắc nhở', 'list', act({ type: 'openNotes' })) : null,
    on('openEvents') ? item('Mở danh sách ngày nhớ', 'star', act({ type: 'openEvents' })) : null,
    on('copyDate') ? item('Sao chép ngày hôm nay', 'copy', () => {
      const t = widgetToday(now);
      desktop!.copyText?.(`${t.weekday}, ${t.day}/${t.month}/${t.year} (Âm lịch: ${t.lunarText}, ${t.canChi})`);
    }) : null,
  ]);
  group([
    on('custom') ? { label: 'Tùy chỉnh widget', icon: 'sliders', submenu: customMenu(item) } : null,
    on('mode') && prefs ? { label: 'Kiểu widget', icon: 'layers', submenu: [
      item('Gắn vào màn hình nền', 'layers', () => desktop!.widgetSet?.({ mode: 'desktop' }), { type: 'radio', checked: prefs.mode === 'desktop', enabled: prefs.embedSupported }),
      item('Cửa sổ nổi', 'layers', () => desktop!.widgetSet?.({ mode: 'float' }), { type: 'radio', checked: prefs.mode === 'float' }),
      sep,
      item('Luôn nằm trên các cửa sổ khác', 'layers', () => desktop!.widgetSet?.({ onTop: !prefs!.onTop }), { type: 'checkbox', checked: prefs.onTop, enabled: prefs.mode === 'float' }),
    ] } : null,
    on('move') && prefs ? item(prefs.moving ? 'Xong đổi vị trí' : 'Đổi vị trí, đổi cỡ', 'move', () => desktop!.widgetSet?.({ moving: !prefs!.moving })) : null,
    on('settings') ? item('Cài đặt widget…', 'gear', act({ type: 'openWidgetSettings' })) : null,
    on('hide') ? item('Ẩn widget', 'hide', () => desktop!.widgetSet?.({ enabled: false })) : null,
  ]);
  if (!spec.length) spec.push(item('Mở Lịch Việt', 'open', () => desktop!.widgetOpenApp?.()));

  // Menu của Windows theo chế độ Sáng / Tối của hệ thống: icon màu chữ đổi theo.
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  const picked = await desktop.widgetMenu(await withIcons(spec, dark)).catch(() => null);
  if (picked) runs.get(picked)?.();
}

/** Menu con "Tùy chỉnh widget": ẩn/hiện phần, kiểu gọn, vị trí số ngày, cỡ chữ, số dòng, khung. */
function customMenu(item: ItemFn): MenuSpec[] {
  const lay = widgetLayout(look().layout);
  const size = widgetSize(look().size, 'desktop');
  const setLay = (c: Partial<WidgetLayout>) => desktop!.widgetAction?.({ type: 'look', widgetLayout: { ...lay, ...c } });
  const setSize = (c: Partial<typeof size>) => desktop!.widgetAction?.({ type: 'look', widgetDesktop: { ...look().size, ...c } });
  const toggle = (key: string, label: string) => item(label, 'checkOn', () => setLay({
    hide: lay.hide.includes(key) ? lay.hide.filter((k) => k !== key) : [...lay.hide, key],
  }), { type: 'checkbox', checked: !lay.hide.includes(key) });
  const [lo, hi] = SIZE_LIMITS.desktop.scale;
  const scales = [0.8, 0.9, 1, 1.15, 1.3, 1.5].filter((v) => v >= lo && v <= hi);
  return [
    toggle('head', 'Ngày hôm nay'),
    toggle('lunar', 'Ngày âm lịch'),
    toggle('open', 'Nút mở app'),
    { type: 'separator' },
    toggle('hol', 'Ngày lễ hôm nay'),
    { type: 'separator' },
    toggle('title', 'Menu sắp tới'),
    toggle('list', 'Danh sách sắp tới'),
    { type: 'separator' },
    item('Kiểu gọn', 'checkOn', () => setLay({ compact: !lay.compact }), { type: 'checkbox', checked: lay.compact }),
    { label: 'Vị trí số ngày', icon: 'dayPos', submenu: ([['left', 'Bên trái'], ['right', 'Bên phải'], ['top', 'Ở trên']] as const).map(([v, l]) =>
      item(l, 'radioOn', () => setLay({ dayPos: v }), { type: 'radio', checked: lay.dayPos === v })) },
    { label: 'Cỡ chữ', icon: 'textSize', submenu: scales.map((v) =>
      item(`${Math.round(v * 100)}%`, 'radioOn', () => setSize({ scale: v }), { type: 'radio', checked: Math.abs(size.scale - v) < 0.01 })) },
    { label: 'Số dòng sắp tới', icon: 'rows', submenu: [3, 5, 7, 10, 15, 20].map((v) =>
      item(`${v} dòng`, 'radioOn', () => setSize({ rows: v }), { type: 'radio', checked: size.rows === v })) },
    item('Khung tự vừa nội dung', 'checkOn', () => desktop!.widgetSet?.({ fit: !!(prefs?.w || prefs?.h) }), { type: 'checkbox', checked: !prefs?.w && !prefs?.h }),
  ];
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
      previewKind = ev.data.kind === 'mobile' || ev.data.kind === 'clock' ? ev.data.kind : 'desktop';
      previewMode = ev.data.mode === 'dark' ? 'dark' : 'light';
      applyTheme();
      render();
    });
    parent.postMessage({ type: 'lich-preview-ready' }, '*');
    return;
  }
  setupResize();
  // Cửa sổ nổi: widget tự nhận chuột phải. Gắn nền: tiến trình chính bắt chuột phải và báo tọa độ.
  document.addEventListener('contextmenu', (ev) => { ev.preventDefault(); openMenu(ev.target as Element, ev.shiftKey); });
  desktop?.onWidgetContext?.((p) => { const q = toPage(p); openMenu(document.elementFromPoint(q.x, q.y), p.shift); });
  desktop?.onWidgetWheel?.((p) => wheel(p.delta));
  document.addEventListener('dblclick', (ev) => { if (!(ev.target as Element).closest('button')) onDouble(ev.target as Element); });
  desktop?.onWidgetDblClick?.((p) => { const q = toPage(p); onDouble(document.elementFromPoint(q.x, q.y)); });
  // Cửa sổ nổi: widget tự nhận chuột. Gắn nền: tiến trình chính báo vị trí chuột trên thẻ.
  // Ưu tiên sự kiện chuột của chính widget (cửa sổ nổi, hoặc gắn nền mà vẫn nhận chuột); vị trí do tiến trình
  // chính báo chỉ dùng khi widget không tự nhận chuột (nằm dưới lớp icon).
  let nativeAt = 0;
  const nativeLive = () => Date.now() - nativeAt < 1500;
  let lastMove = '';
  root.addEventListener('mousemove', (ev) => {
    // Bỏ qua sự kiện chuột "giả": khi trang vẽ lại / có hoạt ảnh (hạt mưa), Chromium tự bắn mousemove tại vị trí
    // chuột cũ. Widget gắn nền không nhận chuột thật nên vị trí cũ đó cứ làm một dòng sáng mãi.
    const key = `${ev.screenX},${ev.screenY}`;
    if (key === lastMove || (ev.movementX === 0 && ev.movementY === 0 && lastMove !== '')) return;
    lastMove = key;
    nativeAt = Date.now();
    const li = (ev.target as HTMLElement).closest<HTMLElement>('.w-item');
    hoverItem(li);
    debugHover('native', ev.clientX, ev.clientY, li);
  });
  root.addEventListener('mouseleave', () => { lastMove = ''; if (nativeLive()) { nativeAt = 0; hoverItem(null); } });
  desktop?.onWidgetHover?.((p) => {
    // Chuột đã ra khỏi thẻ: luôn bỏ chọn (widget gắn nền không phải lúc nào cũng nhận được mouseleave).
    if (!p) { nativeAt = 0; lastMove = ''; hoverItem(null); return; }
    if (nativeLive()) return;
    const q = p && toPage(p);
    hoverAt(q);
    if (q) debugHover('poll', q.x, q.y, document.elementFromPoint(q.x, q.y)?.closest<HTMLElement>('.w-item') ?? null, p);
  });
  wx = (await desktop?.weatherGet?.().catch(() => null)) ?? null;
  desktop?.onWeather?.((w) => { wx = w; render(); });
  await reload();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyTheme(); render(); });
  desktop?.onDataChanged?.(() => reload());
  desktop?.onWidgetPrefs?.(async () => { prefs = (await desktop!.widgetGet!().catch(() => null)) ?? prefs; render(); });
  // Cập nhật mỗi phút (qua ngày mới, ghi chú đã qua giờ): hẹn đúng đầu phút kế tiếp thay vì kiểm tra 5 giây/lần.
  const nextMinute = () => setTimeout(() => { render(); nextMinute(); }, 60_000 - (Date.now() % 60_000) + 200);
  nextMinute();
}

start();

// Thẻ "Bố trí widget" trong Cài đặt: thứ tự các phần, ẩn/hiện từng thành phần, vị trí số ngày, kiểu gọn; kèm xem trước.
import { h, icon } from './dom.ts';
import type { AppData } from './model.ts';
import { widgetLayout, WIDGET_PARTS, WIDGET_DETAILS, DEFAULT_LAYOUT, type WidgetLayout, type ThemeMode } from './theme.ts';

const frames = new Set<HTMLIFrameElement>();
let getData: () => AppData;
let getMode: () => ThemeMode;

/** Gửi dữ liệu mới nhất cho mọi khung xem trước widget đang mở. */
export function refreshWidgetPreviews() {
  for (const f of [...frames]) {
    if (!f.isConnected) { frames.delete(f); continue; }
    post(f);
  }
}

function post(f: HTMLIFrameElement) {
  if (!getData) return;
  f.contentWindow?.postMessage({ type: 'lich-preview', data: JSON.parse(JSON.stringify(getData())), kind: f.dataset.kind, mode: getMode() }, '*');
}

addEventListener('message', (ev: MessageEvent) => {
  const f = [...frames].find((x) => x.contentWindow === ev.source);
  if (!f) return;
  if (ev.data?.type === 'lich-preview-ready') post(f);
  else if (ev.data?.type === 'lich-preview-size') {
    f.dataset.w = String(ev.data.width);
    f.dataset.h = String(ev.data.height);
    fit(f);
  }
});

/**
 * Widget có bề rộng cố định (rộng hơn khi có cột thời tiết): khung xem trước hẹp hơn thì thu nhỏ cả widget
 * cho nằm trọn và căn giữa, thay vì để khung cắt mất bên phải.
 */
function fit(f: HTMLIFrameElement) {
  const w = Number(f.dataset.w), hgt = Number(f.dataset.h);
  const holder = f.parentElement as HTMLElement | null;
  const box = holder?.parentElement as HTMLElement | null;
  if (!w || !hgt || !holder || !box) return;
  const cs = getComputedStyle(box);
  const avail = box.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
  const k = avail > 0 ? Math.min(1, avail / w) : 1;
  f.style.width = `${w}px`;
  f.style.height = `${hgt}px`;
  f.style.transform = k < 1 ? `scale(${k})` : '';
  holder.style.width = `${Math.floor(w * k)}px`;
  holder.style.height = `${Math.ceil(hgt * k)}px`;
}

const refit = new ResizeObserver((entries) => {
  for (const e of entries) {
    const f = e.target.querySelector<HTMLIFrameElement>('.w-preview');
    if (f) fit(f);
  }
});

/** Khung xem trước widget (dùng chính trang widget.html ở chế độ xem trước). */
export function widgetPreview(kind: 'desktop' | 'mobile'): HTMLElement {
  const f = h('iframe', { class: 'w-preview', src: 'widget.html?preview=1', title: 'Xem trước widget', tabindex: -1 }) as HTMLIFrameElement;
  f.dataset.kind = kind;
  frames.add(f);
  const box = h('div', { class: 'w-preview-box' }, h('span', { class: 'muted small-note' }, 'Xem trước'), h('div', { class: 'w-preview-fit' }, f));
  refit.observe(box);
  return box;
}

interface Opts {
  data: () => AppData;
  mode: () => ThemeMode;
  kind: 'desktop' | 'mobile';
  onChange(): void;
}

export function layoutCard(o: Opts): HTMLElement {
  getData = o.data;
  getMode = o.mode;
  const body = h('div', { class: 'wl' });
  const card = h('section', { class: 'card', id: 'widget-layout-card' },
    h('h3', null, 'Bố trí widget'),
    h('p', { class: 'muted' }, 'Sắp xếp các phần, ẩn hoặc hiện từng thành phần trên widget. Bố trí dùng chung cho widget Windows và điện thoại.'),
    body,
    widgetPreview(o.kind));

  const lay = (): WidgetLayout => widgetLayout(o.data().settings.widgetLayout);
  const save = (l: WidgetLayout) => {
    if (WIDGET_PARTS.every((p) => l.hide.includes(p.key))) return; // phải còn ít nhất một phần
    o.data().settings.widgetLayout = l;
    o.onChange();
    draw();
  };
  const toggle = (l: WidgetLayout, k: string, on: boolean) =>
    save({ ...l, hide: on ? l.hide.filter((x) => x !== k) : [...l.hide, k] });
  const check = (l: WidgetLayout, k: string, label: string, disabled = false) =>
    h('label', { class: 'check' }, h('input', {
      type: 'checkbox', checked: !l.hide.includes(k), disabled,
      onchange: (ev: Event) => toggle(l, k, (ev.target as HTMLInputElement).checked),
    }), label);

  function draw() {
    const l = lay();
    const move = (i: number, d: number) => {
      const order = [...l.order];
      [order[i], order[i + d]] = [order[i + d], order[i]];
      save({ ...l, order });
    };
    const details = (part: string) => WIDGET_DETAILS
      .filter((d) => d.part === part && (!d.desktopOnly || o.kind === 'desktop'))
      .map((d) => check(l, d.key, d.label, l.hide.includes(part)));
    body.replaceChildren(
      h('div', { class: 'wl-title' }, 'Thứ tự và ẩn / hiện'),
      h('div', { class: 'wl-parts' }, l.order.map((p, i) => h('div', { class: 'wl-part' + (l.hide.includes(p) ? ' off' : '') },
        check(l, p, WIDGET_PARTS.find((x) => x.key === p)!.label),
        h('button', { class: 'icon-btn small', title: 'Lên trên', disabled: i === 0, onclick: () => move(i, -1) }, icon('up', 16)),
        h('button', { class: 'icon-btn small', title: 'Xuống dưới', disabled: i === l.order.length - 1, onclick: () => move(i, 1) }, icon('down', 16)),
      ))),
      h('div', { class: 'wl-title' }, 'Vị trí số ngày'),
      h('div', { class: 'seg' }, ([['left', 'Bên trái'], ['right', 'Bên phải'], ['top', 'Ở trên, căn giữa']] as const).map(([v, label]) =>
        h('button', { class: 'seg-btn' + (l.dayPos === v ? ' on' : ''), disabled: l.hide.includes('head'), onclick: () => save({ ...l, dayPos: v }) }, label))),
      h('div', { class: 'wl-title' }, 'Phần ngày hôm nay hiện'),
      h('div', { class: 'checks' }, details('head')),
      h('div', { class: 'wl-title' }, 'Danh sách sắp tới hiện'),
      h('div', { class: 'checks' }, details('list')),
      h('label', { class: 'check wl-compact' }, h('input', {
        type: 'checkbox', checked: l.compact, onchange: (ev: Event) => save({ ...l, compact: (ev.target as HTMLInputElement).checked }),
      }), 'Kiểu gọn (giảm khoảng cách giữa các dòng)'),
      h('div', { class: 'day-actions' }, h('button', { class: 'btn outline', onclick: () => save({ ...DEFAULT_LAYOUT, order: [...DEFAULT_LAYOUT.order], hide: [] }) }, 'Đặt lại bố trí')),
    );
  }
  draw();
  return card;
}

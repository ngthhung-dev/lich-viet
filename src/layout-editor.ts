// Thẻ "Bố trí widget" trong Cài đặt: thứ tự các phần, ẩn/hiện từng thành phần, vị trí số ngày, kiểu gọn; kèm xem trước.
import { h, icon } from './dom.ts';
import type { AppData } from './model.ts';
import { widgetLayout, clockLayout, WIDGET_PARTS, WIDGET_DETAILS, CLOCK_DETAILS, DEFAULT_LAYOUT, type WidgetLayout, type ThemeMode } from './theme.ts';
import { androidWidgetsInstalled } from './android-widget.ts';
import { widgetLook, setWidgetLook } from './widget-look.ts';

const frames = new Set<HTMLIFrameElement>();
let getData: () => AppData;
let getMode: () => ThemeMode;
/** Android có 2 widget: Lịch ('mobile') và Đồng hồ ('clock'); khung xem trước theo widget đang chọn. */
let mobileKind: 'mobile' | 'clock' = 'mobile';
/** 'mobile' = theo widget đang chọn; 'list' / 'clock' = cố định (2 trang vuốt khi có cả 2 widget). */
const kindOf = (k: string | undefined) => (k === 'mobile' ? mobileKind : k === 'list' ? 'mobile' : k);

function setMobileKind(k: 'mobile' | 'clock') {
  if (k === mobileKind) return;
  mobileKind = k;
  refreshWidgetPreviews();
}

/** Gửi dữ liệu mới nhất cho mọi khung xem trước widget đang mở. */
export function refreshWidgetPreviews() {
  for (const f of [...frames]) {
    if (!f.isConnected) { frames.delete(f); continue; }
    post(f);
  }
}

function post(f: HTMLIFrameElement) {
  if (!getData) return;
  f.contentWindow?.postMessage({ type: 'lich-preview', data: JSON.parse(JSON.stringify(getData())), kind: kindOf(f.dataset.kind), mode: getMode() }, '*');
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
export function widgetPreview(kind: 'desktop' | 'mobile' | 'list' | 'clock', label = 'Xem trước'): HTMLElement {
  const f = h('iframe', { class: 'w-preview', src: 'widget.html?preview=1', title: 'Xem trước widget', tabindex: -1 }) as HTMLIFrameElement;
  f.dataset.kind = kind;
  frames.add(f);
  const box = h('div', { class: 'w-preview-box' }, h('span', { class: 'muted small-note' }, label), h('div', { class: 'w-preview-fit' }, f));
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
  const intro = h('p', { class: 'muted' });
  const tabs = h('div');
  const card = h('section', { class: 'card', id: 'widget-layout-card' },
    h('h3', null, 'Bố trí widget'),
    tabs,
    intro,
    body,
    o.kind === 'mobile' ? h('div', { class: 'w-preview-slot' }) : widgetPreview(o.kind));
  const slot = (o.kind === 'mobile' ? card.lastElementChild : null) as HTMLElement | null;
  let slotKey = '';
  let carousel: HTMLElement | null = null;
  /** Khung xem trước: 1 widget thì 1 khung; có cả 2 widget thì 2 trang, vuốt ngang để xem qua lại. */
  const drawPreview = (ks: ('mobile' | 'clock')[], k: 'mobile' | 'clock') => {
    if (!slot) return;
    const key = ks.join();
    if (key !== slotKey) {
      slotKey = key;
      carousel = null;
      if (ks.length < 2) slot.replaceChildren(widgetPreview('mobile'));
      else {
        const name = (x: 'mobile' | 'clock') => (x === 'clock' ? 'Widget Đồng hồ' : 'Widget Lịch');
        carousel = h('div', { class: 'w-carousel' }, ks.map((x) => h('div', { class: 'w-slide', 'data-k': x },
          widgetPreview(x === 'clock' ? 'clock' : 'list', `Xem trước: ${name(x)} · vuốt ngang để xem widget kia`))));
        let tm = 0;
        carousel.addEventListener('scroll', () => {
          clearTimeout(tm);
          tm = window.setTimeout(() => {
            const c = carousel!;
            const i = Math.round(c.scrollLeft / Math.max(1, c.clientWidth));
            const x = ks[Math.max(0, Math.min(ks.length - 1, i))];
            if (x !== current()) { picked = x; draw(false); }
          }, 120);
        });
        slot.replaceChildren(carousel);
      }
    }
    if (carousel) {
      const i = ks.indexOf(k);
      const left = i * carousel.clientWidth;
      if (Math.abs(carousel.scrollLeft - left) > 4) carousel.scrollTo({ left, behavior: slotKey && carousel.isConnected ? 'smooth' : 'auto' });
    }
  };

  // Android: hỏi màn hình chính đang có widget nào để xem trước và chỉnh đúng widget đó.
  let inst: { list: number; clock: number } | null = null;
  let picked: 'mobile' | 'clock' | null = null;
  const kinds = (): ('mobile' | 'clock')[] => {
    if (!inst || (!!inst.list === !!inst.clock)) return ['mobile', 'clock'];
    return inst.clock ? ['clock'] : ['mobile'];
  };
  const current = (): 'desktop' | 'mobile' | 'clock' => {
    if (o.kind === 'desktop') return 'desktop';
    const ks = kinds();
    return picked && ks.includes(picked) ? picked : ks[0];
  };
  if (o.kind === 'mobile') {
    let seen = false;
    const poll = async () => {
      if (!card.isConnected) { if (seen) { clearInterval(timer); return; } } else seen = true;
      const r = await androidWidgetsInstalled();
      if (!r) return;
      const was = JSON.stringify([!!inst?.list, !!inst?.clock]);
      inst = r;
      if (JSON.stringify([!!r.list, !!r.clock]) !== was) draw();
    };
    const timer = setInterval(poll, 3000);
    poll();
  }

  const lay = (): WidgetLayout => widgetLayout(widgetLook(o.data().settings, o.kind).layout);
  const save = (l: WidgetLayout) => {
    if (WIDGET_PARTS.every((p) => l.hide.includes(p.key))) return; // phải còn ít nhất một phần
    setWidgetLook(o.data().settings, o.kind, { layout: l });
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

  function draw(scroll = true) {
    const k = current();
    if (k !== 'desktop') setMobileKind(k);
    if (o.kind === 'mobile') {
      const ks = kinds();
      if (scroll || !carousel) drawPreview(ks, k as 'mobile' | 'clock');
      const using = (x: 'mobile' | 'clock') => !!inst && (x === 'clock' ? inst.clock : inst.list) > 0;
      tabs.replaceChildren(ks.length > 1
        ? h('div', { class: 'seg wl-kind' }, ks.map((x) => h('button', {
          class: 'seg-btn' + (k === x ? ' on' : ''), onclick: () => { picked = x; draw(); },
        }, (x === 'clock' ? 'Widget Đồng hồ' : 'Widget Lịch') + (using(x) ? ' (đang dùng)' : ''))))
        : '');
    }
    if (k === 'clock') { intro.textContent = 'Ẩn hoặc hiện từng thành phần trên widget Đồng hồ, thời tiết và lịch.'; drawClock(); return; }
    intro.textContent = o.kind === 'mobile'
      ? 'Sắp xếp các phần, ẩn hoặc hiện từng thành phần trên widget Lịch.'
      : 'Sắp xếp các phần, ẩn hoặc hiện từng thành phần trên widget.';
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
  /** Widget Đồng hồ: ẩn / hiện từng thành phần (không đổi thứ tự). */
  function drawClock() {
    const cl = clockLayout(widgetLook(o.data().settings, 'mobile').clock);
    const saveC = (hide: string[]) => {
      if (CLOCK_DETAILS.filter((d) => d.group !== 'list').every((d) => hide.includes(d.key))) return; // phải còn ít nhất một thành phần
      setWidgetLook(o.data().settings, 'mobile', { clock: { hide } });
      o.onChange();
      draw();
    };
    const ck = (d: (typeof CLOCK_DETAILS)[number]) => h('label', { class: 'check' }, h('input', {
      type: 'checkbox', checked: !cl.hide.includes(d.key), disabled: d.group === 'list' && cl.hide.includes('list'),
      onchange: (ev: Event) => saveC((ev.target as HTMLInputElement).checked ? cl.hide.filter((x) => x !== d.key) : [...cl.hide, d.key]),
    }), d.label);
    const group = (g: 'head' | 'part' | 'list') => h('div', { class: 'checks' }, CLOCK_DETAILS.filter((d) => d.group === g).map(ck));
    body.replaceChildren(
      h('div', { class: 'wl-title' }, 'Phần đầu hiện'), group('head'),
      h('div', { class: 'wl-title' }, 'Phần dưới hiện'), group('part'),
      h('div', { class: 'wl-title' }, 'Danh sách sắp tới hiện'), group('list'),
      h('div', { class: 'day-actions' }, h('button', { class: 'btn outline', onclick: () => saveC([]) }, 'Đặt lại bố trí')),
    );
  }

  draw();
  return card;
}

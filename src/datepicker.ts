// Ô chọn ngày riêng của app: hiện dd/mm/yyyy, gõ tay được, bảng lịch tiếng Việt có kèm ngày âm.
// Thay cho <input type="date"> của trình duyệt (bảng chọn tiếng Anh, không theo giao diện app).
// Phần tử trả về có thuộc tính `value` dạng "YYYY-MM-DD" ("" nếu trống) và phát sự kiện "input" khi đổi,
// nên dùng được như ô input cũ.
import { h, icon } from './dom.ts';
import { solarToLunar } from './lunar.ts';
import { placePopover, isNarrow, isBackdrop } from './popover.ts';

const pad = (n: number) => (n < 10 ? '0' + n : String(n));
const iso = (d: number, m: number, y: number) => `${y}-${pad(m)}-${pad(d)}`;
const daysIn = (m: number, y: number) => new Date(y, m, 0).getDate();
const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export type DateField = HTMLElement & { value: string; disabled: boolean };

/** Hiểu "1/12/2026", "01-12-26", "1.12", "01122026" (thiếu năm = năm nay) -> "YYYY-MM-DD"; sai thì null. */
export function parseDate(raw: string, thisYear = new Date().getFullYear()): string | null {
  const s = raw.trim();
  if (!s) return null;
  let d: number;
  let m: number;
  let y: number;
  const parts = s.split(/[\/\-.\s]+/).filter(Boolean);
  if (parts.length === 1 && /^\d{8}$/.test(parts[0])) {
    d = +parts[0].slice(0, 2); m = +parts[0].slice(2, 4); y = +parts[0].slice(4);
  } else if (parts.length === 1 && /^\d{4}$/.test(parts[0])) {
    d = +parts[0].slice(0, 2); m = +parts[0].slice(2); y = thisYear;
  } else if (parts.length === 2 || parts.length === 3) {
    if (!parts.every((p) => /^\d+$/.test(p))) return null;
    d = +parts[0]; m = +parts[1];
    y = parts[2] ? +parts[2] : thisYear;
    if (parts[2] && parts[2].length <= 2) y += 2000;
  } else return null;
  if (y < 1900 || y > 2199 || m < 1 || m > 12 || d < 1 || d > daysIn(m, y)) return null;
  return iso(d, m, y);
}

function display(v: string): string {
  if (!v) return '';
  const [y, m, d] = v.split('-');
  return `${d}/${m}/${y}`;
}

let openPop: { el: HTMLElement; close: () => void } | null = null;

export function closeDatePop() {
  if (openPop) { const p = openPop; openPop = null; p.close(); }
}

/**
 * @param value "YYYY-MM-DD" hoặc ""
 * @param opts.allowClear cho phép để trống (hiện nút "Xóa")
 * @param opts.mondayFirst tuần bắt đầu thứ Hai
 */
export function dateInput(value: string, opts: { allowClear?: boolean; placeholder?: string; mondayFirst?: boolean; label?: string } = {}): DateField {
  let current = value && parseDate(display(value)) ? value : '';
  let disabled = false;
  const input = h('input', {
    type: 'text', class: 'dp-input', value: display(current), placeholder: opts.placeholder ?? 'dd/mm/yyyy',
    inputmode: 'numeric', autocomplete: 'off', 'aria-label': opts.label ?? 'Ngày',
  });
  const btn = h('button', { type: 'button', class: 'dp-btn', title: 'Chọn ngày', tabindex: -1 }, icon('calendar', 16));
  const wrap = h('span', { class: 'dp' }, input, btn) as unknown as DateField;

  const set = (v: string, fire = true) => {
    input.value = display(v);
    if (v !== current) {
      current = v;
      if (fire) wrap.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };
  const commit = () => {
    const t = input.value.trim();
    if (!t && opts.allowClear) { set(''); return; }
    const v = parseDate(t);
    if (v) set(v); else input.value = display(current);
  };

  Object.defineProperty(wrap, 'value', { get: () => current, set: (v: string) => set(v || '', false) });
  Object.defineProperty(wrap, 'disabled', {
    get: () => disabled,
    set: (v: boolean) => { disabled = v; input.disabled = v; btn.disabled = v; wrap.classList.toggle('disabled', v); },
  });

  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); closeDatePop(); } });
  input.addEventListener('blur', (e) => {
    const to = e.relatedTarget as Node | null;
    if (openPop && to && openPop.el.contains(to)) return;
    commit();
  });
  // Không để sự kiện "input" khi đang gõ lọt ra ngoài (chỉ phát khi đã xác nhận ngày).
  input.addEventListener('input', (e) => e.stopPropagation());
  input.addEventListener('click', () => { if (!disabled) show(); });
  btn.addEventListener('click', () => { if (!disabled) show(); });

  function show() {
    if (openPop) { const same = openPop.el.dataset.owner === wrap.dataset.dpId; closeDatePop(); if (same) return; }
    wrap.dataset.dpId = wrap.dataset.dpId || Math.random().toString(36).slice(2);
    const now = new Date();
    const todayIso = iso(now.getDate(), now.getMonth() + 1, now.getFullYear());
    const base = current || todayIso;
    let viewY = +base.slice(0, 4);
    let viewM = +base.slice(5, 7);
    const title = h('div', { class: 'dp-title' });
    const grid = h('div', { class: 'dp-grid' });
    const order = opts.mondayFirst === false ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0];

    const draw = () => {
      const mid = solarToLunar(15, viewM, viewY);
      title.replaceChildren(h('b', null, `Tháng ${viewM} / ${viewY}`), h('small', null, `Tháng ${mid.month} âm`));
      const first = new Date(viewY, viewM - 1, 1).getDay();
      const lead = (order.indexOf(first) + 7) % 7;
      const cells: HTMLElement[] = order.map((w) => h('span', { class: 'dp-wd' + (w === 0 ? ' sun' : '') }, WD[w]));
      const total = Math.ceil((lead + daysIn(viewM, viewY)) / 7) * 7;
      for (let i = 0; i < total; i++) {
        const dt = new Date(viewY, viewM - 1, 1 - lead + i);
        const d = dt.getDate(); const m = dt.getMonth() + 1; const y = dt.getFullYear();
        const v = iso(d, m, y);
        const l = solarToLunar(d, m, y);
        const cls = ['dp-day'];
        if (m !== viewM) cls.push('out');
        if (dt.getDay() === 0) cls.push('sun');
        if (v === todayIso) cls.push('today');
        if (v === current) cls.push('on');
        if (l.day === 1 || l.day === 15) cls.push('ram');
        cells.push(h('button', { type: 'button', class: cls.join(' '), onclick: () => { set(v); closeDatePop(); input.focus(); } },
          h('span', { class: 'dp-s' }, d),
          h('span', { class: 'dp-l' }, l.day === 1 ? `${l.day}/${l.month}` : l.day)));
      }
      grid.replaceChildren(...cells);
    };
    const go = (dm: number) => {
      viewM += dm;
      while (viewM < 1) { viewM += 12; viewY--; }
      while (viewM > 12) { viewM -= 12; viewY++; }
      draw();
    };
    draw();
    const pop = h('div', { class: 'dp-pop', 'data-owner': wrap.dataset.dpId },
      h('div', { class: 'dp-head' },
        h('button', { type: 'button', class: 'dp-nav', title: 'Năm trước', onclick: () => go(-12) }, '«'),
        h('button', { type: 'button', class: 'dp-nav', title: 'Tháng trước', onclick: () => go(-1) }, icon('left', 16)),
        title,
        h('button', { type: 'button', class: 'dp-nav', title: 'Tháng sau', onclick: () => go(1) }, icon('right', 16)),
        h('button', { type: 'button', class: 'dp-nav', title: 'Năm sau', onclick: () => go(12) }, '»'),
      ),
      grid,
      h('div', { class: 'dp-foot' },
        opts.allowClear ? h('button', { type: 'button', class: 'dp-link', onclick: () => { set(''); closeDatePop(); } }, 'Xóa') : h('span'),
        h('button', { type: 'button', class: 'dp-link', onclick: () => { set(todayIso); closeDatePop(); } }, 'Hôm nay'),
      ),
    );
    const narrow = isNarrow();
    if (narrow) input.blur(); // điện thoại: chọn bằng bảng, ẩn bàn phím ảo
    // Máy tính: ngay dưới ô; điện thoại: giữa màn hình, có nền mờ.
    const unplace = placePopover(pop, wrap, () => closeDatePop());

    const onDoc = (e: Event) => { if (!pop.contains(e.target as Node) && !wrap.contains(e.target as Node) && !isBackdrop(e.target)) closeDatePop(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); closeDatePop(); } };
    const onScroll = (e: Event) => { if (!narrow && !pop.contains(e.target as Node)) closeDatePop(); };
    const onResize = () => { if (!narrow) closeDatePop(); };
    setTimeout(() => document.addEventListener('pointerdown', onDoc, true), 0);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    openPop = {
      el: pop,
      close: () => {
        document.removeEventListener('pointerdown', onDoc, true);
        document.removeEventListener('keydown', onKey, true);
        window.removeEventListener('scroll', onScroll, true);
        window.removeEventListener('resize', onResize);
        unplace();
        pop.remove();
      },
    };
  }

  return wrap;
}

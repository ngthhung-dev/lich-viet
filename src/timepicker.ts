// Ô chọn giờ riêng của app: định dạng 24 giờ (HH:mm), gõ tay được, bấm để mở bảng chọn giờ / phút.
// Thay cho <input type="time"> của trình duyệt (hiện AM/PM theo máy và bảng chọn không chỉnh giao diện được).
import { h } from './dom.ts';
import { placePopover, isNarrow, isBackdrop } from './popover.ts';

const pad = (n: number) => (n < 10 ? '0' + n : String(n));

/** Hiểu các kiểu gõ: "8", "08", "830", "0830", "8:30", "8h30", "8.30", "20h" -> "HH:mm"; sai thì null. */
export function parseTime(raw: string): string | null {
  const s = raw.trim().toLowerCase().replace(/\s+/g, '');
  if (!s) return null;
  let hh: number;
  let mm = 0;
  let m = s.match(/^(\d{1,2})[:h.,](\d{1,2})?$/);
  if (m) {
    hh = +m[1];
    mm = m[2] ? +m[2] : 0;
  } else if ((m = s.match(/^(\d{1,4})$/))) {
    const d = m[1];
    if (d.length <= 2) hh = +d;
    else { hh = +d.slice(0, d.length - 2); mm = +d.slice(-2); }
  } else return null;
  if (hh > 23 || mm > 59) return null;
  return `${pad(hh)}:${pad(mm)}`;
}

let openPop: { el: HTMLElement; close: () => void } | null = null;

/**
 * Ô giờ: hiện "08:00", gõ tay rồi Enter/rời ô để xác nhận, hoặc bấm nút đồng hồ / bấm vào ô để mở bảng chọn.
 */
export function timeInput(value: string, onChange: (v: string) => void, opts: { disabled?: boolean; label?: string } = {}) {
  let current = parseTime(value) ?? '08:00';
  const input = h('input', {
    type: 'text', class: 'tp-input', value: current, inputmode: 'numeric', maxlength: 5,
    disabled: opts.disabled, 'aria-label': opts.label ?? 'Giờ', autocomplete: 'off',
  });
  const commit = () => {
    const v = parseTime(input.value);
    if (v) {
      input.value = v;
      if (v !== current) { current = v; onChange(v); }
    } else {
      input.value = current;
    }
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); commit(); closePop(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const [hh, mm] = (parseTime(input.value) ?? current).split(':').map(Number);
      const step = e.shiftKey ? 60 : 5;
      const t = (hh * 60 + mm + (e.key === 'ArrowUp' ? step : -step) + 1440) % 1440;
      input.value = `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
      commit();
    }
  });
  // Xác nhận ngay khi rời ô (để bấm "Lưu" luôn lấy đúng giờ vừa gõ), trừ khi đang bấm vào bảng chọn.
  input.addEventListener('blur', (e) => {
    const to = e.relatedTarget as Node | null;
    if (openPop && to && openPop.el.contains(to)) return;
    commit();
  });
  input.addEventListener('click', () => { if (!opts.disabled) showPop(); });

  const wrap = h('span', { class: 'tp' }, input);

  function showPop() {
    if (openPop) { const same = openPop.el.dataset.owner === input.dataset.tpId; closePop(); if (same) return; }
    input.dataset.tpId = input.dataset.tpId || Math.random().toString(36).slice(2);
    const [ch, cm] = (parseTime(input.value) ?? current).split(':').map(Number);
    // Liệt kê đủ từng phút 00–59
    const minutes = Array.from({ length: 60 }, (_, i) => i);
    let selH = ch;
    let selM = cm;
    const hourCol = h('div', { class: 'tp-col', role: 'listbox', 'aria-label': 'Giờ' });
    const minCol = h('div', { class: 'tp-col', role: 'listbox', 'aria-label': 'Phút' });
    const apply = (close: boolean) => {
      input.value = `${pad(selH)}:${pad(selM)}`;
      commit();
      if (close) closePop();
    };
    const drawCols = () => {
      hourCol.replaceChildren(...Array.from({ length: 24 }, (_, i) =>
        h('button', { type: 'button', class: 'tp-item' + (i === selH ? ' on' : ''), onclick: () => { selH = i; drawCols(); apply(false); } }, pad(i))));
      minCol.replaceChildren(...minutes.map((m) =>
        h('button', { type: 'button', class: 'tp-item' + (m === selM ? ' on' : ''), onclick: () => { selM = m; drawCols(); apply(true); } }, pad(m))));
    };
    drawCols();
    const pop = h('div', { class: 'tp-pop', 'data-owner': input.dataset.tpId },
      h('div', { class: 'tp-head' }, h('span', null, 'Giờ'), h('span', null, 'Phút')),
      h('div', { class: 'tp-cols' }, hourCol, minCol),
    );
    const narrow = isNarrow();
    if (narrow) {
      // Điện thoại: thêm nút Xong, ẩn bàn phím ảo (chọn bằng bảng)
      pop.appendChild(h('div', { class: 'pop-foot' }, h('button', { type: 'button', class: 'dp-link', onclick: () => closePop() }, 'Xong')));
      input.blur();
    }
    // Máy tính: ngay dưới ô; điện thoại: giữa màn hình, có nền mờ.
    const unplace = placePopover(pop, input, () => closePop());
    // Cuộn tới giờ, phút đang chọn
    (hourCol.querySelector('.on') as HTMLElement | null)?.scrollIntoView({ block: 'center' });
    (minCol.querySelector('.on') as HTMLElement | null)?.scrollIntoView({ block: 'center' });

    const onDoc = (e: Event) => { if (!pop.contains(e.target as Node) && e.target !== input && !isBackdrop(e.target)) closePop(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); closePop(); } };
    const onScroll = (e: Event) => { if (!narrow && !pop.contains(e.target as Node)) closePop(); };
    // Điện thoại: bàn phím ảo bật/tắt cũng làm đổi kích thước, không đóng bảng vì việc đó.
    const onResize = () => { if (!narrow) closePop(); };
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

export function closePop() {
  if (openPop) { const p = openPop; openPop = null; p.close(); }
}

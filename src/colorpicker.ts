// Bảng chọn màu riêng của app (thay ô chọn màu của hệ thống, vốn chỉ báo màu khi bấm OK):
// kéo ô sáng/đậm hoặc thanh sắc độ là màu đổi ngay, giao diện cập nhật theo từng chuyển động.
import { h } from './dom.ts';
import { placePopover, isBackdrop } from './popover.ts';

type HSV = { h: number; s: number; v: number };

function hexToHsv(hex: string): HSV {
  const n = parseInt(hex.slice(1, 7), 16) || 0;
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let hue = 0;
  if (d) {
    if (max === r) hue = ((g - b) / d) % 6;
    else if (max === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }
  return { h: hue, s: max ? d / max : 0, v: max };
}

function hsvToHex({ h: hue, s, v }: HSV): string {
  const f = (k: number) => {
    const x = (k + hue / 60) % 6;
    return v - v * s * Math.max(0, Math.min(x, 4 - x, 1));
  };
  return '#' + [f(5), f(3), f(1)].map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('');
}

/** Màu gợi ý nhanh. */
const SWATCHES = [
  '#ffffff', '#e2e8f0', '#94a3b8', '#475569', '#1e293b', '#000000',
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e',
  '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1',
  '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e', '#78350f',
];

let closeCurrent: (() => void) | null = null;

/** Đóng bảng chọn màu đang mở (nếu có). */
export function closeColorPicker() { closeCurrent?.(); }

/**
 * Mở bảng chọn màu cạnh `anchor`. `onInput` được gọi liên tục khi kéo (màu '#rrggbb').
 */
export function openColorPicker(anchor: HTMLElement, initial: string, onInput: (rgb: string) => void) {
  closeColorPicker();
  let hsv = hexToHsv(/^#[0-9a-f]{6}/i.test(initial) ? initial : '#000000');
  let last = hsvToHex(hsv);

  const svKnob = h('i', { class: 'cp-knob' });
  const sv = h('div', { class: 'cp-sv' }, svKnob);
  const hueKnob = h('i', { class: 'cp-knob' });
  const hue = h('div', { class: 'cp-hue' }, hueKnob);
  const now = h('span', { class: 'cp-now' });
  const hex = h('input', { class: 'cp-hex', maxlength: 7, spellcheck: 'false', 'aria-label': 'Mã màu' });

  let frame = 0;
  const emit = () => {
    const c = hsvToHex(hsv);
    if (c === last) return;
    last = c;
    cancelAnimationFrame(frame);
    // Gộp theo khung hình: kéo nhanh vẫn mượt, giao diện cập nhật mỗi khung.
    frame = requestAnimationFrame(() => onInput(c));
  };
  const draw = (fromHex = false) => {
    const c = hsvToHex(hsv);
    sv.style.background = `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h}, 100%, 50%))`;
    svKnob.style.left = `${hsv.s * 100}%`;
    svKnob.style.top = `${(1 - hsv.v) * 100}%`;
    svKnob.style.background = c;
    hueKnob.style.left = `${(hsv.h / 360) * 100}%`;
    hueKnob.style.background = `hsl(${hsv.h}, 100%, 50%)`;
    now.style.background = c;
    if (!fromHex) hex.value = c;
  };

  const drag = (el: HTMLElement, set: (x: number, y: number) => void) => {
    const at = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      set(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
      draw();
      emit();
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch { /* con trỏ không còn hoạt động */ }
      at(e);
      const move = (ev: PointerEvent) => at(ev);
      const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  };
  drag(sv, (x, y) => { hsv = { ...hsv, s: x, v: 1 - y }; });
  drag(hue, (x) => { hsv = { ...hsv, h: Math.min(359.9, x * 360) }; });

  hex.addEventListener('input', () => {
    let v = hex.value.trim();
    if (!v.startsWith('#')) v = '#' + v;
    if (/^#[0-9a-f]{6}$/i.test(v)) { hsv = hexToHsv(v); draw(true); emit(); }
  });

  const pick = (c: string) => { hsv = hexToHsv(c); draw(); emit(); };
  const pop = h('div', { class: 'pop cp-pop', role: 'dialog', 'aria-label': 'Chọn màu' },
    sv, hue,
    h('div', { class: 'cp-row' }, now, hex),
    h('div', { class: 'cp-swatches' }, SWATCHES.map((c) =>
      h('button', { type: 'button', class: 'cp-sw', title: c, style: `background:${c}`, onclick: () => pick(c) }))),
    h('div', { class: 'pop-foot' }, h('button', { type: 'button', class: 'btn small', onclick: () => close() }, 'Xong')));

  const onDown = (e: PointerEvent) => {
    if (isBackdrop(e.target)) return;
    if (!pop.contains(e.target as Node) && e.target !== anchor && !anchor.contains(e.target as Node)) close();
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') { e.stopPropagation(); close(); } };
  const cleanup = placePopover(pop, anchor, () => close());
  // Nền chạm-để-đóng trong suốt: thấy được giao diện đổi màu phía sau.
  [...document.querySelectorAll('.pop-backdrop')].pop()?.classList.add('cp-backdrop');
  function close() {
    if (closeCurrent !== close) return;
    closeCurrent = null;
    cancelAnimationFrame(frame);
    // Màu cuối cùng luôn được báo (kể cả khi khung hình chưa kịp chạy).
    if (last !== initial.slice(0, 7).toLowerCase()) onInput(last);
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('keydown', onKey, true);
    cleanup();
    pop.remove();
  }
  closeCurrent = close;
  document.addEventListener('pointerdown', onDown, true);
  document.addEventListener('keydown', onKey, true);
  draw();
}

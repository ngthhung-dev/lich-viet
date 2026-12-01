// Đặt bảng chọn (ngày/giờ): màn hình rộng thì nằm ngay dưới ô; điện thoại (≤ 640px) thì căn giữa màn hình, có nền mờ.
import { h } from './dom.ts';

export const isNarrow = () => window.innerWidth <= 640;

/**
 * Hiện `pop` gắn với `anchor`. Trả về hàm dọn dẹp (gỡ nền mờ).
 * `onOutside` được gọi khi chạm ra ngoài bảng (trên điện thoại: chạm vào nền mờ).
 */
export function placePopover(pop: HTMLElement, anchor: HTMLElement, onOutside: () => void): () => void {
  let backdrop: HTMLElement | null = null;
  if (isNarrow()) {
    backdrop = h('div', { class: 'pop-backdrop' });
    // Đóng bằng "click" (không phải pointerdown) để cú chạm không lọt xuống phần tử bên dưới.
    backdrop.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); onOutside(); });
    document.body.appendChild(backdrop);
    pop.classList.add('centered');
    document.body.appendChild(pop);
    requestAnimationFrame(() => { backdrop?.classList.add('show'); pop.classList.add('show'); });
  } else {
    document.body.appendChild(pop);
    const r = anchor.getBoundingClientRect();
    const pw = pop.offsetWidth;
    const ph = pop.offsetHeight;
    pop.style.left = `${Math.min(Math.max(8, r.left), window.innerWidth - pw - 8)}px`;
    const below = r.bottom + 6 + ph <= window.innerHeight - 8;
    pop.style.top = `${below ? r.bottom + 6 : Math.max(8, r.top - 6 - ph)}px`;
  }
  return () => { backdrop?.remove(); };
}

/** Sự kiện có nằm trên nền mờ không (để bộ bắt "chạm ra ngoài" bỏ qua, nền mờ tự xử lý). */
export function isBackdrop(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && t.classList.contains('pop-backdrop');
}

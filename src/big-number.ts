// Căn số ngày dương (số lớn) vào giữa dòng ngắn hơn trong hai dòng kề nó ("Thứ Bảy · Hôm nay" ở trên,
// "Tháng 12 Năm 2026" ở dưới). Dùng cho thẻ Hôm nay của app và phần đầu widget. Khối canh trái (hoặc
// phải khi đổi bên) nên chỉ cần đẩy số vào một khoảng = (bề rộng dòng ngắn hơn - bề rộng số) / 2.

const observed = new WeakSet<HTMLElement>();

function textW(el: HTMLElement): number {
  const r = document.createRange();
  r.selectNodeContents(el);
  return r.getBoundingClientRect().width;
}

function apply(box: HTMLElement, num: HTMLElement, lines: HTMLElement[]) {
  num.style.paddingLeft = num.style.paddingRight = '';
  if (!box.isConnected || !num.isConnected || !lines.length) return;
  const align = getComputedStyle(box).textAlign;
  if (align === 'center') return;
  // Đo theo pixel màn hình; padding tính theo px CSS của khối (khác nhau khi widget phóng to bằng zoom).
  const ratio = box.getBoundingClientRect().width / (box.offsetWidth || 1) || 1;
  const shortest = Math.min(...lines.map(textW));
  const off = Math.max(0, (shortest - textW(num)) / 2) / ratio;
  if (!off) return;
  if (align === 'right' || align === 'end') num.style.paddingRight = `${off}px`;
  else num.style.paddingLeft = `${off}px`;
}

/** box: khối chứa; num: số lớn; lines: dòng ngay trên và ngay dưới số (dòng nào bị ẩn thì bỏ qua). */
export function centerBigNumber(box: HTMLElement | null, num: HTMLElement | null, lines: (HTMLElement | null | undefined)[]) {
  if (!box || !num) return;
  const ls = lines.filter((x): x is HTMLElement => !!x && !!x.textContent);
  const run = () => apply(box, num, ls);
  requestAnimationFrame(run);
  setTimeout(run, 0); // widget nằm dưới cửa sổ khác thì khung hình không vẽ, rAF có thể không chạy
  document.fonts?.ready.then(run).catch(() => { /* bỏ qua */ });
  if (!observed.has(box) && typeof ResizeObserver !== 'undefined') {
    observed.add(box);
    new ResizeObserver(run).observe(box);
  }
}

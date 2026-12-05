// Icon app ghi số năm: logo trong app và icon tab trình duyệt lấy theo năm hiện tại
// (vẽ sẵn 2026–2045 trong public/icons bằng scripts/make_icons.py).
const FIRST = 2026, LAST = 2045;

export function appIconUrl(now = new Date()): string {
  const y = Math.min(LAST, Math.max(FIRST, now.getFullYear()));
  return `./icons/icon-${y}.webp`;
}

/** Đổi icon tab (favicon) sang icon năm hiện tại. */
export function applyFavicon(): void {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (link) link.href = appIconUrl();
}

// Thời tiết cho widget: dữ liệu lấy từ Open-Meteo (miễn phí, không cần khóa) theo vị trí hiện tại.
// Bản Windows: tiến trình chính (electron/weather.cjs) lấy vị trí + thời tiết rồi gửi sang widget.
// Bản Android: phần Java (Weather.java) tự lấy và vẽ lên widget màn hình chính.

export type WeatherKind = 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'storm' | 'snow';

export interface Weather {
  /** Nhiệt độ hiện tại, °C. */
  temp: number;
  /** Mã thời tiết WMO của Open-Meteo. */
  code: number;
  /** Ban ngày (mặt trời) hay ban đêm (mặt trăng). */
  day: boolean;
  /** Nhiệt độ cao nhất / thấp nhất trong ngày (dự báo), °C. */
  hi?: number;
  lo?: number;
  /** Tên nơi gần nhất (phường / xã, quận / huyện; theo IP thì chỉ cỡ thành phố), có thể trống. */
  place?: string;
  /** Tỉnh / thành chứa nơi đó (chỉ để hiện khi rê chuột), có thể trống. */
  region?: string;
  /** Nguồn vị trí: 'windows' / 'device' = định vị của máy, 'ip' = đoán theo mạng. */
  src?: string;
  /** Thời điểm lấy dữ liệu (ms). */
  at: number;
}

/** Nhóm mã WMO thành loại hình vẽ. */
export function weatherKind(code: number): WeatherKind {
  if (code <= 1) return code === 0 ? 'clear' : 'partly';
  if (code === 2) return 'partly';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'cloudy';
}

const LABELS: Record<number, string> = {
  0: 'Trời quang', 1: 'Ít mây', 2: 'Có mây', 3: 'Nhiều mây', 45: 'Sương mù', 48: 'Sương mù',
  51: 'Mưa phùn', 53: 'Mưa phùn', 55: 'Mưa phùn dày', 56: 'Mưa phùn lạnh', 57: 'Mưa phùn lạnh',
  61: 'Mưa nhỏ', 63: 'Mưa', 65: 'Mưa to', 66: 'Mưa lạnh', 67: 'Mưa lạnh to',
  71: 'Tuyết nhẹ', 73: 'Tuyết', 75: 'Tuyết dày', 77: 'Mưa tuyết',
  80: 'Mưa rào nhẹ', 81: 'Mưa rào', 82: 'Mưa rào to', 85: 'Tuyết rơi', 86: 'Tuyết rơi dày',
  95: 'Dông', 96: 'Dông, mưa đá', 99: 'Dông, mưa đá',
};

export function weatherLabel(code: number): string {
  return LABELS[code] ?? 'Có mây';
}

/**
 * Cấp độ mưa cho hoạt ảnh hạt rơi: 1 = nhẹ (mưa phùn, mưa nhỏ, mưa rào nhẹ) rơi chậm, thưa;
 * 2 = vừa; 3 = to, nặng hạt, dông rơi nhanh, dày. 0 = không mưa.
 */
export function rainLevel(code: number): 0 | 1 | 2 | 3 {
  if (code >= 95) return 3;
  if ((code >= 51 && code <= 54) || code === 56 || code === 61 || code === 62 || code === 80) return 1;
  if (code === 65 || code === 67 || code === 82) return 3;
  const k = weatherKind(code);
  return k === 'rain' || k === 'drizzle' ? 2 : 0;
}

/**
 * Thời gian một lượt rơi (giây) = hạt đi từ mép trên tới mép dưới khung phần đầu, theo cấp mưa, dùng chung cho widget Windows và Android
 * (Android: android/app/src/main/res/anim/w_fx_{drizzle,rain_mid,rain}_a|_b.xml, test kiểm tra khớp).
 */
export const RAIN_CYCLE_S = [0, 4, 2.5, 1.5] as const;

/** Số hạt mưa nhìn thấy trong khung phần đầu widget theo cấp mưa (cả Windows và Android, mọi độ phân giải). */
export const RAIN_DROPS = [0, 20, 30, 40] as const;

/** Mưa / mưa phùn / dông: widget vẽ hạt mưa rơi trên nền. */
export function isRainy(kind: WeatherKind): boolean {
  return kind === 'rain' || kind === 'drizzle' || kind === 'storm';
}

// Hình vẽ SVG (khung 64x64), màu cố định cho dễ nhận ra trên mọi nền.
const SUN = '<circle cx="32" cy="32" r="11" fill="#FDB813"/><g stroke="#FDB813" stroke-width="4" stroke-linecap="round">'
  + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
    const r = (a * Math.PI) / 180;
    const p = (d: number) => `${(32 + Math.cos(r) * d).toFixed(1)} ${(32 + Math.sin(r) * d).toFixed(1)}`;
    return `<path d="M${p(17)} L${p(23)}"/>`;
  }).join('') + '</g>';
const MOON = '<path d="M40 12a20 20 0 1 0 14 30A16 16 0 0 1 40 12z" fill="#FDE68A"/>';
const cloud = (dx = 0, dy = 0, fill = '#FFFFFF', op = 1) =>
  `<path transform="translate(${dx} ${dy})" opacity="${op}" fill="${fill}" d="M20 50h26a10 10 0 0 0 1-20 14 14 0 0 0-27-3 9 9 0 0 0 0 23z"/>`;
const drops = (color: string) => `<g stroke="${color}" stroke-width="3" stroke-linecap="round">`
  + '<path d="M24 54l-3 7"/><path d="M34 54l-3 7"/><path d="M44 54l-3 7"/></g>';
const BOLT = '<path d="M34 46l-8 11h7l-4 9 11-13h-7l4-7z" fill="#FACC15"/>';
const FLAKES = '<g fill="#E0F2FE"><circle cx="24" cy="58" r="2.5"/><circle cx="34" cy="61" r="2.5"/><circle cx="44" cy="58" r="2.5"/></g>';
const FOG = '<g stroke="#E2E8F0" stroke-width="3.5" stroke-linecap="round"><path d="M14 54h36"/><path d="M18 60h28"/></g>';

/** SVG cho loại thời tiết, ngày hoặc đêm. */
export function weatherSvg(kind: WeatherKind, day: boolean): string {
  const orb = day ? SUN : MOON;
  let body: string;
  switch (kind) {
    case 'clear': body = orb; break;
    case 'partly': body = `<g transform="translate(-3 -4) scale(.78)">${orb}</g>${cloud(4, 4)}`; break;
    case 'cloudy': body = cloud(-6, -4, '#CBD5E1') + cloud(4, 2); break;
    case 'fog': body = cloud(0, -6, '#E2E8F0') + FOG; break;
    case 'drizzle': body = cloud(0, -6) + drops('#93C5FD'); break;
    case 'rain': body = cloud(-4, -8, '#CBD5E1') + cloud(2, -6) + drops('#60A5FA'); break;
    case 'storm': body = cloud(-4, -10, '#94A3B8') + cloud(2, -8, '#E2E8F0') + BOLT; break;
    case 'snow': body = cloud(0, -6) + FLAKES; break;
  }
  return `<svg viewBox="0 0 64 70" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
}

/** Dữ liệu cũ quá 3 giờ thì không hiện nữa (máy tắt mạng lâu). */
export function weatherFresh(w: Weather | null | undefined, now = Date.now()): w is Weather {
  return !!w && Number.isFinite(w.temp) && now - w.at < 3 * 3600_000;
}

/** Tên nơi gọn cho cột hẹp: bỏ chữ chỉ cấp hành chính ("Phường Hoàn Kiếm" -> "Hoàn Kiếm", "Thành phố Hồ Chí Minh" -> "Hồ Chí Minh"). Khớp Weather.shortPlace (Android). */
export function shortPlace(s?: string): string {
  return (s ?? '').trim()
    .replace(/^(Thành phố|TP\.?|Tỉnh|Phường|Xã|Thị trấn|Thị xã|Quận|Huyện|Đặc khu)\s+(?!\d+$)/i, '')
    .replace(/\s+(City|Ward|Commune|District)$/i, '');
}

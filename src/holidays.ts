import { lunarToSolar, solarToLunar, jdFromDate, jdToDate } from './lunar.ts';

export interface Holiday {
  id: string;
  name: string;
  calendar: 'solar' | 'lunar' | 'special';
  day: number;
  month: number;
  /** Ngày nghỉ lễ chính thức theo Bộ luật Lao động. */
  dayOff?: boolean;
  /** Ngày lễ lớn: bật nhắc mặc định. */
  major?: boolean;
}

export const HOLIDAYS: Holiday[] = [
  // Dương lịch
  { id: 's0101', name: 'Tết Dương lịch', calendar: 'solar', day: 1, month: 1, dayOff: true, major: true },
  { id: 's0901', name: 'Ngày Học sinh - Sinh viên Việt Nam', calendar: 'solar', day: 9, month: 1 },
  { id: 's0302', name: 'Ngày thành lập Đảng Cộng sản Việt Nam', calendar: 'solar', day: 3, month: 2 },
  { id: 's1402', name: 'Lễ Tình nhân (Valentine)', calendar: 'solar', day: 14, month: 2, major: true },
  { id: 's2702', name: 'Ngày Thầy thuốc Việt Nam', calendar: 'solar', day: 27, month: 2 },
  { id: 's0803', name: 'Ngày Quốc tế Phụ nữ', calendar: 'solar', day: 8, month: 3, major: true },
  { id: 's2603', name: 'Ngày thành lập Đoàn TNCS Hồ Chí Minh', calendar: 'solar', day: 26, month: 3 },
  { id: 's3004', name: 'Ngày Giải phóng miền Nam, thống nhất đất nước', calendar: 'solar', day: 30, month: 4, dayOff: true, major: true },
  { id: 's0105', name: 'Ngày Quốc tế Lao động', calendar: 'solar', day: 1, month: 5, dayOff: true, major: true },
  { id: 's1905', name: 'Ngày sinh Chủ tịch Hồ Chí Minh', calendar: 'solar', day: 19, month: 5 },
  { id: 's0106', name: 'Ngày Quốc tế Thiếu nhi', calendar: 'solar', day: 1, month: 6, major: true },
  { id: 's2806', name: 'Ngày Gia đình Việt Nam', calendar: 'solar', day: 28, month: 6 },
  { id: 's2707', name: 'Ngày Thương binh - Liệt sĩ', calendar: 'solar', day: 27, month: 7 },
  { id: 's1908', name: 'Ngày Cách mạng tháng Tám', calendar: 'solar', day: 19, month: 8 },
  { id: 's0209', name: 'Ngày Quốc khánh', calendar: 'solar', day: 2, month: 9, dayOff: true, major: true },
  { id: 's1010', name: 'Ngày Giải phóng Thủ đô', calendar: 'solar', day: 10, month: 10 },
  { id: 's1310', name: 'Ngày Doanh nhân Việt Nam', calendar: 'solar', day: 13, month: 10 },
  { id: 's2010', name: 'Ngày Phụ nữ Việt Nam', calendar: 'solar', day: 20, month: 10, major: true },
  { id: 's3110', name: 'Halloween', calendar: 'solar', day: 31, month: 10 },
  { id: 's2011', name: 'Ngày Nhà giáo Việt Nam', calendar: 'solar', day: 20, month: 11, major: true },
  // Nghị quyết 28/2026/QH16: người lao động được nghỉ, hưởng nguyên lương.
  { id: 's2411', name: 'Ngày Văn hóa Việt Nam', calendar: 'solar', day: 24, month: 11, dayOff: true, major: true },
  { id: 's2212', name: 'Ngày thành lập Quân đội Nhân dân Việt Nam', calendar: 'solar', day: 22, month: 12 },
  { id: 's2412', name: 'Đêm Giáng sinh', calendar: 'solar', day: 24, month: 12, major: true },
  { id: 's2512', name: 'Lễ Giáng sinh', calendar: 'solar', day: 25, month: 12 },
  // Âm lịch
  { id: 'l0101', name: 'Tết Nguyên Đán (mùng 1)', calendar: 'lunar', day: 1, month: 1, dayOff: true, major: true },
  { id: 'l0201', name: 'Tết Nguyên Đán (mùng 2)', calendar: 'lunar', day: 2, month: 1, dayOff: true },
  { id: 'l0301', name: 'Tết Nguyên Đán (mùng 3)', calendar: 'lunar', day: 3, month: 1, dayOff: true },
  { id: 'l1501', name: 'Rằm tháng Giêng (Tết Nguyên Tiêu)', calendar: 'lunar', day: 15, month: 1, major: true },
  { id: 'l0303', name: 'Tết Hàn thực', calendar: 'lunar', day: 3, month: 3 },
  { id: 'l1003', name: 'Giỗ Tổ Hùng Vương', calendar: 'lunar', day: 10, month: 3, dayOff: true, major: true },
  { id: 'l1504', name: 'Lễ Phật Đản', calendar: 'lunar', day: 15, month: 4 },
  { id: 'l0505', name: 'Tết Đoan Ngọ', calendar: 'lunar', day: 5, month: 5, major: true },
  { id: 'l1507', name: 'Lễ Vu Lan (Rằm tháng Bảy)', calendar: 'lunar', day: 15, month: 7, major: true },
  { id: 'l1508', name: 'Tết Trung thu', calendar: 'lunar', day: 15, month: 8, major: true },
  { id: 'l0909', name: 'Tết Trùng Cửu', calendar: 'lunar', day: 9, month: 9 },
  { id: 'l1010', name: 'Tết Thường Tân (Tết cơm mới)', calendar: 'lunar', day: 10, month: 10 },
  { id: 'l2312', name: 'Ông Công ông Táo', calendar: 'lunar', day: 23, month: 12, major: true },
  // Đặc biệt: ngày cuối tháng Chạp (29 hoặc 30)
  { id: 'giaothua', name: 'Giao thừa (Tất niên)', calendar: 'special', day: 0, month: 0, dayOff: true, major: true },
];

export function holidayById(id: string): Holiday | undefined {
  return HOLIDAYS.find((h) => h.id === id);
}

/** Các ngày lễ rơi vào ngày dương dd/mm/yy. */
export function holidaysOn(dd: number, mm: number, yy: number): Holiday[] {
  const lunar = solarToLunar(dd, mm, yy);
  const out: Holiday[] = [];
  for (const h of HOLIDAYS) {
    if (h.calendar === 'solar' && h.day === dd && h.month === mm) out.push(h);
    else if (h.calendar === 'lunar' && !lunar.leap && h.day === lunar.day && h.month === lunar.month) out.push(h);
    else if (h.id === 'giaothua' && lunar.month === 12 && !lunar.leap) {
      const next = jdToDate(jdFromDate(dd, mm, yy) + 1);
      const nl = solarToLunar(next.day, next.month, next.year);
      if (nl.day === 1 && nl.month === 1) out.push(h);
    }
  }
  return out;
}

/** Ngày dương của ngày lễ trong năm dương `year` (ngày lễ âm có thể rơi vào năm âm year-1 hoặc year). */
export function holidayDatesInSolarYear(h: Holiday, year: number): { day: number; month: number; year: number }[] {
  if (h.calendar === 'solar') return [{ day: h.day, month: h.month, year }];
  const out: { day: number; month: number; year: number }[] = [];
  for (const ly of [year - 1, year]) {
    let d;
    if (h.calendar === 'lunar') {
      d = lunarToSolar(h.day, h.month, ly);
    } else {
      const tet = lunarToSolar(1, 1, ly + 1);
      if (tet) d = jdToDate(jdFromDate(tet.day, tet.month, tet.year) - 1);
    }
    if (d && d.year === year) out.push(d);
  }
  return out;
}

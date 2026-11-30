import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  solarToLunar, lunarToSolar, yearCanChi, dayCanChi, leapMonthOfYear, lunarMonthLength, jdFromDate, jdToDate,
} from '../src/lunar.ts';
import { holidaysOn } from '../src/holidays.ts';

test('Tết Nguyên Đán các năm', () => {
  const tet: [number, number, number, number][] = [
    [2023, 22, 1, 2023], [2024, 10, 2, 2024], [2025, 29, 1, 2025], [2026, 17, 2, 2026], [2027, 6, 2, 2027],
  ];
  for (const [ly, d, m, y] of tet) {
    assert.deepEqual(solarToLunar(d, m, y), { day: 1, month: 1, year: ly, leap: false }, `Tết ${ly}`);
    assert.deepEqual(lunarToSolar(1, 1, ly), { day: d, month: m, year: y });
  }
});

test('Tháng nhuận', () => {
  assert.equal(leapMonthOfYear(2023), 2);
  assert.equal(leapMonthOfYear(2025), 6);
  assert.equal(leapMonthOfYear(2026), 0);
  assert.deepEqual(solarToLunar(25, 7, 2025), { day: 1, month: 6, year: 2025, leap: true });
  assert.equal(lunarToSolar(1, 5, 2026, true), null);
});

test('Ngày lễ âm lịch', () => {
  assert.deepEqual(lunarToSolar(15, 8, 2025), { day: 6, month: 10, year: 2025 });
  assert.deepEqual(lunarToSolar(15, 8, 2026), { day: 25, month: 9, year: 2026 });
  assert.deepEqual(lunarToSolar(10, 3, 2026), { day: 26, month: 4, year: 2026 });
  assert.ok(holidaysOn(16, 2, 2026).some((h) => h.id === 'giaothua'));
  assert.ok(holidaysOn(17, 2, 2026).some((h) => h.id === 'l0101'));
  assert.ok(holidaysOn(24, 11, 2026).some((h) => h.id === 's2411' && h.dayOff));
});

test('Can chi', () => {
  assert.equal(yearCanChi(2026), 'Bính Ngọ');
  assert.equal(yearCanChi(2025), 'Ất Tỵ');
  assert.equal(dayCanChi(1, 1, 2000), 'Mậu Ngọ');
});

test('Khứ hồi dương -> âm -> dương 1900-2100', () => {
  for (let jd = jdFromDate(1, 1, 1901); jd < jdFromDate(31, 12, 2099); jd += 7) {
    const s = jdToDate(jd);
    const l = solarToLunar(s.day, s.month, s.year);
    assert.deepEqual(lunarToSolar(l.day, l.month, l.year, l.leap), s);
  }
  assert.ok([29, 30].includes(lunarMonthLength(12, 2025)));
});

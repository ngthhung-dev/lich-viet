import { test } from 'node:test';
import assert from 'node:assert/strict';
import { remindersBetween, eventOccursOn, dayInfo } from '../src/reminders.ts';
import { emptyData, type PersonalEvent } from '../src/model.ts';

const ev = (p: Partial<PersonalEvent>): PersonalEvent => ({
  id: 'x', title: 'Giỗ', calendar: 'lunar', day: 10, month: 3, year: 2000, repeat: 'yearly',
  remindDays: [0, 1], remindTime: '08:00', ...p,
});

test('Sự kiện âm lịch hằng năm', () => {
  const e = ev({});
  assert.ok(eventOccursOn(e, dayInfo(26, 4, 2026)));
  assert.ok(eventOccursOn(e, dayInfo(16, 4, 2027)));
  assert.ok(!eventOccursOn(e, dayInfo(27, 4, 2026)));
});

test('Giỗ ngày 30 rơi vào tháng thiếu thì làm ngày 29', () => {
  // Tháng Chạp năm Ất Tỵ (2025) chỉ có 29 ngày: 29/12 âm = 16/2/2026.
  const e = ev({ day: 30, month: 12 });
  assert.ok(eventOccursOn(e, dayInfo(16, 2, 2026)));
});

test('Sự kiện dương 29/2 năm không nhuận', () => {
  const e = ev({ calendar: 'solar', day: 29, month: 2, repeat: 'yearly' });
  assert.ok(eventOccursOn(e, dayInfo(28, 2, 2027)));
  assert.ok(eventOccursOn(e, dayInfo(29, 2, 2028)));
});

test('Tính lần nhắc', () => {
  const data = emptyData();
  data.events.push(ev({}));
  const from = new Date(2026, 3, 25, 0, 0).getTime();
  const to = new Date(2026, 3, 26, 23, 59).getTime();
  const r = remindersBetween(data, from, to);
  const keys = r.map((x) => x.key);
  assert.ok(keys.includes('e:x:2026-04-26:1'), 'nhắc trước 1 ngày');
  assert.ok(keys.includes('e:x:2026-04-26:0'), 'nhắc đúng ngày');
  assert.ok(r.some((x) => x.title.startsWith('Hôm nay: Giỗ Tổ Hùng Vương')));
  const at = r.find((x) => x.key === 'e:x:2026-04-26:1')!.at;
  assert.equal(new Date(at).getDate(), 25);
  assert.equal(new Date(at).getHours(), 8);
});

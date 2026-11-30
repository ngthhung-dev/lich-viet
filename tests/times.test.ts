import { test } from 'node:test';
import assert from 'node:assert/strict';
import { remindersBetween } from '../src/reminders.ts';
import { emptyData, cleanTimes, eventTimes, noteTimes, type PersonalEvent, type Note } from '../src/model.ts';

test('Chuẩn hóa danh sách giờ', () => {
  assert.deepEqual(cleanTimes(['18:00', '07:30', '18:00', 'xx', '']), ['07:30', '18:00']);
  assert.deepEqual(cleanTimes([]), ['08:00']);
});

test('Dữ liệu cũ (một giờ) vẫn đọc được', () => {
  const e = { remindTime: '09:15' } as PersonalEvent;
  assert.deepEqual(eventTimes(e), ['09:15']);
  const n = { time: '20:00' } as Note;
  assert.deepEqual(noteTimes(n), ['20:00']);
});

test('Ngày quan trọng nhắc ở nhiều giờ, giờ đầu giữ khóa cũ', () => {
  const data = emptyData();
  data.settings.holidayRemind = false;
  data.settings.remindRam = false;
  data.events.push({
    id: 'g', title: 'Giỗ', calendar: 'lunar', day: 10, month: 3, year: 2000, repeat: 'yearly',
    remindDays: [0], remindTime: '07:00', remindTimes: ['07:00', '17:30'],
  });
  const r = remindersBetween(data, new Date(2026, 3, 26).getTime(), new Date(2026, 3, 26, 23, 59).getTime());
  assert.deepEqual(r.map((x) => x.key), ['e:g:2026-04-26:0', 'e:g:2026-04-26:0@17:30']);
  assert.deepEqual(r.map((x) => new Date(x.at).getHours()), [7, 17]);
});

test('Ghi chú lặp hằng ngày nhắc 3 lần mỗi ngày', () => {
  const data = emptyData();
  data.settings.holidayRemind = false;
  data.settings.remindRam = false;
  data.notes.push({
    id: 'u', text: 'Uống thuốc', date: '2026-12-01', time: '08:00', times: ['08:00', '12:00', '20:00'],
    repeat: { kind: 'daily' }, remind: true, done: false, createdAt: 0, updatedAt: 0,
  });
  const r = remindersBetween(data, new Date(2026, 11, 1).getTime(), new Date(2026, 11, 2, 23, 59).getTime());
  assert.equal(r.length, 6);
  assert.deepEqual(r.slice(0, 3).map((x) => new Date(x.at).getHours()), [8, 12, 20]);
});

test('Nhắc ngày lễ ở nhiều giờ', () => {
  const data = emptyData();
  data.settings.remindRam = false;
  data.settings.holidayRemindDays = [0];
  data.settings.holidayRemindTimes = ['07:00', '19:00'];
  const r = remindersBetween(data, new Date(2026, 8, 2).getTime(), new Date(2026, 8, 2, 23, 59).getTime());
  assert.deepEqual(r.filter((x) => x.key.startsWith('h:s0209')).map((x) => new Date(x.at).getHours()), [7, 19]);
});

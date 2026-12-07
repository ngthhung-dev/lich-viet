import { test } from 'node:test';
import assert from 'node:assert/strict';
import { remindersBetween, eventOccursOn, dayInfo, noteOccursOn, nextNoteDate, noteRepeatLabel, upcoming } from '../src/reminders.ts';
import { emptyData, type PersonalEvent, type Note, type NoteRepeat } from '../src/model.ts';

const note = (date: string, repeat?: NoteRepeat): Note => ({
  id: 'n1', text: 'Việc', date, time: '09:00', repeat, remind: true, done: false, createdAt: 0, updatedAt: 0,
});

test('Ghi chú lặp: mỗi N ngày', () => {
  const n = note('2026-12-01', { kind: 'everyN', interval: 3 });
  assert.ok(noteOccursOn(n, dayInfo(1, 12, 2026)));
  assert.ok(noteOccursOn(n, dayInfo(4, 12, 2026)));
  assert.ok(!noteOccursOn(n, dayInfo(5, 12, 2026)));
  assert.ok(!noteOccursOn(n, dayInfo(28, 11, 2026)), 'không lặp về trước ngày bắt đầu');
  assert.equal(nextNoteDate(n), '2026-12-04');
  assert.equal(noteRepeatLabel(n), 'Mỗi 3 ngày');
});

test('Ghi chú lặp: hằng tuần nhiều thứ, có ngày kết thúc', () => {
  // 30/11/2026 là thứ Hai
  const n = note('2026-11-30', { kind: 'weekly', weekdays: [1, 3, 5], until: '2026-12-09' });
  assert.equal(nextNoteDate(n), '2026-12-02');
  assert.equal(nextNoteDate({ ...n, date: '2026-12-04' }), '2026-12-07');
  assert.equal(nextNoteDate({ ...n, date: '2026-12-09' }), null);
});

test('Ghi chú lặp: hằng tháng dương ngày 31 và âm lịch', () => {
  const m = note('2026-01-31', { kind: 'monthly' });
  assert.equal(nextNoteDate(m), '2026-02-28');
  // Sau khi chuyển sang 28/2, tháng 3 vẫn phải là ngày 31 (nhờ giữ ngày gốc).
  const m2 = note('2026-02-28', { kind: 'monthly', start: '2026-01-31' });
  assert.equal(nextNoteDate(m2), '2026-03-31');
  // 17/2/2026 là mùng 1 Tết -> mùng 1 tháng Hai âm là 19/3/2026
  const l = note('2026-02-17', { kind: 'lunarMonthly' });
  assert.equal(nextNoteDate(l), '2026-03-19');
});

test('Ghi chú lặp: nhắc từng lần', () => {
  const data = emptyData();
  data.settings.holidayRemind = false;
  data.settings.remindRam = false;
  data.notes.push(note('2026-12-01', { kind: 'daily' }));
  const r = remindersBetween(data, new Date(2026, 11, 1).getTime(), new Date(2026, 11, 3, 23, 0).getTime());
  assert.deepEqual(r.map((x) => new Date(x.at).getDate()), [1, 2, 3]);
  assert.ok(r.every((x) => new Date(x.at).getHours() === 9));
});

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

test('Ghi chú nhắc trước nhiều mốc (phút, giờ, ngày)', () => {
  const data = emptyData();
  data.settings.holidayRemind = false; data.settings.remindRam = false;
  data.notes = [{ ...note('2026-12-10'), leads: [0, 15, 1440] }];
  const from = new Date(2026, 11, 8).getTime(), to = new Date(2026, 11, 11).getTime();
  const rs = remindersBetween(data, from, to);
  assert.deepEqual(rs.map((r) => [new Date(r.at).getDate(), new Date(r.at).getHours(), new Date(r.at).getMinutes()]),
    [[9, 9, 0], [10, 8, 45], [10, 9, 0]]);
  assert.equal(rs[2].key, 'n:n1:2026-12-10:09:00', 'mốc đúng giờ giữ khóa cũ');
  assert.match(rs[0].title, /^Còn 1 ngày: Nhắc việc/);
  assert.match(rs[1].title, /^Còn 15 phút/);
});

test('Ghi chú lặp nhắc trước 2 ngày: lần nhắc rơi trước khoảng ngày đích', () => {
  const data = emptyData();
  data.settings.holidayRemind = false; data.settings.remindRam = false;
  data.notes = [{ ...note('2026-12-01', { kind: 'everyN', interval: 7 }), leads: [2880] }];
  const from = new Date(2026, 11, 5).getTime(), to = new Date(2026, 11, 7).getTime();
  const rs = remindersBetween(data, from, to);
  assert.equal(rs.length, 1);
  assert.equal(new Date(rs[0].at).getDate(), 6, 'lần 8/12 được nhắc từ 6/12');
});

test('Sắp tới: có cả ghi chú / nhắc nhở, việc lặp chỉ hiện lần gần nhất, bỏ việc đã xong', () => {
  const data = emptyData();
  data.notes = [
    { ...note('2026-12-11'), id: 'a', text: 'Training Claude\nchi tiết' },
    { ...note('2026-12-08', { kind: 'daily' }), id: 'b', text: 'Tập thể dục', time: '06:00' },
    { ...note('2026-12-09'), id: 'c', text: 'Đã xong', done: true },
    { ...note('2026-12-10'), id: 'd', text: 'Không nhắc', remind: false },
  ];
  const list = upcoming(data, dayInfo(7, 12, 2026), 45).filter((u) => u.kind === 'note');
  assert.deepEqual(list.map((u) => [u.label, u.offset, u.time]), [
    ['Tập thể dục', 1, '06:00'],
    ['Không nhắc', 3, undefined],
    ['Training Claude', 4, '09:00'],
  ]);
});

test('Widget: đủ số dòng đã chọn dù việc nằm xa hơn 30 ngày; gói Android có việc xa', async () => {
  const { widgetItems, androidWidgetPayload } = await import('../src/widget-data.ts');
  const data = emptyData();
  data.notes = Array.from({ length: 12 }, (_, i) => ({ ...note(`2027-0${1 + (i % 6)}-1${Math.floor(i / 6)}`), id: 'x' + i, text: 'Việc ' + i }));
  const now = new Date(2026, 11, 7, 10, 0);
  assert.equal(widgetItems(data, now, 365, 10).length, 10);
  assert.equal(widgetItems(data, now, 30, 10).length < 10, true, 'chỉ 30 ngày thì không đủ (lỗi cũ)');
  const items = JSON.parse(androidWidgetPayload(data, now)).items as { id: string }[];
  assert.ok(items.length >= 20, 'đủ 20 dòng (tối đa) cho widget Android');
});

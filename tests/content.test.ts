import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUOTES, quoteOfDay } from '../src/content/quotes.ts';
import { HOLIDAY_GUIDES, MUNG1_RAM, GIO } from '../src/content/customs.ts';
import { HOLIDAYS } from '../src/holidays.ts';

test('Kho lời hay đủ nhiều, không trùng', () => {
  assert.ok(QUOTES.length >= 120, `có ${QUOTES.length} câu`);
  const texts = new Set(QUOTES.map((q) => q.text));
  assert.equal(texts.size, QUOTES.length, 'có câu bị trùng');
  for (const q of QUOTES) assert.ok(q.text.trim().length > 3);
});

test('Câu của ngày cố định theo ngày, ngày liền nhau khác câu', () => {
  assert.equal(quoteOfDay(2461000), quoteOfDay(2461000));
  assert.notEqual(quoteOfDay(2461000), quoteOfDay(2461001));
  assert.notEqual(quoteOfDay(2461000, 0), quoteOfDay(2461000, 1));
});

test('Hướng dẫn ngày lễ gắn đúng id ngày lễ, văn khấn đủ mở đầu và kết thúc', () => {
  const ids = new Set(HOLIDAYS.map((h) => h.id));
  for (const id of Object.keys(HOLIDAY_GUIDES)) assert.ok(ids.has(id), `không có ngày lễ ${id}`);
  for (const g of [...Object.values(HOLIDAY_GUIDES), MUNG1_RAM, GIO]) {
    assert.ok(g.about.length > 0, g.title);
    for (const p of g.prayers ?? []) {
      assert.ok(p.text.startsWith('Nam mô A Di Đà Phật'), p.title);
      assert.ok(p.text.trim().endsWith('(3 lần)'), p.title);
    }
  }
});

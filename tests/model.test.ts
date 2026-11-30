import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, emptyData, DATA_VERSION } from '../src/model.ts';

test('Mặc định giao diện Theo hệ thống', () => {
  assert.equal(emptyData().settings.theme, 'auto');
  assert.equal(emptyData().version, DATA_VERSION);
});

test('Dữ liệu bản cũ (version 1) chuyển giao diện sang Theo hệ thống, giữ dữ liệu khác', () => {
  const d = normalize({ version: 1, events: [], notes: [{ id: 'a', text: 'x' }], settings: { theme: 'light', remindRam: false }, fired: [] });
  assert.equal(d.settings.theme, 'auto');
  assert.equal(d.settings.remindRam, false);
  assert.equal(d.notes.length, 1);
  assert.equal(d.version, DATA_VERSION);
});

test('Dữ liệu mới giữ nguyên lựa chọn giao diện', () => {
  const d = normalize({ version: 2, events: [], notes: [], settings: { theme: 'dark' }, fired: [] });
  assert.equal(d.settings.theme, 'dark');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rainLevel, weatherKind } from '../src/weather.ts';

test('cấp độ mưa: nhẹ rơi chậm, to / dông rơi nhanh', () => {
  for (const c of [51, 53, 61, 80]) assert.equal(rainLevel(c), 1, `mã ${c}`);
  for (const c of [55, 63, 81]) assert.equal(rainLevel(c), 2, `mã ${c}`);
  for (const c of [65, 82, 95, 99]) assert.equal(rainLevel(c), 3, `mã ${c}`);
  for (const c of [0, 2, 3, 45, 71]) assert.equal(rainLevel(c), 0, `mã ${c}`);
});

test('mọi mã mưa đều có cấp độ', () => {
  for (let c = 0; c <= 99; c++) {
    const k = weatherKind(c);
    if (k === 'rain' || k === 'drizzle' || k === 'storm') assert.ok(rainLevel(c) > 0, `mã ${c}`);
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rainLevel, weatherKind, RAIN_CYCLE_S } from '../src/weather.ts';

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

test('thời gian một lượt rơi: Android bằng Windows ở mọi cấp mưa', () => {
  const files: [string, number][] = [['w_fx_drizzle', 1], ['w_fx_rain_mid', 2], ['w_fx_rain', 3]];
  for (const [f, lv] of files) {
    const xml = readFileSync(new URL(`../android/app/src/main/res/anim/${f}.xml`, import.meta.url), 'utf8');
    const ms = Number(/android:duration="(\d+)"/.exec(xml)?.[1]);
    assert.equal(ms, RAIN_CYCLE_S[lv] * 1000, f);
  }
  assert.ok(RAIN_CYCLE_S[1] > RAIN_CYCLE_S[2] && RAIN_CYCLE_S[2] > RAIN_CYCLE_S[3], 'mưa nhẹ chậm hơn mưa to');
});

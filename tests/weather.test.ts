import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rainLevel, weatherKind, RAIN_CYCLE_S, RAIN_DROPS, shortPlace } from '../src/weather.ts';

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
    for (const part of ['a', 'b']) {
      const xml = readFileSync(new URL(`../android/app/src/main/res/anim/${f}_${part}.xml`, import.meta.url), 'utf8');
      const ms = Number(/android:duration="(\d+)"/.exec(xml)?.[1]);
      assert.equal(ms, RAIN_CYCLE_S[lv] * 1000, `${f}_${part}`);
      // Rơi đúng một chiều cao khung mỗi lượt (theo khung, không theo điểm ảnh).
      assert.match(xml, part === 'a' ? /fromYDelta="-100%" android:toYDelta="0"/ : /fromYDelta="0" android:toYDelta="100%"/, `${f}_${part}`);
    }
  }
  assert.ok(RAIN_CYCLE_S[1] > RAIN_CYCLE_S[2] && RAIN_CYCLE_S[2] > RAIN_CYCLE_S[3], 'mưa nhẹ chậm hơn mưa to');
  assert.deepEqual([...RAIN_DROPS], [0, 20, 30, 40]);
});

test('tên nơi gọn: bỏ chữ chỉ cấp hành chính, giữ số (Quận 1), khớp Android', () => {
  assert.equal(shortPlace('Phường Hoàn Kiếm'), 'Hoàn Kiếm');
  assert.equal(shortPlace('Xã Hát Môn'), 'Hát Môn');
  assert.equal(shortPlace('Thành phố Hồ Chí Minh'), 'Hồ Chí Minh');
  assert.equal(shortPlace('Quận 1'), 'Quận 1');
  assert.equal(shortPlace('Phường 12'), 'Phường 12');
  assert.equal(shortPlace(' Thủ Đức '), 'Thủ Đức');
  const java = readFileSync('android/app/src/main/java/vn/ngthhung/lichviet/Weather.java', 'utf8');
  assert.ok(java.includes(String.raw`)\\s+(?!\\d+$)", "")`) && java.includes('(City|Ward|Commune|District)$'), 'Weather.shortPlace phải cùng quy tắc');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, type Settings } from '../src/model.ts';
import { widgetLook, setWidgetLook, setWidgetSync } from '../src/widget-look.ts';
import { pickSettings } from '../src/sync-engine.ts';

const base = (): Settings => ({ ...DEFAULT_SETTINGS, widgetLayout: { hide: ['quote'] }, widgetMobile: { rows: 3 } });

test('máy chưa có bộ riêng: dùng bộ trên tài khoản', () => {
  const s = base();
  assert.deepEqual(widgetLook(s, 'desktop').layout, { hide: ['quote'] });
  assert.deepEqual(widgetLook(s, 'mobile').size, { rows: 3 });
});

test('chế độ riêng máy: sửa không đụng khóa đồng bộ', () => {
  const s = base();
  setWidgetLook(s, 'mobile', { size: { rows: 5 } });
  assert.deepEqual(widgetLook(s, 'mobile').size, { rows: 5 });
  assert.deepEqual(s.widgetMobile, { rows: 3 });
  assert.equal('widgetOwn' in pickSettings(s), false);
  assert.equal('widgetSync' in pickSettings(s), false);
});

test('bật đồng bộ: desktop và mobile vẫn tách riêng', () => {
  const s = base();
  setWidgetSync(s, 'desktop', true);
  setWidgetLook(s, 'desktop', { layout: { hide: [] } });
  assert.deepEqual(s.widgetLayout, { hide: [] });
  assert.equal(s.widgetLayoutMobile, undefined);
  setWidgetLook(s, 'mobile', { layout: { hide: ['head'] } });
  assert.deepEqual(widgetLook(s, 'desktop').layout, { hide: [] });
  assert.deepEqual(widgetLook(s, 'mobile').layout, { hide: ['head'] });
});

test('tắt đồng bộ: giữ nguyên bộ đang dùng thành bộ riêng', () => {
  const s = base();
  s.widgetSync = true;
  setWidgetSync(s, 'mobile', false);
  assert.deepEqual(widgetLook(s, 'mobile').size, { rows: 3 });
  s.widgetMobile = { rows: 9 }; // tài khoản đổi từ máy khác
  assert.deepEqual(widgetLook(s, 'mobile').size, { rows: 3 });
});

test('bật đồng bộ khi tài khoản chưa có bộ: đưa bộ riêng lên', () => {
  const s: Settings = { ...DEFAULT_SETTINGS, widgetOwn: { size: { rows: 4 } } };
  setWidgetSync(s, 'mobile', true);
  assert.deepEqual(s.widgetMobile, { rows: 4 });
});

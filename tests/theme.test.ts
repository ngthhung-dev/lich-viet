import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toHex8, splitColor, cssColor, resolveColors, widgetSize, migrateZeroRows, WIDGET_TOKENS } from '../src/theme.ts';
import { androidWidgetPayload } from '../src/widget-data.ts';
import { emptyData } from '../src/model.ts';
import { pickSettings } from '../src/sync-engine.ts';

test('màu kèm độ trong suốt', () => {
  assert.equal(toHex8('#FF0000', 0.5), '#ff000080');
  assert.deepEqual(splitColor('#00ff00'), { rgb: '#00ff00', alpha: 1 });
  assert.equal(splitColor('#11223300').alpha, 0);
  assert.equal(cssColor('#ff000080'), 'rgba(255, 0, 0, 0.502)');
});

test('màu tùy chỉnh ghi đè mặc định theo chế độ, bỏ qua giá trị hỏng', () => {
  const sets = { dark: { bg: '#3b0764b3', text: 'đỏ' } };
  const dark = resolveColors(WIDGET_TOKENS, sets, 'dark');
  assert.equal(dark.bg, '#3b0764b3');
  assert.equal(dark.text, WIDGET_TOKENS.find((t) => t.key === 'text')!.dark);
  assert.equal(resolveColors(WIDGET_TOKENS, sets, 'light').bg, '#ffffffff');
});

test('kích thước widget bị giới hạn', () => {
  assert.deepEqual(widgetSize({ scale: 9, rows: -3 }, 'mobile'), { scale: 1.5, rows: 1 });
  assert.deepEqual(widgetSize(undefined, 'desktop'), { scale: 1, rows: 7 });
});

test('gói widget Android có màu và kích thước; màu được đồng bộ', () => {
  const d = emptyData();
  d.settings.widgetColors = { light: { head1: '#db2777ff' } };
  d.settings.widgetMobile = { scale: 1.2, rows: 3 };
  const p = JSON.parse(androidWidgetPayload(d));
  assert.equal(p.style.light.head1, '#db2777ff');
  assert.equal(p.style.scale, 1.2);
  assert.equal(p.style.rows, 3);
  d.settings.colors = {};
  assert.deepEqual(pickSettings(d.settings).colors, {});
});

test('bố trí widget: chuẩn hóa thứ tự, bỏ khóa lạ, đưa vào gói Android', async () => {
  const { widgetLayout } = await import('../src/theme.ts');
  const l = widgetLayout({ order: ['list', 'list', 'xx' as never], hide: ['canchi', 'bad'], dayPos: 'top', compact: true });
  assert.deepEqual(l.order, ['list', 'head', 'hol']);
  assert.deepEqual(l.hide, ['canchi']);
  assert.equal(l.dayPos, 'top');
  assert.deepEqual(widgetLayout(undefined), { order: ['head', 'hol', 'list'], hide: [], dayPos: 'left', compact: false });
  const d = emptyData();
  d.settings.widgetLayout = { order: ['hol', 'head', 'list'], hide: ['icon'], dayPos: 'right', compact: false };
  assert.equal(JSON.parse(androidWidgetPayload(d)).style.layout.dayPos, 'right');
});

test('migrateZeroRows: 0 dòng chuyển thành ẩn danh sách, số dòng về mặc định', () => {
  const s: Parameters<typeof migrateZeroRows>[0] = { widgetDesktop: { scale: 1.2, rows: 0 }, widgetLayout: { hide: ['canchi'] } };
  assert.equal(migrateZeroRows(s), true);
  assert.deepEqual(s.widgetDesktop, { scale: 1.2 });
  assert.ok(s.widgetLayout!.hide!.includes('list') && s.widgetLayout!.hide!.includes('canchi'));
  assert.equal(migrateZeroRows(s), false);
  assert.equal(widgetSize({ rows: 0 }, 'desktop').rows, 1);
});

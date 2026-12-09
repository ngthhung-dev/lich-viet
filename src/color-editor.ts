// Thẻ "Màu sắc" trong Cài đặt: chỉnh màu + độ trong suốt từng thành phần của app và widget.
import { h, icon } from './dom.ts';
import { widgetPreview } from './layout-editor.ts';
import { openColorPicker, closeColorPicker } from './colorpicker.ts';
import type { Settings } from './model.ts';
import { widgetLook, setWidgetLook } from './widget-look.ts';
import {
  APP_TOKENS, WIDGET_TOKENS, PRESETS, resolveColors, splitColor, toHex8, cssColor, isColor,
  type ColorSets, type ColorToken, type ThemeMode,
} from './theme.ts';

interface Opts {
  settings: Settings;
  /** Có widget trên nền tảng này: 'desktop' / 'mobile' (để xem trước); null nếu không có. */
  widgetKind: 'desktop' | 'mobile' | null;
  /** Chế độ đang hiển thị (Sáng / Tối). */
  mode(): ThemeMode;
  /** Gọi sau mỗi lần đổi màu (áp dụng ngay, lưu, đồng bộ). */
  onChange(target: 'app' | 'widget'): void;
  /** Xem tạm app ở chế độ đang chỉnh (Sáng / Tối); null = trở về chế độ thật. */
  previewMode?(m: ThemeMode | null): void;
}

type Target = 'app' | 'widget';

export function colorCard(o: Opts): HTMLElement {
  let target: Target = 'app';
  let mode: ThemeMode = o.mode();
  const body = h('div', { class: 'ce' });
  const card = h('section', { class: 'card' },
    h('h3', null, 'Màu sắc'),
    h('p', { class: 'muted' }, 'Đổi màu và độ trong suốt của từng thành phần. Ứng dụng: màu chữ luôn đục; widget: mọi thành phần đều chỉnh được độ trong suốt (chữ, biểu tượng đậm tối thiểu 30% để không biến mất). Mỗi chế độ Sáng / Tối có bộ màu riêng; màu được đồng bộ cùng tài khoản.'),
    body);

  // Màu widget theo loại thiết bị (Windows / điện thoại), lưu riêng máy hoặc trên tài khoản tùy chế độ đồng bộ.
  const wk = o.widgetKind ?? 'desktop';
  const sets = (): ColorSets | undefined => (target === 'app' ? o.settings.colors : widgetLook(o.settings, wk).colors);
  const tokens = (): ColorToken[] => (target === 'app' ? APP_TOKENS : WIDGET_TOKENS.filter((t) => !t.only || t.only === o.widgetKind));
  const own = () => sets()?.[mode] ?? {};
  const write = (map: Record<string, string>) => {
    const next: ColorSets = { ...(sets() ?? {}) };
    if (Object.keys(map).length) next[mode] = map; else delete next[mode];
    // Giữ object rỗng (không xóa khóa) để lệnh đặt lại cũng được đồng bộ sang máy khác.
    if (target === 'app') o.settings.colors = next; else setWidgetLook(o.settings, wk, { colors: next });
    o.onChange(target);
  };

  const seg = <T extends string>(val: T, items: [T, string][], pick: (v: T) => void) =>
    h('div', { class: 'seg' }, items.map(([v, label]) =>
      h('button', { class: 'seg-btn' + (v === val ? ' on' : ''), onclick: () => { pick(v); draw(); } }, label)));

  function row(t: ColorToken) {
    const cur = resolveColors(target === 'app' ? APP_TOKENS : WIDGET_TOKENS, sets(), mode)[t.key];
    const { rgb, alpha } = splitColor(cur);
    const sw = h('span', { class: 'ce-sw' }, h('i', { style: `background:${cssColor(cur)}` }));
    const pct = h('span', { class: 'ce-pct' }, `${Math.round(alpha * 100)}%`);
    let curRgb = rgb;
    const color = h('button', { type: 'button', class: 'ce-pick', title: 'Chọn màu', style: `background:${rgb}` });
    color.addEventListener('click', () => openColorPicker(color, curRgb, (c) => {
      curRgb = c;
      color.style.background = c;
      update();
    }));
    const range = h('input', { type: 'range', min: Math.round((t.minAlpha ?? 0) * 100), max: 100, step: 1, value: Math.round(alpha * 100), class: 'ce-alpha', title: 'Độ đậm (100% = không trong suốt)' });
    if (t.solid) pct.textContent = '';
    const changed = isColor(own()[t.key]);
    const reset = h('button', { class: 'icon-btn ce-reset', title: 'Về màu mặc định', disabled: !changed, onclick: () => {
      const m = { ...own() };
      delete m[t.key];
      write(m);
      draw();
    } }, icon('undo', 15));
    const update = () => {
      const v = toHex8(curRgb, t.solid ? 1 : +range.value / 100);
      (sw.firstChild as HTMLElement).style.background = cssColor(v);
      if (!t.solid) pct.textContent = `${range.value}%`;
      reset.disabled = false;
      write({ ...own(), [t.key]: v });
    };
    range.addEventListener('input', update);
    return h('div', { class: 'ce-row' + (changed ? ' changed' : '') + (t.solid ? ' solid' : '') },
      sw, h('span', { class: 'ce-label' }, t.label), color,
      // Màu chữ luôn đục: không có thanh độ đậm.
      t.solid ? h('span', { class: 'ce-alpha ce-solid' }) : range, pct, reset);
  }

  function applyPreset(c: [string, string, string], isDefault = false) {
    const m = { ...own() };
    if (isDefault) {
      // Bộ màu mặc định (cam đỏ như icon): bỏ các màu đã đổi để về đúng màu gốc của từng chế độ Sáng / Tối.
      for (const k of target === 'app' ? ['top1', 'top2', 'top3', 'accent', 'accentSoft'] : ['head1', 'head2', 'accent']) delete m[k];
    } else if (target === 'app') {
      m.top1 = toHex8(c[0], 1); m.top2 = toHex8(c[1], 1); m.top3 = toHex8(c[2], 1);
      m.accent = toHex8(mode === 'dark' ? c[2] : c[0], 1);
      m.accentSoft = toHex8(c[0], mode === 'dark' ? 0.22 : 0.1);
    } else {
      m.head1 = toHex8(c[0], splitColor(own().head1 ?? '#000000ff').alpha);
      m.head2 = toHex8(c[2], splitColor(own().head2 ?? '#000000ff').alpha);
      m.accent = toHex8(mode === 'dark' ? c[2] : c[0], 1);
    }
    write(m);
    draw();
  }

  function draw() {
    closeColorPicker();
    const groups = new Map<string, ColorToken[]>();
    for (const t of tokens()) groups.set(t.group, [...(groups.get(t.group) ?? []), t]);
    const changedCount = Object.keys(own()).length;
    body.replaceChildren(...[
      h('div', { class: 'ce-bar' },
        seg(target, [['app', 'Ứng dụng'], ['widget', 'Widget']], (v) => { target = v; }),
        seg(mode, [['light', 'Sáng'], ['dark', 'Tối']], (v) => { mode = v; o.previewMode?.(v === o.mode() ? null : v); })),
      mode !== o.mode() ? h('p', { class: 'muted small' }, `Đang xem tạm bộ màu ${mode === 'dark' ? 'Tối' : 'Sáng'} để chỉnh; rời trang Cài đặt là app trở về chế độ ${o.mode() === 'dark' ? 'Tối' : 'Sáng'}.`) : null,
      h('div', { class: 'ce-presets' }, h('span', { class: 'muted' }, 'Bộ màu nhanh'),
        PRESETS.map((p) => h('button', {
          class: 'ce-preset', title: p.name, onclick: () => applyPreset(p.c, !!p.isDefault),
          style: `background:linear-gradient(120deg, ${p.c[0]}, ${p.c[1]}, ${p.c[2]})`,
        }))),
      target === 'widget' && o.widgetKind ? widgetPreview(o.widgetKind) : null,
      ...[...groups].map(([g, list]) => h('div', { class: 'ce-group' }, h('div', { class: 'ce-gtitle' }, g), list.map(row))),
      h('div', { class: 'day-actions' },
        h('button', { class: 'btn outline', disabled: !changedCount, onclick: () => { write({}); draw(); } },
          `Đặt lại màu ${target === 'app' ? 'ứng dụng' : 'widget'} (${mode === 'dark' ? 'Tối' : 'Sáng'})`)),
    ].filter((x) => !!x) as HTMLElement[]);
  }
  draw();
  return card;
}

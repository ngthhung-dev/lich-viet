// Bộ máy gộp dữ liệu khi đồng bộ (không phụ thuộc Firebase, kiểm thử được).
//
// Mỗi ngày quan trọng / ghi chú là một tài liệu trên máy chủ: id "e_<id>" hoặc "n_<id>".
// Máy nhớ "dấu vân tay" (hash) nội dung từng mục ở lần đồng bộ gần nhất:
//  - nội dung trên máy khác dấu vân tay  => mục đã sửa trên máy này, cần đẩy lên;
//  - có dấu vân tay mà mục không còn      => đã xóa trên máy này, đẩy "bia mộ" (deleted) lên;
//  - hai bên cùng sửa                    => giữ bản có updatedAt mới hơn.
import type { AppData, PersonalEvent, Note, Settings, SyncState } from './model.ts';

export type ItemKind = 'event' | 'note';

export interface RemoteItem {
  id: string;
  kind: ItemKind;
  updatedAt: number;
  deleted?: boolean;
  data?: PersonalEvent | Note;
}

export interface RemoteSettings {
  updatedAt: number;
  settings: Partial<Settings>;
}

/** Cài đặt được đồng bộ (giao diện, chạy cùng Windows, đã xem hướng dẫn là riêng từng máy). */
export const SYNCED_SETTINGS = [
  'holidayRemind', 'holidayMajorOnly', 'holidayRemindDays', 'holidayRemindTime', 'holidayRemindTimes',
  'holidayMuted', 'remindRam', 'ramRemindTime', 'ramRemindTimes', 'ramRemindDayBefore', 'weekStartsMonday',
  'colors', 'widgetColors', 'widgetColorsMobile', 'widgetLayoutMobile', 'widgetDesktop', 'widgetMobile', 'widgetLayout', 'widgetClockLayout', 'widgetMenu',
] as const satisfies readonly (keyof Settings)[];

export const docId = (kind: ItemKind, id: string) => `${kind === 'event' ? 'e' : 'n'}_${id}`;

/** JSON với khóa sắp xếp cố định (để cùng nội dung luôn ra cùng chuỗi). */
function stable(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(o[k])}`).join(',')}}`;
}

/** Dấu vân tay nội dung (bỏ qua updatedAt). */
export function hashOf(item: object): string {
  const { updatedAt: _u, ...rest } = item as { updatedAt?: number };
  const s = stable(rest);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 + c, 2654435761);
  }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36) + s.length.toString(36);
}

export function pickSettings(s: Settings): Partial<Settings> {
  const out: Record<string, unknown> = {};
  for (const k of SYNCED_SETTINGS) if (s[k] !== undefined) out[k] = s[k];
  return out as Partial<Settings>;
}

function localMap(data: AppData) {
  const m = new Map<string, { kind: ItemKind; item: PersonalEvent | Note }>();
  for (const e of data.events) m.set(docId('event', e.id), { kind: 'event', item: e });
  for (const n of data.notes) m.set(docId('note', n.id), { kind: 'note', item: n });
  return m;
}

export interface PushPlan {
  upserts: RemoteItem[];
  deletes: RemoteItem[];
  settings?: RemoteSettings;
}

/**
 * Đóng dấu thời điểm sửa cho các mục vừa thay đổi trên máy này (gọi ngay khi dữ liệu đổi và trước khi
 * áp dụng dữ liệu kéo về), để khi hai máy cùng sửa thì so được bản nào sửa sau.
 */
export function stampDirty(data: AppData, state: SyncState, now = Date.now()) {
  state.pending ??= {};
  for (const [id, { item }] of localMap(data)) {
    const h = hashOf(item);
    if (state.hashes[id] === h) { delete state.pending[id]; continue; }
    if (state.pending[id] !== h) {
      item.updatedAt = Math.max(item.updatedAt ?? 0, now);
      state.pending[id] = h;
    }
  }
  const sh = hashOf(pickSettings(data.settings));
  if (state.settingsHash === sh) state.settingsPending = undefined;
  else if (state.settingsPending !== sh) {
    data.settingsUpdatedAt = Math.max(data.settingsUpdatedAt ?? 0, now);
    state.settingsPending = sh;
  }
}

/** Tìm những gì cần đẩy lên. */
export function collectPush(data: AppData, state: SyncState, now = Date.now()): PushPlan {
  stampDirty(data, state, now);
  const plan: PushPlan = { upserts: [], deletes: [] };
  const local = localMap(data);
  for (const [id, { kind, item }] of local) {
    if (state.hashes[id] === hashOf(item)) continue;
    plan.upserts.push({ id, kind, updatedAt: item.updatedAt ?? now, data: JSON.parse(JSON.stringify(item)) });
  }
  for (const id of Object.keys(state.hashes)) {
    if (!local.has(id)) plan.deletes.push({ id, kind: id.startsWith('e_') ? 'event' : 'note', updatedAt: now, deleted: true });
  }
  if (state.settingsHash !== hashOf(pickSettings(data.settings))) {
    plan.settings = { updatedAt: data.settingsUpdatedAt ?? now, settings: pickSettings(data.settings) };
  }
  return plan;
}

/** Ghi nhận đã đẩy thành công. */
export function markPushed(state: SyncState, plan: PushPlan, now = Date.now()) {
  for (const u of plan.upserts) { state.hashes[u.id] = hashOf(u.data!); delete state.pending?.[u.id]; }
  for (const d of plan.deletes) { delete state.hashes[d.id]; delete state.pending?.[d.id]; }
  if (plan.settings) { state.settingsHash = hashOf(plan.settings.settings); state.settingsPending = undefined; }
  state.lastSync = now;
}

/** Áp dụng các mục kéo về từ máy chủ. Trả về true nếu dữ liệu trên máy thay đổi. */
export function applyRemote(data: AppData, state: SyncState, remote: RemoteItem[]): boolean {
  let changed = false;
  const local = localMap(data);
  for (const r of remote) {
    const cur = local.get(r.id);
    const synced = state.hashes[r.id];
    const localDirty = cur ? hashOf(cur.item) !== synced : false;
    if (r.deleted) {
      if (!cur) { delete state.hashes[r.id]; continue; }
      // Máy này sửa sau thời điểm bị xóa ở máy khác thì giữ lại (sẽ đẩy lên lại).
      if (localDirty && (cur.item.updatedAt ?? 0) > r.updatedAt) continue;
      removeItem(data, r.kind, cur.item.id);
      delete state.hashes[r.id];
      changed = true;
      continue;
    }
    if (!r.data) continue;
    const rh = hashOf(r.data);
    if (!cur) {
      // Đã xóa trên máy này nhưng chưa kịp đẩy, và máy chủ chưa đổi gì từ lần đồng bộ trước: giữ việc xóa.
      if (synced !== undefined && synced === rh) continue;
      addItem(data, r.kind, r.data);
      state.hashes[r.id] = rh;
      changed = true;
      continue;
    }
    if (hashOf(cur.item) === rh) { state.hashes[r.id] = rh; continue; }
    if (localDirty && (cur.item.updatedAt ?? 0) > r.updatedAt) continue; // bản trên máy mới hơn
    replaceItem(data, r.kind, r.data);
    state.hashes[r.id] = rh;
    changed = true;
  }
  return changed;
}

/** Áp dụng cài đặt kéo về. */
export function applyRemoteSettings(data: AppData, state: SyncState, r: RemoteSettings): boolean {
  const rh = hashOf(r.settings);
  const lh = hashOf(pickSettings(data.settings));
  if (lh === rh) { state.settingsHash = rh; return false; }
  const localDirty = lh !== state.settingsHash;
  if (localDirty && (data.settingsUpdatedAt ?? 0) > r.updatedAt) return false;
  data.settings = { ...data.settings, ...r.settings };
  data.settingsUpdatedAt = r.updatedAt;
  state.settingsHash = rh;
  return true;
}

function removeItem(data: AppData, kind: ItemKind, id: string) {
  if (kind === 'event') data.events = data.events.filter((e) => e.id !== id);
  else data.notes = data.notes.filter((n) => n.id !== id);
}

function addItem(data: AppData, kind: ItemKind, item: PersonalEvent | Note) {
  const copy = JSON.parse(JSON.stringify(item));
  if (kind === 'event') data.events.push(copy); else data.notes.push(copy);
}

function replaceItem(data: AppData, kind: ItemKind, item: PersonalEvent | Note) {
  const copy = JSON.parse(JSON.stringify(item));
  if (kind === 'event') { const i = data.events.findIndex((e) => e.id === item.id); if (i >= 0) data.events[i] = copy; else data.events.push(copy); }
  else { const i = data.notes.findIndex((n) => n.id === item.id); if (i >= 0) data.notes[i] = copy; else data.notes.push(copy); }
}

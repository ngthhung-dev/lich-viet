import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyData, type AppData, type Note, type SyncState } from '../src/model.ts';
import { collectPush, markPushed, applyRemote, applyRemoteSettings, stampDirty, type RemoteItem, type RemoteSettings } from '../src/sync-engine.ts';

/** Máy chủ giả: lưu tài liệu như Firestore. */
class FakeServer {
  items = new Map<string, RemoteItem>();
  settings?: RemoteSettings;
}

class Device {
  data: AppData = emptyData();
  state: SyncState = { uid: 'u1', hashes: {} };
  server: FakeServer;
  clock: { t: number };
  constructor(server: FakeServer, clock: { t: number }) { this.server = server; this.clock = clock; }
  sync() {
    // Giống luồng thật: đóng dấu thời gian sửa, kéo về, rồi đẩy lên
    stampDirty(this.data, this.state, ++this.clock.t);
    applyRemote(this.data, this.state, [...this.server.items.values()]);
    if (this.server.settings) applyRemoteSettings(this.data, this.state, this.server.settings);
    this.push();
  }
  push() {
    const plan = collectPush(this.data, this.state, ++this.clock.t);
    for (const u of [...plan.upserts, ...plan.deletes]) this.server.items.set(u.id, JSON.parse(JSON.stringify(u)));
    if (plan.settings) this.server.settings = JSON.parse(JSON.stringify(plan.settings));
    markPushed(this.state, plan, this.clock.t);
  }
  addNote(id: string, text: string) {
    const n: Note = { id, text, remind: false, done: false, createdAt: this.clock.t, updatedAt: ++this.clock.t };
    this.data.notes.push(n);
  }
  note(id: string) { return this.data.notes.find((n) => n.id === id); }
}

function setup() {
  const server = new FakeServer();
  const clock = { t: 1000 };
  return { server, clock, a: new Device(server, clock), b: new Device(server, clock) };
}

test('Tạo ở máy A thì máy B nhận được', () => {
  const { a, b } = setup();
  a.addNote('x', 'Mua quà');
  a.sync();
  b.sync();
  assert.equal(b.note('x')?.text, 'Mua quà');
});

test('Sửa ở máy B thì máy A cập nhật theo', () => {
  const { a, b } = setup();
  a.addNote('x', 'Mua quà'); a.sync(); b.sync();
  b.note('x')!.text = 'Mua quà Tết'; b.sync();
  a.sync();
  assert.equal(a.note('x')?.text, 'Mua quà Tết');
});

test('Xóa ở máy A thì máy B cũng xóa', () => {
  const { a, b } = setup();
  a.addNote('x', 'Mua quà'); a.sync(); b.sync();
  a.data.notes = []; a.sync();
  b.sync();
  assert.equal(b.note('x'), undefined);
  assert.equal(b.data.notes.length, 0);
});

test('Hai máy cùng sửa: giữ bản sửa sau cùng', () => {
  const { a, b } = setup();
  a.addNote('x', 'gốc'); a.sync(); b.sync();
  a.note('x')!.text = 'A sửa';
  b.note('x')!.text = 'B sửa';
  a.push(); // A đẩy trước
  b.sync(); // B sửa sau, giữ bản của B rồi đẩy lên
  a.sync();
  assert.equal(a.note('x')?.text, 'B sửa');
  assert.equal(b.note('x')?.text, 'B sửa');
});

test('Lần đầu đăng nhập: gộp dữ liệu sẵn có hai máy, không mất gì', () => {
  const { a, b } = setup();
  a.addNote('x', 'của A');
  b.addNote('y', 'của B');
  b.data.events.push({ id: 'g', title: 'Giỗ ông', calendar: 'lunar', day: 10, month: 3, year: 2000, repeat: 'yearly', remindDays: [0], remindTime: '08:00' });
  a.sync(); b.sync(); a.sync();
  assert.deepEqual(a.data.notes.map((n) => n.id).sort(), ['x', 'y']);
  assert.deepEqual(b.data.notes.map((n) => n.id).sort(), ['x', 'y']);
  assert.equal(a.data.events[0]?.title, 'Giỗ ông');
});

test('Xóa trên máy này chưa kịp đẩy thì không bị kéo về lại', () => {
  const { a, b } = setup();
  a.addNote('x', 'gốc'); a.sync(); b.sync();
  b.data.notes = [];
  // B nhận lại dữ liệu máy chủ (chưa đổi) trước khi đẩy việc xóa
  applyRemote(b.data, b.state, [...b.server.items.values()]);
  assert.equal(b.note('x'), undefined);
  b.push();
  a.sync();
  assert.equal(a.note('x'), undefined);
});

test('Đồng bộ cài đặt nhắc, giữ riêng giao diện từng máy', () => {
  const { a, b } = setup();
  a.sync(); b.sync();
  a.data.settings.remindRam = false;
  a.data.settings.theme = 'dark';
  a.sync();
  b.data.settings.theme = 'light';
  b.sync();
  assert.equal(b.data.settings.remindRam, false);
  assert.equal(b.data.settings.theme, 'light');
});

test('Không có thay đổi thì không đẩy gì', () => {
  const { a } = setup();
  a.addNote('x', 'gốc'); a.sync();
  const plan = collectPush(a.data, a.state, 999999);
  assert.equal(plan.upserts.length + plan.deletes.length, 0);
  assert.equal(plan.settings, undefined);
});

// Gắn cửa sổ widget xuống lớp màn hình nền (nằm dưới icon, không bị ẩn khi bấm Show desktop / Win+D).
// Dùng Win32 qua koffi. Hỗ trợ cấu trúc desktop cũ (WorkerW riêng) và Windows 11 24H2+ (lớp icon nằm trong Progman).
let api = null;

function load() {
  if (api !== null) return api;
  api = false;
  if (process.platform !== 'win32') return api;
  try {
    const koffi = require('koffi');
    const u = koffi.load('user32.dll');
    koffi.struct('RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' });
    const EnumProc = koffi.proto('bool __stdcall EnumWindowsProc(intptr hwnd, intptr lParam)');
    api = {
      koffi,
      EnumProc,
      FindWindowW: u.func('intptr __stdcall FindWindowW(str16 cls, str16 name)'),
      FindWindowExW: u.func('intptr __stdcall FindWindowExW(intptr parent, intptr after, str16 cls, str16 name)'),
      SendMessageTimeoutW: u.func('intptr __stdcall SendMessageTimeoutW(intptr hwnd, uint msg, uintptr w, intptr l, uint flags, uint timeout, _Out_ uintptr *res)'),
      EnumWindows: u.func('bool __stdcall EnumWindows(EnumWindowsProc *cb, intptr lParam)'),
      SetParent: u.func('intptr __stdcall SetParent(intptr child, intptr parent)'),
      // GetParent trả về chủ sở hữu (không phải cha) với cửa sổ không có kiểu WS_CHILD -> dùng GetAncestor.
      GetAncestor: u.func('intptr __stdcall GetAncestor(intptr hwnd, uint flags)'),
      GetDesktopWindow: u.func('intptr __stdcall GetDesktopWindow()'),
      SetWindowPos: u.func('bool __stdcall SetWindowPos(intptr hwnd, intptr after, int x, int y, int cx, int cy, uint flags)'),
      GetWindowRect: u.func('bool __stdcall GetWindowRect(intptr hwnd, _Out_ RECT *rect)'),
      GetWindow: u.func('intptr __stdcall GetWindow(intptr hwnd, uint cmd)'),
      IsWindowVisible: u.func('bool __stdcall IsWindowVisible(intptr hwnd)'),
    };
    // Bắt chuột phải trên widget đang gắn nền (lớp icon của Explorer nằm trên nên widget không tự nhận chuột).
    try {
      const k32 = koffi.load('kernel32.dll');
      koffi.struct('MSLLHOOK', { x: 'long', y: 'long', mouseData: 'uint', flags: 'uint', time: 'uint', extra: 'uintptr' });
      koffi.struct('POINTL2', { x: 'long', y: 'long' });
      api.MouseProc = koffi.proto('intptr __stdcall LowLevelMouseProc(int code, uintptr wParam, MSLLHOOK *info)');
      api.SetWindowsHookExW = u.func('intptr __stdcall SetWindowsHookExW(int id, LowLevelMouseProc *proc, intptr mod, uint thread)');
      api.UnhookWindowsHookEx = u.func('bool __stdcall UnhookWindowsHookEx(intptr hook)');
      api.CallNextHookEx = u.func('intptr __stdcall CallNextHookEx(intptr hook, int code, uintptr wParam, MSLLHOOK *info)');
      api.WindowFromPoint = u.func('intptr __stdcall WindowFromPoint(POINTL2 pt)');
      api.GetClassNameW = u.func('int __stdcall GetClassNameW(intptr hwnd, _Out_ uint16 *buf, int n)');
      api.GetAsyncKeyState = u.func('short __stdcall GetAsyncKeyState(int key)');
      api.GetWindowThreadProcessId = u.func('uint __stdcall GetWindowThreadProcessId(intptr hwnd, _Out_ uint *pid)');
      api.GetModuleHandleW = k32.func('intptr __stdcall GetModuleHandleW(str16 name)');
      api.GetCursorPos = u.func('bool __stdcall GetCursorPos(_Out_ POINTL2 *pt)');
      api.GetDoubleClickTime = u.func('uint __stdcall GetDoubleClickTime()');
    } catch (err) {
      console.error('Không dựng được bắt chuột', err);
    }
  } catch (err) {
    console.error('Không nạp được koffi', err);
    api = false;
  }
  return api;
}

function hwndOf(win) {
  const b = win.getNativeWindowHandle();
  return b.length >= 8 ? Number(b.readBigUInt64LE(0)) : b.readUInt32LE(0);
}

/** Cửa sổ đang nằm trong một cửa sổ cha (đã gắn vào lớp nền). */
function hasParent(a, hwnd) {
  const p = a.GetAncestor(hwnd, 1 /* GA_PARENT */);
  return !!p && p !== a.GetDesktopWindow();
}

const SWP_NOZORDER = 0x0004, SWP_NOACTIVATE = 0x0010, SWP_SHOWWINDOW = 0x0040;

/** Tìm cửa sổ cha để gắn: { parent, after } (after: lớp icon, widget nằm ngay dưới nó; 0 nếu không cần). */
function findDesktopHost(a) {
  const progman = a.FindWindowW('Progman', null);
  if (!progman) return null;
  // Windows 11 24H2+: SHELLDLL_DefView (lớp icon) là con trực tiếp của Progman. Không gửi 0x052C ở đây:
  // lệnh đó có thể đưa lớp WorkerW (hình nền) lên trên cùng, che mất icon và widget.
  const defView = a.FindWindowExW(progman, 0, 'SHELLDLL_DefView', null);
  if (defView) {
    // Vừa khởi động Windows: chưa có lớp hình nền WorkerW, lớp icon tự vẽ hình nền đè mất widget
    // (chạy cùng Windows thì widget "không hiện"). Nhờ Explorer tạo lớp đó rồi đẩy xuống dưới cùng.
    if (!a.FindWindowExW(progman, 0, 'WorkerW', null)) {
      const out = [0];
      a.SendMessageTimeoutW(progman, 0x052C, 0xD, 0x1, 0, 1000, out);
      a.SendMessageTimeoutW(progman, 0x052C, 0, 0, 0, 1000, out);
    }
    // Phòng khi lớp hình nền đã bị đẩy lên trên: trả nó về dưới cùng.
    let w = 0;
    while ((w = a.FindWindowExW(progman, w, 'WorkerW', null))) {
      a.SetWindowPos(w, 1 /* HWND_BOTTOM */, 0, 0, 0, 0, 0x0001 | 0x0002 | SWP_NOACTIVATE);
    }
    return { parent: progman, after: defView };
  }
  // Yêu cầu Explorer tạo lớp WorkerW nằm sau icon (cấu trúc cũ).
  const out = [0];
  a.SendMessageTimeoutW(progman, 0x052C, 0xD, 0x1, 0, 1000, out);
  a.SendMessageTimeoutW(progman, 0x052C, 0, 0, 0, 1000, out);
  // Cấu trúc cũ: WorkerW chứa SHELLDLL_DefView; lớp WorkerW kế tiếp là nền nằm dưới icon.
  let workerw = 0;
  const cb = a.koffi.register((hwnd) => {
    if (a.FindWindowExW(hwnd, 0, 'SHELLDLL_DefView', null)) workerw = a.FindWindowExW(0, hwnd, 'WorkerW', null);
    return true;
  }, a.koffi.pointer(a.EnumProc));
  try { a.EnumWindows(cb, 0); } finally { a.koffi.unregister(cb); }
  return workerw ? { parent: workerw, after: 0 } : null;
}

/** Gắn widget vào lớp nền tại vị trí màn hình (x, y) tính theo DIP của Electron. Trả về true nếu thành công. */
function embed(win, x, y, w, h) {
  const a = load();
  if (!a) return false;
  const host = findDesktopHost(a);
  if (!host) return false;
  const hwnd = hwndOf(win);
  const { screen } = require('electron');
  // Win32 dùng điểm ảnh thật; màn hình phóng to (125%, 150%…) phải đổi từ DIP sang pixel.
  const px = screen.dipToScreenRect(win, { x: Math.round(x), y: Math.round(y), width: w, height: h });
  // Electron khóa kích thước cửa sổ (resizable:false) và không đổi cỡ được khi đang là cửa sổ con:
  // tách ra, đổi cỡ qua Electron, rồi gắn lại; Win32 chỉ đặt vị trí và lớp.
  const [cw, ch] = win.getSize();
  if (cw !== w || ch !== h) {
    if (hasParent(a, hwnd)) a.SetParent(hwnd, 0);
    win.setResizable(true);
    try { win.setSize(w, h); } finally { win.setResizable(false); }
  }
  a.SetParent(hwnd, host.parent);
  const r = {};
  a.GetWindowRect(host.parent, r);
  // Sau khi làm cửa sổ con, tọa độ tính theo góc trên trái của cửa sổ cha.
  a.SetWindowPos(hwnd, host.after, px.x - (r.left || 0), px.y - (r.top || 0), px.width, px.height,
    SWP_NOACTIVATE | SWP_SHOWWINDOW | (host.after ? 0 : SWP_NOZORDER));
  return true;
}

/** Tách widget khỏi lớp nền, trở lại cửa sổ thường tại vị trí màn hình (x, y). */
function unembed(win, x, y) {
  const a = load();
  if (!a) return;
  const hwnd = hwndOf(win);
  if (hasParent(a, hwnd)) a.SetParent(hwnd, 0);
  win.setPosition(Math.round(x), Math.round(y));
}

function isEmbedded(win) {
  const a = load();
  return !!a && hasParent(a, hwndOf(win));
}

function className(a, hwnd) {
  const b = new Uint16Array(64);
  const n = a.GetClassNameW(hwnd, b, 64);
  return String.fromCharCode(...b.slice(0, n));
}

let hook = null;
let hoverPoll = null;

/** Điểm (pixel thật) thuộc màn hình nền: cửa sổ cấp cao nhất tại đó là Progman (24H2+) hoặc WorkerW (cấu trúc cũ). */
function pointOnDesktop(a, x, y) {
  const w = a.WindowFromPoint({ x, y });
  const root = w ? a.GetAncestor(w, 2 /* GA_ROOT */) : 0;
  const cls = root ? className(a, root) : '';
  return cls === 'Progman' || cls === 'WorkerW';
}
/** Đang mở menu: bấm chuột ở cửa sổ không thuộc app (màn hình nền, app khác) thì gọi hàm này để đóng menu. */
let outsideClick = null;
let outsideOwn = [];
/** cb: gọi khi bấm ra ngoài menu; own: các cửa sổ của app mà bấm vào cũng tính là ra ngoài (cửa sổ chính, widget). */
function onOutsideClick(cb, own = []) { outsideClick = cb; outsideOwn = own; }

/**
 * Bắt chuột phải trong vùng thẻ của widget đang gắn nền (chỉ khi điểm bấm thuộc màn hình nền, không bị cửa sổ khác che).
 * getCard(): khung thẻ theo pixel thật {left, top, right, bottom} hoặc null; onRight(x, y, shift): tọa độ pixel thật;
 * onWheel(delta): lăn chuột trên thẻ (120 = một nấc, dương = lăn lên); onHover(p | null): chuột trên thẻ (pixel thật) hoặc đã rời;
 * onDouble(x, y): bấm đúp chuột trái trên thẻ (pixel thật; không chặn, màn hình nền trống vốn không làm gì khi bấm đúp).
 */
function hookRightClick(win, getCard, onRight, onWheel, onHover, onDouble) {
  const a = load();
  if (!a || !a.SetWindowsHookExW || hook) return false;
  let swallowing = false;
  const WM_LBUTTONDOWN = 0x201, WM_RBUTTONDOWN = 0x204, WM_RBUTTONUP = 0x205, WM_MOUSEWHEEL = 0x20A;
  const dblMs = (a.GetDoubleClickTime && a.GetDoubleClickTime()) || 500;
  let lastDown = { t: 0, x: 0, y: 0 };
  const onDesktop = (x, y) => pointOnDesktop(a, x, y);
  // Rê chuột: KHÔNG bắt WM_MOUSEMOVE trong hook (mỗi lần di chuột trên toàn màn hình đều gọi vào JS; app bận
  // quá thời hạn là Windows lặng lẽ gỡ hook, chữ chạy kẹt ở dòng đầu). Đọc vị trí con trỏ định kỳ thay thế.
  let inside = false, last = '';
  clearTimeout(hoverPoll);
  // Chuột gần widget: đọc 60 ms/lần cho chữ chạy theo kịp; ở xa: 250 ms/lần cho đỡ tốn CPU / pin.
  const poll = () => {
    let near = false;
    try {
      if (win.isDestroyed()) { hoverPoll = null; return; }
      const p = {};
      if (a.GetCursorPos(p)) {
        const key = p.x + ',' + p.y;
        const c = isEmbedded(win) && win.isVisible() ? getCard() : null;
        near = !!c && p.x >= c.left - 150 && p.x < c.right + 150 && p.y >= c.top - 150 && p.y < c.bottom + 150;
        if (key !== last) { // chuột đứng yên: không cần tính lại
          last = key;
          const ok = !!c && p.x >= c.left && p.x < c.right && p.y >= c.top && p.y < c.bottom && onDesktop(p.x, p.y);
          if (ok) { inside = true; onHover({ x: p.x, y: p.y }); }
          else if (inside) { inside = false; onHover(null); }
        }
      }
    } catch (err) { console.error(err); }
    hoverPoll = setTimeout(poll, near || inside ? 60 : 250);
  };
  hoverPoll = onHover ? setTimeout(poll, 60) : null;
  const proc = a.koffi.register((code, wParam, info) => {
    try {
      // Menu của widget gắn nền không tự đóng (widget không bao giờ là cửa sổ đang hoạt động): tự đóng khi bấm ra ngoài.
      if (code >= 0 && outsideClick && (wParam === 0x201 || wParam === 0x204 || wParam === 0x207)) {
        const p = a.koffi.decode(info, 'MSLLHOOK');
        const w = a.WindowFromPoint({ x: p.x, y: p.y });
        const pid = [0];
        if (w) a.GetWindowThreadProcessId(w, pid);
        const root = w ? a.GetAncestor(w, 2 /* GA_ROOT */) : 0;
        const ownHit = outsideOwn.some((bw) => !bw.isDestroyed() && hwndOf(bw) === root);
        if (!w || pid[0] !== process.pid || ownHit) { const cb = outsideClick; outsideClick = null; setImmediate(cb); }
      }
      // Bấm đúp chuột trái trên thẻ widget gắn nền: 2 lần nhấn gần nhau (thời gian bấm đúp của Windows, lệch ≤ 4 px).
      if (code >= 0 && wParam === WM_LBUTTONDOWN && onDouble && !win.isDestroyed() && isEmbedded(win)) {
        const p = a.koffi.decode(info, 'MSLLHOOK');
        const t = Date.now();
        const c = getCard();
        const inCard = !!c && p.x >= c.left && p.x < c.right && p.y >= c.top && p.y < c.bottom;
        if (inCard && t - lastDown.t <= dblMs && Math.abs(p.x - lastDown.x) <= 4 && Math.abs(p.y - lastDown.y) <= 4 && onDesktop(p.x, p.y)) {
          lastDown = { t: 0, x: 0, y: 0 };
          setImmediate(() => onDouble(p.x, p.y));
        } else {
          lastDown = inCard ? { t, x: p.x, y: p.y } : { t: 0, x: 0, y: 0 };
        }
      }
      // Con lăn trên thẻ widget gắn nền: cuộn danh sách của widget (không cho Explorer nhận).
      if (code >= 0 && wParam === WM_MOUSEWHEEL && onWheel && !win.isDestroyed() && isEmbedded(win)) {
        const p = a.koffi.decode(info, 'MSLLHOOK');
        const c = getCard();
        const ctrl = (a.GetAsyncKeyState(0x11) & 0x8000) !== 0; // Ctrl + lăn: để Explorer đổi cỡ icon
        if (c && !ctrl && p.x >= c.left && p.x < c.right && p.y >= c.top && p.y < c.bottom && onDesktop(p.x, p.y)) {
          const delta = (p.mouseData >>> 16) << 16 >> 16; // từ cao, có dấu
          setImmediate(() => onWheel(delta));
          return 1;
        }
      }
      if (code >= 0 && (wParam === WM_RBUTTONDOWN || wParam === WM_RBUTTONUP) && !win.isDestroyed()) {
        const p = a.koffi.decode(info, 'MSLLHOOK');
        if (wParam === WM_RBUTTONDOWN) {
          const c = isEmbedded(win) ? getCard() : null;
          swallowing = !!c && p.x >= c.left && p.x < c.right && p.y >= c.top && p.y < c.bottom && onDesktop(p.x, p.y);
          if (swallowing) return 1;
        } else if (swallowing) {
          swallowing = false;
          const shift = (a.GetAsyncKeyState(0x10) & 0x8000) !== 0;
          setImmediate(() => onRight(p.x, p.y, shift));
          return 1;
        }
      }
    } catch (err) { console.error(err); }
    return a.CallNextHookEx(0, code, wParam, info);
  }, a.koffi.pointer(a.MouseProc));
  const h = a.SetWindowsHookExW(14 /* WH_MOUSE_LL */, proc, a.GetModuleHandleW(null), 0);
  if (!h) { a.koffi.unregister(proc); return false; }
  hook = { h, proc };
  return true;
}

function unhookRightClick() {
  const a = load();
  clearTimeout(hoverPoll);
  hoverPoll = null;
  if (!a || !hook) return;
  a.UnhookWindowsHookEx(hook.h);
  a.koffi.unregister(hook.proc);
  hook = null;
}

/** Khung cửa sổ theo pixel thật (Win32). */
function windowRect(win) {
  const a = load();
  if (!a) return null;
  const r = {};
  return a.GetWindowRect(hwndOf(win), r) ? r : null;
}

/**
 * Widget đang gắn nền có còn đúng chỗ không. Lúc mới đăng nhập Explorer dựng lại lớp icon / hình nền khá muộn
 * (có khi hơn 1 phút), hoặc Explorer khởi động lại: widget bị tách ra, bị hình nền đè, hoặc lớp icon tự vẽ
 * hình nền che mất. Trả về true nếu cần gắn lại. Chỉ đọc trạng thái, không gửi lệnh gì cho Explorer.
 */
function embedBroken(win) {
  const a = load();
  if (!a) return false;
  const hwnd = hwndOf(win);
  const progman = a.FindWindowW('Progman', null);
  if (!progman) return false; // Explorer chưa chạy: chờ lần kiểm tra sau
  const parent = a.GetAncestor(hwnd, 1 /* GA_PARENT */);
  if (!parent || parent === a.GetDesktopWindow()) return true; // bị tách khỏi nền
  const defView = a.FindWindowExW(progman, 0, 'SHELLDLL_DefView', null);
  if (!defView) {
    // Cấu trúc cũ: cha phải là WorkerW còn hiện, không phải cửa sổ chứa lớp icon.
    return !a.IsWindowVisible(parent) || className(a, parent) !== 'WorkerW' || !!a.FindWindowExW(parent, 0, 'SHELLDLL_DefView', null);
  }
  // Windows 11 24H2+: Progman > [lớp icon, widget, ..., hình nền WorkerW].
  if (parent !== progman) return true;
  if (!a.FindWindowExW(progman, 0, 'WorkerW', null)) return true; // chưa có lớp hình nền: icon vẽ nền đè widget
  // Lớp hình nền phải nằm dưới widget.
  for (let w = a.GetWindow(hwnd, 3 /* GW_HWNDPREV */); w; w = a.GetWindow(w, 3)) {
    if (className(a, w) === 'WorkerW') return true;
  }
  return false;
}

/** Báo Explorer vẽ lại icon (sau khi đổi icon lối tắt). SHCNE_ASSOCCHANGED, SHCNF_IDLIST. */
let shChange = null;
function notifyIconsChanged() {
  const a = load();
  if (!a) return;
  try {
    if (!shChange) shChange = a.koffi.load('shell32.dll').func('void __stdcall SHChangeNotify(int id, uint flags, intptr a, intptr b)');
    shChange(0x08000000, 0, 0, 0);
  } catch (err) {
    console.error('SHChangeNotify', err);
  }
}

module.exports = { notifyIconsChanged, embed, embedBroken, unembed, isEmbedded, hookRightClick, onOutsideClick, unhookRightClick, windowRect, available: () => !!load(), _api: load };

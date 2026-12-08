// Tiến trình chính của bản Windows: cửa sổ, khay hệ thống, lưu file dữ liệu, thông báo, chạy cùng Windows.
const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, dialog, nativeImage, shell, screen, clipboard } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const APP_ID = 'vn.ngthhung.lichviet';
const startHidden = process.argv.includes('--hidden');
let win = null;
let tray = null;
let widget = null;
let quitting = false;

// Cho nhẹ: app chỉ vẽ chữ và khối màu, không cần GPU. Tắt tăng tốc phần cứng bỏ được tiến trình GPU (~100 MB RAM).
// Đặt LICH_GPU=1 để bật lại khi cần so sánh.
if (!process.env.LICH_GPU) app.disableHardwareAcceleration();
// Không dùng kiểm tra chính tả, phím media, ... -> bớt dịch vụ chạy nền của Chromium.
app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling,MediaSessionService,SpareRendererForSitePerProcess');

// Bản dev dùng thư mục dữ liệu riêng, không đụng vào dữ liệu của app đã cài.
if (!app.isPackaged) app.setPath('userData', process.env.LICH_USER_DATA || app.getPath('userData') + ' Dev');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showWindow());
}

// Bản dev (chạy bằng electron.exe) dùng mã riêng, để Windows không gán nhầm icon Electron cho app đã cài trên taskbar.
app.setAppUserModelId(app.isPackaged ? APP_ID : APP_ID + '.dev');

const dataFile = () => path.join(app.getPath('userData'), 'data.json');
const iconPath = (name) => path.join(__dirname, '..', 'build', name);

// Icon app là tờ lịch ghi số năm: mỗi năm tự đổi sang icon của năm đó (vẽ sẵn 2026–2045 bằng scripts/make_icons.py).
// Bản cài để icon ngoài asar (resources/years) vì lối tắt .lnk cần đường dẫn file thật.
const ICON_YEARS = [2026, 2045];
const iconYear = () => Math.min(ICON_YEARS[1], Math.max(ICON_YEARS[0], new Date().getFullYear()));
function yearIcon(kind) {
  const y = iconYear();
  const dir = app.isPackaged ? path.join(process.resourcesPath, 'years') : path.join(__dirname, '..', 'build', 'years');
  const f = path.join(dir, kind === 'ico' ? `icon-${y}.ico` : kind === 'png' ? `icon-${y}.png` : `tray-${y}.png`);
  return fs.existsSync(f) ? f : iconPath(kind === 'ico' ? 'icon.ico' : kind === 'png' ? 'icon.png' : 'tray.png');
}

/** Đổi icon của các lối tắt trỏ tới app (màn hình nền, menu Start, ghim taskbar) sang icon năm hiện tại. */
function updateShortcutIcons() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  const ico = yearIcon('ico');
  const exe = process.execPath.toLowerCase();
  const appData = app.getPath('appData');
  const dirs = [
    app.getPath('desktop'),
    path.join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    path.join(appData, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar'),
    path.join(appData, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'StartMenu'),
  ];
  let changed = false;
  for (const dir of dirs) {
    let names = [];
    try { names = fs.readdirSync(dir).filter((n) => n.toLowerCase().endsWith('.lnk')); } catch { continue; }
    for (const n of names) {
      const lnk = path.join(dir, n);
      try {
        const info = shell.readShortcutLink(lnk);
        if (String(info.target || '').toLowerCase() !== exe) continue;
        if (String(info.icon || '').toLowerCase() === ico.toLowerCase()) continue;
        if (shell.writeShortcutLink(lnk, 'update', { icon: ico, iconIndex: 0 })) changed = true;
      } catch { /* lối tắt hỏng: bỏ qua */ }
    }
  }
  if (changed) embedder.notifyIconsChanged?.();
}

let appliedIconYear = 0;
/** Gắn icon năm hiện tại cho cửa sổ, nút taskbar, khay hệ thống và lối tắt. Gọi lúc mở app và định kỳ (qua năm mới). */
function applyYearIcon() {
  const y = iconYear();
  if (y === appliedIconYear) return;
  appliedIconYear = y;
  const ico = yearIcon('ico');
  if (win && !win.isDestroyed()) {
    win.setIcon(ico);
    if (process.platform === 'win32' && app.isPackaged) win.setAppDetails({ appId: APP_ID, appIconPath: ico, appIconIndex: 0 });
  }
  if (tray) tray.setImage(nativeImage.createFromPath(yearIcon('tray')));
  updateShortcutIcons();
}

function showWindow() {
  if (!win) return createWindow(true);
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

// ---------- Kích thước, vị trí cửa sổ ----------
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Kích thước mặc định theo màn hình: ~75% rộng, ~85% cao, trong khoảng 900–1280 x 620–900, nằm giữa. */
function defaultBounds() {
  const wa = screen.getPrimaryDisplay().workArea;
  const width = Math.min(wa.width, clamp(Math.round(wa.width * 0.75), 900, 1280));
  const height = Math.min(wa.height, clamp(Math.round(wa.height * 0.85), 620, 900));
  return { width, height, x: wa.x + Math.round((wa.width - width) / 2), y: wa.y + Math.round((wa.height - height) / 2) };
}

/** Dùng lại kích thước/vị trí lần trước nếu vẫn nằm trong một màn hình đang cắm. */
function loadBounds() {
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    const ok = screen.getAllDisplays().some(({ workArea: w }) =>
      s.x >= w.x - 20 && s.y >= w.y - 20 && s.x + s.width <= w.x + w.width + 20 && s.y + s.height <= w.y + w.height + 20);
    if (ok && s.width >= 380 && s.height >= 500) return s;
  } catch { /* chưa có hoặc hỏng: dùng mặc định */ }
  return { ...defaultBounds(), maximized: false };
}

let saveBoundsTimer;
function saveBounds() {
  clearTimeout(saveBoundsTimer);
  saveBoundsTimer = setTimeout(() => {
    if (!win || win.isDestroyed() || win.isMinimized()) return;
    const b = win.getNormalBounds();
    try { fs.writeFileSync(stateFile(), JSON.stringify({ ...b, maximized: win.isMaximized() })); } catch { /* bỏ qua */ }
  }, 400);
}

function createWindow(show) {
  const b = loadBounds();
  win = new BrowserWindow({
    x: b.x,
    y: b.y,
    width: b.width,
    height: b.height,
    minWidth: 380,
    minHeight: 560,
    show: false,
    title: 'Lịch Việt by ngthhung',
    icon: yearIcon(process.platform === 'win32' ? 'ico' : 'png'),
    autoHideMenuBar: true,
    backgroundColor: '#f4f7fc',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      // Giữ đồng hồ nhắc chạy đúng giờ khi cửa sổ ẩn dưới khay.
      backgroundThrottling: false,
      spellcheck: false,
    },
  });
  win.setMenuBarVisibility(false);
  if (b.maximized) win.maximize();
  // Gắn icon và mã app cho nút trên taskbar (tránh Windows dùng icon Electron đã lưu đệm).
  if (process.platform === 'win32' && app.isPackaged) {
    win.setAppDetails({
      appId: APP_ID,
      appIconPath: yearIcon('ico'),
      appIconIndex: 0,
      relaunchCommand: `"${process.execPath}"`,
      relaunchDisplayName: 'Lịch Việt',
    });
  }
  ['resize', 'move', 'maximize', 'unmaximize'].forEach((ev) => win.on(ev, saveBounds));
  // Mỗi lần cửa sổ hiện lại (từ khay, mở lại app): về trang chủ, ngày hôm nay.
  win.on('show', () => win.webContents.send('app:shown'));
  if (process.env.VITE_DEV_URL) win.loadURL(process.env.VITE_DEV_URL);
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  win.once('ready-to-show', () => { if (show) win.show(); });
  // Kiểm tra tự động (CI / dev): chụp màn hình cửa sổ rồi thoát.
  if (process.env.LICH_SELFTEST) {
    win.webContents.once('did-finish-load', () => setTimeout(async () => {
      if (process.env.LICH_SELFTEST_JS) {
        await win.webContents.executeJavaScript(process.env.LICH_SELFTEST_JS).catch((e) => console.error(e));
        await new Promise((r) => setTimeout(r, 1200));
      }
      const img = await win.webContents.capturePage();
      fs.writeFileSync(process.env.LICH_SELFTEST, img.toPNG());
      quitting = true;
      app.quit();
    }, 1500));
  }
  win.on('close', (e) => {
    if (!quitting) {
      e.preventDefault();
      win.hide();
    }
  });
  // Link ngoài mở bằng trình duyệt.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?|mailto|tel):/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (/^(https?|mailto|tel):/.test(url) && !url.startsWith(process.env.VITE_DEV_URL || '\0')) {
      e.preventDefault();
      shell.openExternal(url);
    }
  });
}

// ---------- Widget màn hình nền ----------
// Chế độ 'desktop': gắn vào lớp nền, nằm dưới icon, không bị ẩn khi Show desktop (không bấm/kéo được -> dùng "Đổi vị trí").
// Chế độ 'float': cửa sổ nổi bình thường, kéo được, có thể luôn nằm trên.
const embedder = require('./desktop-embed.cjs');
const widgetFile = () => path.join(app.getPath('userData'), 'widget.json');
const WIDGET_W = 320;
let widgetWidth = WIDGET_W;
let widgetMoving = false;
let widgetHeight = 300;
let widgetClosingOnPurpose = false;
/** Khoảng từ mép cửa sổ widget tới thẻ (lề trong suốt), do widget báo. */
let widgetInset = { l: 0, t: 0, r: 0, b: 0 };

function widgetPrefs() {
  let p = {};
  try { p = JSON.parse(fs.readFileSync(widgetFile(), 'utf8')) || {}; } catch { /* mặc định */ }
  return { enabled: !!p.enabled, mode: p.mode === 'float' ? 'float' : 'desktop', onTop: !!p.onTop, x: p.x, y: p.y, w: cardSize(p.w, 'w'), h: cardSize(p.h, 'h') };
}

/** Kích thước khung widget người dùng kéo (DIP); null = tự vừa nội dung. */
const CARD_LIMIT = { w: [180, 1000], h: [90, 1200] };
function cardSize(v, k) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  return Math.round(Math.min(CARD_LIMIT[k][1], Math.max(CARD_LIMIT[k][0], v)));
}

/** Phần gửi cho giao diện (Cài đặt, widget). */
function publicPrefs(p = widgetPrefs()) {
  return { enabled: p.enabled, mode: p.mode, onTop: p.onTop, moving: widgetMoving, embedSupported: embedder.available(), w: p.w, h: p.h };
}

function saveWidgetPrefs(p) {
  const { enabled, mode, onTop, x, y, w, h } = p;
  try { fs.writeFileSync(widgetFile(), JSON.stringify({ enabled, mode, onTop, x, y, w, h })); } catch { /* bỏ qua */ }
}

/** Vị trí lần trước nếu vẫn nằm trong một màn hình; mặc định góc trên bên phải màn hình chính. */
function widgetPosition(p) {
  const onScreen = typeof p.x === 'number' && screen.getAllDisplays().some(({ workArea: w }) =>
    p.x >= w.x - 40 && p.y >= w.y - 40 && p.x + widgetWidth <= w.x + w.width + 40 && p.y + 60 <= w.y + w.height);
  if (onScreen) return { x: p.x, y: p.y };
  const wa = screen.getPrimaryDisplay().workArea;
  return { x: wa.x + wa.width - widgetWidth - 24, y: wa.y + 24 };
}

/** Đặt widget đúng chế độ: gắn nền, hoặc cửa sổ nổi (khi chọn nổi hoặc đang đổi vị trí). */
function placeWidget() {
  if (!widget || widget.isDestroyed()) return;
  const p = widgetPrefs();
  const pos = widgetPosition(p);
  const wantEmbed = p.mode === 'desktop' && !widgetMoving;
  if (wantEmbed) {
    widget.setAlwaysOnTop(false);
    widget.setFocusable(false);
    if (!embedder.embed(widget, pos.x, pos.y, widgetWidth, widgetHeight)) {
      // Không gắn được (Windows lạ, thiếu thư viện): dùng cửa sổ nổi.
      widget.setFocusable(true);
      widget.setPosition(pos.x, pos.y);
    }
  } else {
    embedder.unembed(widget, pos.x, pos.y);
    sizeWidget(() => widget.setSize(widgetWidth, widgetHeight));
    widget.setFocusable(true);
    widget.setAlwaysOnTop(widgetMoving || p.onTop);
    if (widgetMoving) widget.focus();
  }
  widget.webContents.send('widget:prefs');
}

function createWidget() {
  if (widget && !widget.isDestroyed()) return;
  const p = widgetPrefs();
  const pos = widgetPosition(p);
  widget = new BrowserWindow({
    x: pos.x, y: pos.y, width: widgetWidth, height: widgetHeight, minWidth: 120, minHeight: 60,
    frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
    skipTaskbar: true, show: false, hasShadow: false, focusable: p.mode === 'float',
    title: 'Lịch Việt - Widget',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, backgroundThrottling: false, spellcheck: false },
  });
  if (process.env.VITE_DEV_URL) widget.loadURL(process.env.VITE_DEV_URL.replace(/\/?$/, '/') + 'widget.html');
  else widget.loadFile(path.join(__dirname, '..', 'dist', 'widget.html'));
  widget.once('ready-to-show', () => { widget.showInactive(); placeWidget(); });
  // Kiểm tra tự động (dev): chụp widget ra file.
  if (process.env.LICH_WIDGET_SHOT) {
    widget.webContents.once('did-finish-load', () => setTimeout(async () => {
      const img = await widget.webContents.capturePage();
      fs.writeFileSync(process.env.LICH_WIDGET_SHOT, img.toPNG());
    }, 2000));
  }
  widget.on('moved', () => {
    if (embedder.isEmbedded(widget)) return;
    const { x, y } = widget.getBounds(); // thả ở đâu nằm đúng đó (không tự hít vào mép màn hình)
    saveWidgetPrefs({ ...widgetPrefs(), x, y });
  });
  hookWidgetRightClick(widget);
  widget.on('closed', () => {
    embedder.unhookRightClick();
    widget = null;
    // Explorer khởi động lại thì lớp nền bị hủy kéo theo widget: tạo lại sau ít giây.
    if (!widgetClosingOnPurpose && !quitting && widgetPrefs().enabled) setTimeout(() => { if (!widget && widgetPrefs().enabled) createWidget(); }, 4000);
    widgetClosingOnPurpose = false;
  });
  widget.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  widget.webContents.on('will-navigate', (e) => e.preventDefault());
}

/** Widget gắn nền nằm dưới lớp icon nên không tự nhận chuột: bắt chuột phải trên vùng thẻ rồi báo widget mở menu. */
function hookWidgetRightClick(w) {
  const dip = (x, y) => screen.screenToDipPoint({ x, y });
  // Vị trí chuột theo tỉ lệ khung cửa sổ (0..1); widget nhân với kích thước trang. Không đổi qua DIP vì
  // cửa sổ gắn nền có thể có tỉ lệ màn hình khác Electron tính (màn 125%: rê dòng 2 lại trúng dòng 4).
  const rel = (p, r) => ({ fx: (p.x - r.left) / Math.max(1, r.right - r.left), fy: (p.y - r.top) / Math.max(1, r.bottom - r.top) });
  const ok = embedder.hookRightClick(w, () => {
    const r = embedder.windowRect(w);
    if (!r) return null;
    const sf = screen.getDisplayNearestPoint(dip(r.left, r.top)).scaleFactor || 1;
    const i = widgetInset;
    return { left: r.left + i.l * sf, top: r.top + i.t * sf, right: r.right - i.r * sf, bottom: r.bottom - i.b * sf };
  }, (x, y, shift) => {
    const r = embedder.windowRect(w);
    if (!r || w.isDestroyed()) return;
    w.webContents.send('widget:context', { ...rel({ x, y }, r), shift });
  }, (delta) => { if (!w.isDestroyed()) w.webContents.send('widget:wheel', { delta }); }, (pt) => {
    if (w.isDestroyed()) return;
    const r = pt && embedder.windowRect(w);
    if (!r) return w.webContents.send('widget:hover', null);
    debugLog('main ' + JSON.stringify({ pt, r, rel: rel(pt, r), b: w.getBounds(), inset: widgetInset }));
    w.webContents.send('widget:hover', rel(pt, r));
  }, (x, y) => {
    const r = embedder.windowRect(w);
    if (r && !w.isDestroyed()) w.webContents.send('widget:dblclick', rel({ x, y }, r));
  });
  if (!app.isPackaged) console.log('widget right-click hook:', ok);
}

function setWidget(change) {
  if (typeof change.moving === 'boolean') widgetMoving = change.moving;
  const p = { ...widgetPrefs(), ...change };
  delete p.moving;
  if (!p.enabled) widgetMoving = false;
  saveWidgetPrefs(p);
  if (p.enabled) {
    if (!widget || widget.isDestroyed()) createWidget();
    else placeWidget();
  } else if (widget && !widget.isDestroyed()) {
    widgetClosingOnPurpose = true;
    widget.close();
  }
  updateTrayMenu();
  notifyWidgetPrefs();
  return publicPrefs();
}

ipcMain.handle('widget:get', () => publicPrefs());
/** Tắt "tự vừa nội dung": giữ đúng khung thẻ đang hiện làm khung cố định. */
function currentCard() {
  if (!widget || widget.isDestroyed()) return { w: 360, h: 420 };
  // Theo cỡ widget tự báo (cửa sổ gắn nền có thể rộng hơn thẻ), trừ lề trong suốt quanh thẻ.
  const i = widgetInset;
  return { w: cardSize(widgetWidth - i.l - i.r, 'w'), h: cardSize(widgetHeight - i.t - i.b, 'h') };
}

ipcMain.handle('widget:set', (_e, c) => setWidget({
  ...(c?.fit === true ? { w: null, h: null } : c?.fit === false ? currentCard() : {}),
  ...(typeof c?.enabled === 'boolean' ? { enabled: c.enabled } : {}),
  ...(c?.mode === 'desktop' || c?.mode === 'float' ? { mode: c.mode } : {}),
  ...(typeof c?.onTop === 'boolean' ? { onTop: c.onTop } : {}),
  ...(typeof c?.moving === 'boolean' ? { moving: c.moving } : {}),
  ...(c && 'w' in c ? { w: cardSize(c.w, 'w') } : {}),
  ...(c && 'h' in c ? { h: cardSize(c.h, 'h') } : {}),
  ...(c && typeof c.x === 'number' && typeof c.y === 'number' && Number.isFinite(c.x + c.y) ? { x: Math.round(c.x), y: Math.round(c.y) } : {}),
}));
/**
 * Đổi khung widget bằng code. Cửa sổ để resizable:false (để viền kéo giãn của Windows không giành chuột
 * với tay nắm tự vẽ), nhưng Electron khóa cỡ cửa sổ không resizable -> mở khóa trong lúc đổi.
 */
function sizeWidget(fn) {
  widget.setResizable(true);
  try { fn(); } finally { widget.setResizable(false); }
}
// Đang kéo cạnh / góc: widget gửi khung cửa sổ mới (chỉ khi là cửa sổ thường, không gắn nền).
ipcMain.on('widget:bounds', (e, b) => {
  if (!widget || widget.isDestroyed() || e.sender !== widget.webContents || embedder.isEmbedded(widget)) return;
  const n = (v) => Math.round(Number(v));
  const r = { x: n(b?.x), y: n(b?.y), width: n(b?.width), height: n(b?.height) };
  if (![r.x, r.y, r.width, r.height].every(Number.isFinite) || r.width < 120 || r.height < 60 || r.width > 1400 || r.height > 1600) return;
  widgetWidth = r.width;
  widgetHeight = r.height;
  sizeWidget(() => widget.setBounds(r));
});

ipcMain.on('widget:resize', (e, height, width, inset) => {
  if (!widget || widget.isDestroyed() || e.sender !== widget.webContents) return;
  if (inset && typeof inset === 'object') {
    const v = (n) => Math.max(0, Math.min(60, Math.round(Number(n) || 0)));
    widgetInset = { l: v(inset.l), t: v(inset.t), r: v(inset.r), b: v(inset.b) };
  }
  const hgt = Math.max(60, Math.min(1600, Math.round(Number(height) || 0)));
  const wid = Math.max(120, Math.min(1400, Math.round(Number(width) || WIDGET_W)));
  if (hgt === widgetHeight && wid === widgetWidth) return;
  widgetHeight = hgt;
  widgetWidth = wid;
  if (embedder.isEmbedded(widget)) placeWidget(); // gắn lại với kích thước mới
  else sizeWidget(() => widget.setSize(wid, hgt));
});
ipcMain.on('widget:open-app', () => showWindow());
// Bấm đúp cột thời tiết: mở trang thời tiết của nơi đang hiện trong trình duyệt mặc định (URL dựng tại đây, không nhận từ widget).
ipcMain.on('widget:open-weather', (e) => {
  if (!widget || widget.isDestroyed() || e.sender !== widget.webContents) return;
  const w = weather.current();
  const where = w ? [w.place, w.region].filter(Boolean).join(' ') : '';
  shell.openExternal('https://www.google.com/search?q=' + encodeURIComponent(('thời tiết ' + where).trim()));
});

// ---------- Menu chuột phải của widget ----------
/** Icon mục menu: ảnh PNG do widget vẽ ở các tỉ lệ màn hình 1; 1.25; 1.5; 2. */
const MENU_ICON_SCALES = [1, 1.25, 1.5, 2];
function menuIcon(list) {
  if (!Array.isArray(list)) return undefined;
  const img = nativeImage.createEmpty();
  list.slice(0, MENU_ICON_SCALES.length).forEach((url, i) => {
    if (typeof url === 'string' && url.startsWith('data:image/png;base64,') && url.length < 40000) {
      img.addRepresentation({ scaleFactor: MENU_ICON_SCALES[i], dataURL: url });
    }
  });
  return img.isEmpty() ? undefined : img;
}

/** Dựng menu gốc từ mô tả của widget (giới hạn độ sâu / số mục, chỉ nhận các kiểu đã biết). */
function menuFromSpec(spec, pick, depth = 0) {
  if (!Array.isArray(spec) || depth > 2) return [];
  return spec.slice(0, 60).map((it) => {
    if (!it || typeof it !== 'object') return null;
    if (it.type === 'separator') return { type: 'separator' };
    const label = String(it.label ?? '').slice(0, 120);
    const icon = menuIcon(it.icons);
    if (Array.isArray(it.submenu)) return { label, icon, enabled: it.enabled !== false, submenu: menuFromSpec(it.submenu, pick, depth + 1) };
    const type = it.type === 'checkbox' || it.type === 'radio' ? it.type : 'normal';
    const id = String(it.id ?? '');
    return { label, icon, type, checked: !!it.checked, enabled: it.enabled !== false, click: () => pick(id) };
  }).filter(Boolean);
}

/** Menu chuột phải đang mở (để đóng khi bấm ra ngoài hoặc khi mở menu mới). */
let openMenu = null;

ipcMain.handle('widget:menu', (e, spec) => new Promise((resolve) => {
  if (!widget || widget.isDestroyed() || e.sender !== widget.webContents) return resolve(null);
  let done = false;
  const pick = (id) => { if (!done) { done = true; resolve(id); } };
  // Kiểm tra tự động (chỉ bản dev): ghi menu ra file và chọn mục có nhãn chứa chữ trong file chọn, không hiện menu.
  const testFile = !app.isPackaged && process.env.LICH_TEST_MENU;
  if (testFile) {
    fs.writeFileSync(testFile + '.spec.json', JSON.stringify(spec, null, 1));
    const raw = fs.existsSync(testFile) ? fs.readFileSync(testFile, 'utf8').trim() : '';
    if (raw.startsWith('!show')) {
      // Hiện menu thật (hoặc menu con: "!show>Tên") ở góc widget vài giây rồi tự đóng (để chụp màn hình kiểm tra).
      let part = spec;
      for (const name of raw.split('>').slice(1)) part = (part.find((x) => x && x.label && x.label.includes(name)) || {}).submenu || part;
      const m = Menu.buildFromTemplate(menuFromSpec(part, () => {}));
      m.popup({ window: widget, x: 40, y: 150 });
      setTimeout(() => m.closePopup(widget), 4000);
      return resolve(null);
    }
    const want = raw ? raw.split('>') : [];
    let list = spec;
    for (const part of want) {
      const it = (list || []).find((x) => x && x.label && x.label.includes(part));
      if (!it) return resolve(null);
      if (it.submenu) list = it.submenu; else return resolve(it.id ?? null);
    }
    return resolve(null);
  }
  const menu = Menu.buildFromTemplate(menuFromSpec(spec, pick));
  // Mục được bấm báo sau khi menu đóng: chờ một chút rồi mới coi là bỏ qua.
  // Menu đang mở trước đó (bấm chuột phải lần nữa): đóng lại trước khi mở menu mới.
  if (openMenu) { try { openMenu.closePopup(widget); } catch { /* đã đóng */ } }
  openMenu = menu;
  embedder.onOutsideClick(() => { if (openMenu === menu && !widget.isDestroyed()) menu.closePopup(widget); }, [win, widget].filter(Boolean));
  menu.popup({ window: widget, callback: () => {
    if (openMenu === menu) { openMenu = null; embedder.onOutsideClick(null); }
    setTimeout(() => pick(null), 300);
  } });
}));

/** Việc widget nhờ cửa sổ chính làm (dữ liệu, đồng bộ nằm ở cửa sổ chính). Mở hộp thoại thì hiện cửa sổ trước. */
const WIDGET_ACTIONS_SHOW = ['editNote', 'editEvent', 'newNote', 'newReminder', 'newEvent', 'openNotes', 'openEvents', 'openDay', 'openWidgetSettings'];
ipcMain.on('widget:action', (e, a) => {
  if (!widget || widget.isDestroyed() || e.sender !== widget.webContents || !a || typeof a.type !== 'string') return;
  if (!win || win.isDestroyed()) createWindow(false);
  const send = () => { if (win && !win.isDestroyed()) win.webContents.send('widget:action', a); };
  if (WIDGET_ACTIONS_SHOW.includes(a.type)) {
    const wasVisible = win.isVisible();
    showWindow();
    // Cửa sổ vừa hiện thì app về trang chủ (đóng hộp thoại): gửi việc sau đó.
    setTimeout(send, wasVisible ? 0 : 250);
  } else send();
});

ipcMain.on('clipboard:write', (_e, text) => { if (typeof text === 'string') clipboard.writeText(text.slice(0, 2000)); });
// Nhật ký chẩn đoán widget: chỉ ghi khi có file cờ %TEMP%\lichviet-debug-hover (kiểm tra tối đa mỗi giây).
const debugFlag = path.join(app.getPath('temp'), 'lichviet-debug-hover');
const debugFile = path.join(app.getPath('temp'), 'lichviet-hover.log');
let debugOn = false, debugChecked = 0;
function debugLog(s) {
  if (Date.now() - debugChecked > 1000) { debugChecked = Date.now(); debugOn = fs.existsSync(debugFlag); }
  if (!debugOn) return;
  try { if (fs.existsSync(debugFile) && fs.statSync(debugFile).size > 2e6) fs.unlinkSync(debugFile); fs.appendFileSync(debugFile, new Date().toISOString() + ' ' + String(s).slice(0, 2000) + '\n'); } catch { /* bỏ qua */ }
}
ipcMain.on('debug:log', (_e, s) => debugLog(s));

function createTray() {
  const img = nativeImage.createFromPath(yearIcon('tray'));
  tray = new Tray(img);
  tray.setToolTip('Lịch Việt by ngthhung');
  updateTrayMenu();
  tray.on('click', () => showWindow());
}

function updateTrayMenu() {
  if (!tray) return;
  const p = widgetPrefs();
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Mở Lịch Việt', click: () => showWindow() },
    { label: 'Hiện widget trên màn hình nền', type: 'checkbox', checked: p.enabled, click: (m) => setWidget({ enabled: m.checked }) },
    { label: widgetMoving ? 'Xong đổi vị trí widget' : 'Đổi vị trí widget', enabled: p.enabled, click: () => setWidget({ moving: !widgetMoving }) },
    { type: 'separator' },
    { label: 'Thoát', click: () => { quitting = true; app.quit(); } },
  ]));
}

/** Báo cửa sổ chính (trang Cài đặt) và widget khi tùy chọn widget đổi. */
function notifyWidgetPrefs() {
  if (win && !win.isDestroyed()) win.webContents.send('widget:prefs');
  if (widget && !widget.isDestroyed()) widget.webContents.send('widget:prefs');
}

// ---------- IPC ----------

ipcMain.handle('data:load', () => {
  try {
    return fs.readFileSync(dataFile(), 'utf8');
  } catch {
    return null;
  }
});

ipcMain.handle('data:save', (_e, json) => {
  if (typeof json !== 'string') return;
  const file = dataFile();
  const tmp = file + '.tmp';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(tmp, json, 'utf8');
  // Giữ một bản dự phòng trước khi ghi đè.
  if (fs.existsSync(file)) fs.copyFileSync(file, file + '.bak');
  fs.renameSync(tmp, file);
  // Widget vẽ lại theo dữ liệu mới.
  if (widget && !widget.isDestroyed()) widget.webContents.send('data:changed');
  // Vừa bật lại mục thời tiết: lấy ngay nếu chưa có dữ liệu mới.
  const w = weather.current();
  if ((!w || Date.now() - w.at > 30 * 60_000) && weatherWanted()) weather.refresh();
});

ipcMain.on('notify', (_e, { title, body }) => {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title: String(title), body: String(body), icon: yearIcon('png') });
  n.on('click', () => showWindow());
  n.show();
});

ipcMain.handle('autostart:get', () => app.getLoginItemSettings().openAtLogin);
ipcMain.handle('autostart:set', (_e, on) => setAutoStart(!!on));

function setAutoStart(on) {
  if (!app.isPackaged) return;
  app.setLoginItemSettings({ openAtLogin: on, args: ['--hidden'] });
}

ipcMain.handle('file:save', async (_e, { name, content }) => {
  const r = await dialog.showSaveDialog(win, {
    title: 'Lưu sao lưu',
    defaultPath: path.join(app.getPath('documents'), String(name)),
    filters: [{ name: 'Sao lưu (JSON)', extensions: ['json'] }],
  });
  if (r.canceled || !r.filePath) return false;
  fs.writeFileSync(r.filePath, String(content), 'utf8');
  return true;
});

ipcMain.handle('file:open', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Chọn file sao lưu',
    filters: [{ name: 'Sao lưu (JSON)', extensions: ['json'] }],
    properties: ['openFile'],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  return fs.readFileSync(r.filePaths[0], 'utf8');
});

ipcMain.handle('app:version', () => app.getVersion());

// ---------- Cập nhật ----------
const updater = require('./updater.cjs');
const weather = require('./weather.cjs');

/** Thời tiết bật khi widget đang hiện và người dùng chưa ẩn mục "Thời tiết" (khi tắt thì không gọi dịch vụ ngoài). */
function weatherWanted() {
  if (!widgetPrefs().enabled) return false;
  try {
    const s = JSON.parse(fs.readFileSync(dataFile(), 'utf8')).settings || {};
    // Bố trí đang dùng: bộ trên tài khoản khi bật đồng bộ, không thì bộ riêng của máy (xem src/widget-look.ts).
    const lay = s.widgetSync ? s.widgetLayout : (s.widgetOwn ? s.widgetOwn.layout : s.widgetLayout);
    const hide = (lay && lay.hide) || [];
    return !hide.includes('weather') && !hide.includes('head');
  } catch {
    return true;
  }
}
ipcMain.handle('weather:get', () => (weatherWanted() ? weather.current() : null));
if (app.isPackaged) setTimeout(() => updater.cleanupOldInstallers(), 60000);
ipcMain.handle('update:latest', () => updater.latestRelease());
ipcMain.handle('update:install', async (e, url) => {
  quitting = true;
  try {
    await updater.downloadAndInstall(url, (p) => { if (!e.sender.isDestroyed()) e.sender.send('update:progress', p); });
  } catch (err) {
    quitting = false;
    throw err;
  }
});

// ---------- Khởi động ----------

app.whenReady().then(() => {
  createTray();
  createWindow(!startHidden);
  appliedIconYear = iconYear();
  // Lối tắt: cập nhật sau khi app đã lên (đọc/ghi vài file .lnk), rồi mỗi giờ kiểm tra đã sang năm mới chưa.
  setTimeout(updateShortcutIcons, 5000);
  setInterval(applyYearIcon, 3600 * 1000);
  if (widgetPrefs().enabled) createWidget();
  weather.start(app.getPath('userData'), (w) => {
    if (widget && !widget.isDestroyed()) widget.webContents.send('weather:changed', w);
  }, weatherWanted);
  // Chạy cùng Windows: Explorer có thể chưa dựng xong màn hình nền, gắn lại widget vài lần sau đó.
  // Canh widget gắn nền: Explorer dựng lại lớp icon / hình nền muộn lúc mới đăng nhập (hoặc khi Explorer
  // khởi động lại) làm widget bị che hay bị tách ra. Kiểm tra dày lúc đầu, sau đó thưa (chỉ đọc vài thuộc tính cửa sổ).
  const guardWidget = () => {
    if (!widget || widget.isDestroyed() || widgetMoving || widgetPrefs().mode !== 'desktop') return;
    if (embedder.embedBroken(widget)) placeWidget();
  };
  const started = Date.now();
  const guardTick = () => {
    guardWidget();
    setTimeout(guardTick, Date.now() - started < 3 * 60000 ? 3000 : 20000);
  };
  setTimeout(guardTick, 3000);
  // Lần chạy đầu sau khi cài: bật chạy cùng Windows theo cài đặt mặc định.
  const flag = path.join(app.getPath('userData'), '.autostart-init');
  if (app.isPackaged && !fs.existsSync(flag)) {
    setAutoStart(true);
    fs.writeFileSync(flag, '1');
  }
});

app.on('before-quit', () => { quitting = true; });
app.on('will-quit', () => embedder.unhookRightClick());
app.on('window-all-closed', () => { /* chạy tiếp dưới khay */ });

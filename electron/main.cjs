// Tiến trình chính của bản Windows: cửa sổ, khay hệ thống, lưu file dữ liệu, thông báo, chạy cùng Windows.
const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, dialog, nativeImage, shell, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const APP_ID = 'vn.ngthhung.lichviet';
const startHidden = process.argv.includes('--hidden');
let win = null;
let tray = null;
let quitting = false;

// Bản dev dùng thư mục dữ liệu riêng, không đụng vào dữ liệu của app đã cài.
if (!app.isPackaged) app.setPath('userData', app.getPath('userData') + ' Dev');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showWindow());
}

// Bản dev (chạy bằng electron.exe) dùng mã riêng, để Windows không gán nhầm icon Electron cho app đã cài trên taskbar.
app.setAppUserModelId(app.isPackaged ? APP_ID : APP_ID + '.dev');

const dataFile = () => path.join(app.getPath('userData'), 'data.json');
const iconPath = (name) => path.join(__dirname, '..', 'build', name);

function showWindow() {
  if (!win) return createWindow(true);
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function createWindow(show) {
  // Cửa sổ vừa màn hình (tối đa 1180x820) và nằm giữa màn hình.
  const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: Math.min(1180, Math.round(sw * 0.9)),
    height: Math.min(820, Math.round(sh * 0.9)),
    center: true,
    minWidth: 380,
    minHeight: 560,
    show: false,
    title: 'Lịch Việt by ngthhung',
    icon: iconPath('icon.png'),
    autoHideMenuBar: true,
    backgroundColor: '#f4f7fc',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      // Giữ đồng hồ nhắc chạy đúng giờ khi cửa sổ ẩn dưới khay.
      backgroundThrottling: false,
    },
  });
  win.setMenuBarVisibility(false);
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

function createTray() {
  const img = nativeImage.createFromPath(iconPath('tray.png'));
  tray = new Tray(img);
  tray.setToolTip('Lịch Việt by ngthhung');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Mở Lịch Việt', click: () => showWindow() },
    { type: 'separator' },
    { label: 'Thoát', click: () => { quitting = true; app.quit(); } },
  ]));
  tray.on('click', () => showWindow());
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
});

ipcMain.on('notify', (_e, { title, body }) => {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title: String(title), body: String(body), icon: iconPath('icon.png') });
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
  // Lần chạy đầu sau khi cài: bật chạy cùng Windows theo cài đặt mặc định.
  const flag = path.join(app.getPath('userData'), '.autostart-init');
  if (app.isPackaged && !fs.existsSync(flag)) {
    setAutoStart(true);
    fs.writeFileSync(flag, '1');
  }
});

app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => { /* chạy tiếp dưới khay */ });

// Thời tiết cho widget bản Windows: lấy vị trí hiện tại rồi hỏi Open-Meteo.
// Vị trí: dịch vụ vị trí của Windows (nếu được bật) -> đoán theo địa chỉ IP (ipwho.is).
// Lưu đệm ở userData/weather.json; cập nhật 30 phút một lần.
const { net } = require('electron');
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const REFRESH_MS = 30 * 60_000;
const LOCATE_MS = 30 * 60_000; // định vị lại mỗi lượt cập nhật (laptop mang đi chỗ khác)
const KEEP_DEVICE_MS = 12 * 3600_000; // Windows lỡ không trả vị trí: dùng tạm vị trí của máy lấy được trong 12 giờ qua
const IP_RETRY_MS = 3 * 60_000; // đang phải đoán theo IP: vài phút sau hỏi lại Windows

let cacheFile = '';
let state = { weather: null, loc: null };
let timer = null;
let retryTimer = null;
let onChange = () => {};
let wanted = () => true;

function load() {
  try { state = { ...state, ...JSON.parse(fs.readFileSync(cacheFile, 'utf8')) }; } catch { /* chưa có */ }
}
function save() {
  try { fs.writeFileSync(cacheFile, JSON.stringify(state)); } catch { /* bỏ qua */ }
}

async function getJson(url, ms = 10_000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    // net.fetch dùng bộ mạng của Chromium (theo proxy hệ thống); fetch của Node hay treo khi IPv6 lỗi.
    const r = await net.fetch(url, { signal: ac.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

/** Dịch vụ vị trí của Windows (System.Device.Location). Trả về null nếu tắt hoặc quá thời gian. */
function windowsLocation() {
  if (process.platform !== 'win32') return Promise.resolve(null);
  const ps = [
    'Add-Type -AssemblyName System.Device',
    '$w = New-Object System.Device.Location.GeoCoordinateWatcher([System.Device.Location.GeoPositionAccuracy]::High)',
    '$null = $w.TryStart($false, [TimeSpan]::FromSeconds(10))',
    '$i = 0; while (($w.Status -ne "Ready" -or $w.Position.Location.IsUnknown) -and $i -lt 100) { Start-Sleep -Milliseconds 100; $i++ }',
    '$c = $w.Position.Location',
    'if ($c -and -not $c.IsUnknown) { $ci = [Globalization.CultureInfo]::InvariantCulture; $c.Latitude.ToString($ci) + "," + $c.Longitude.ToString($ci) }',
    '$w.Stop()',
  ].join('; ');
  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { timeout: 35_000, windowsHide: true }, (err, out) => {
      const m = /(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(String(out || ''));
      if (err || !m) return resolve(null);
      resolve({ lat: +m[1], lon: +m[2], src: 'windows' });
    });
  });
}

async function ipLocation() {
  const j = await getJson('https://ipwho.is/?fields=success,latitude,longitude,city');
  if (!j || j.success === false || !Number.isFinite(j.latitude)) throw new Error('ipwho.is');
  return { lat: j.latitude, lon: j.longitude, place: j.city || '', region: '', src: 'ip' };
}

/** Tên nơi cho tọa độ (tiếng Việt): place = phường/xã (hoặc quận/huyện) gần nhất, region = tỉnh/thành. */
async function placeName(lat, lon) {
  try {
    const j = await getJson(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=vi`);
    const region = j.principalSubdivision || j.city || '';
    // Cấp hành chính nhỏ nhất có tên (adminLevel lớn nhất), rồi tới locality.
    const adm = (j.localityInfo && j.localityInfo.administrative || []).filter((a) => a.name && a.adminLevel > 4);
    adm.sort((a, b) => b.adminLevel - a.adminLevel);
    const place = (adm[0] && adm[0].name) || j.locality || j.city || region;
    return { place, region: place === region ? '' : region };
  } catch {
    return { place: '', region: '' };
  }
}

async function locate() {
  const now = Date.now();
  const old = state.loc;
  // Vị trí lưu từ bản cũ (chưa có region) mang tên tỉnh / thành: định vị lại để ra phường / xã.
  if (old && 'region' in old && now - old.at < (old.src === 'ip' && process.platform === 'win32' ? IP_RETRY_MS : LOCATE_MS)) return old;
  let loc = await windowsLocation();
  if (!loc) loc = await windowsLocation(); // lần đầu sau khi bật máy dịch vụ vị trí hay trả lời chậm: thử lại một lần
  const dev = state.dev;
  if (loc) state.dev = { lat: loc.lat, lon: loc.lon, at: now };
  if (loc && old && old.src === 'windows' && old.place && 'region' in old && km(old, loc) < 0.3) {
    loc = { ...loc, place: old.place, region: old.region || '' }; // chưa đi đâu: khỏi hỏi lại tên nơi
  } else if (loc) {
    Object.assign(loc, await placeName(loc.lat, loc.lon));
  } else if (dev && now - dev.at < KEEP_DEVICE_MS && old && old.src === 'windows' && km(old, dev) < 0.3) {
    // Windows lỡ không trả vị trí: giữ vị trí của máy gần nhất (chính xác tới phường) thay vì đoán theo IP (chỉ tới tỉnh).
    return old;
  } else {
    loc = await ipLocation();
  }
  state.loc = { ...loc, at: now };
  return state.loc;
}

function km(a, b) {
  const r = Math.PI / 180, x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r;
  return Math.hypot(x, y) * 6371;
}

async function refresh() {
  if (!wanted()) return;
  try {
    const loc = await locate();
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat.toFixed(3)}&longitude=${loc.lon.toFixed(3)}`
      + '&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto';
    const j = await getJson(url);
    const c = j.current;
    if (!c || !Number.isFinite(c.temperature_2m)) throw new Error('open-meteo');
    const d = j.daily || {};
    const num = (a) => (Array.isArray(a) && Number.isFinite(a[0]) ? a[0] : undefined);
    state.weather = { temp: c.temperature_2m, code: c.weather_code, day: c.is_day === 1, hi: num(d.temperature_2m_max), lo: num(d.temperature_2m_min),
      place: loc.place || '', region: loc.region || '', src: loc.src, at: Date.now() };
    save();
    onChange(state.weather);
    // Đang phải đoán theo IP (Windows chưa trả vị trí): vài phút sau thử lại, không đợi tới lượt 30 phút.
    if (loc.src === 'ip' && process.platform === 'win32' && !retryTimer) retryTimer = setTimeout(() => { retryTimer = null; refresh(); }, IP_RETRY_MS);
  } catch (err) {
    console.error('Thời tiết:', err && err.message);
  }
}

/** Bắt đầu cập nhật định kỳ. `changed(weather)` được gọi mỗi khi có dữ liệu mới; `isWanted()` = false thì bỏ lượt. */
function start(userData, changed, isWanted) {
  cacheFile = path.join(userData, 'weather.json');
  onChange = changed;
  if (isWanted) wanted = isWanted;
  load();
  if (timer) return;
  // Dữ liệu bản cũ (chưa có cao / thấp, hoặc tên nơi theo tỉnh / thành, chưa có src): lấy lại ngay.
  const stale = !state.weather || state.weather.hi === undefined || !state.weather.src || Date.now() - state.weather.at > REFRESH_MS;
  setTimeout(refresh, stale ? 3000 : REFRESH_MS - (Date.now() - state.weather.at));
  timer = setInterval(refresh, REFRESH_MS);
}

function stop() {
  if (timer) clearInterval(timer);
  timer = null;
  clearTimeout(retryTimer);
  retryTimer = null;
}

module.exports = { start, stop, refresh, current: () => state.weather };

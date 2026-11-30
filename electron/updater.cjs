// Kiểm tra và cài bản mới từ GitHub Releases (ngthhung-dev/lich-viet) cho bản Windows.
const { app, net } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { spawn } = require('node:child_process');

const REPO = 'ngthhung-dev/lich-viet';
const API = `https://api.github.com/repos/${REPO}/releases/latest`;
// Chỉ cho tải bộ cài từ đúng trang Releases của repo này.
const ALLOWED_PREFIX = `https://github.com/${REPO}/releases/download/`;

/** Thông tin bản phát hành mới nhất: { version, name, notes, page, publishedAt, installer: {name, url, size} | null } */
async function latestRelease() {
  const res = await net.fetch(API, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'LichViet-App' },
  });
  if (!res.ok) throw new Error(`GitHub trả về lỗi ${res.status}`);
  const r = await res.json();
  const exe = (r.assets || []).find((a) => /^LichViet-Setup-.*\.exe$/i.test(a.name));
  return {
    version: String(r.tag_name || '').replace(/^v/, ''),
    name: r.name || r.tag_name,
    notes: r.body || '',
    page: r.html_url,
    publishedAt: r.published_at,
    installer: exe ? { name: exe.name, url: exe.browser_download_url, size: exe.size } : null,
  };
}

/** Tải bộ cài về thư mục tạm (báo tiến độ qua onProgress(0..1)), rồi chạy cài im lặng và mở lại app. */
async function downloadAndInstall(url, onProgress) {
  if (typeof url !== 'string' || !url.startsWith(ALLOWED_PREFIX) || !/\.exe$/i.test(url)) {
    throw new Error('Đường dẫn bộ cài không hợp lệ');
  }
  const res = await net.fetch(url, { headers: { 'User-Agent': 'LichViet-App' } });
  if (!res.ok || !res.body) throw new Error(`Tải bộ cài lỗi ${res.status}`);
  const total = Number(res.headers.get('content-length')) || 0;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lichviet-update-'));
  const file = path.join(dir, path.basename(new URL(url).pathname));
  const out = fs.createWriteStream(file);
  const reader = res.body.getReader();
  let got = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.length;
      if (!out.write(Buffer.from(value))) await new Promise((r) => out.once('drain', r));
      if (total) onProgress(got / total);
    }
  } finally {
    await new Promise((r) => out.end(r));
  }
  if (total && got !== total) throw new Error('Tải bộ cài chưa đủ, hãy thử lại');
  // /S: cài im lặng vào đúng thư mục cũ; --force-run: mở lại app sau khi cài xong.
  spawn(file, ['/S', '--force-run'], { detached: true, stdio: 'ignore' }).unref();
  setTimeout(() => app.quit(), 300);
}

module.exports = { latestRelease, downloadAndInstall };

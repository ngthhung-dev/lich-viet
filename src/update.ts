// Kiểm tra phiên bản mới nhất trên GitHub Releases.
import { registerPlugin } from '@capacitor/core';
import { desktop, platformName, type ReleaseInfo } from './platform.ts';

export const RELEASES_PAGE = 'https://github.com/ngthhung-dev/lich-viet/releases/latest';
const API = 'https://api.github.com/repos/ngthhung-dev/lich-viet/releases/latest';

/** So sánh phiên bản dạng 1.2.3: > 0 nếu a mới hơn b. */
export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/, '').split('.').map((x) => parseInt(x, 10) || 0);
  const pb = b.replace(/^v/, '').split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

export interface UpdateInfo extends ReleaseInfo {
  /** File cài cho nền tảng hiện tại (exe cho Windows, apk cho Android, ipa cho iOS). */
  asset: { name: string; url: string; size: number } | null;
}

export async function fetchLatest(): Promise<UpdateInfo> {
  if (desktop) {
    const r = await desktop.latestRelease();
    return { ...r, asset: r.installer };
  }
  const res = await fetch(API, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(`GitHub trả về lỗi ${res.status}`);
  const r = await res.json();
  const assets: { name: string; browser_download_url: string; size: number }[] = r.assets ?? [];
  const pattern = platformName === 'android' ? /\.apk$/i : platformName === 'ios' ? /\.ipa$/i : /\.exe$/i;
  const a = assets.find((x) => pattern.test(x.name));
  return {
    version: String(r.tag_name ?? '').replace(/^v/, ''),
    name: r.name ?? r.tag_name,
    notes: r.body ?? '',
    page: r.html_url ?? RELEASES_PAGE,
    publishedAt: r.published_at,
    installer: null,
    asset: a ? { name: a.name, url: a.browser_download_url, size: a.size } : null,
  };
}

interface AppUpdatePlugin {
  install(o: { url: string; size: number; classic?: boolean }): Promise<void>;
  addListener(ev: 'progress', cb: (e: { progress: number }) => void): Promise<{ remove(): Promise<void> }>;
}
const AppUpdate = registerPlugin<AppUpdatePlugin>('AppUpdate');

/**
 * Tải bộ cài và cài luôn (Windows: cài im lặng rồi mở lại app; Android: cài đè APK).
 * classic: Android dùng trình cài đặt quen thuộc của máy, khi cách cài trong app bị máy từ chối.
 */
export async function installUpdate(asset: { url: string; size: number }, onProgress: (p: number) => void, classic = false): Promise<void> {
  if (desktop) {
    const off = desktop.onUpdateProgress(onProgress);
    try { await desktop.installUpdate(asset.url); } finally { off(); }
    return;
  }
  const l = await AppUpdate.addListener('progress', (e) => onProgress(e.progress));
  try { await AppUpdate.install({ url: asset.url, size: asset.size, classic }); } finally { l.remove().catch(() => {}); }
}

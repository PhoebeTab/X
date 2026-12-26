// 轻量版本检查：只读取 PhoebeTab/X 公开仓库里的 app/package.json，不带任何个人信息。
// 离线、被拦截或超时都安静失败，不影响工作台使用。

export const VERSION_SOURCE = "https://raw.githubusercontent.com/PhoebeTab/X/main/app/package.json";
const CACHE_KEY = "phoebetab-x-latest-version";
const TIMEOUT_MS = 6000;

declare const __APP_VERSION__: string;

export const APP_VERSION: string = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "1.1.0";

function parseVersion(v: string): number[] | null {
  const m = v.trim().replace(/^v/i, "").match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** latest 比 current 新时返回 true；格式不对时返回 false */
export function isNewerVersion(latest: string, current: string): boolean {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return false;
}

function readCache(): string | null {
  try {
    return sessionStorage.getItem(CACHE_KEY);
  } catch {
    return null;
  }
}

function writeCache(v: string) {
  try {
    sessionStorage.setItem(CACHE_KEY, v);
  } catch {
    /* 隐私模式下可能不可用，忽略 */
  }
}

/** 取上游最新版本号；拿不到时返回 null。force 为 true 时跳过本次会话缓存 */
export async function fetchLatestVersion(force = false): Promise<string | null> {
  if (!force) {
    const cached = readCache();
    if (cached) return cached;
  }
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(VERSION_SOURCE + (force ? "?t=" + Date.now() : ""), {
      signal: ctrl.signal,
      cache: "no-cache",
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { version?: unknown };
    const v = typeof data.version === "string" ? data.version.trim() : "";
    if (!parseVersion(v)) return null;
    writeCache(v);
    return v;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

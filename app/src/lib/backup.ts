const PREFIX = "phoebetab-x:";

export function exportBackup() {
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(PREFIX)) continue;
    const value = localStorage.getItem(key);
    if (value != null) data[key] = value;
  }
  return JSON.stringify({ app: "phoebetab-x", version: 1, savedAt: new Date().toISOString(), data }, null, 2);
}

export function importBackup(text: string) {
  const parsed = JSON.parse(text) as { app?: string; data?: Record<string, string> };
  if (!parsed || parsed.app !== "phoebetab-x" || !parsed.data || typeof parsed.data !== "object") {
    throw new Error("这不是这个工作台的备份文件。");
  }
  const entries = Object.entries(parsed.data).filter(([k, v]) => k.startsWith(PREFIX) && typeof v === "string");
  if (!entries.length) throw new Error("备份文件里没有进度。");
  const old: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(PREFIX)) old.push(key);
  }
  old.forEach((k) => localStorage.removeItem(k));
  entries.forEach(([k, v]) => localStorage.setItem(k, v));
}

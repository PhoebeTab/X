import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { loadSettings, modeOf, saveSettings, type RunMode, type Settings } from "../lib/settings";

interface Ctx {
  settings: Settings;
  update: (s: Settings) => void;
  mode: RunMode;
  demo: boolean;
  web: boolean;
  api: boolean;
  openSettings: () => void;
  settingsOpen: boolean;
  closeSettings: () => void;
  toast: (msg: string) => void;
}

const SettingsCtx = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [settingsOpen, setOpen] = useState(false);
  const [msg, setMsg] = useState("");

  const update = useCallback((s: Settings) => {
    setSettings(s);
    saveSettings(s);
  }, []);

  const toast = useCallback((m: string) => {
    setMsg(m);
    window.setTimeout(() => setMsg((cur) => (cur === m ? "" : cur)), 2200);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const mode = modeOf(settings);
  const value = useMemo<Ctx>(
    () => ({
      settings,
      update,
      mode,
      demo: mode === "demo",
      web: mode === "web",
      api: mode === "api",
      openSettings: () => setOpen(true),
      closeSettings: () => setOpen(false),
      settingsOpen,
      toast,
    }),
    [settings, update, mode, settingsOpen, toast],
  );

  return (
    <SettingsCtx.Provider value={value}>
      {children}
      {msg && <div className="toast">{msg}</div>}
    </SettingsCtx.Provider>
  );
}

export function useSettings() {
  const c = useContext(SettingsCtx);
  if (!c) throw new Error("SettingsProvider missing");
  return c;
}

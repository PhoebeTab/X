import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { APP_VERSION, fetchLatestVersion, isNewerVersion } from "./versionCheck";

export interface VersionState {
  current: string;
  latest: string | null;
  hasUpdate: boolean;
  checking: boolean;
  checked: boolean;
  failed: boolean;
  dismissed: boolean;
  dismiss: () => void;
  check: (force?: boolean) => Promise<string | null>;
}

const VersionCtx = createContext<VersionState | null>(null);

export function VersionProvider({ children }: { children: ReactNode }) {
  const [latest, setLatest] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState(false);
  const [failed, setFailed] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const check = useCallback(async (force = false) => {
    setChecking(true);
    const v = await fetchLatestVersion(force);
    setChecking(false);
    setChecked(true);
    setFailed(!v);
    if (v) setLatest(v);
    return v;
  }, []);

  // 打开工作台时自动检查一次
  useEffect(() => {
    void check(false);
  }, [check]);

  const value = useMemo<VersionState>(
    () => ({
      current: APP_VERSION,
      latest,
      hasUpdate: !!latest && isNewerVersion(latest, APP_VERSION),
      checking,
      checked,
      failed,
      dismissed,
      dismiss: () => setDismissed(true),
      check,
    }),
    [latest, checking, checked, failed, dismissed, check],
  );

  return createElement(VersionCtx.Provider, { value }, children);
}

export function useVersionCheck() {
  const c = useContext(VersionCtx);
  if (!c) throw new Error("VersionProvider missing");
  return c;
}

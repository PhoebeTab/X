import { useEffect, useState, type ReactNode } from "react";
import { copyText } from "../lib/util";
import { useSettings } from "./SettingsContext";

export function PhoebeNote({ text }: { text: string }) {
  if (!text) return null;
  return (
    <aside className="phoebe-note">
      <img src="./phoebe-avatar.png" alt="" width={28} height={28} />
      <div>
        <b>Phoebe 小纸条</b>
        <p>{text}</p>
      </div>
    </aside>
  );
}

export function DoneStamp({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="done-stamp" role="status">
      <span>这篇可以收进本子了</span>
    </div>
  );
}

export function EmptyPaper({ children }: { children: ReactNode }) {
  return (
    <div className="placeholder-box paper-empty">
      <svg className="paper-illust" viewBox="0 0 120 92" aria-hidden="true">
        <rect x="18" y="10" width="78" height="70" rx="6" fill="#fffaf2" stroke="#e2d2b6" strokeWidth="2" />
        <rect x="28" y="8" width="78" height="70" rx="6" fill="#fffdf9" stroke="#d9cbb7" strokeWidth="2" />
        <path d="M40 28h52M40 40h46M40 52h50M40 64h34" stroke="#e4d3bb" strokeWidth="3" strokeLinecap="round" />
        <circle cx="92" cy="66" r="8" fill="#f8e6db" stroke="#b5502f" strokeWidth="1.5" />
      </svg>
      <div>{children}</div>
    </div>
  );
}

export function CopyPromptButton({ prompt, label = "一键复制本步提示词" }: { prompt: string; label?: string }) {
  const { toast } = useSettings();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(t);
  }, [copied]);
  return (
    <button
      className={"btn btn-primary btn-lg" + (copied ? " is-copied" : "")}
      onClick={async () => {
        const ok = await copyText(prompt);
        if (ok) setCopied(true);
        toast(ok ? "本步提示词已复制，去聊天窗口粘贴就行" : "复制失败，可以手动选中复制");
      }}
    >
      {copied ? "已复制" : label}
    </button>
  );
}

export function Lightbox({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="lightbox" onClick={onClose} role="dialog" aria-modal="true" aria-label={alt}>
      <img src={src} alt={alt} onClick={(e) => e.stopPropagation()} />
      <button className="btn btn-sm lightbox-close" onClick={onClose}>关闭</button>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { canvasToBlob, renderCards, type CardOptions } from "../lib/cards";
import { copyText, downloadBlob, safeName } from "../lib/util";
import { useSettings } from "./SettingsContext";
import { downloadZip } from "../lib/zip";

export function CardPreview({ story }: { story: { title: string; cover: string; body: string } }) {
  const { toast } = useSettings();
  const [opt, setOpt] = useState<CardOptions>({ theme: "warm", showCoverOnFirst: false, fontScale: 1 });
  const [urls, setUrls] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const canvases = useRef<HTMLCanvasElement[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    const made: string[] = [];
    (async () => {
      if (document.fonts?.ready) await document.fonts.ready;
      const cs = renderCards(story, opt);
      canvases.current = cs;
      for (const c of cs) {
        const blob = await canvasToBlob(c);
        made.push(URL.createObjectURL(blob));
      }
      if (!alive) return;
      setUrls((old) => {
        old.forEach((u) => URL.revokeObjectURL(u));
        return made;
      });
      setPage((p) => Math.min(p, cs.length - 1));
    })();
    return () => {
      alive = false;
    };
  }, [story.title, story.cover, story.body, opt]);

  const name = safeName(story.title || "小红书卡片");

  const downloadOne = async () => {
    const c = canvases.current[page];
    if (!c) return;
    downloadBlob(await canvasToBlob(c), name + "-" + String(page + 1).padStart(2, "0") + ".png");
  };

  const downloadAll = async () => {
    setBusy(true);
    try {
      const entries = [];
      for (let i = 0; i < canvases.current.length; i++) {
        entries.push({ name: name + "-" + String(i + 1).padStart(2, "0") + ".png", content: await canvasToBlob(canvases.current[i]) });
      }
      await downloadZip(name + "-卡片", entries);
      toast("已打包下载 " + entries.length + " 张 PNG");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="cards-area">
      <div className="card-stage paper-preview">
        {urls[page] ? <img src={urls[page]} alt={"第 " + (page + 1) + " 张卡片"} /> : <div className="placeholder-box" style={{ width: "100%" }}>正在排版…</div>}
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button className="btn btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>上一张</button>
          <span style={{ fontSize: 13, color: "var(--muted)" }}>{urls.length ? page + 1 : 0} / {urls.length}</span>
          <button className="btn btn-sm" disabled={page >= urls.length - 1} onClick={() => setPage(page + 1)}>下一张</button>
        </div>
        <div className="thumbs">
          {urls.map((u, i) => (
            <button key={u} className={"thumb" + (i === page ? " on" : "")} onClick={() => setPage(i)}>
              <img src={u} alt={"缩略图 " + (i + 1)} />
            </button>
          ))}
        </div>
      </div>
      <div className="card-controls">
        <div className="field">
          <label>卡片样式</label>
          <div className="chips">
            {([
              ["warm", "米色纸纹"],
              ["plain", "素白"],
              ["lined", "横线信纸"],
            ] as const).map(([id, label]) => (
              <button key={id} className={"chip" + (opt.theme === id ? " on" : "")} onClick={() => setOpt({ ...opt, theme: id })}>{label}</button>
            ))}
          </div>
        </div>
        <div className="field">
          <label>字号</label>
          <input type="range" min={0.85} max={1.2} step={0.05} value={opt.fontScale} onChange={(e) => setOpt({ ...opt, fontScale: Number(e.target.value) })} />
        </div>
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
          <input type="checkbox" checked={opt.showCoverOnFirst} onChange={(e) => setOpt({ ...opt, showCoverOnFirst: e.target.checked })} />
          第一张也放上封面文案
        </label>
        <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
          我比较喜欢第一张就能看到正文，读者点进来马上知道故事讲什么。封面文案更适合放在发布页的描述里。
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-primary" onClick={downloadAll} disabled={busy || !urls.length}>下载全部 PNG 压缩包（{urls.length} 张）</button>
          <button className="btn" onClick={downloadOne} disabled={!urls.length}>下载当前这张</button>
        </div>
        <div style={{ borderTop: "1px solid var(--line)", paddingTop: 12, fontSize: 13.5 }}>
          <div style={{ color: "var(--ink-2)", marginBottom: 6 }}>发小红书时，这几项分别放这里：</div>
          <div>标题 → 笔记标题 <button className="btn btn-sm" onClick={async () => toast((await copyText(story.title)) ? "标题已复制" : "复制失败")}>复制</button></div>
          <div style={{ marginTop: 4 }}>封面文案 → 发布页的描述 <button className="btn btn-sm" onClick={async () => toast((await copyText(story.cover)) ? "封面文案已复制" : "复制失败")}>复制</button></div>
          <div style={{ marginTop: 4 }}>正文 → 也可以贴进「写长文」，用平台的一键排版</div>
        </div>
        <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)" }}>导出尺寸 1080×1440，比例 3:4。这里只排版，不会替你发布。</p>
      </div>
    </div>
  );
}

export function useStoryMemo<T>(fn: () => T, deps: unknown[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(fn, deps);
}

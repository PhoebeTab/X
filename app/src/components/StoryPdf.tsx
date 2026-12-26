import { useEffect, useMemo, useState } from "react";
import { canvasToBlob } from "../lib/cards";
import { canvasesToPdf, renderStoryPage, type StoryPage } from "../lib/pdfPages";
import { safeName } from "../lib/util";
import type { StepCtx } from "./Pipeline";
import { useSettings } from "./SettingsContext";

function section(text: string, heading: string, stops: string[]) {
  const i = text.indexOf(heading);
  if (i < 0) return "";
  const from = i + heading.length;
  let end = text.length;
  for (const s of stops) {
    const k = text.indexOf(s, from);
    if (k >= 0 && k < end) end = k;
  }
  return text.slice(from, end).trim();
}

function parsePanels(sb: string) {
  const parts = sb.split(/【图\s*\d+】/).slice(1);
  return parts.map((p) => {
    const big = p.match(/【图上大字】([^\n]*)/)?.[1]?.trim() ?? "";
    const cap = p.match(/【图上配文】([^\n]*)/)?.[1]?.trim() ?? "";
    return { big, cap };
  }).filter((p) => p.big || p.cap);
}

function readFile(f: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("图片打不开"));
      img.src = String(r.result);
    };
    r.readAsDataURL(f);
  });
}

export function StoryPdf({ ctx, person }: { ctx: StepCtx; person: string }) {
  const { toast } = useSettings();
  const pack = ctx.get("s5");
  const sb = ctx.get("s3");
  const [images, setImages] = useState<Record<number, HTMLImageElement>>({});
  const [cover, setCover] = useState<HTMLImageElement | null>(null);
  const [urls, setUrls] = useState<string[]>([]);
  const [canvases, setCanvases] = useState<HTMLCanvasElement[]>([]);
  const [busy, setBusy] = useState(false);

  const pages = useMemo<StoryPage[]>(() => {
    const panels = parsePanels(sb);
    const coverSec = section(pack, "故事集总封面", ["## 目录页", "## 阅读说明"]);
    const title = coverSec.match(/主标题：(.+)/)?.[1]?.trim() || (person || "李白") + "的一生";
    const subtitle = coverSec.match(/副标题：(.+)/)?.[1]?.trim() || "";
    const back = coverSec.match(/封底导语：(.+)/)?.[1]?.trim() || "";
    const toc = section(pack, "## 目录页", ["## 阅读说明"]).split("\n").map((l) => l.trim()).filter(Boolean);
    const note = section(pack, "## 阅读说明", ["## 过渡页短句", "## 上架文案"]);
    const transitions = section(pack, "## 过渡页短句", ["## 上架文案"]).split("\n").map((l) => l.replace(/^\d+\s*到\s*\d+：/, "").trim()).filter(Boolean);

    const out: StoryPage[] = [];
    out.push({ kind: "cover", title, subtitle, footer: "竖屏故事集", image: cover });
    if (note) out.push({ kind: "note", title: "阅读说明", text: note });
    if (toc.length) out.push({ kind: "toc", title: "目录", lines: toc });
    panels.forEach((p, k) => {
      out.push({ kind: "panel", kicker: "图 " + (k + 1) + " / " + panels.length, title: p.big, text: p.cap, image: images[k] ?? null });
    });
    if (transitions[0] && panels.length) out.push({ kind: "transition", text: transitions[0] });
    out.push({ kind: "end", text: back || "谢谢你看到这里。" });
    return out;
  }, [pack, sb, person, images, cover]);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (document.fonts?.ready) await document.fonts.ready;
      const cs = pages.map((p, i) => renderStoryPage(p, i, pages.length));
      const us: string[] = [];
      for (const c of cs) us.push(URL.createObjectURL(await canvasToBlob(c)));
      if (!alive) return;
      setCanvases(cs);
      setUrls((old) => {
        old.forEach((u) => URL.revokeObjectURL(u));
        return us;
      });
    })();
    return () => {
      alive = false;
    };
  }, [pages]);

  const onPanelFiles = async (files: FileList | null) => {
    if (!files) return;
    const next = { ...images };
    for (let k = 0; k < files.length && k < 8; k++) next[k] = await readFile(files[k]);
    setImages(next);
  };

  const exportPdf = async () => {
    setBusy(true);
    try {
      await canvasesToPdf(canvases, safeName((person || "李白") + "-竖屏故事集") + ".pdf");
      toast("PDF 已导出，共 " + canvases.length + " 页");
    } catch (e) {
      toast("导出失败：" + (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const ready = !!sb.trim();

  return (
    <div className="tool">
      {!ready && <div className="notice">第 3 步还没有 8 图分镜。可以先回去完成第 3 步，或者先看看演示排版。</div>}
      <div className="tool-row">
        <label className="btn">
          上传封面图（可选）
          <input type="file" accept="image/*" style={{ display: "none" }} onChange={async (e) => e.target.files?.[0] && setCover(await readFile(e.target.files[0]))} />
        </label>
        <label className="btn">
          上传分镜插图（可选，按顺序最多 8 张）
          <input type="file" accept="image/*" multiple style={{ display: "none" }} onChange={(e) => onPanelFiles(e.target.files)} />
        </label>
        <button className="btn btn-primary" onClick={exportPdf} disabled={busy || !canvases.length}>{busy ? "正在导出…" : "导出竖屏 PDF（" + canvases.length + " 页）"}</button>
      </div>
      <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-2)" }}>
        每一页都先在浏览器里画成图片，再放进 PDF，所以中文字不会乱码。没上传插图时，画面位置会先用淡色底代替。这里演示的是封面、阅读说明、目录、免费篇 8 图、过渡页和封底。
      </p>
      <div className="pdf-pages">
        {urls.map((u, i) => (
          <figure key={u}>
            <img src={u} alt={"第 " + (i + 1) + " 页"} />
            <figcaption>第 {i + 1} 页</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

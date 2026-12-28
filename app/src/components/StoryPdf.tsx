import { useEffect, useMemo, useState } from "react";
import { canvasToBlob } from "../lib/cards";
import { canvasesToPdf, renderStoryPage, type StoryPage } from "../lib/pdfPages";
import { safeName } from "../lib/util";
import type { StepCtx } from "./Pipeline";
import { useSettings } from "./SettingsContext";
import { Lightbox } from "./Bits";
import { demo05s3, demo05s5 } from "../data/demo05";
import type { Inputs05 } from "../data/prompts05";

interface Head {
  line: number;
  text: string;
}

/** 找出像标题的行：Markdown 标题、加粗独占一行、【】括起来的短标题、或「1. 目录页」这类短行 */
function headings(lines: string[]): Head[] {
  const out: Head[] = [];
  lines.forEach((raw, line) => {
    const t = raw.trim();
    if (!t) return;
    const md = /^#{1,6}\s+/.test(t);
    const bold = /^\*\*[^*]+\*\*\s*[:：]?$/.test(t);
    const bracket = /^【[^】]{1,20}】\s*[:：]?$/.test(t);
    const bare = t.replace(/[*#【】\s]/g, "");
    const plain =
      !md &&
      t.length <= 24 &&
      /^(?:[一二三四五六七八九十\d]+\s*[、.．)）]\s*)?(?:故事集总封面|总封面|封面|目录页?|阅读说明|卷首.*|过渡页.*|上架文案|商品.*)$/.test(bare);
    if (md || bold || bracket || plain) {
      const text = t.replace(/^#{1,6}\s+/, "").replace(/\*\*/g, "").replace(/^【/, "").replace(/】\s*[:：]?$/, "").replace(/[:：]$/, "").trim();
      out.push({ line, text });
    }
  });
  return out;
}

function cleanLine(l: string) {
  return l
    .replace(/^\s*>\s?/, "")
    .replace(/\*\*/g, "")
    .replace(/^#{1,6}\s+/, "")
    .trim();
}

/** 按标题关键词取一段内容，兼容不同标题级别和写法 */
function sectionBy(text: string, keys: RegExp, notKeys?: RegExp): string {
  const lines = text.replace(/\r/g, "").split("\n");
  const hs = headings(lines);
  const hit = hs.find((h) => keys.test(h.text) && !(notKeys && notKeys.test(h.text)));
  if (!hit) return "";
  const next = hs.find((h) => h.line > hit.line);
  return lines
    .slice(hit.line + 1, next ? next.line : lines.length)
    .map(cleanLine)
    .filter((l) => l && !/^[-*_]{3,}$/.test(l))
    .join("\n")
    .trim();
}

function field(text: string, names: string[]): string {
  for (const n of names) {
    const re = new RegExp("(?:^|\\n)\\s*(?:[-*+]\\s+)?(?:\\*\\*)?" + n + "(?:\\*\\*)?\\s*[：:]\\s*(?:\\*\\*)?([^\\n]+)");
    const m = text.match(re);
    if (m) return m[1].replace(/\*\*/g, "").trim();
  }
  return "";
}

const PANEL_MARK = /【\s*图\s*\d+\s*】|【\s*图号\s*】|^[ \t]*(?:#{1,4}[ \t]*)?(?:\*\*)?图\s*\d+\s*(?:（[^）]*）)?\s*(?:\*\*)?[ \t]*$/gm;

function parsePanels(sb: string) {
  const text = sb.replace(/\r/g, "");
  // 支持【图 1】，也支持实测里出现的【图号】图 1（封面）
  const marks: { s: number; e: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = PANEL_MARK.exec(text))) marks.push({ s: m.index, e: m.index + m[0].length });
  const grab = (p: string, name: string) => {
    const mm =
      p.match(new RegExp("【\\s*" + name + "[^】]*】\\s*(?:\\*\\*)?([^\\n]*)")) ||
      p.match(new RegExp("(?:^|\\n)\\s*(?:[-*+]\\s+)?(?:\\*\\*)?" + name + "(?:\\*\\*)?\\s*[：:]\\s*([^\\n]*)"));
    return mm ? mm[1].replace(/\*\*/g, "").trim() : "";
  };
  return marks
    .map((mk, k) => text.slice(mk.e, k + 1 < marks.length ? marks[k + 1].s : text.length))
    .map((p) => ({ big: grab(p, "图上大字"), cap: grab(p, "图上配文") }))
    .filter((p) => p.big || p.cap);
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
  const [zoom, setZoom] = useState("");

  const demoInputs = ctx.inputs as unknown as Inputs05;
  const storyboard = sb.trim() ? sb : demo05s3({ ...demoInputs, person: String(demoInputs.person || person || "李白") });
  const packText = pack.trim() ? pack : demo05s5({ ...demoInputs, person: String(demoInputs.person || person || "李白") });

  const pages = useMemo<StoryPage[]>(() => {
    const sb = storyboard;
    const pack = packText;
    const panels = parsePanels(sb);
    const coverSec = sectionBy(pack, /封面/, /主图|商品/);
    const title =
      field(coverSec, ["主标题", "封面主标题", "标题"]) ||
      field(pack, ["主标题"]) ||
      (coverSec.split("\n").map((l) => l.replace(/^[-*+]\s+/, "").trim()).find((l) => l && !/[：:]/.test(l) && l.length <= 30) ?? "") ||
      (person || "李白") + "的一生";
    const subtitle = field(coverSec, ["副标题", "封面副标题"]) || field(pack, ["副标题"]);
    const back = field(coverSec, ["封底导语", "封底", "导语"]) || field(pack, ["封底导语"]);
    const toc = sectionBy(pack, /目录/, /详情|商品/)
      .split("\n")
      .map((l) => l.replace(/^[-*+]\s+/, "").trim())
      .filter(Boolean);
    const note = sectionBy(pack, /阅读说明|卷首/);
    const transitions = sectionBy(pack, /过渡/)
      .split("\n")
      .map((l) => l.replace(/^[-*+]\s+/, "").replace(/^(?:第\s*)?\d+\s*(?:到|至|→|->)\s*\d+\s*(?:篇|个故事)?\s*[：:、.]?\s*/, "").trim())
      .filter(Boolean);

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
  }, [packText, storyboard, person, images, cover]);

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
      ctx.setOutput("s6", "已导出");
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
      {!ready && <div className="notice">第 3 步还没有 8 图分镜，下面先用演示样稿排出完整的封面、目录和 8 图。完成第 3 步后会换成你的版本。</div>}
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
      <div className="pdf-pages paper-preview">
        {urls.map((u, i) => (
          <figure key={u}>
            <button className="pdf-thumb" onClick={() => setZoom(u)} aria-label={"放大第 " + (i + 1) + " 页"}>
              <img src={u} alt={"第 " + (i + 1) + " 页"} />
            </button>
            <figcaption>第 {i + 1} 页</figcaption>
          </figure>
        ))}
      </div>
      {zoom && <Lightbox src={zoom} alt="放大预览" onClose={() => setZoom("")} />}
    </div>
  );
}

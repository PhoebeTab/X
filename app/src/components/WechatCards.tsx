import { useEffect, useMemo, useState } from "react";
import { downloadBlob, safeName } from "../lib/util";
import { downloadZip } from "../lib/zip";
import { canvasToBlob, parseWxCards, renderWxCard } from "../lib/wechatCards";
import { DEMO_CARDS_07 } from "../data/demo07";
import type { StepCtx } from "./Pipeline";
import { useSettings } from "./SettingsContext";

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

export function WechatCards({ ctx }: { ctx: StepCtx }) {
  const { toast } = useSettings();
  const raw = ctx.get("s3");
  const [text, setText] = useState(() => {
    try {
      const rawSaved = localStorage.getItem("phoebetab-x:m07-layout");
      if (!rawSaved) return "";
      const saved = JSON.parse(rawSaved) as { text?: string; source?: string };
      return saved.source === ctx.get("s3") ? (saved.text || "") : "";
    } catch {
      return "";
    }
  });
  const [images, setImages] = useState<Record<number, HTMLImageElement>>({});
  const [urls, setUrls] = useState<string[]>([]);
  const [canvases, setCanvases] = useState<HTMLCanvasElement[]>([]);
  const [page, setPage] = useState(0);

  const source = text || raw || DEMO_CARDS_07;
  const cards = useMemo(() => parseWxCards(source), [source]);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (document.fonts?.ready) await document.fonts.ready;
      const cs = cards.map((c, i) => renderWxCard(c, images[i] ?? null, i));
      const us: string[] = [];
      for (const c of cs) us.push(URL.createObjectURL(await canvasToBlob(c)));
      if (!alive) return;
      setCanvases(cs);
      setUrls((old) => {
        old.forEach((u) => URL.revokeObjectURL(u));
        return us;
      });
      setPage((p) => Math.min(p, Math.max(0, cs.length - 1)));
    })();
    return () => {
      alive = false;
    };
  }, [cards, images]);

  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    const next = { ...images };
    for (let k = 0; k < files.length && k < 5; k++) next[k] = await readFile(files[k]);
    setImages(next);
  };

  const downloadAll = async () => {
    const entries = [];
    for (let i = 0; i < canvases.length; i++) {
      entries.push({ name: safeName("公众号贴图") + "-" + String(i + 1).padStart(2, "0") + ".png", content: await canvasToBlob(canvases[i]) });
    }
    await downloadZip("公众号贴图", entries);
    ctx.setOutput("s6", "已导出");
    toast("已打包下载 " + entries.length + " 张 PNG");
  };

  return (
    <div className="tool">
      {!raw.trim() && <div className="notice">第 3 步还没有五张贴图文字，这里先用演示样稿排版。完成第 3 步后会自动换成你的版本。</div>}
      {raw.trim() && cards.length === 0 && <div className="notice">没有识别出分页标记。每张开头写成「01 / 05　小标题」或「第 1 张」，并在下面写「大字：」「短配文：」，就可以排版。</div>}
      <div className="wx-layout">
        <div className="wx-stage paper-preview" style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "center" }}>
          {urls[page] ? <img src={urls[page]} alt={"第 " + (page + 1) + " 张贴图"} /> : <div className="placeholder-box" style={{ width: "100%" }}>正在排版…</div>}
          <div className="thumbs">
            {urls.map((u, i) => (
              <button key={u} className={"thumb" + (i === page ? " on" : "")} onClick={() => setPage(i)}>
                <img src={u} alt={"缩略图 " + (i + 1)} />
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 13.5, color: "var(--ink-2)" }}>
            <span className="swatch" style={{ background: "#FFF3DC" }} />浅米色底 #FFF3DC
            <span style={{ marginLeft: 14 }}><span className="swatch" style={{ background: "#A53421" }} />朱红重点字 #A53421</span>
          </div>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-2)" }}>
            用【】或 ** ** 把想强调的字括起来，排版时就会变成朱红色。上方是方图位，可以上传自己的插图，按顺序对应第 1 到第 5 张。
          </p>
          <div className="tool-row">
            <label className="btn">
              上传插图（最多 5 张）
              <input type="file" accept="image/*" multiple style={{ display: "none" }} onChange={(e) => onFiles(e.target.files)} />
            </label>
            <button className="btn btn-primary" onClick={downloadAll} disabled={!canvases.length}>下载全部 PNG 压缩包（{canvases.length} 张）</button>
            <button
              className="btn"
              disabled={!canvases[page]}
              onClick={async () => {
                downloadBlob(await canvasToBlob(canvases[page]), "公众号贴图-" + String(page + 1).padStart(2, "0") + ".png");
                ctx.setOutput("s6", "已导出");
              }}
            >
              下载当前这张
            </button>
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>贴图文字（可以在这里改，格式：01 / 05　小标题，或「第 1 张」加「大字：」）</label>
            <textarea
              rows={12}
              value={text || raw || DEMO_CARDS_07}
              onChange={(e) => {
                const next = e.target.value;
                setText(next);
                try {
                  localStorage.setItem("phoebetab-x:m07-layout", JSON.stringify({ text: next, source: raw }));
                } catch {
                  // 存不下也不影响继续排版
                }
              }}
              spellCheck={false}
            />
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)" }}>导出尺寸 1080×1440。排版在浏览器里完成，不会替你发布。</p>
        </div>
      </div>
    </div>
  );
}

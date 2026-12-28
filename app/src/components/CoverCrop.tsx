import { useEffect, useRef, useState } from "react";
import { canvasToBlob } from "../lib/cards";
import { downloadBlob } from "../lib/util";
import { useSettings } from "./SettingsContext";

/** 演示用的横版封面，在浏览器里画出来，方便没有图片时也能试裁剪 */
function demoCover(): string {
  const c = document.createElement("canvas");
  c.width = 750;
  c.height = 422;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 750, 422);
  g.addColorStop(0, "#f3d9b1");
  g.addColorStop(1, "#c98b5a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 750, 422);
  // 窗户光
  ctx.fillStyle = "rgba(255, 244, 220, 0.55)";
  ctx.fillRect(40, 30, 150, 250);
  ctx.fillRect(560, 30, 150, 250);
  // 桌子
  ctx.fillStyle = "#8a5a36";
  ctx.fillRect(0, 300, 750, 122);
  // 铁盒子
  ctx.fillStyle = "#4f5d52";
  ctx.fillRect(300, 190, 150, 110);
  ctx.fillStyle = "#efe3c8";
  for (let i = 0; i < 5; i++) ctx.fillRect(312 + i * 4, 205 + i * 3, 110, 70);
  // 人物
  ctx.fillStyle = "#3d4a5c";
  ctx.beginPath();
  ctx.ellipse(375, 150, 46, 60, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d9d3cc";
  ctx.beginPath();
  ctx.arc(375, 92, 34, 0, Math.PI * 2);
  ctx.fill();
  // 安全区提示
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.strokeRect(750 * 0.29, 8, 750 * 0.42, 406);
  return c.toDataURL("image/png");
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("图片打不开"));
    img.src = src;
  });
}

export function CoverCrop({ onDone }: { onDone?: () => void }) {
  const { toast } = useSettings();
  const [src, setSrc] = useState<string>("");
  const [info, setInfo] = useState("");
  const [hUrl, setHUrl] = useState("");
  const [vUrl, setVUrl] = useState("");
  const hCanvas = useRef<HTMLCanvasElement | null>(null);
  const vCanvas = useRef<HTMLCanvasElement | null>(null);
  const [offset, setOffset] = useState(0); // 竖版裁切的左右偏移，-100 到 100

  useEffect(() => {
    if (!src) return;
    let alive = true;
    (async () => {
      const img = await loadImage(src);
      // 横版：等比缩放并居中裁成 750×422
      const h = document.createElement("canvas");
      h.width = 750;
      h.height = 422;
      const hc = h.getContext("2d")!;
      const targetRatio = 750 / 422;
      let sw = img.width;
      let sh = img.height;
      if (img.width / img.height > targetRatio) sw = img.height * targetRatio;
      else sh = img.width / targetRatio;
      hc.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, 750, 422);
      // 竖版：从横版中心裁出 3:4，再缩放到 300×400
      const v = document.createElement("canvas");
      v.width = 300;
      v.height = 400;
      const vc = v.getContext("2d")!;
      const cropW = 422 * (3 / 4);
      const maxShift = (750 - cropW) / 2;
      const sx = (750 - cropW) / 2 + (offset / 100) * maxShift;
      vc.drawImage(h, sx, 0, cropW, 422, 0, 0, 300, 400);
      hCanvas.current = h;
      vCanvas.current = v;
      if (!alive) return;
      setHUrl(h.toDataURL("image/png"));
      setVUrl(v.toDataURL("image/png"));
      setInfo("原图 " + img.width + "×" + img.height + "，已整理成横版 750×422，竖版 300×400。");
    })().catch((e) => setInfo((e as Error).message));
    return () => {
      alive = false;
    };
  }, [src, offset]);

  const onFile = (f: File | undefined) => {
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setSrc(String(reader.result));
    reader.readAsDataURL(f);
  };

  const dl = async (which: "h" | "v") => {
    const c = which === "h" ? hCanvas.current : vCanvas.current;
    if (!c) return;
    downloadBlob(await canvasToBlob(c), which === "h" ? "盐言封面-横版-750x422.png" : "盐言封面-竖版-300x400.png");
    onDone?.();
    toast("已下载");
  };

  return (
    <div className="tool">
      <div className="tool-row">
        <label className="btn">
          上传横版封面
          <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        <button className="btn" onClick={() => setSrc(demoCover())}>用演示封面试一下</button>
        {info && <span style={{ fontSize: 13, color: "var(--muted)" }}>{info}</span>}
      </div>
      <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-2)" }}>
        竖版是从横版正中间裁出来再等比缩小的，不会拉伸。如果人物稍微偏了一点，可以用下面的滑块左右挪一点，但教程里建议主要人物都放在中央安全区。
      </p>
      {src && (
        <>
          <div className="field" style={{ maxWidth: 360 }}>
            <label>竖版裁切位置（默认居中）</label>
            <input type="range" min={-100} max={100} value={offset} onChange={(e) => setOffset(Number(e.target.value))} />
          </div>
          <div className="preview-pair paper-preview">
            <figure>
              {hUrl && <img src={hUrl} alt="横版封面 750×422" />}
              <figcaption>横版 750×422</figcaption>
              <button className="btn btn-sm" onClick={() => dl("h")}>下载横版 PNG</button>
            </figure>
            <figure>
              {vUrl && <img src={vUrl} alt="竖版封面 300×400" />}
              <figcaption>竖版 300×400（中心裁切）</figcaption>
              <button className="btn btn-sm" onClick={() => dl("v")}>下载竖版 PNG</button>
            </figure>
          </div>
        </>
      )}
    </div>
  );
}

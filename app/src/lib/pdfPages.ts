import { jsPDF } from "jspdf";
import { canvasToBlob } from "./cards";
import { downloadBlob } from "./util";

export const PDF_W = 1080;
export const PDF_H = 1920;

const SERIF = '"Noto Serif CJK SC", "Songti SC", "STSong", serif';
const SANS = '"Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif';

export interface StoryPage {
  kind: "cover" | "toc" | "note" | "panel" | "transition" | "end";
  kicker?: string;
  title?: string;
  subtitle?: string;
  text?: string;
  lines?: string[];
  footer?: string;
  image?: HTMLImageElement | null;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const out: string[] = [];
  for (const raw of text.split("\n")) {
    let line = "";
    for (const ch of [...raw]) {
      if (ctx.measureText(line + ch).width > maxWidth && line) {
        if ("，。、；：？！”’）》".includes(ch)) {
          line += ch;
          continue;
        }
        out.push(line);
        line = ch;
      } else line += ch;
    }
    out.push(line);
  }
  return out;
}

function paper(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#f8f1e3";
  ctx.fillRect(0, 0, PDF_W, PDF_H);
  ctx.strokeStyle = "#e2d2b6";
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 56, PDF_W - 112, PDF_H - 112);
}

function drawCoverImage(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const r = Math.max(w / img.width, h / img.height);
  const sw = w / r;
  const sh = h / r;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  ctx.restore();
}

export function renderStoryPage(p: StoryPage, index: number, total: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = PDF_W;
  c.height = PDF_H;
  const ctx = c.getContext("2d")!;
  paper(ctx);
  ctx.textBaseline = "top";
  const ink = "#2e2823";
  const sub = "#7d6a57";

  if (p.kind === "cover") {
    if (p.image) drawCoverImage(ctx, p.image, 96, 200, PDF_W - 192, 1000);
    else {
      const g = ctx.createLinearGradient(0, 200, 0, 1200);
      g.addColorStop(0, "#d9e2dc");
      g.addColorStop(1, "#b7c6bd");
      ctx.fillStyle = g;
      ctx.fillRect(96, 200, PDF_W - 192, 1000);
      // 远山
      ctx.fillStyle = "rgba(80, 100, 90, 0.35)";
      ctx.beginPath();
      ctx.moveTo(96, 1000);
      ctx.lineTo(360, 640);
      ctx.lineTo(560, 900);
      ctx.lineTo(760, 600);
      ctx.lineTo(984, 980);
      ctx.lineTo(984, 1200);
      ctx.lineTo(96, 1200);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = ink;
    ctx.font = "700 104px " + SERIF;
    ctx.textAlign = "center";
    wrap(ctx, p.title || "", PDF_W - 220).forEach((l, k) => ctx.fillText(l, PDF_W / 2, 1300 + k * 130));
    ctx.font = "400 48px " + SERIF;
    ctx.fillStyle = sub;
    ctx.fillText(p.subtitle || "", PDF_W / 2, 1600);
    ctx.font = "400 36px " + SANS;
    ctx.fillText(p.footer || "", PDF_W / 2, 1740);
    ctx.textAlign = "left";
    return c;
  }

  if (p.kind === "panel") {
    // 上方画面
    const x = 96, y = 120, w = PDF_W - 192, h = 1080;
    if (p.image) drawCoverImage(ctx, p.image, x, y, w, h);
    else {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, "#e6ece7");
      g.addColorStop(1, "#cfd9d2");
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "rgba(90, 110, 100, 0.28)";
      ctx.beginPath();
      ctx.moveTo(x, y + h - 220);
      ctx.lineTo(x + 280, y + h - 520);
      ctx.lineTo(x + 520, y + h - 300);
      ctx.lineTo(x + 760, y + h - 560);
      ctx.lineTo(x + w, y + h - 240);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(70, 60, 50, 0.45)";
      ctx.font = "400 34px " + SANS;
      ctx.fillText("插图位置（可上传这一张的图）", x + 36, y + h - 70);
    }
    ctx.fillStyle = "#a53421";
    ctx.font = "600 34px " + SANS;
    ctx.fillText(p.kicker || "", x, y + h + 50);
    ctx.fillStyle = ink;
    ctx.font = "700 68px " + SERIF;
    let yy = y + h + 110;
    wrap(ctx, p.title || "", w).forEach((l) => {
      ctx.fillText(l, x, yy);
      yy += 92;
    });
    ctx.font = "400 42px " + SERIF;
    ctx.fillStyle = "#3d352e";
    yy += 16;
    wrap(ctx, p.text || "", w).forEach((l) => {
      ctx.fillText(l, x, yy);
      yy += 70;
    });
  } else if (p.kind === "toc") {
    ctx.fillStyle = ink;
    ctx.font = "700 80px " + SERIF;
    ctx.fillText(p.title || "目录", 120, 180);
    ctx.font = "400 44px " + SERIF;
    let yy = 360;
    (p.lines || []).forEach((l) => {
      wrap(ctx, l, PDF_W - 260).forEach((w) => {
        ctx.fillText(w, 130, yy);
        yy += 70;
      });
      yy += 30;
    });
  } else if (p.kind === "note") {
    ctx.fillStyle = ink;
    ctx.font = "700 72px " + SERIF;
    ctx.fillText(p.title || "阅读说明", 120, 220);
    ctx.font = "400 44px " + SERIF;
    ctx.fillStyle = "#3d352e";
    let yy = 400;
    wrap(ctx, p.text || "", PDF_W - 260).forEach((l) => {
      ctx.fillText(l, 130, yy);
      yy += 76;
    });
  } else if (p.kind === "transition" || p.kind === "end") {
    ctx.fillStyle = ink;
    ctx.font = "400 60px " + SERIF;
    ctx.textAlign = "center";
    const lines = wrap(ctx, p.text || p.title || "", PDF_W - 300);
    let yy = PDF_H / 2 - (lines.length * 96) / 2;
    lines.forEach((l) => {
      ctx.fillText(l, PDF_W / 2, yy);
      yy += 96;
    });
    ctx.textAlign = "left";
  }

  ctx.fillStyle = sub;
  ctx.font = "400 30px " + SANS;
  ctx.textAlign = "right";
  ctx.fillText(index + 1 + " / " + total, PDF_W - 100, PDF_H - 110);
  ctx.textAlign = "left";
  return c;
}

export async function canvasesToPdf(canvases: HTMLCanvasElement[], filename: string) {
  const pdf = new jsPDF({ orientation: "portrait", unit: "px", format: [PDF_W, PDF_H], compress: true });
  for (let i = 0; i < canvases.length; i++) {
    const blob = await canvasToBlob(canvases[i]);
    const data = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.readAsDataURL(blob);
    });
    if (i > 0) pdf.addPage([PDF_W, PDF_H], "portrait");
    pdf.addImage(data, "PNG", 0, 0, PDF_W, PDF_H);
  }
  const out = pdf.output("blob");
  downloadBlob(out, filename.endsWith(".pdf") ? filename : filename + ".pdf");
  return out;
}

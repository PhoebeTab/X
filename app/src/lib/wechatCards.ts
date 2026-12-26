import { canvasToBlob } from "./cards";

export const WX_W = 1080;
export const WX_H = 1440;
export const WX_BG = "#FFF3DC";
export const WX_RED = "#A53421";

const SERIF = '"Noto Serif CJK SC", "Songti SC", "STSong", serif';
const SANS = '"Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif';

export interface WxCard {
  page: string;
  label: string;
  lines: string[];
  source: string;
}

/** 把第三步的五张贴图文字拆成 5 张卡片 */
export function parseWxCards(text: string): WxCard[] {
  const clean = text.split(/纯文字版/)[0];
  const re = /^\s*0?(\d)\s*\/\s*0?5[\s　]+(.*)$/gm;
  const marks: { idx: number; end: number; n: string; label: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean))) marks.push({ idx: m.index, end: m.index + m[0].length, n: m[1], label: m[2].trim() });
  const cards: WxCard[] = [];
  marks.forEach((mk, k) => {
    const body = clean.slice(mk.end, k + 1 < marks.length ? marks[k + 1].idx : clean.length);
    const lines = body.split("\n").map((l) => l.trim()).filter(Boolean);
    let source = "";
    if (lines.length > 1 && /^(出处|据|《|来源|设想)/.test(lines[lines.length - 1]) && lines[lines.length - 1].length < 40) {
      source = lines.pop()!;
    }
    cards.push({ page: "0" + mk.n + " / 05", label: mk.label, lines, source });
  });
  return cards.slice(0, 5);
}

interface Seg {
  text: string;
  red: boolean;
}

function segments(line: string): Seg[] {
  const out: Seg[] = [];
  const re = /【([^】]+)】|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    if (m.index > last) out.push({ text: line.slice(last, m.index), red: false });
    out.push({ text: m[1] ?? m[2], red: true });
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push({ text: line.slice(last), red: false });
  return out;
}

function drawRichCentered(ctx: CanvasRenderingContext2D, line: string, cx: number, y: number, maxW: number, size: number, weight: string) {
  // 按字符拆分并保留颜色，超宽时换行
  const chars: Seg[] = [];
  segments(line).forEach((s) => [...s.text].forEach((ch) => chars.push({ text: ch, red: s.red })));
  ctx.font = weight + " " + size + "px " + SERIF;
  const rows: Seg[][] = [[]];
  let w = 0;
  for (const c of chars) {
    const cw = ctx.measureText(c.text).width;
    if (w + cw > maxW && rows[rows.length - 1].length) {
      rows.push([]);
      w = 0;
    }
    rows[rows.length - 1].push(c);
    w += cw;
  }
  const lh = Math.round(size * 1.55);
  rows.forEach((row, ri) => {
    const total = row.reduce((s, c) => s + ctx.measureText(c.text).width, 0);
    let x = cx - total / 2;
    row.forEach((c) => {
      ctx.fillStyle = c.red ? WX_RED : "#2f2924";
      ctx.fillText(c.text, x, y + ri * lh);
      x += ctx.measureText(c.text).width;
    });
  });
  return rows.length * lh;
}

export function renderWxCard(card: WxCard, image: HTMLImageElement | null, index: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = WX_W;
  c.height = WX_H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = WX_BG;
  ctx.fillRect(0, 0, WX_W, WX_H);

  // 上方方图位
  const size = 760;
  const x = (WX_W - size) / 2;
  const y = 110;
  if (image) {
    const r = Math.max(size / image.width, size / image.height);
    const sw = size / r;
    const sh = size / r;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, size, size);
    ctx.clip();
    ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, size, size);
    ctx.restore();
  } else {
    ctx.fillStyle = "#f6e6c6";
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = "#e3cfaa";
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    ctx.strokeRect(x + 16, y + 16, size - 32, size - 32);
    ctx.setLineDash([]);
    ctx.fillStyle = "#a8906e";
    ctx.font = "400 34px " + SANS;
    ctx.textAlign = "center";
    ctx.fillText("插图位置（可上传方图）", WX_W / 2, y + size / 2 - 16);
    ctx.textAlign = "left";
  }

  // 页码
  ctx.fillStyle = "#8a7458";
  ctx.font = "500 30px " + SANS;
  ctx.fillText(card.page || "0" + (index + 1) + " / 05", 70, 62);
  if (card.label) {
    ctx.textAlign = "right";
    ctx.fillText(card.label, WX_W - 70, 62);
    ctx.textAlign = "left";
  }

  // 下方正文
  ctx.textBaseline = "top";
  const maxW = WX_W - 160;
  let yy = y + size + 70;
  card.lines.forEach((line, k) => {
    const big = k === 0;
    const used = drawRichCentered(ctx, line, WX_W / 2, yy, maxW, big ? 60 : 42, big ? "700" : "400");
    yy += used + (big ? 26 : 14);
  });

  if (card.source) {
    ctx.fillStyle = "#9a8468";
    ctx.font = "400 26px " + SANS;
    ctx.textAlign = "center";
    ctx.fillText(card.source, WX_W / 2, WX_H - 80);
    ctx.textAlign = "left";
  }
  return c;
}

export { canvasToBlob };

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

const CN_NUM: Record<string, string> = { "一": "1", "二": "2", "三": "3", "四": "4", "五": "5" };

function stripMd(s: string) {
  return s
    .replace(/^\s*>\s?/, "")
    .replace(/^\s*[-*+]\s+/, "")
    .replace(/\*\*/g, "")
    .replace(/^#+\s*/, "")
    .trim();
}

interface Mark {
  idx: number;
  end: number;
  n: string;
  label: string;
}

function collect(text: string, re: RegExp): Mark[] {
  const marks: Mark[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const n = CN_NUM[m[1]] ?? m[1];
    marks.push({ idx: m.index, end: m.index + m[0].length, n, label: (m[2] ?? "").trim() });
  }
  return marks;
}

/** 同一张出现多次时（比如先倒推、后正式排），保留最后一次 */
function dedupeLast(marks: Mark[]): Mark[] {
  const seen = new Map<string, Mark>();
  marks.forEach((mk) => seen.set(mk.n, mk));
  return [...seen.values()].sort((a, b) => a.idx - b.idx);
}

function cleanLabel(label: string) {
  return label
    .replace(/\*\*/g, "")
    .replace(/^[：:、.．\-—\s　]+/, "")
    .replace(/[（(][^）)]*[）)]\s*$/, "")
    .trim();
}

const FIELD = /^(大字|主标题|标题|短配文|配文|正文|画面|画面描述|插图|来源小字|来源|出处|小字)\s*[：:]\s*(.*)$/;

function buildCard(n: string, label: string, body: string): WxCard {
  const raw = body.split("\n").map(stripMd).filter((l) => l && !/^[-*_]{3,}$/.test(l) && !/^（演示/.test(l));
  const hasFields = raw.some((l) => FIELD.test(l));
  let lines: string[] = [];
  let source = "";
  if (hasFields) {
    let cur: "big" | "cap" | "skip" | "src" | "" = "";
    const big: string[] = [];
    const cap: string[] = [];
    const src: string[] = [];
    for (const l of raw) {
      const f = l.match(FIELD);
      if (f) {
        const k = f[1];
        cur = /^(大字|主标题|标题)$/.test(k) ? "big" : /^(短配文|配文|正文)$/.test(k) ? "cap" : /^(画面|画面描述|插图)$/.test(k) ? "skip" : "src";
        if (f[2].trim()) (cur === "big" ? big : cur === "cap" ? cap : cur === "src" ? src : []).push(f[2].trim());
        continue;
      }
      if (/^#{1,4}\s/.test(l)) break;
      if (cur === "big") big.push(l);
      else if (cur === "cap") cap.push(l);
      else if (cur === "src") src.push(l);
    }
    lines = [...big, ...cap];
    source = src.join(" ");
  } else {
    lines = raw.filter((l) => !/^(画面|画面描述)\s*[：:]/.test(l));
    // 去掉紧跟在「画面：」后面的续行：这里只删带标签的画面行，普通格式保持原样
    if (lines.length > 1 && /^(出处|据|《|来源|设想)/.test(lines[lines.length - 1]) && lines[lines.length - 1].length < 40) {
      source = lines.pop()!;
    }
  }
  // 【重点字】、**【重点字】** 统一成【重点字】，**重点字** 保留给渲染时标红
  lines = lines.map((l) => l.replace(/\*\*(【[^】]+】)\*\*/g, "$1").replace(/【\*\*([^】*]+)\*\*】/g, "【$1】"));
  source = source.replace(/\*\*/g, "");
  return { page: "0" + n + " / 05", label: cleanLabel(label), lines, source };
}

/** 把第三步的五张贴图文字拆成 5 张卡片。
 *  支持「01 / 05　小标题」，也支持「### 第 1 张」加「大字：」「短配文：」「来源小字：」的写法。 */
export function parseWxCards(text: string): WxCard[] {
  const full = text.replace(/\r/g, "");
  // 有「按 1 到 5 正式排好」这类正式段落时，只用这一段，跳过前面「先给第 5 张倒推」的规划
  const formal = full.search(/^\s*#{0,4}\s*(?:[一二三四五六七八九十]+\s*[、.．]\s*)?[^\n]{0,12}(?:正式排好|按\s*[1１一]\s*到\s*[5５五]\s*(?:的顺序)?\s*(?:正式)?排|正式排序|按顺序排好)/m);
  let scope = formal >= 0 ? full.slice(formal) : full;
  // 正式段落后面的「纯文字版」「检查」等部分不要
  const tail = scope.search(/\n\s*#{0,4}\s*(?:[一二三四五六七八九十]+\s*[、.．]\s*)?(?:纯文字|检查|两项检查)/);
  if (tail > 0) scope = scope.slice(0, tail);
  else if (formal < 0) scope = scope.split(/纯文字版/)[0];

  const slash = /^[ \t]*(?:#{1,4}[ \t]*)?(?:\*\*)?0?([1-5])[ \t]*\/[ \t]*0?5(?:\*\*)?(?:[ \t　：:、.．]+(.*?))?[ \t]*$/gm;
  const zhang = /^[ \t]*(?:#{1,4}[ \t]*)?(?:[-*+][ \t]+)?(?:\*\*)?(?:【)?第[ \t]*([1-5一二三四五])[ \t]*张(?:图|贴图)?(?:】)?(?:\*\*)?[ \t]*(.*?)[ \t]*$/gm;

  let marks = dedupeLast(collect(scope, slash));
  let fromZhang = false;
  if (marks.length < 2) {
    const z = dedupeLast(collect(scope, zhang));
    if (z.length > marks.length) {
      marks = z;
      fromZhang = true;
    }
  }
  // 正式段落里没找到，再在全文里找一次
  if (marks.length < 2 && scope !== full) {
    const z = dedupeLast(collect(full.split(/纯文字/)[0], zhang));
    if (z.length > marks.length) {
      marks = z;
      fromZhang = true;
    }
  }

  const base = marks.length && marks[0].idx >= scope.length ? full : scope;
  const cards: WxCard[] = [];
  marks.forEach((mk, k) => {
    const src = base;
    const nextIdx = k + 1 < marks.length ? marks[k + 1].idx : src.length;
    let label = mk.label;
    if (fromZhang) label = "";
    cards.push(buildCard(mk.n, label, src.slice(mk.end, nextIdx)));
  });
  return cards.filter((c) => c.lines.length).slice(0, 5);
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

export interface CardOptions {
  theme: "plain" | "warm" | "lined";
  showCoverOnFirst: boolean;
  fontScale: number; // 0.85 到 1.2
}

export const CARD_W = 1080;
export const CARD_H = 1440;

interface Block {
  kind: "title" | "cover" | "para" | "gap";
  text: string;
}

const FONT_SERIF = '"Noto Serif CJK SC", "Songti SC", "STSong", serif';
const FONT_SANS = '"Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif';

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  const chars = [...text];
  const noStart = "，。、；：？！”’）》」』…,.!?;:)";
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      // 标点不放在行首
      if (noStart.includes(ch)) {
        line = test;
        continue;
      }
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  // 最后一行只剩一两个字时，从上一行匀几个字下来
  if (lines.length >= 2 && [...lines[lines.length - 1]].length <= 2) {
    const prev = [...lines[lines.length - 2]];
    const last = [...lines[lines.length - 1]];
    while (last.length < 4 && prev.length > 4) last.unshift(prev.pop()!);
    lines[lines.length - 2] = prev.join("");
    lines[lines.length - 1] = last.join("");
  }
  return lines;
}

/** 标题换行：能一行放下就一行；要换行时优先在逗号、冒号等标点后断开，并让两行长度接近，避免末尾只剩一两个字 */
function wrapTitle(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const t = text.trim();
  if (ctx.measureText(t).width <= maxWidth) return [t];
  const chars = [...t];
  const breakAfter = "，。！？；：、,!?;:";
  const noStart = "，。、；：？！”’）》」』…,.!?;:)";
  const cands: { at: number; punct: boolean; diff: number }[] = [];
  for (let k = 1; k < chars.length; k++) {
    const left = chars.slice(0, k).join("");
    const right = chars.slice(k).join("");
    if (ctx.measureText(left).width > maxWidth || ctx.measureText(right).width > maxWidth) continue;
    if (noStart.includes(chars[k])) continue;
    const punct = breakAfter.includes(chars[k - 1]);
    const rl = [...right.replace(/[\s，。！？]/g, "")].length;
    if (rl <= 1 && !punct) continue;
    cands.push({ at: k, punct, diff: Math.abs([...left].length - [...right].length) + (rl <= 2 ? 6 : 0) });
  }
  if (cands.length) {
    const puncts = cands.filter((c) => c.punct);
    const pool = puncts.length ? puncts : cands;
    pool.sort((a, b) => a.diff - b.diff);
    const k = pool[0].at;
    return [chars.slice(0, k).join("").trim(), chars.slice(k).join("").trim()];
  }
  // 两行放不下时，退回普通换行
  return wrap(ctx, t, maxWidth);
}

function themeColors(theme: CardOptions["theme"]) {
  if (theme === "warm") return { bg: "#fbf1df", ink: "#2f2924", sub: "#8a6a52", accent: "#b5502f", line: "#ead9bf" };
  if (theme === "lined") return { bg: "#fffdf8", ink: "#2b2b2b", sub: "#8b847a", accent: "#b5502f", line: "#ece3d4" };
  return { bg: "#ffffff", ink: "#262626", sub: "#9a948c", accent: "#b5502f", line: "#eeeeee" };
}

/** 把标题、封面文案和正文排成若干张 3:4 卡片，返回每张卡片的 canvas */
export function renderCards(
  story: { title: string; cover: string; body: string },
  opt: CardOptions,
): HTMLCanvasElement[] {
  const colors = themeColors(opt.theme);
  const padX = 96;
  const padTop = 120;
  const padBottom = 130;
  const maxW = CARD_W - padX * 2;
  const bodySize = Math.round(40 * opt.fontScale);
  const bodyLH = Math.round(bodySize * 1.75);
  const paraGap = Math.round(bodySize * 0.55);

  const measure = document.createElement("canvas").getContext("2d")!;

  const blocks: Block[] = [];
  if (story.title) blocks.push({ kind: "title", text: story.title });
  if (opt.showCoverOnFirst && story.cover) blocks.push({ kind: "cover", text: story.cover });
  const paras = story.body.split("\n").map((p) => p.trim()).filter(Boolean);
  paras.forEach((p) => blocks.push({ kind: "para", text: p }));

  type Line = { text: string; kind: Block["kind"]; size: number; lh: number; font: string; color: string; gapBefore: number };
  const lines: Line[] = [];
  blocks.forEach((b, idx) => {
    if (b.kind === "title") {
      const size = Math.round(60 * opt.fontScale);
      measure.font = "700 " + size + "px " + FONT_SERIF;
      wrapTitle(measure, b.text, maxW).forEach((t, k) =>
        lines.push({ text: t, kind: "title", size, lh: Math.round(size * 1.45), font: "700 " + size + "px " + FONT_SERIF, color: colors.ink, gapBefore: k === 0 ? 0 : 0 }),
      );
    } else if (b.kind === "cover") {
      const size = Math.round(36 * opt.fontScale);
      measure.font = "400 " + size + "px " + FONT_SANS;
      wrap(measure, b.text, maxW - 36).forEach((t, k) =>
        lines.push({ text: t, kind: "cover", size, lh: Math.round(size * 1.6), font: "400 " + size + "px " + FONT_SANS, color: colors.sub, gapBefore: k === 0 ? 28 : 0 }),
      );
      lines.push({ text: "", kind: "gap", size: 0, lh: 36, font: "", color: "", gapBefore: 0 });
    } else {
      measure.font = "400 " + bodySize + "px " + FONT_SERIF;
      wrap(measure, b.text, maxW).forEach((t, k) =>
        lines.push({ text: t, kind: "para", size: bodySize, lh: bodyLH, font: "400 " + bodySize + "px " + FONT_SERIF, color: colors.ink, gapBefore: k === 0 && idx > 0 ? paraGap : 0 }),
      );
    }
  });

  // 分页
  const pages: Line[][] = [];
  let cur: Line[] = [];
  let y = padTop;
  const bottom = CARD_H - padBottom;
  for (const ln of lines) {
    const need = ln.lh + (cur.length ? ln.gapBefore : 0);
    if (y + need > bottom && cur.length) {
      pages.push(cur);
      cur = [];
      y = padTop;
    }
    cur.push(ln);
    y += ln.lh + (cur.length > 1 ? ln.gapBefore : 0);
  }
  if (cur.length) pages.push(cur);
  if (!pages.length) pages.push([]);

  return pages.map((page, pi) => {
    const canvas = document.createElement("canvas");
    canvas.width = CARD_W;
    canvas.height = CARD_H;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    if (opt.theme === "lined") {
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 2;
      for (let yy = padTop + bodyLH; yy < CARD_H - padBottom + 20; yy += bodyLH) {
        ctx.beginPath();
        ctx.moveTo(padX - 20, yy);
        ctx.lineTo(CARD_W - padX + 20, yy);
        ctx.stroke();
      }
    }
    if (opt.theme === "warm") {
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 3;
      ctx.strokeRect(48, 48, CARD_W - 96, CARD_H - 96);
    }

    let yy = padTop;
    page.forEach((ln, k) => {
      if (k > 0) yy += ln.gapBefore;
      if (ln.kind === "gap") {
        // 封面文案下面一条细分隔线
        ctx.strokeStyle = colors.line;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(padX, yy + 10);
        ctx.lineTo(padX + 120, yy + 10);
        ctx.stroke();
        yy += ln.lh;
        return;
      }
      ctx.font = ln.font;
      ctx.fillStyle = ln.color;
      ctx.textBaseline = "top";
      if (ln.kind === "cover") {
        if (k === 0 || page[k - 1].kind !== "cover") {
          ctx.fillStyle = colors.accent;
          ctx.fillRect(padX, yy + 6, 6, ln.lh - 12);
        }
        ctx.fillStyle = ln.color;
        ctx.fillText(ln.text, padX + 30, yy);
      } else {
        ctx.fillText(ln.text, padX, yy);
      }
      yy += ln.lh;
      if (ln.kind === "title" && (k === page.length - 1 || page[k + 1].kind !== "title")) {
        // 标题下的短横线
      }
    });

    // 页脚
    ctx.font = "400 28px " + FONT_SANS;
    ctx.fillStyle = colors.sub;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(pi + 1 + " / " + pages.length, CARD_W - padX - ctx.measureText(pi + 1 + " / " + pages.length).width, CARD_H - 70);
    if (pi === 0 && story.title) {
      ctx.fillText("短篇故事", padX, CARD_H - 70);
    }
    return canvas;
  });
}

export function canvasToBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("导出失败"))), "image/png"));
}

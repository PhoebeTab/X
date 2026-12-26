export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadText(text: string, filename: string) {
  downloadBlob(new Blob([text], { type: "text/markdown;charset=utf-8" }), filename);
}

export function safeName(s: string) {
  return s.replace(/[\\/:*?"<>|\n]/g, "").trim() || "未命名";
}

/** 正文可见字符数（含标点，不含空白），和教程里番茄的统计口径接近 */
export function countChars(s: string) {
  return [...s.replace(/\s/g, "")].length;
}

/** 小红书口径：只数汉字、字母和数字 */
export function countWords(s: string) {
  return [...s.replace(/[^\p{L}\p{N}]/gu, "")].length;
}

export function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

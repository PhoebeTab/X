import JSZip from "jszip";
import { downloadBlob, safeName } from "./util";

export interface ZipEntry {
  name: string;
  content: string | Blob;
}

export async function downloadZip(filename: string, entries: ZipEntry[]) {
  const zip = new JSZip();
  for (const e of entries) {
    if (typeof e.content === "string") {
      if (!e.content.trim()) continue;
      zip.file(e.name, e.content);
    } else {
      zip.file(e.name, e.content);
    }
  }
  const blob = await zip.generateAsync({ type: "blob" });
  downloadBlob(blob, safeName(filename.replace(/\.zip$/, "")) + ".zip");
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [head, b64] = dataUrl.split(",");
  const mime = head.match(/data:([^;]+)/)?.[1] ?? "image/png";
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

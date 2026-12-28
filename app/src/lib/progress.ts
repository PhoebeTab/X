import { isMarked } from "./marks";

interface SavedProject {
  steps?: Record<string, { output?: string }>;
  inputs?: Record<string, unknown>;
}

function readProject(key: string): SavedProject | null {
  try {
    const raw = localStorage.getItem("phoebetab-x:" + key);
    if (!raw) return null;
    return JSON.parse(raw) as SavedProject;
  } catch {
    return null;
  }
}

function stepText(p: SavedProject | null, id: string) {
  return p?.steps?.[id]?.output?.trim() ?? "";
}

export interface ModuleProgress {
  done: number;
  total: number;
  label: string;
  state: "todo" | "doing" | "done";
}

function pack(done: number, total: number): ModuleProgress {
  if (done <= 0) return { done, total, label: "未开始", state: "todo" };
  if (done >= total) return { done, total, label: "已做完", state: "done" };
  return { done, total, label: "做到第 " + done + "/" + total + " 步", state: "doing" };
}

export function moduleProgress(no: string): ModuleProgress {
  if (no === "03") {
    try {
      const raw = localStorage.getItem("phoebetab-x:m03");
      if (!raw) return pack(0, 1);
      const s = JSON.parse(raw) as { items?: { status?: string }[]; output?: string; log?: unknown[] };
      const items = s.items ?? [];
      if (!items.length && !(s.output || "").trim() && !(s.log || []).length) return pack(0, 1);
      if (!items.length) return pack(0, 1);
      const finished = items.filter((it) => it.status && it.status !== "待确认" && it.status !== "待写").length;
      if (finished >= items.length && items.length > 0) return { done: finished, total: items.length, label: "已做完", state: "done" };
      return { done: finished, total: items.length, label: "做到第 " + finished + "/" + items.length + " 篇", state: "doing" };
    } catch {
      return pack(0, 1);
    }
  }

  const totals: Record<string, string[]> = {
    "01": ["s1", "s2", "s3", "s4", "s5", "s6", "s7"],
    "02": ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"],
    "04": ["s1", "s2", "s3", "s4", "s5"],
    "05": ["s1", "s2", "s3", "s4", "s5", "s6"],
    "06": ["s1", "s2", "s3", "s4", "s5", "s6", "s7"],
    "07": ["s1", "s2", "s3", "s4", "s5", "s6"],
  };
  const ids = totals[no] ?? [];
  const p = readProject("m" + no);
  const localDone: Record<string, string> = { "02": "s8", "05": "s6", "06": "s7", "07": "s6" };
  let done = 0;
  ids.forEach((id) => {
    if (localDone[no] === id) {
      if (isMarked("m" + no + ":" + id)) done += 1;
      return;
    }
    if (no === "04" && id === "s5") {
      if (stepText(p, "s1") || stepText(p, "s3")) done += 1;
      return;
    }
    if (stepText(p, id)) done += 1;
  });
  return pack(done, ids.length);
}

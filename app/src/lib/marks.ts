import { loadJSON, saveJSON } from "./storage";

const KEY = "marks";

export function loadMarks(): Record<string, boolean> {
  return loadJSON<Record<string, boolean>>(KEY, {});
}

export function isMarked(id: string) {
  return !!loadMarks()[id];
}

export function setMark(id: string) {
  const marks = loadMarks();
  if (marks[id]) return;
  marks[id] = true;
  saveJSON(KEY, marks);
  window.dispatchEvent(new Event("phoebetab-marks"));
}

export function clearMarks(prefix: string) {
  const marks = loadMarks();
  let changed = false;
  Object.keys(marks).forEach((k) => {
    if (k.startsWith(prefix)) {
      delete marks[k];
      changed = true;
    }
  });
  if (changed) {
    saveJSON(KEY, marks);
    window.dispatchEvent(new Event("phoebetab-marks"));
  }
}

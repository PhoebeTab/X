import { useMemo, type ReactNode } from "react";
import { MODE_LABEL, WEB_CHATS } from "../lib/settings";
import { copyText, downloadText } from "../lib/util";
import { downloadZip, type ZipEntry } from "../lib/zip";
import { modeBadgeClass } from "./Header";
import { useSettings } from "./SettingsContext";
import { useProject, useRunner } from "./useProject";
import { CopyPromptButton, DoneStamp, PhoebeNote } from "./Bits";
import { noteFor } from "../lib/notes";
import { clearMarks, isMarked } from "../lib/marks";

export interface StepDef {
  id: string;
  name: string;
  desc: string;
  /** local 表示这一步不调用 AI，只在浏览器里排版或导出 */
  kind?: "ai" | "local";
  prompt?: (get: (id: string) => string, inputs: any) => string;
  demo?: (get: (id: string) => string, inputs: any) => string;
  /** 自定义这一步的内容，放在结果框下面 */
  extra?: (ctx: StepCtx) => ReactNode;
  /** local 步骤的整块内容 */
  render?: (ctx: StepCtx) => ReactNode;
  doneWhen?: (get: (id: string) => string) => boolean;
}

export interface StepCtx {
  get: (id: string) => string;
  setOutput: (id: string, v: string) => void;
  inputs: Record<string, unknown>;
}

export interface PipelineProps<I extends object> {
  storageKey: string;
  no: string;
  title: string;
  subtitle: string;
  tutorialUrl: string;
  postUrl: string;
  defaults: I;
  steps: StepDef[];
  renderInputs: (inputs: I, setInputs: (patch: Partial<I>) => void, ctx: { get: (id: string) => string; setOutput: (id: string, v: string) => void }) => ReactNode;
  exportName: string;
  extraZipFiles?: (get: (id: string) => string, inputs: I) => ZipEntry[] | Promise<ZipEntry[]>;
}

export function Pipeline<I extends object>(props: PipelineProps<I>) {
  const { storageKey, no, title, subtitle, tutorialUrl, postUrl, defaults, steps, renderInputs, exportName } = props;
  const { mode, settings, openSettings, toast } = useSettings();
  const { state, setInputs, setOutput, setCurrent, reset } = useProject<I>(storageKey, defaults, steps[0].id);
  const runner = useRunner();

  const get = (id: string) => state.steps[id]?.output ?? "";
  const cur = steps.find((s) => s.id === state.current) ?? steps[0];
  const idx = steps.indexOf(cur);
  const out = get(cur.id);
  const isLocal = cur.kind === "local";
  const isRunning = runner.running === cur.id;
  const isDone = (s: StepDef) => (s.doneWhen ? s.doneWhen(get) : !!get(s.id).trim()) || isMarked(storageKey + ":" + s.id);
  const doneCount = steps.filter(isDone).length;

  const prompt = useMemo(() => (cur.prompt ? cur.prompt(get, state.inputs) : ""), [cur, state.steps, state.inputs]);
  const ctx: StepCtx = { get, setOutput: (id, v) => setOutput(id, v), inputs: state.inputs as Record<string, unknown> };

  const copy = async (text: string, msg: string) => {
    toast((await copyText(text)) ? msg : "复制失败，可以手动选中复制");
  };

  const runStep = () => {
    if (!cur.prompt) return;
    if (out.trim() && !window.confirm("这一步已经有内容了。重新运行会覆盖现在的内容，要继续吗？")) return;
    runner.run(cur.id, cur.prompt(get, state.inputs), () => (cur.demo ? cur.demo!(get, state.inputs) : ""), (text, isDemo) => setOutput(cur.id, text, isDemo));
  };

  const saveAndNext = () => {
    if (idx < steps.length - 1) setCurrent(steps[idx + 1].id);
    toast(out.trim() ? "已保存" : "这一步还是空的，记得把回复贴进来");
  };

  const md = () => {
    const lines = ["# " + no + " " + title + " · 工作台导出", ""];
    const inp = state.inputs as Record<string, unknown>;
    Object.entries(inp).forEach(([k, v]) => {
      if (typeof v === "string" || typeof v === "number") lines.push("- " + k + "：" + String(v || "（未填）"));
    });
    lines.push("");
    steps.forEach((s, i) => {
      const o = get(s.id);
      if (!o.trim()) return;
      lines.push("## 第 " + (i + 1) + " 步：" + s.name, "", o.trim(), "");
    });
    return lines.join("\n");
  };

  const exportMd = () => {
    downloadText(md(), exportName + ".md");
    toast("已导出 Markdown");
  };

  const exportZip = async () => {
    const entries: ZipEntry[] = [{ name: exportName + ".md", content: md() }];
    steps.forEach((s, i) => {
      const o = get(s.id);
      if (o.trim()) entries.push({ name: String(i + 1).padStart(2, "0") + "-" + s.name.replace(/[\\/:*?"<>|]/g, "") + ".md", content: o.trim() + "\n" });
      if (s.prompt) entries.push({ name: "提示词/" + String(i + 1).padStart(2, "0") + "-" + s.name.replace(/[\\/:*?"<>|]/g, "") + ".txt", content: s.prompt(get, state.inputs) });
    });
    if (props.extraZipFiles) entries.push(...(await props.extraZipFiles(get, state.inputs)));
    await downloadZip(exportName, entries);
    toast("已导出 ZIP");
  };

  const anyOutput = steps.some((s) => !!get(s.id).trim());

  return (
    <main className="wrap">
      <div className="module-head">
        <div className="crumb">
          <a href="#/">工作台</a>
          <span>/</span>
          <span>{no} {title}</span>
        </div>
        <div className="module-title">
          <div>
            <h1>{no} · {title}</h1>
            <p>{subtitle}</p>
          </div>
          <div className="module-links">
            <a className="btn btn-sm" href={tutorialUrl} target="_blank" rel="noreferrer">看教程 {no} 全文</a>
            <a className="btn btn-sm" href={postUrl} target="_blank" rel="noreferrer">X 原文</a>
            <button className="btn btn-sm" onClick={exportMd} disabled={!anyOutput}>导出 Markdown</button>
            <button className="btn btn-sm" onClick={exportZip} disabled={!anyOutput}>导出 ZIP</button>
          </div>
        </div>
      </div>

      <div className="layout">
        <aside className="side">
          <div className="panel panel-pad side-progress">
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "var(--ink-2)", marginBottom: 8 }}>
              <span>进度</span>
              <span>{doneCount} / {steps.length} 步</span>
            </div>
            <div className="progress"><i style={{ width: (doneCount / steps.length) * 100 + "%" }} /></div>
          </div>
          <div className="panel side-steps">
            <ul className="steps">
              {steps.map((s, i) => {
                const done = isDone(s);
                return (
                  <li key={s.id}>
                    <button className={"step-item" + (s.id === cur.id ? " active" : "") + (done ? " done" : "")} onClick={() => setCurrent(s.id)}>
                      <span className="step-num">{done ? "✓" : i + 1}</span>
                      <span>
                        <div className="step-name">{s.name}</div>
                        <div className="step-meta">{done ? (s.kind === "local" ? "可以用了" : "已完成，可修改") : s.kind === "local" ? "浏览器里完成" : "还没完成"}</div>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="panel panel-pad side-mode" style={{ fontSize: 13, color: "var(--ink-2)" }}>
            <span className={"badge " + modeBadgeClass(mode)}><span className="dot" />{MODE_LABEL[mode]}</span>
            <p style={{ margin: "8px 0 0" }}>
              {mode === "demo" && "现在每一步给出的都是样稿，方便你先熟悉流程。"}
              {mode === "web" && "复制每一步的提示词去聊天窗口，把回复贴回来，再进入下一步。"}
              {mode === "api" && ("当前模型：" + (settings.model || "未填") + (settings.apiKey ? "" : "，还没填 Key"))}
            </p>
            <button className="btn btn-sm" style={{ marginTop: 10 }} onClick={openSettings}>切换用法</button>
          </div>
        </aside>

        <section className="main">
          <div className="panel">
            <div className="panel-pad">{renderInputs(state.inputs, setInputs, { get, setOutput: (id, v) => setOutput(id, v) })}</div>
          </div>

          <div className="panel">
            <div className="step-panel-head">
              <div>
                <div className="step-kicker">第 {idx + 1} 步 / 共 {steps.length} 步</div>
                <h2>{cur.name}</h2>
                <p className="step-desc">{cur.desc}</p>
                <PhoebeNote text={noteFor(no, cur.id)} />
              </div>
            </div>

            {isLocal ? (
              <div style={{ paddingTop: 14 }}>{cur.render ? cur.render(ctx) : null}</div>
            ) : (
              <>
                {mode === "web" ? (
                  <div className="web-step">
                    <div className="web-step-main">
<CopyPromptButton prompt={prompt} />
                      <span className="web-step-hint">提示词已经把你填的内容和前面几步的结果拼好了。</span>
                    </div>
                    <div className="chat-links">
                      <span>打开聊天窗口：</span>
                      {WEB_CHATS.map((c) => (
                        <a key={c.name} className="btn btn-sm" href={c.url} target="_blank" rel="noreferrer">{c.name} ↗</a>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="toolbar">
                    {isRunning ? (
                      <button className="btn" onClick={runner.stop} disabled={mode === "demo"}>停止</button>
                    ) : (
                      <button className="btn btn-primary" onClick={runStep}>{out ? "重新运行这一步" : "运行这一步"}</button>
                    )}
                    <button className="btn" onClick={() => copy(prompt, "完整提示词已复制，可以去聊天窗口用")}>复制完整提示词去聊天窗口用</button>
                    <button className="btn" disabled={!out} onClick={() => copy(out, "这一步的结果已复制")}>复制结果</button>
                    <span className="spacer" />
                    {out && <button className="btn btn-ghost btn-sm" onClick={() => setOutput(cur.id, "")}>清空这一步</button>}
                  </div>
                )}

                {idx > 0 && !get(steps[idx - 1].id).trim() && steps[idx - 1].kind !== "local" && !out && (
                  <div style={{ padding: "0 20px 12px" }}>
                    <div className="notice">上一步还没有结果。可以先回去完成上一步，也可以直接把上一步的内容贴进提示词里用。</div>
                  </div>
                )}

                {runner.error && runner.running === null && (
                  <div className="error-box">
                    {runner.error}
                    <div style={{ marginTop: 8 }}>
                      <button className="btn btn-sm" onClick={() => copy(prompt, "完整提示词已复制，可以去聊天窗口用")}>复制完整提示词去聊天窗口用</button>
                    </div>
                  </div>
                )}

                <div className="editor">
                  {isRunning ? (
                    <textarea className="output streaming" readOnly value={runner.streamText || "正在准备…"} />
                  ) : (
                    <textarea
                      className="output"
                      value={out}
                      placeholder={mode === "web" ? "把聊天窗口里的回复贴在这里，可以随意修改。" : "点上面的按钮，结果会出现在这里。结果出来以后可以直接改，下一步会用你改过的版本。"}
                      onChange={(e) => setOutput(cur.id, e.target.value)}
                      spellCheck={false}
                    />
                  )}
                </div>

                {mode === "web" && (
                  <div className="toolbar" style={{ paddingTop: 0 }}>
                    <button className="btn btn-primary" onClick={saveAndNext}>保存并进入下一步</button>
                    <button className="btn" disabled={!out} onClick={() => copy(out, "这一步的结果已复制")}>复制结果</button>
                    <span className="spacer" />
                    {out && <button className="btn btn-ghost btn-sm" onClick={() => setOutput(cur.id, "")}>清空这一步</button>}
                  </div>
                )}

                <div className="status-line">
                  <span>内容会自动存在这个浏览器里，下次打开还在。</span>
                  {out && <span>本步约 {[...out.replace(/\s/g, "")].length} 字</span>}
                  {state.steps[cur.id]?.demo && out && <span>演示样稿</span>}
                </div>

                {cur.extra ? cur.extra(ctx) : null}

                <details className="prompt">
                  <summary>看看这一步会发给 AI 的完整提示词</summary>
                  <pre>{prompt}</pre>
                </details>
              </>
            )}
          </div>

          <div className="nav-row">
            <button className="btn" disabled={idx === 0} onClick={() => setCurrent(steps[idx - 1].id)}>上一步</button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                if (window.confirm("清空 " + no + " 的所有步骤和填写内容？")) {
                  reset();
                  clearMarks(storageKey + ":");
                }
              }}
            >
              重新开始 {no}
            </button>
            <button className="btn" disabled={idx === steps.length - 1} onClick={() => setCurrent(steps[idx + 1].id)}>下一步</button>
          </div>
        </section>
      </div>
      <DoneStamp show={doneCount === steps.length && steps.length > 0} />
    </main>
  );
}

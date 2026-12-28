import { useMemo, useState } from "react";
import { useSettings } from "../components/SettingsContext";
import { ModePanel, WebStepBar } from "../components/WebStepBar";
import { useProject, useRunner } from "../components/useProject";
import {
  DEFAULT_INPUTS_01,
  prompt01Step1,
  prompt01Step2,
  prompt01Step3,
  prompt01Step4,
  prompt01Step5,
  prompt01Step6,
  prompt01Step7,
  type Inputs01,
} from "../data/prompts01";
import { demo01Step1, demo01Step2, demo01Step3, demo01Step4, demo01Step5, demo01Step6, demo01Step7 } from "../data/demo01";
import { generateImage } from "../lib/llm";
import { copyText, countChars, downloadText } from "../lib/util";
import { downloadZip } from "../lib/zip";
import { DoneStamp, EmptyPaper, PhoebeNote } from "../components/Bits";
import { noteFor } from "../lib/notes";

const TUTORIAL = "https://github.com/PhoebeTab/X/blob/main/tutorials/01-别让AI闲着，跟我一起搞个副业.md";
const POST = "https://x.com/PhoebeTab/status/2127350933034283319";

const STEPS = [
  { id: "s1", name: "建文稿库结构与写作规则", desc: "先把存稿的地方和写作规则整理好。以后想故事、写正文，都按这份规则来。" },
  { id: "s2", name: "整批选题与九节大纲规划", desc: "一次规划这一批的选题，每篇都有标题、引擎和九节大纲。先规划，不急着写正文。" },
  { id: "s3", name: "审规划与调整", desc: "换个角度挑挑规划的毛病，看看哪里接不上，再按小改法调整。" },
  { id: "s4", name: "写正文", desc: "按确认过的规划写一篇。正文分 9 节，三次反转，8000 至 12000 字。" },
  { id: "s5", name: "读者角度审稿", desc: "让 AI 当一个普通读者，说说哪里想接着看，哪里想跳过。这一步只评价，不改稿。" },
  { id: "s6", name: "局部改稿", desc: "只改读者指出的问题，不从头重写。原稿没问题的话，这一步可以跳过。" },
  { id: "s7", name: "整理成品", desc: "整理简介、试读断点、8 个标签和 600×800 竖版封面提示词，列好要保存的文件。" },
];

function extractCoverPrompt(text: string) {
  const m = text.match(/【封面提示词】\s*([\s\S]*?)(?=\n【|$)/);
  if (m) return m[1].trim();
  const m2 = text.match(/封面提示词定稿\s*\n+([\s\S]*?)(?=\n##|$)/);
  return m2 ? m2[1].trim() : "";
}

function bodyOf(text: string) {
  const s = text.indexOf("【正文】");
  if (s < 0) return "";
  const e = text.indexOf("（完）", s);
  return text.slice(s + 4, e < 0 ? undefined : e);
}

export function Module01() {
  const { settings, demo, web, mode, toast } = useSettings();
  const { state, setInputs, setOutput, setCurrent, reset } = useProject<Inputs01>("m01", DEFAULT_INPUTS_01, "s1");
  const runner = useRunner();
  const [storyNo, setStoryNo] = useState(() => {
    try {
      return localStorage.getItem("phoebetab-x:m01-storyNo") || "001";
    } catch {
      return "001";
    }
  });
  const [coverImg, setCoverImg] = useState("");
  const [coverErr, setCoverErr] = useState("");
  const [coverBusy, setCoverBusy] = useState(false);

  const changeStoryNo = (v: string) => {
    setStoryNo(v);
    try {
      localStorage.setItem("phoebetab-x:m01-storyNo", v);
    } catch {
      // ignore
    }
  };
  const inputs = state.inputs;
  const cur = STEPS.find((s) => s.id === state.current) ?? STEPS[0];
  const idx = STEPS.indexOf(cur);
  const out = state.steps[cur.id]?.output ?? "";
  const isRunning = runner.running === cur.id;
  const doneCount = STEPS.filter((s) => state.steps[s.id]?.output?.trim()).length;

  const get = (id: string) => state.steps[id]?.output ?? "";
  const plan = get("s3") || get("s2");
  const draft = get("s4");
  const finalDraft = get("s6") || get("s4");

  const prompt = useMemo(() => {
    switch (cur.id) {
      case "s1": return prompt01Step1(inputs);
      case "s2": return prompt01Step2(inputs, get("s1"));
      case "s3": return prompt01Step3(get("s1"), get("s2"));
      case "s4": return prompt01Step4(inputs, get("s1"), plan, storyNo);
      case "s5": return prompt01Step5(draft);
      case "s6": return prompt01Step6(get("s1"), draft, get("s5"));
      default: return prompt01Step7(inputs, plan, finalDraft);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur.id, inputs, state.steps, storyNo]);

  const demoText = () => {
    switch (cur.id) {
      case "s1": return demo01Step1(inputs);
      case "s2": return demo01Step2(inputs);
      case "s3": return demo01Step3(inputs, get("s2"));
      case "s4": return demo01Step4(inputs);
      case "s5": return demo01Step5();
      case "s6": return demo01Step6(inputs, draft);
      default: return demo01Step7(inputs, finalDraft);
    }
  };

  const prevMissing = idx > 0 && !get(STEPS[idx - 1].id).trim() && !(cur.id === "s7" && draft.trim());

  const runStep = () => {
    if (out.trim() && !window.confirm("这一步已经有内容了。重新运行会覆盖现在的内容，要继续吗？")) return;
    runner.run(cur.id, prompt, demoText, (text, isDemo) => setOutput(cur.id, text, isDemo));
  };

  const copy = async (text: string, msg: string) => {
    toast((await copyText(text)) ? msg : "复制失败，可以手动选中复制");
  };

  const exportAll = () => {
    const lines = [
      "# 01 番茄短篇 · 工作台导出",
      "",
      "- 笔名：" + (inputs.penName || "（未填）"),
      "- 喜欢写的题材：" + (inputs.likes || "（未填）"),
      "- 不想碰的题材：" + (inputs.dislikes || "（未填）"),
      "- 热点偏好：" + (inputs.hot || "（未填）"),
      "- 规划篇数：" + inputs.count,
      "",
    ];
    STEPS.forEach((s, i) => {
      const o = get(s.id);
      if (!o.trim()) return;
      lines.push("## 第 " + (i + 1) + " 步：" + s.name, "", o.trim(), "");
    });
    downloadText(lines.join("\n"), "01-番茄短篇-工作台导出.md");
    toast("已导出 Markdown");
  };

  const exportZip = async () => {
    const entries: { name: string; content: string }[] = [];
    const promptOf = (id: string) => {
      switch (id) {
        case "s1": return prompt01Step1(inputs);
        case "s2": return prompt01Step2(inputs, get("s1"));
        case "s3": return prompt01Step3(get("s1"), get("s2"));
        case "s4": return prompt01Step4(inputs, get("s1"), plan, storyNo);
        case "s5": return prompt01Step5(draft);
        case "s6": return prompt01Step6(get("s1"), draft, get("s5"));
        default: return prompt01Step7(inputs, plan, finalDraft);
      }
    };
    STEPS.forEach((s, i) => {
      const o = get(s.id);
      if (o.trim()) entries.push({ name: String(i + 1).padStart(2, "0") + "-" + s.name + ".md", content: o.trim() + "\n" });
      entries.push({ name: "提示词/" + String(i + 1).padStart(2, "0") + "-" + s.name + ".txt", content: promptOf(s.id) });
    });
    await downloadZip("01-番茄短篇-工作台导出", entries);
    toast("已导出 ZIP");
  };

  const coverPrompt = extractCoverPrompt(get("s7")) || extractCoverPrompt(finalDraft);

  const makeCover = async () => {
    setCoverErr("");
    setCoverBusy(true);
    try {
      const url = await generateImage(settings, coverPrompt, "1024x1536");
      setCoverImg(url);
    } catch (e) {
      setCoverErr((e as Error).message);
    } finally {
      setCoverBusy(false);
    }
  };

  const bodyChars = cur.id === "s4" || cur.id === "s6" ? countChars(bodyOf(out)) : 0;

  return (
    <main className="wrap">
      <div className="module-head">
        <div className="crumb">
          <a href="#/">工作台</a>
          <span>/</span>
          <span>01 番茄短篇</span>
        </div>
        <div className="module-title">
          <div>
            <h1>01 · 番茄短篇</h1>
            <p>用 AI 写番茄短故事，从建文稿库到整理成品，一共 7 步。</p>
          </div>
          <div className="module-links">
            <a className="btn btn-sm" href={TUTORIAL} target="_blank" rel="noreferrer">看教程 01 全文</a>
            <a className="btn btn-sm" href={POST} target="_blank" rel="noreferrer">X 原文</a>
            <button className="btn btn-sm" onClick={exportAll} disabled={doneCount === 0}>导出 Markdown</button>
            <button className="btn btn-sm" onClick={exportZip} disabled={doneCount === 0}>导出 ZIP</button>
          </div>
        </div>
      </div>

      <div className="layout">
        <aside className="side">
          <div className="panel panel-pad side-progress">
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "var(--ink-2)", marginBottom: 8 }}>
              <span>进度</span>
              <span>{doneCount} / {STEPS.length} 步</span>
            </div>
            <div className="progress"><i style={{ width: (doneCount / STEPS.length) * 100 + "%" }} /></div>
          </div>
          <div className="panel side-steps">
            <ul className="steps">
              {STEPS.map((s, i) => {
                const done = !!get(s.id).trim();
                return (
                  <li key={s.id}>
                    <button className={"step-item" + (s.id === cur.id ? " active" : "") + (done ? " done" : "")} onClick={() => setCurrent(s.id)}>
                      <span className="step-num">{done ? "✓" : i + 1}</span>
                      <span>
                        <div className="step-name">{s.name}</div>
                        <div className="step-meta">{done ? "已完成，可修改" : "还没运行"}</div>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="side-mode"><ModePanel /></div>
        </aside>

        <section className="main">
          <div className="panel">
            <div className="panel-pad">
              <h3>先填几项你自己的设定</h3>
              <div className="row">
                <div className="field">
                  <label>笔名</label>
                  <input type="text" value={inputs.penName} placeholder="发表时用的笔名" onChange={(e) => setInputs({ penName: e.target.value })} />
                </div>
                <div className="field">
                  <label>规划篇数（新手先试 3 篇，最多 20 篇）</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={inputs.count}
                    onChange={(e) => setInputs({ count: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })}
                  />
                </div>
              </div>
              <div className="row">
                <div className="field">
                  <label>喜欢写的题材</label>
                  <textarea rows={2} value={inputs.likes} onChange={(e) => setInputs({ likes: e.target.value })} />
                </div>
                <div className="field">
                  <label>不想碰的题材或情节</label>
                  <textarea rows={2} value={inputs.dislikes} onChange={(e) => setInputs({ dislikes: e.target.value })} />
                </div>
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>热点偏好（可选）</label>
                <input type="text" value={inputs.hot} placeholder="比如最近想写的节日、职业或话题，不填也行" onChange={(e) => setInputs({ hot: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="step-panel-head">
              <div>
                <div className="step-kicker">第 {idx + 1} 步 / 共 {STEPS.length} 步</div>
                <h2>{cur.name}</h2>
                <p className="step-desc">{cur.desc}</p>
                <PhoebeNote text={noteFor("01", cur.id)} />
              </div>
            </div>

            {web ? (
              <>
                <WebStepBar prompt={prompt} />
                {cur.id === "s4" && (
                  <div className="toolbar" style={{ paddingTop: 0 }}>
                    <label className="inline-field">
                      写第
                      <select value={storyNo} onChange={(e) => changeStoryNo(e.target.value)}>
                        {Array.from({ length: Math.max(1, Math.min(20, inputs.count)) }, (_, k) => String(k + 1).padStart(3, "0")).map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>
                      篇
                    </label>
                  </div>
                )}
              </>
            ) : (
            <div className="toolbar">
              {isRunning ? (
                <button className="btn" onClick={runner.stop} disabled={demo}>停止</button>
              ) : (
                <button className="btn btn-primary" onClick={runStep}>{out ? "重新运行这一步" : "运行这一步"}</button>
              )}
              {cur.id === "s4" && (
                <label className="inline-field">
                  写第
                  <select value={storyNo} onChange={(e) => changeStoryNo(e.target.value)}>
                    {Array.from({ length: Math.max(1, Math.min(20, inputs.count)) }, (_, k) => String(k + 1).padStart(3, "0")).map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                  篇
                </label>
              )}
              <button className="btn" onClick={() => copy(prompt, "完整提示词已复制，可以去聊天窗口用")}>复制完整提示词去聊天窗口用</button>
              <button className="btn" disabled={!out} onClick={() => copy(out, "这一步的结果已复制")}>复制结果</button>
              <span className="spacer" />
              {out && <button className="btn btn-ghost btn-sm" onClick={() => setOutput(cur.id, "")}>清空这一步</button>}
            </div>
            )}

            {prevMissing && !out && (
              <div style={{ padding: "0 20px 12px" }}>
                <div className="notice">上一步还没有结果。可以先回去跑上一步，也可以直接把上一步的内容贴进提示词里用。</div>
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
              ) : out || web ? (
                <textarea className="output" value={out} placeholder={web ? "把聊天窗口里的回复贴在这里，可以随意修改。" : ""} onChange={(e) => setOutput(cur.id, e.target.value)} spellCheck={false} />
              ) : (
                <EmptyPaper>
                  <div>
                    先从第 1 步开始。点「运行这一步」，结果会出现在这里。<br />
                    结果出来以后可以直接改，下一步会用你改过的版本。
                  </div>
                </EmptyPaper>
              )}
            </div>

            {web && (
              <div className="toolbar" style={{ paddingTop: 0 }}>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    if (idx < STEPS.length - 1) setCurrent(STEPS[idx + 1].id);
                    toast(out.trim() ? "已保存" : "这一步还是空的，记得把回复贴进来");
                  }}
                >
                  保存并进入下一步
                </button>
                <button className="btn" disabled={!out} onClick={() => copy(out, "这一步的结果已复制")}>复制结果</button>
                <span className="spacer" />
                {out && <button className="btn btn-ghost btn-sm" onClick={() => setOutput(cur.id, "")}>清空这一步</button>}
              </div>
            )}

            <div className="status-line">
              <span>内容会自动存在这个浏览器里，下次打开还在。</span>
              {out && <span>本步约 {[...out.replace(/\s/g, "")].length} 字</span>}
              {bodyChars > 0 && <span>正文约 {bodyChars} 字（含标点）</span>}
              {state.steps[cur.id]?.demo && out && <span>演示样稿</span>}
            </div>

            {cur.id === "s7" && out && (
              <div style={{ padding: "0 20px 18px" }}>
                <div className="panel-pad" style={{ border: "1px solid var(--line)", borderRadius: 12, background: "#fdfaf4" }}>
                  <h3>封面</h3>
                  {settings.imageEnabled && mode === "api" ? (
                    <>
                      <p style={{ margin: "0 0 8px", fontSize: 13.5, color: "var(--ink-2)" }}>已开启生图接口。建议先确认封面提示词，再出图。</p>
                      <button className="btn btn-sm" onClick={makeCover} disabled={coverBusy || !coverPrompt}>{coverBusy ? "正在出图…" : "按封面提示词出图"}</button>
                      {coverErr && <div className="error-box" style={{ margin: "10px 0 0" }}>{coverErr}</div>}
                      {coverImg && <img className="img-preview" src={coverImg} alt="封面预览" />}
                    </>
                  ) : (
                    <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-2)" }}>
                      现在没有开启生图，封面提示词已经整理在上面的结果里了。复制给会画图的 AI，记得核对竖版 3:4、600×800 像素，还有书名和笔名有没有错字。
                    </p>
                  )}
                  <div style={{ marginTop: 8 }}>
                    <button className="btn btn-sm" disabled={!coverPrompt} onClick={() => copy(coverPrompt, "封面提示词已复制")}>复制封面提示词</button>
                  </div>
                </div>
              </div>
            )}

            <details className="prompt">
              <summary>看看这一步会发给 AI 的完整提示词</summary>
              <pre>{prompt}</pre>
            </details>
          </div>

          <div className="nav-row">
            <button className="btn" disabled={idx === 0} onClick={() => setCurrent(STEPS[idx - 1].id)}>上一步</button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                if (window.confirm("清空 01 的所有步骤和填写内容？")) reset();
              }}
            >
              重新开始 01
            </button>
            <button className="btn" disabled={idx === STEPS.length - 1} onClick={() => setCurrent(STEPS[idx + 1].id)}>下一步</button>
          </div>
        </section>
      </div>
      <DoneStamp show={doneCount === STEPS.length} />
    </main>
  );
}

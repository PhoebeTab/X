import { useMemo } from "react";
import { CardPreview } from "../components/CardPreview";
import { useSettings } from "../components/SettingsContext";
import { ModePanel, WebStepBar } from "../components/WebStepBar";
import { useProject, useRunner } from "../components/useProject";
import { DEFAULT_INPUTS_04, DIRECTIONS_04, prompt04Step1, prompt04Step2, prompt04Step3, prompt04Step4, type Inputs04 } from "../data/prompts04";
import { demo04Step1, demo04Step2, demo04Step3, demo04Step4, parseStory04 } from "../data/demo04";
import { copyText, countWords, downloadText } from "../lib/util";
import { downloadZip } from "../lib/zip";
import { DoneStamp, EmptyPaper, PhoebeNote } from "../components/Bits";
import { noteFor } from "../lib/notes";

const TUTORIAL = "https://github.com/PhoebeTab/X/blob/main/tutorials/04-我发现了一个小红书的新玩法.md";
const POST = "https://x.com/PhoebeTab/status/2130670373037637659";

const STEPS = [
  { id: "s1", name: "写约 2000 字短篇", desc: "按你选的方向写一篇独立完结的短故事，交付标题、封面文案、标签和正文。" },
  { id: "s2", name: "独立读者审稿", desc: "让 AI 只当一个普通读者，说说愿不愿意读下去，最后挑出最影响阅读的三处。" },
  { id: "s3", name: "局部修改与近 5 篇查重", desc: "按审稿意见局部修改，不另写一篇。顺便和最近 5 篇比一比，看看有没有写成同一个故事。" },
  { id: "s4", name: "试读断点与商品图提示词", desc: "在全文 60% 到 75% 之间找一个适合结束免费试读的位置。想做个人售卖的话，再拿商品图提示词。" },
  { id: "s5", name: "3:4 卡片预览与导出", desc: "把标题和正文排成 3:4 的小红书卡片，在浏览器里预览，直接下载 PNG。" },
];

export function Module04() {
  const { demo, web, toast } = useSettings();
  const { state, setInputs, setOutput, setCurrent, reset } = useProject<Inputs04>("m04", DEFAULT_INPUTS_04, "s1");
  const runner = useRunner();

  const inputs = state.inputs;
  const cur = STEPS.find((s) => s.id === state.current) ?? STEPS[0];
  const idx = STEPS.indexOf(cur);
  const get = (id: string) => state.steps[id]?.output ?? "";
  const out = get(cur.id);
  const isRunning = runner.running === cur.id;

  const storySource = get("s3") || get("s1");
  const story = useMemo(() => parseStory04(storySource), [storySource]);
  const doneCount = STEPS.filter((s) => (s.id === "s5" ? !!story.body : !!get(s.id).trim())).length;

  const prompt = useMemo(() => {
    switch (cur.id) {
      case "s1": return prompt04Step1(inputs);
      case "s2": return prompt04Step2(get("s1"));
      case "s3": return prompt04Step3(get("s1"), get("s2"), inputs.recent);
      case "s4": return prompt04Step4(storySource);
      default: return "这一步在浏览器里排版，不需要调用 AI。\n\n标题：\n" + story.title + "\n\n正文：\n" + story.body;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur.id, inputs, state.steps]);

  const demoText = () => {
    switch (cur.id) {
      case "s1": return demo04Step1(inputs);
      case "s2": return demo04Step2();
      case "s3": return demo04Step3(get("s1"), inputs.recent);
      default: return demo04Step4(storySource);
    }
  };

  const runStep = () => {
    if (out.trim() && !window.confirm("这一步已经有内容了。重新运行会覆盖现在的内容，要继续吗？")) return;
    runner.run(cur.id, prompt, demoText, (text, isDemo) => setOutput(cur.id, text, isDemo));
  };

  const copy = async (text: string, msg: string) => {
    toast((await copyText(text)) ? msg : "复制失败，可以手动选中复制");
  };

  const allText = () => {
    const lines = ["# 04 小红书短篇图文 · 工作台导出", ""];
    STEPS.slice(0, 4).forEach((s, i) => {
      const o = get(s.id);
      if (o.trim()) lines.push("## 第 " + (i + 1) + " 步：" + s.name, "", o.trim(), "");
    });
    return lines.join("\n");
  };

  const exportZip = async () => {
    const promptOf = (id: string) => {
      if (id === "s1") return prompt04Step1(inputs);
      if (id === "s2") return prompt04Step2(get("s1"));
      if (id === "s3") return prompt04Step3(get("s1"), get("s2"), inputs.recent);
      return prompt04Step4(storySource);
    };
    const entries: { name: string; content: string }[] = [];
    STEPS.slice(0, 4).forEach((s, i) => {
      const safe = s.name.replace(/[\\/:*?"<>|]/g, "");
      const o = get(s.id);
      if (o.trim()) entries.push({ name: String(i + 1).padStart(2, "0") + "-" + safe + ".md", content: o.trim() + "\n" });
      entries.push({ name: "提示词/" + String(i + 1).padStart(2, "0") + "-" + safe + ".txt", content: promptOf(s.id) });
    });
    await downloadZip("04-小红书短篇图文-工作台导出", entries);
    toast("已导出 ZIP");
  };

  const words = story.body ? countWords(story.body) : 0;
  const dir = DIRECTIONS_04.find((d) => d.id === inputs.direction);

  return (
    <main className="wrap">
      <div className="module-head">
        <div className="crumb">
          <a href="#/">工作台</a>
          <span>/</span>
          <span>04 小红书短篇图文</span>
        </div>
        <div className="module-title">
          <div>
            <h1>04 · 小红书短篇图文</h1>
            <p>让 AI 写一篇两千字左右的短篇，审稿、查重以后，直接排成 3:4 卡片。</p>
          </div>
          <div className="module-links">
            <a className="btn btn-sm" href={TUTORIAL} target="_blank" rel="noreferrer">看教程 04 全文</a>
            <a className="btn btn-sm" href={POST} target="_blank" rel="noreferrer">X 原文</a>
            <button className="btn btn-sm" onClick={() => copy(allText(), "全部内容已复制")} disabled={!get("s1")}>复制全部</button>
            <button className="btn btn-sm" onClick={() => { downloadText(allText(), "04-小红书短篇图文-工作台导出.md"); toast("已导出 Markdown"); }} disabled={!get("s1")}>导出 Markdown</button>
            <button className="btn btn-sm" onClick={exportZip} disabled={!get("s1")}>导出 ZIP</button>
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
                const done = s.id === "s5" ? !!story.body : !!get(s.id).trim();
                return (
                  <li key={s.id}>
                    <button className={"step-item" + (s.id === cur.id ? " active" : "") + (done ? " done" : "")} onClick={() => setCurrent(s.id)}>
                      <span className="step-num">{done ? "✓" : i + 1}</span>
                      <span>
                        <div className="step-name">{s.name}</div>
                        <div className="step-meta">{done ? (s.id === "s5" ? "可以预览了" : "已完成，可修改") : "还没运行"}</div>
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
              <h3>这篇想写什么</h3>
              <div className="field">
                <label>创作方向</label>
                <div className="chips">
                  {DIRECTIONS_04.map((d) => (
                    <button key={d.id} className={"chip" + (inputs.direction === d.id ? " on" : "")} onClick={() => setInputs({ direction: d.id })} title={d.desc}>
                      {d.id === "free" ? d.name : d.id + " " + d.name}
                    </button>
                  ))}
                </div>
                {dir && <div className="hint">{dir.desc}</div>}
              </div>
              <div className="row">
                <div className="field">
                  <label>核心脑洞（可选，留空就让 AI 自己想）</label>
                  <textarea rows={3} value={inputs.idea} placeholder="比如：巷口的照相馆，能洗出明天的照片" onChange={(e) => setInputs({ idea: e.target.value })} />
                </div>
                <div className="field">
                  <label>最近写过的 5 篇记录（可选，用来查重）</label>
                  <textarea rows={3} value={inputs.recent} placeholder="每篇一行，写上异常机制、人物关系、反转和结尾" onChange={(e) => setInputs({ recent: e.target.value })} />
                </div>
              </div>
              <div className="field" style={{ marginBottom: 0, maxWidth: 220 }}>
                <label>本批篇数</label>
                <input type="number" min={1} max={10} value={inputs.count} onChange={(e) => setInputs({ count: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })} />
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="step-panel-head">
              <div>
                <div className="step-kicker">第 {idx + 1} 步 / 共 {STEPS.length} 步</div>
                <h2>{cur.name}</h2>
                <p className="step-desc">{cur.desc}</p>
                <PhoebeNote text={noteFor("04", cur.id)} />
              </div>
            </div>

            {cur.id !== "s5" ? (
              <>
                {web ? (
                  <WebStepBar prompt={prompt} />
                ) : (
                <div className="toolbar">
                  {isRunning ? (
                    <button className="btn" onClick={runner.stop} disabled={demo}>停止</button>
                  ) : (
                    <button className="btn btn-primary" onClick={runStep}>{out ? "重新运行这一步" : "运行这一步"}</button>
                  )}
                  <button className="btn" onClick={() => copy(prompt, "完整提示词已复制，可以去聊天窗口用")}>复制完整提示词去聊天窗口用</button>
                  <button className="btn" disabled={!out} onClick={() => copy(out, "这一步的结果已复制")}>复制结果</button>
                  <span className="spacer" />
                  {out && <button className="btn btn-ghost btn-sm" onClick={() => setOutput(cur.id, "")}>清空这一步</button>}
                </div>
                )}

                {idx > 0 && !get(STEPS[idx - 1].id).trim() && !out && (
                  <div style={{ padding: "0 20px 12px" }}>
                    <div className="notice">上一步还没有结果。可以先回去跑上一步，也可以直接把故事贴进来再继续。</div>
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
                  {(cur.id === "s1" || cur.id === "s3") && out && <span>正文约 {countWords(parseStory04(out).body)} 字（不含标点）</span>}
                  {state.steps[cur.id]?.demo && out && <span>演示样稿</span>}
                </div>

                <details className="prompt">
                  <summary>看看这一步会发给 AI 的完整提示词</summary>
                  <pre>{prompt}</pre>
                </details>
              </>
            ) : story.body ? (
              <>
                <div className="status-line" style={{ paddingTop: 12 }}>
                  <span>用的是{get("s3").trim() ? "第 3 步修改后的版本" : "第 1 步的初稿"}</span>
                  <span>正文约 {words} 字（不含标点）</span>
                  {get("s3").trim() && <span>如果想换回初稿，清空第 3 步就行</span>}
                </div>
                <CardPreview story={story} />
              </>
            ) : (
              <div className="editor" style={{ paddingTop: 16 }}>
                <EmptyPaper>
                  <div>
                    先从第 1 步开始。写出故事以后，这里就会自动排出 3:4 卡片。<br />
                    <button className="btn btn-sm" style={{ marginTop: 10 }} onClick={() => setCurrent("s1")}>去第 1 步</button>
                  </div>
                </EmptyPaper>
              </div>
            )}
          </div>

          <div className="nav-row">
            <button className="btn" disabled={idx === 0} onClick={() => setCurrent(STEPS[idx - 1].id)}>上一步</button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                if (window.confirm("清空 04 的所有步骤和填写内容？")) reset();
              }}
            >
              重新开始 04
            </button>
            <button className="btn" disabled={idx === STEPS.length - 1} onClick={() => setCurrent(STEPS[idx + 1].id)}>下一步</button>
          </div>
        </section>
      </div>
      <DoneStamp show={doneCount === STEPS.length} />
    </main>
  );
}

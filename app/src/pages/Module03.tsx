import { useEffect, useMemo, useState } from "react";
import { modeBadgeClass } from "../components/Header";
import { useSettings } from "../components/SettingsContext";
import { chat, LLMError } from "../lib/llm";
import { MODE_LABEL, WEB_CHATS } from "../lib/settings";
import { loadJSON, saveJSON } from "../lib/storage";
import { copyText, downloadText, sleep } from "../lib/util";
import { downloadZip } from "../lib/zip";
import { CopyPromptButton, DoneStamp, PhoebeNote } from "../components/Bits";
import { noteFor } from "../lib/notes";

const TUTORIAL = "https://github.com/PhoebeTab/X/blob/main/tutorials/03-让bot来做，你出去玩.md";
const POST = "https://x.com/PhoebeTab/status/2128090731277631746";

type Platform = "fanqie" | "yanyan";
type ItemStatus = "待确认" | "待写" | "已存稿" | "已审" | "定稿" | "封面完成";

interface Item {
  no: string;
  title: string;
  status: ItemStatus;
  text?: string;
  review?: string;
}

interface LogLine {
  cmd: string;
  role: string;
  text: string;
}

interface State03 {
  platform: Platform;
  rules: string;
  count: number;
  items: Item[];
  planConfirmed: boolean;
  coverConfirmed: boolean;
  readerNo: string;
  log: LogLine[];
  output: string;
  pending: "" | "plan" | "cover" | "write" | "reader" | "coverwork";
  pendingNos: string[];
}

const DEFAULT: State03 = {
  platform: "fanqie",
  rules: "",
  count: 6,
  items: [],
  planConfirmed: false,
  coverConfirmed: false,
  readerNo: "001",
  log: [],
  output: "",
  pending: "",
  pendingNos: [],
};

const ROLES = [
  { id: "lead", name: "项目统筹助手", desc: "接你的话，安排规划、派任务、核对进度，再向你汇报。" },
  { id: "writer", name: "写稿助手", desc: "拿着已确认的规划写稿，每次 2 到 3 篇，写完存好。" },
  { id: "reader", name: "读者审稿助手", desc: "你请它看哪篇，它就从读者角度说说感受，不改稿。" },
  { id: "cover", name: "封面助手", desc: "等你说「开始做封面」，才给已定稿的篇目准备封面。" },
];

const FANQIE_TITLES = ["三楼的雨伞架每晚多出一把伞", "小区快递柜凌晨两点亮了7格", "外婆的缝纫机每晚替人改短一厘米", "夜班公交的末班车多停了一站", "楼下修鞋摊只修走丢的那一步", "巷口早餐铺多收了一张旧饭票"];
const YANYAN_TITLES = ["那笔钱，每月五号到账", "还款记录上的名字", "外婆的存折少了一页", "没有署名的那封信", "母亲留下的一张车票", "最后一次家庭聚餐"];

const pad = (n: number) => String(n).padStart(3, "0");

function platformName(p: Platform) {
  return p === "fanqie" ? "番茄短篇" : "盐言故事";
}

function libraryName(p: Platform) {
  return p === "fanqie" ? "短故事文稿库" : "盐言故事文稿库";
}


function parsePlanTitles(text: string, count: number): { no: string; title: string }[] {
  const found: { no: string; title: string }[] = [];
  const seen = new Set<string>();
  const push = (no: string, title: string) => {
    const n = String(Number(no)).padStart(3, "0");
    let t = title.replace(/\*\*/g, "").replace(/^[《「]|[》」]$/g, "").replace(/★/g, "").trim();
    if (!t || /^第\s*\d+\s*篇$/.test(t) || /^(标题|状态|编号)$/.test(t)) return;
    if (seen.has(n)) return;
    seen.add(n);
    found.push({ no: n, title: t });
  };
  for (const line of text.split("\n")) {
    const t = line.trim();
    const row = t.match(/^\|\s*0*(\d{1,3})\s*\|\s*([^|]+?)\s*\|/);
    if (row) {
      push(row[1], row[2]);
      continue;
    }
    const listed = t.match(/^(?:[-*+]\s+)?(?:第\s*)?0*(\d{1,3})\s*(?:篇)?\s*[.、．:：)）]\s*[《「]?([^《」\n]{2,40})/);
    if (listed) push(listed[1], listed[2]);
  }
  const n = Math.max(1, Math.min(20, count));
  if (!found.length) {
    return Array.from({ length: n }, (_, k) => ({ no: String(k + 1).padStart(3, "0"), title: "第 " + String(k + 1).padStart(3, "0") + " 篇" }));
  }
  return found.slice(0, 20);
}

export function Module03() {
  const { mode, settings, openSettings, toast } = useSettings();
  const [s, setS] = useState<State03>(() => loadJSON<State03>("m03", DEFAULT));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [activeRole, setActiveRole] = useState("lead");
  const [webPrompt, setWebPrompt] = useState("");

  useEffect(() => {
    saveJSON("m03", s);
  }, [s]);

  const patch = (p: Partial<State03>) => setS((cur) => ({ ...cur, ...p }));

  const lib = libraryName(s.platform);
  const plat = platformName(s.platform);

  const rulesBlock = s.rules.trim() ? "\n\n【我的项目背景与规则】\n" + s.rules.trim() : "";

  const prompts = useMemo(() => {
    const pasteHint = "这里是网页聊天，没有本地文件夹。请直接根据我贴在下面的内容来做，不要假设存在「" + lib + "」文件夹，也不要说已经保存了文件。需要保存的内容请完整写在回复里，由我自己保存。";
    const plan = `${pasteHint}

请根据我贴在下面的规则和选题记录，规划下一批大约 ${s.count} 篇${plat}。不要写正文。

请用表格列出这一批，表头为：编号、标题、状态。编号从 001 起，标题写真实的故事标题，不要写成「第 001 篇」这种占位。

完成后先把标题和要点报给我，等我确认后再安排写稿。${rulesBlock || "\n\n【我的项目背景与规则】\n（请把写作规则和选题记录贴在这里）"}`;
    const write = `${pasteHint}

请按我贴在下面、已经确认可写的那批规划和篇号写${plat}。

先完整阅读我贴的写作规则，笔名用写作设定里的作者笔名。每次写 2-3 篇。先看我贴出的已完成篇号，不重复写，不覆盖已确认稿件。

封面提示词放进稿头，但不要生成封面图，也不要投稿发布。

全部写完后，把每篇完整正文写在回复里，并汇报：每篇编号和标题、大致字数、试读断点、标签，以及偏离规划的地方。${rulesBlock}

【已确认的规划】
（请把已确认的规划贴在这里）`;
    const status = `${pasteHint}

「写到哪儿了」：请根据我贴在下面的规划、正文和进度记录汇报进度，区分待确认、待写、已存稿、待审、定稿、封面完成。不要把计划当成已经完成的工作。如果我没有贴进度，就请我把记录贴过来，不要假装读过文件。`;
    const reader = `${pasteHint}

「让读者审稿助手看看第 ${s.readerNo} 篇」：请阅读我贴在下面的第 ${s.readerNo} 篇正文，只从普通读者角度说说感受，不改稿。修改需要我确认。如果下面没有正文，请我把这一篇贴过来。

【第 ${s.readerNo} 篇正文】
（请把这一篇正文贴在这里）`;
    const cover = `${pasteHint}

请为我贴在下面、已经定稿的篇目做封面。逐篇读取稿头的【封面提示词】，每篇做一张图。${
      s.platform === "fanqie" ? "核对实际像素 600×800、竖版 3:4" : "横版 750×422，并从中心裁出 300×400 竖版"
    }，画面对得上原稿，书名和笔名清楚。如果不能直接出图，就给出每篇可复制的封面提示词。全部做完后汇报做了哪些、缺了哪些。

【已定稿正文】
（请把要做封面的定稿贴在这里）`;
    return { plan, write, status, reader, cover };
  }, [lib, plat, s.count, s.readerNo, rulesBlock, s.platform]);

  const addLog = (cmd: string, role: string, text: string) => (cur: State03) => ({ ...cur, log: [...cur.log, { cmd, role, text }].slice(-30) });

  async function produce(prompt: string, demoText: string): Promise<string | null> {
    setError("");
    if (mode === "demo") {
      await sleep(500);
      return demoText;
    }
    if (mode === "web") {
      setWebPrompt(prompt);
      const ok = await copyText(prompt);
      toast(ok ? "这句口令的提示词已复制，去聊天窗口粘贴，再把回复贴回下面" : "复制失败");
      return null;
    }
    setBusy(true);
    try {
      return await chat(settings, [
        { role: "system", content: "你是一个中文写作编辑部的统筹助手。请按要求输出，使用简体中文，不要使用破折号式的长横线。" },
        { role: "user", content: prompt },
      ]);
    } catch (e) {
      setError(e instanceof LLMError ? e.message : (e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  const titles = s.platform === "fanqie" ? FANQIE_TITLES : YANYAN_TITLES;

  function demoPlan() {
    const n = Math.max(1, Math.min(20, s.count));
    const rows = Array.from({ length: n }, (_, k) => "| " + pad(k + 1) + " | " + titles[k % titles.length] + " | 待确认 |").join("\n");
    return "统筹助手汇报：下一批" + plat + "规划好了，共 " + n + " 篇，还没有写正文。\n\n| 编号 | 标题 | 状态 |\n| --- | --- | --- |\n" + rows + "\n\n请你看看标题和要点，确认后我再安排写稿。\n\n（演示模式的样稿。）";
  }

  async function planBatch() {
    setActiveRole("lead");
    const out = await produce(prompts.plan, demoPlan());
    if (out === null) {
      patch({ pending: "plan" });
      return;
    }
    const parsed = parsePlanTitles(out, s.count);
    const items: Item[] = parsed.map((it) => ({ no: it.no, title: it.title, status: "待确认" }));
    setS((cur) => addLog("规划下一批", "项目统筹助手", "规划了 " + items.length + " 篇，等你确认")({ ...cur, items, planConfirmed: false, output: out, pending: "plan" }));
  }

  function confirmPlan() {
    setS((cur) =>
      addLog("确认规划", "你", "这批规划可以写了")({
        ...cur,
        planConfirmed: true,
        pending: "",
        items: cur.items.map((it) => ({ ...it, status: "待写" })),
        output: cur.output + "\n\n已确认：这批规划可以写了。接下来可以说「继续写」。",
      }),
    );
  }

  async function continueWrite() {
    if (!s.items.length) {
      toast("还没有规划，先点「规划下一批」");
      return;
    }
    if (!s.planConfirmed) {
      toast("这批规划还没确认，先确认再写");
      return;
    }
    const todo = s.items.filter((it) => it.status === "待写").slice(0, 3);
    if (!todo.length) {
      toast("这批已经写完了");
      return;
    }
    setActiveRole("writer");
    const demo = "写稿助手回报：这次写了 " + todo.length + " 篇。\n\n" + todo.map((it) => it.no + " " + it.title + "：已存到「" + lib + "/正文/」，稿头附封面提示词，未生成封面图。").join("\n") + "\n\n统筹助手核验：文件名规范，没有覆盖旧稿。\n\n（演示模式的样稿。）";
    const out = await produce(prompts.write + "\n\n本次要写的篇号：" + todo.map((t) => t.no).join("、"), demo);
    if (out === null) {
      patch({ pending: "write", pendingNos: todo.map((t) => t.no) });
      return;
    }
    const nos = new Set(todo.map((t) => t.no));
    setS((cur) =>
      addLog("继续写", "写稿助手", "写完 " + todo.map((t) => t.no).join("、"))({
        ...cur,
        items: cur.items.map((it) => (nos.has(it.no) ? { ...it, status: "已存稿" } : it)),
        output: out,
      }),
    );
  }

  function reportStatus() {
    setActiveRole("lead");
    const groups: Record<string, string[]> = {};
    s.items.forEach((it) => {
      (groups[it.status] ||= []).push(it.no);
    });
    const lines = Object.entries(groups).map(([k, v]) => k + "：" + v.join("、"));
    const text = "统筹助手汇报进度（" + plat + "）\n\n" + (lines.length ? lines.join("\n") : "还没有规划。") + "\n\n投稿和发布留给你自己操作。";
    setS((cur) => addLog("写到哪儿了", "项目统筹助手", "汇报了当前进度")({ ...cur, output: text }));
    if (mode === "web") setWebPrompt(prompts.status);
  }

  async function readerReview() {
    const it = s.items.find((x) => x.no === s.readerNo);
    if (!it || it.status === "待确认" || it.status === "待写") {
      toast("这一篇还没写好");
      return;
    }
    setActiveRole("reader");
    const demo = "读者审稿助手：《" + it.title + "》\n\n开头挺抓人的，我想知道后面怎么回事。中间有一段解释稍多，我会读得快一点。人物说话像真人。读完以后，我想知道这件事最后怎么收场。\n\n只说感受，没有改稿。\n\n（演示模式的样稿。）";
    const out = await produce(prompts.reader, demo);
    if (out === null) {
      patch({ pending: "reader", pendingNos: [s.readerNo] });
      return;
    }
    setS((cur) =>
      addLog("让读者看看第 " + s.readerNo + " 篇", "读者审稿助手", "给出了第 " + s.readerNo + " 篇的阅读感受")({
        ...cur,
        output: out,
        items: cur.items.map((x) => (x.no === s.readerNo && x.status === "已存稿" ? { ...x, status: "已审" } : x)),
      }),
    );
  }

  async function startCover() {
    const ready = s.items.filter((it) => it.status === "已存稿" || it.status === "已审" || it.status === "定稿");
    if (!ready.length) {
      toast("还没有写好的稿子");
      return;
    }
    if (!s.coverConfirmed) {
      patch({ pending: "cover" });
      return;
    }
    setActiveRole("cover");
    const demo = "封面助手回报：\n\n" + ready.map((it) => it.no + " " + it.title + "：封面提示词已整理，" + (s.platform === "fanqie" ? "规格 600×800 竖版" : "规格 750×422 横版，另裁 300×400 竖版") + "。").join("\n") + "\n\n没有生图时，先把提示词交给会画图的 AI。\n\n（演示模式的样稿。）";
    const out = await produce(prompts.cover, demo);
    if (out === null) {
      patch({ pending: "coverwork", pendingNos: ready.map((r) => r.no) });
      return;
    }
    const nos = new Set(ready.map((r) => r.no));
    setS((cur) =>
      addLog("开始做封面", "封面助手", "处理了 " + ready.length + " 篇")({
        ...cur,
        output: out,
        coverConfirmed: false,
        items: cur.items.map((it) => (nos.has(it.no) ? { ...it, status: "封面完成" } : it)),
      }),
    );
  }

  function confirmCover() {
    setS((cur) => ({ ...cur, coverConfirmed: true, pending: "" }));
    toast("已确认，再点一次「开始做封面」");
  }

  const copy = async (text: string, msg: string) => toast((await copyText(text)) ? msg : "复制失败");

  const md = () => {
    const lines = ["# 03 AI 小编辑部 · 工作台导出", "", "- 平台：" + plat, "", "## 批次进度", ""];
    s.items.forEach((it) => lines.push("- " + it.no + " " + it.title + "：" + it.status));
    lines.push("", "## 工作记录", "");
    s.log.forEach((l) => lines.push("- 「" + l.cmd + "」" + l.role + "：" + l.text));
    lines.push("", "## 最近一次输出", "", s.output);
    return lines.join("\n");
  };

  const switchPlatform = (next: Platform) => {
    if (next === s.platform) return;
    const hasProgress = s.items.length > 0 || s.log.length > 0 || !!s.output.trim();
    if (hasProgress && !window.confirm("切换平台会清空 03 现在的进度和记录，要继续吗？")) return;
    patch({ platform: next, items: [], planConfirmed: false, coverConfirmed: false, log: [], output: "", pending: "", pendingNos: [] });
  };

  const registerPasted = () => {
    if (!s.output.trim()) {
      toast("先把聊天窗口的回复贴到下面的框里");
      return;
    }
    if (s.pending === "write") {
      const nos = new Set(s.pendingNos);
      setS((cur) => addLog("登记写稿", "你", "记下了 " + cur.pendingNos.join("、"))({
        ...cur,
        pending: "",
        pendingNos: [],
        items: cur.items.map((it) => (nos.has(it.no) && it.status === "待写" ? { ...it, status: "已存稿" } : it)),
      }));
      toast("已登记这次写稿");
      return;
    }
    if (s.pending === "reader") {
      const no = s.pendingNos[0] || s.readerNo;
      setS((cur) => addLog("登记审稿", "你", "记下了第 " + no + " 篇的读者感受")({
        ...cur,
        pending: "",
        pendingNos: [],
        items: cur.items.map((x) => (x.no === no && x.status === "已存稿" ? { ...x, status: "已审" } : x)),
      }));
      toast("已登记这次审稿");
      return;
    }
    if (s.pending === "coverwork") {
      const nos = new Set(s.pendingNos);
      setS((cur) => addLog("登记封面", "你", "记下了 " + cur.pendingNos.join("、"))({
        ...cur,
        pending: "",
        pendingNos: [],
        coverConfirmed: false,
        items: cur.items.map((it) => (nos.has(it.no) ? { ...it, status: "封面完成" } : it)),
      }));
      toast("已登记这次封面");
    }
  };

  const done = s.items.filter((it) => it.status !== "待确认" && it.status !== "待写").length;

  return (
    <main className="wrap">
      <div className="module-head">
        <div className="crumb">
          <a href="#/">工作台</a>
          <span>/</span>
          <span>03 AI 小编辑部</span>
        </div>
        <div className="module-title">
          <div>
            <h1>03 · AI 小编辑部</h1>
            <p>用几句口令，让统筹、写稿、读者和封面几个角色接力干活。这里是流程演练和提示词整理，不会真的替你调用别的助手。</p>
          </div>
          <div className="module-links">
            <a className="btn btn-sm" href={TUTORIAL} target="_blank" rel="noreferrer">看教程 03 全文</a>
            <a className="btn btn-sm" href={POST} target="_blank" rel="noreferrer">X 原文</a>
            <button className="btn btn-sm" onClick={() => { downloadText(md(), "03-AI小编辑部-工作台导出.md"); toast("已导出 Markdown"); }}>导出 Markdown</button>
            <button className="btn btn-sm" onClick={() => downloadZip("03-AI小编辑部-工作台导出", [{ name: "03-AI小编辑部-工作台导出.md", content: md() }, { name: "提示词/规划下一批.txt", content: prompts.plan }, { name: "提示词/继续写.txt", content: prompts.write }, { name: "提示词/开始做封面.txt", content: prompts.cover }, { name: "提示词/读者审稿.txt", content: prompts.reader }, { name: "提示词/写到哪儿了.txt", content: prompts.status }])}>导出 ZIP</button>
          </div>
        </div>
      </div>

      <div className="layout">
        <aside className="side">
          <div className="panel panel-pad side-progress">
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "var(--ink-2)", marginBottom: 8 }}>
              <span>本批进度</span>
              <span>{done} / {s.items.length || 0} 篇已写</span>
            </div>
            <div className="progress"><i style={{ width: (s.items.length ? (done / s.items.length) * 100 : 0) + "%" }} /></div>
          </div>
          <div className="panel panel-pad" style={{ fontSize: 13, color: "var(--ink-2)" }}>
            <span className={"badge " + modeBadgeClass(mode)}><span className="dot" />{MODE_LABEL[mode]}</span>
            <p style={{ margin: "8px 0 0" }}>
              {mode === "demo" && "演示模式下，每句口令都会给出样稿。"}
              {mode === "web" && "点口令会复制对应提示词，把聊天窗口的回复贴回右边。"}
              {mode === "api" && ("当前模型：" + (settings.model || "未填"))}
            </p>
            <button className="btn btn-sm" style={{ marginTop: 10 }} onClick={openSettings}>切换用法</button>
          </div>
          <div className="panel panel-pad">
            <h3>工作记录</h3>
            {s.log.length ? (
              <ul className="log">
                {s.log.slice(-8).map((l, i) => (
                  <li key={i}>「{l.cmd}」{l.role}：{l.text}</li>
                ))}
              </ul>
            ) : (
              <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>还没有开始。先点「规划下一批」。</p>
            )}
          </div>
        </aside>

        <section className="main">
          <div className="panel panel-pad">
            <h3>编辑部设置</h3>
            <div className="row">
              <div className="field">
                <label>选平台</label>
                <div className="chips">
                  <button className={"chip" + (s.platform === "fanqie" ? " on" : "")} onClick={() => switchPlatform("fanqie")}>番茄短篇</button>
                  <button className={"chip" + (s.platform === "yanyan" ? " on" : "")} onClick={() => switchPlatform("yanyan")}>盐言故事</button>
                </div>
              </div>
              <div className="field">
                <label>这一批规划几篇</label>
                <input type="number" min={1} max={20} value={s.count} onChange={(e) => patch({ count: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })} />
              </div>
            </div>
            <div className="field" style={{ marginBottom: 12 }}>
              <label>项目背景与规则配置（可选）</label>
              <textarea rows={3} value={s.rules} placeholder="比如笔名、喜欢的题材、不想碰的情节，或者盐言的榜单要求" onChange={(e) => patch({ rules: e.target.value })} />
            </div>
            <div className="roles">
              {ROLES.map((r) => (
                <div key={r.id} className={"role" + (activeRole === r.id ? " active" : "")}>
                  <b>{r.name}</b>
                  <span>{r.desc}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="panel panel-pad">
            <h3>跟统筹说一句</h3>
            <PhoebeNote text={noteFor("03", "main")} />
            <div className="cmd-bar">
              <button className="btn btn-primary" disabled={busy} onClick={planBatch}>规划下一批</button>
              <button className="btn" disabled={busy} onClick={continueWrite}>继续写</button>
              <button className="btn" disabled={busy} onClick={reportStatus}>写到哪儿了</button>
              <span className="inline-field">
                让读者看看第
                <select value={s.readerNo} onChange={(e) => patch({ readerNo: e.target.value })}>
                  {(s.items.length ? s.items : [{ no: "001" }]).map((it) => (
                    <option key={it.no} value={it.no}>{it.no}</option>
                  ))}
                </select>
                篇
              </span>
              <button className="btn" disabled={busy} onClick={readerReview}>让读者看看</button>
              <button className="btn" disabled={busy} onClick={startCover}>开始做封面</button>
            </div>

            {s.pending === "plan" && s.items.length > 0 && !s.planConfirmed && (
              <div className="confirm-box" style={{ marginTop: 12 }}>
                <span>规划好了。按教程的做法，先由你确认这批规划，再安排写稿。</span>
                <button className="btn btn-sm btn-primary" onClick={confirmPlan}>确认这批规划</button>
              </div>
            )}
            {s.pending === "plan" && mode === "web" && !s.items.length && (
              <div className="confirm-box" style={{ marginTop: 12 }}>
                <span>把规划贴回下面以后，点这里登记这批篇目，再确认规划。</span>
                <button
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    const parsed = parsePlanTitles(s.output, s.count);
                    patch({ items: parsed.map((it) => ({ no: it.no, title: it.title, status: "待确认" as ItemStatus })) });
                  }}
                >
                  登记这批篇目
                </button>
              </div>
            )}
            {s.pending === "cover" && !s.coverConfirmed && (
              <div className="confirm-box" style={{ marginTop: 12 }}>
                <span>做封面前先确认：只给已经定稿的篇目做封面，不满意只换那一篇。</span>
                <button className="btn btn-sm btn-primary" onClick={confirmCover}>确认开始做封面</button>
              </div>
            )}
          </div>

          <div className="panel panel-pad">
            <h3>批次进度</h3>
            {s.items.length ? (
              <div className="batch">
                {s.items.map((it) => (
                  <div key={it.no} className={"batch-item" + (it.status !== "待确认" && it.status !== "待写" ? " done" : "")}>
                    <div>{it.no} {it.title}</div>
                    <div className="st">{it.status}</div>
                    {(it.status === "已存稿" || it.status === "已审") && (
                      <button className="btn btn-sm" style={{ marginTop: 6 }} onClick={() => patch({ items: s.items.map((x) => (x.no === it.no ? { ...x, status: "定稿" } : x)) })}>标为定稿</button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, color: "var(--muted)", fontSize: 13.5 }}>规划以后，这里会列出每一篇的状态。</p>
            )}
          </div>

          <div className="panel">
            <div className="step-panel-head">
              <div>
                <div className="step-kicker">编辑部回复</div>
                <h2>这一轮的结果</h2>
              </div>
            </div>
            {mode === "web" && webPrompt && (
              <div className="web-step">
                <div className="web-step-main">
                  <CopyPromptButton prompt={webPrompt} />
                  <span className="web-step-hint">拿到回复后贴到下面的框里。</span>
                </div>
                <div className="chat-links">
                  <span>打开聊天窗口：</span>
                  {WEB_CHATS.map((c) => (
                    <a key={c.name} className="btn btn-sm" href={c.url} target="_blank" rel="noreferrer">{c.name} ↗</a>
                  ))}
                </div>
              </div>
            )}
            {error && <div className="error-box">{error}</div>}
            <div className="editor" style={{ paddingTop: 14 }}>
              <textarea className="output" value={busy ? "正在处理…" : s.output} placeholder="点上面的口令，结果会出现在这里。" onChange={(e) => patch({ output: e.target.value })} spellCheck={false} />
            </div>
            <div className="toolbar">
              <button className="btn" disabled={!s.output} onClick={() => copy(s.output, "结果已复制")}>复制结果</button>
              {mode === "web" && (s.pending === "write" || s.pending === "reader" || s.pending === "coverwork") && (
                <button className="btn btn-primary" onClick={registerPasted}>
                  {s.pending === "write" ? "登记这次写稿" : s.pending === "reader" ? "登记这次审稿" : "登记这次封面"}
                </button>
              )}
              <span className="spacer" />
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  if (window.confirm("清空 03 的进度和记录？")) setS({ ...DEFAULT });
                }}
              >
                重新开始 03
              </button>
            </div>
          </div>
        </section>
      </div>
      <DoneStamp show={s.items.length > 0 && done === s.items.length} />
    </main>
  );
}

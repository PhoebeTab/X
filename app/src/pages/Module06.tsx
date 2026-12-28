import { Pipeline, type StepDef } from "../components/Pipeline";
import { demo06s1, demo06s2, demo06s3, demo06s4, demo06s5, demo06s6 } from "../data/demo06";
import { DEFAULT_INPUTS_06, p06s1, p06s2, p06s3, p06s4, p06s5, p06s6, type Inputs06 } from "../data/prompts06";

const TUTORIAL = "https://github.com/PhoebeTab/X/blob/main/tutorials/06-从两只搞笑的猫开始，做一个AI账号.md";
const POST = "https://x.com/PhoebeTab/status/2135358663724552333";

const steps: StepDef[] = [
  { id: "s1", name: "小事改三版四句对白", desc: "把一件生活小事，改成三版四句对白，让一只嘴硬的猫自己露馅。", prompt: (_g, i: Inputs06) => p06s1(i), demo: (_g, i: Inputs06) => demo06s1(i) },
  { id: "s2", name: "首帧图提示词", desc: "按选定的对白写首帧图提示词，9:16 竖版，下方留出加字幕的位置。", prompt: (g, i: Inputs06) => p06s2(i, g("s1")), demo: () => demo06s2() },
  { id: "s3", name: "前十秒视频与续拍提示词", desc: "写前十秒视频提示词，再写一段接在后面的续拍提示词。", prompt: (g, i: Inputs06) => p06s3(g("s1"), g("s2"), i.characterCard), demo: () => demo06s3() },
  { id: "s4", name: "科技新闻改写", desc: "挑一条科技新闻，写 150 到 250 字的小红书稿，再给公众号一个小标题和两句导语。不能联网时请贴原文。", prompt: (_g, i: Inputs06) => p06s4(i), demo: (_g, i: Inputs06) => demo06s4(i) },
  { id: "s5", name: "15 天选题表", desc: "先回答四个关于账号的问题，再排第 1 到第 15 天的选题。", prompt: (_g, i: Inputs06) => p06s5(i), demo: (_g, i: Inputs06) => demo06s5(i) },
  { id: "s6", name: "同题双平台稿件", desc: "同一个选题，分别写小红书版和公众号版，两边都能独立跟着做完。", prompt: (_g, i: Inputs06) => p06s6(i), demo: (_g, i: Inputs06) => demo06s6(i) },
  {
    id: "s7",
    name: "剪辑指引",
    desc: "视频剪辑和发布的具体做法，教程 06 里写得更细，这里放上链接。",
    kind: "local",
    doneWhen: (g) => !!g("s7").trim(),
    render: (ctx) => (
      <div className="tool">
        <p style={{ margin: 0 }}>
          前十秒拍好以后，后面怎么续拍、怎么剪、怎么配字幕，教程 06 里有一步步的说明。工作台只负责把对白和提示词准备好，剪辑和发布由你自己来。
        </p>
        <div className="tool-row">
          <a className="btn" href={TUTORIAL} target="_blank" rel="noreferrer">看教程 06 的剪辑部分</a>
          <a className="btn" href={POST} target="_blank" rel="noreferrer">X 原文</a>
          <button className="btn btn-primary" onClick={() => ctx.setOutput("s7", "已看过")}>
            {ctx.get("s7").trim() ? "这一步已记下" : "这一步看过了"}
          </button>
        </div>
      </div>
    ),
  },
];

export function Module06() {
  return (
    <Pipeline<Inputs06>
      storageKey="m06"
      no="06"
      title="两只猫的 AI 账号"
      subtitle="从一件生活小事开始，写四句对白、首帧图和视频提示词，再排 15 天选题和双平台稿件。"
      tutorialUrl={TUTORIAL}
      postUrl={POST}
      defaults={DEFAULT_INPUTS_06}
      steps={steps}
      exportName="06-两只猫的AI账号-工作台导出"
      renderInputs={(inputs, setInputs) => (
        <>
          <h3>先说说今天的素材</h3>
          <div className="field">
            <label>两只猫固定角色卡</label>
            <textarea rows={4} value={inputs.characterCard} onChange={(e) => setInputs({ characterCard: e.target.value })} />
            <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "var(--muted)" }}>这张卡会自动带进对白、首帧图和视频提示词，两只猫的长相就不会一步一变。可以按你的猫改。</p>
          </div>
          <div className="field">
            <label>一件生活小事</label>
            <input type="text" value={inputs.moment} placeholder="比如：下班回家，一只猫说自己今天什么零食都没吃" onChange={(e) => setInputs({ moment: e.target.value })} />
          </div>
          <div className="row-3">
            <div className="field">
              <label>早晚时段</label>
              <select value={inputs.slot} onChange={(e) => setInputs({ slot: e.target.value })}>
                <option value="早间">早间</option>
                <option value="晚间">晚间</option>
              </select>
            </div>
            <div className="field">
              <label>日期和时间</label>
              <input type="text" value={inputs.date} placeholder="比如：12 月 27 日 早上 8 点，北京时间" onChange={(e) => setInputs({ date: e.target.value })} />
            </div>
            <div className="field">
              <label>今天要写的选题（第 6 步用）</label>
              <input type="text" value={inputs.topic} placeholder="比如：把聊天记录整理成待办" onChange={(e) => setInputs({ topic: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <div className="field" style={{ marginBottom: 0 }}>
              <label>已写记录（可选，科技新闻查重用）</label>
              <textarea rows={3} value={inputs.records} placeholder="最近几天写过的新闻，第一次可以不填" onChange={(e) => setInputs({ records: e.target.value })} />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>账号偏好问答（第 5 步用）</label>
              <textarea rows={3} value={inputs.prefs} placeholder="回答第 5 步里的四个问题：喜欢折腾什么、有什么素材、有什么设备和时间、读者常用哪些国产 AI" onChange={(e) => setInputs({ prefs: e.target.value })} />
            </div>
          </div>
          <div className="field" style={{ marginTop: 12, marginBottom: 0 }}>
            <label>实测记录（可选，第 6 步用）</label>
            <textarea rows={2} value={inputs.material} placeholder="你亲手做过的部分、用过的工具和结果" onChange={(e) => setInputs({ material: e.target.value })} />
          </div>
        </>
      )}
    />
  );
}

import { Pipeline, type StepDef } from "../components/Pipeline";
import { WechatCards } from "../components/WechatCards";
import { demo07s1, demo07s2, demo07s3, demo07s4, demo07s5 } from "../data/demo07";
import { DEFAULT_INPUTS_07, p07s1, p07s2, p07s3, p07s4, p07s5, type Inputs07 } from "../data/prompts07";

const TUTORIAL = "https://github.com/PhoebeTab/X/blob/main/tutorials/07-同样做历史图文，公众号贴图玩法完全不一样.md";
const POST = "https://x.com/PhoebeTab/status/2136094604114198754";

const steps: StepDef[] = [
  { id: "s1", name: "找两件能连起来的事", desc: "给一个人物找三组候选，每组是一组贴图加一篇长文，主角相同，事件不同。", prompt: (_g, i: Inputs07) => p07s1(i), demo: (_g, i: Inputs07) => demo07s1(i) },
  { id: "s2", name: "史料核对", desc: "逐句核对谁在说话、说给谁听、依据在哪。普通接口不联网时，请贴原文，没查到的标「待查」，不假装查过。", prompt: (g, i: Inputs07) => p07s2(i, g("s1")), demo: (_g, i: Inputs07) => demo07s2(i) },
  { id: "s3", name: "倒推五张贴图文字", desc: "先写最后一张，再倒推其余四张，最后按 1 到 5 排好。想标重点的字用【】括起来。", prompt: (g, i: Inputs07) => p07s3(i, g("s2"), g("s1")), demo: (_g, i: Inputs07) => demo07s3(i) },
  { id: "s4", name: "人物参考图与后续镜头", desc: "先写一张能反复用的人物参考图提示词，再写后面几张的镜头提示词。", prompt: (g, i: Inputs07) => p07s4(i, g("s3")), demo: (_g, i: Inputs07) => demo07s4(i) },
  { id: "s5", name: "配套长文与四周选题", desc: "用同一个人的另一件事写 800 到 1200 字长文，附封面提示词，再排四周选题。", prompt: (g, i: Inputs07) => p07s5(i, g("s3"), g("s2")), demo: (_g, i: Inputs07) => demo07s5(i) },
  {
    id: "s6",
    name: "1080×1440 贴图排版与导出",
    desc: "在浏览器里按浅米色底排好五张贴图，重点字显示为朱红，一键下载全部 PNG。",
    kind: "local",
    render: (ctx) => <WechatCards ctx={ctx} />,
    doneWhen: (g) => !!g("s3").trim(),
  },
];

export function Module07() {
  return (
    <Pipeline<Inputs07>
      storageKey="m07"
      no="07"
      title="公众号历史贴图"
      subtitle="选一个历史人物，核对史料，倒推五张贴图文字，写配套长文，再排版导出 1080×1440 贴图。"
      tutorialUrl={TUTORIAL}
      postUrl={POST}
      defaults={DEFAULT_INPUTS_07}
      steps={steps}
      exportName="07-公众号历史贴图-工作台导出"
      renderInputs={(inputs, setInputs) => (
        <>
          <h3>先选人物</h3>
          <div className="row">
            <div className="field" style={{ marginBottom: 0 }}>
              <label>历史人物</label>
              <input type="text" value={inputs.person} placeholder="比如：曹操" onChange={(e) => setInputs({ person: e.target.value })} />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>原始文献摘录（可选）</label>
              <textarea rows={4} value={inputs.source} placeholder="如果你用的 AI 不能联网，把原文和出处贴在这里。没贴的地方会标成「待查」。" onChange={(e) => setInputs({ source: e.target.value })} />
            </div>
          </div>
        </>
      )}
    />
  );
}

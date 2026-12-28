import { StoryPdf } from "../components/StoryPdf";
import { Pipeline, type StepDef } from "../components/Pipeline";
import { useSettings } from "../components/SettingsContext";
import { demo05candidates, demo05s1, demo05s2, demo05s3, demo05s4, demo05s5 } from "../data/demo05";
import { ANGLES_05, DEFAULT_INPUTS_05, p05candidates, p05s1, p05s2, p05s3, p05s4, p05s5, type Inputs05 } from "../data/prompts05";
import { copyText } from "../lib/util";

const TUTORIAL = "https://github.com/PhoebeTab/X/blob/main/tutorials/05-历史题材这么火，我摸出一个新玩法.md";
const POST = "https://x.com/PhoebeTab/status/2134248916979949628";

const steps: StepDef[] = [
  { id: "s1", name: "史料核对与事件表", desc: "把每个事件拆成正史事实、学界争议、合理推断三栏，再排「1 篇免费 + 5 篇合集」事件表。", prompt: (_g, i: Inputs05) => p05s1(i), demo: (_g, i: Inputs05) => demo05s1(i) },
  { id: "s2", name: "三阶段特征表与设定图提示词", desc: "定下青年、中年、老年三个阶段的样子，再写一张三阶段并排的无字设定图提示词。", prompt: (g, i: Inputs05) => p05s2(i, g("s1")), demo: (_g, i: Inputs05) => demo05s2(i) },
  { id: "s3", name: "8 图分镜", desc: "写 8 张竖屏图文脚本。图上大字不超过 18 字，配文 60 到 90 字。", prompt: (g, i: Inputs05) => p05s3(i, g("s1"), g("s2")), demo: (_g, i: Inputs05) => demo05s3(i) },
  { id: "s4", name: "无字生图提示词", desc: "把 8 张分镜逐张改写成无字生图提示词，留给画面加字的空白。", prompt: (g, i: Inputs05) => p05s4(i, g("s3"), g("s2")), demo: (g, i: Inputs05) => demo05s4(i, g("s3")) },
  { id: "s5", name: "故事集封面、目录与上架文案", desc: "写故事集封面、目录、阅读说明、过渡页，以及上架用的商品文案。", prompt: (g, i: Inputs05) => p05s5(i, g("s1")), demo: (_g, i: Inputs05) => demo05s5(i) },
  {
    id: "s6",
    name: "竖屏 PDF 故事集导出",
    desc: "在浏览器里把封面、目录和 8 图排成竖屏页面，导出 PDF。可以上传自己生成的插图。",
    kind: "local",
    render: (ctx) => <StoryPdf ctx={ctx} person={String(ctx.inputs.person || "")} />,
    doneWhen: (g) => !!g("s6").trim(),
  },
];

function CandidateButton({ setOutput }: { setOutput: (id: string, v: string) => void }) {
  const { mode, toast } = useSettings();
  return (
    <button
      className="btn btn-sm"
      onClick={async () => {
        if (mode === "demo") {
          setOutput("cand", demo05candidates());
          toast("候选人物已放在下面");
        } else {
          toast((await copyText(p05candidates())) ? "「筛 100 位候选」提示词已复制" : "复制失败");
        }
      }}
    >
      筛 100 位候选
    </button>
  );
}

export function Module05() {
  return (
    <Pipeline<Inputs05>
      storageKey="m05"
      no="05"
      title="历史人物图文"
      subtitle="选一个历史人物，核史料、排事件表、写 8 图分镜，再拼成竖屏 PDF 故事集。"
      tutorialUrl={TUTORIAL}
      postUrl={POST}
      defaults={DEFAULT_INPUTS_05}
      steps={steps}
      exportName="05-历史人物图文-工作台导出"
      renderInputs={(inputs, setInputs, ctx) => {
        const angle = ANGLES_05.find((a) => a.id === inputs.angle);
        const cand = ctx.get("cand");
        return (
          <>
            <h3>先选人物和讲法</h3>
            <div className="row">
              <div className="field">
                <label>历史人物</label>
                <div style={{ display: "flex", gap: 8 }}>
                  <input type="text" value={inputs.person} placeholder="比如：李白" onChange={(e) => setInputs({ person: e.target.value })} />
                  <CandidateButton setOutput={ctx.setOutput} />
                </div>
                <div className="hint">不知道写谁时，可以先筛一批候选。演示模式下会直接给出示例名单，其他模式下会复制提示词。</div>
              </div>
              <div className="field">
                <label>这一篇写哪个事件（可选）</label>
                <input type="text" value={inputs.event} placeholder="不填就用免费那篇" onChange={(e) => setInputs({ event: e.target.value })} />
              </div>
            </div>
            {cand && (
              <div className="field">
                <label>候选人物</label>
                <textarea rows={6} value={cand} onChange={(e) => ctx.setOutput("cand", e.target.value)} />
              </div>
            )}
            <div className="field" style={{ marginBottom: 0 }}>
              <label>讲述视角</label>
              <div className="chips">
                {ANGLES_05.map((a) => (
                  <button key={a.id} className={"chip" + (inputs.angle === a.id ? " on" : "")} onClick={() => setInputs({ angle: a.id })}>{a.name}</button>
                ))}
              </div>
              {angle && <div className="hint">{angle.desc}</div>}
            </div>
          </>
        );
      }}
    />
  );
}

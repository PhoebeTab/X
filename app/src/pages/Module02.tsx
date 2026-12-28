import { CoverCrop } from "../components/CoverCrop";
import { Pipeline, type StepDef } from "../components/Pipeline";
import { demo02s1, demo02s2, demo02s3, demo02s4, demo02s5, demo02s6, demo02s7 } from "../data/demo02";
import { DEFAULT_INPUTS_02, p02s1, p02s2, p02s3, p02s4, p02s5, p02s6, p02s7, type Inputs02 } from "../data/prompts02";

const TUTORIAL = "https://github.com/PhoebeTab/X/blob/main/tutorials/02-原来回答问题也能赚稿费.md";
const POST = "https://x.com/PhoebeTab/status/2127763516954497054";

const steps: StepDef[] = [
  { id: "s1", name: "整理榜单", desc: "把你复制下来的知乎故事榜整理成问题表。只用你提供的原文，不编造问题和热度。", prompt: (_g, i: Inputs02) => p02s1(i), demo: (_g, i: Inputs02) => demo02s1(i) },
  { id: "s2", name: "故事构思，多方案挑一个", desc: "围绕挑中的原问题，先看 3 个不同的构思，挑一个你愿意读下去的，再动笔写长篇。", prompt: (g, i: Inputs02) => p02s2(i, g("s1")), demo: (_g, i: Inputs02) => demo02s2(i) },
  { id: "s3", name: "写长篇正文", desc: "按选定的构思写完整短篇。成稿 12000 到 28000 字，单篇完结。", prompt: (g, i: Inputs02) => p02s3(i, g("s2")), demo: (_g, i: Inputs02) => demo02s3(i) },
  { id: "s4", name: "读者审稿，查是否答偏题", desc: "让 AI 当第一次读这篇的读者，重点看故事有没有真的回答原问题。", prompt: (g, i: Inputs02) => p02s4(i, g("s3")), demo: (_g, i: Inputs02) => demo02s4(i) },
  { id: "s5", name: "局部修改", desc: "只改审稿里确实成立的问题，不从头重写。", prompt: (g) => p02s5(g("s3"), g("s4")), demo: (g) => demo02s5(g("s3")) },
  { id: "s6", name: "补稿头、标签、简介和付费截断", desc: "补齐标签、金句描述、约 300 字作品简介、平台作品简介和付费截断点。", prompt: (g, i: Inputs02) => p02s6(i, g("s5") || g("s3")), demo: (g, i: Inputs02) => demo02s6(i, g("s5") || g("s3")) },
  { id: "s7", name: "横版封面提示词", desc: "写 750×422 横版封面提示词，构图要能从中心裁出 300×400 竖版。", prompt: (g, i: Inputs02) => p02s7(i, g("s6")), demo: () => demo02s7() },
  {
    id: "s8",
    name: "封面裁剪：横版转竖版",
    desc: "上传 750×422 横版封面，浏览器会在本地裁出 300×400 竖版，两张都能下载 PNG。",
    kind: "local",
    render: (ctx) => <CoverCrop onDone={() => ctx.setOutput("s8", "已导出")} />,
    doneWhen: (g) => !!g("s8").trim(),
  },
];

export function Module02() {
  return (
    <Pipeline<Inputs02>
      storageKey="m02"
      no="02"
      title="盐言故事"
      subtitle="挑一个知乎热门问题，让 AI 写一篇小说当回答，再补好稿头、截断和封面。"
      tutorialUrl={TUTORIAL}
      postUrl={POST}
      defaults={DEFAULT_INPUTS_02}
      steps={steps}
      exportName="02-盐言故事-工作台导出"
      renderInputs={(inputs, setInputs) => (
        <>
          <h3>先把榜单和挑中的题目放进来</h3>
          <div className="field">
            <label>知乎「故事领域近7天浏览量蹿升最快」榜单内容</label>
            <textarea rows={4} value={inputs.board} placeholder="在盐言作者平台复制榜单，粘贴到这里。演示模式下可以不填。" onChange={(e) => setInputs({ board: e.target.value })} />
          </div>
          <div className="row">
            <div className="field" style={{ marginBottom: 0 }}>
              <label>上一版问题表（可选）</label>
              <textarea rows={3} value={inputs.prev} placeholder="上次整理的问题表，用来对比新增和落榜" onChange={(e) => setInputs({ prev: e.target.value })} />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>挑中的题目</label>
              <textarea rows={3} value={inputs.picked} placeholder="从整理好的问题表里挑一道原问题，第二步开始会用到" onChange={(e) => setInputs({ picked: e.target.value })} />
            </div>
          </div>
        </>
      )}
    />
  );
}

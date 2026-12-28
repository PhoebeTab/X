import { modeBadgeClass } from "../components/Header";
import { useSettings } from "../components/SettingsContext";
import { MODE_LABEL } from "../lib/settings";
import { moduleProgress } from "../lib/progress";

interface ModuleCard {
  no: string;
  title: string;
  desc: string;
  tag: string;
  href: string;
}

const MODULES: ModuleCard[] = [
  { no: "01", title: "番茄短篇", desc: "建文稿库、整批规划、写九节正文、读者审稿，到整理成品。", tag: "番茄短篇", href: "#/01" },
  { no: "02", title: "盐言故事", desc: "挑一个知乎热门问题，写小说当回答，再裁出竖版封面。", tag: "盐言故事", href: "#/02" },
  { no: "03", title: "AI 小编辑部", desc: "让几个分工不同的角色，按一句口令接力写稿。", tag: "自动化", href: "#/03" },
  { no: "04", title: "小红书短篇图文", desc: "写两千字脑洞短篇，审稿查重后排成 3:4 卡片。", tag: "小红书", href: "#/04" },
  { no: "05", title: "历史人物图文", desc: "核史料、排事件表，出 8 图分镜，再导出竖屏 PDF。", tag: "历史 · 小红书", href: "#/05" },
  { no: "06", title: "两只猫的 AI 账号", desc: "生活小事改成四句对白，再排 15 天选题。", tag: "小红书 · 公众号", href: "#/06" },
  { no: "07", title: "公众号历史贴图", desc: "选历史人物，倒推五张贴图，排版导出。", tag: "公众号贴图", href: "#/07" },
];

export function Home() {
  const { mode, openSettings } = useSettings();
  return (
    <main className="wrap">
      <section className="hero">
        <div>
          <div className="eyebrow">01 到 07 教程 · 七合一写作工作台</div>
          <h1>嗨，我是 Phoebe。<br />教程在仓库里，步骤也做成了这个小工作台。</h1>
          <p className="hero-intro">一个爱折腾 AI 的女生，认真生活，努力偷懒。</p>
          <p>这个仓库放着「Phoebe 的 AI 小副业」01 到 07 篇长文教程。旁边这个工作台，把七篇里的写稿步骤做成了可以自己部署的页面，一键部署到 Vercel，或者在本地运行都行。</p>
          <p>没有 API Key 也能用。切到「你自己的 AI 订阅」，复制每一步拼好的提示词，去你平时用的 AI 聊天窗口问，再把回复贴回来。想先看看流程，就用演示模式。</p>
          <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
            <a className="btn btn-primary" href="#/01">从 01 番茄短篇开始</a>
            <a className="btn" href="https://github.com/PhoebeTab/X#教程目录" target="_blank" rel="noreferrer">看 01 到 07 教程</a>
            <button className="btn btn-ghost" onClick={openSettings}>选择用法</button>
          </div>
        </div>
        <aside className="hero-side">
          <h3>三种用法</h3>
          <ol>
            <li>演示模式：每一步给出样稿，先把流程点一遍。</li>
            <li>你自己的 AI 订阅（免 API Key）：不用买接口。复制本步提示词，去 ChatGPT、Grok、Gemini 或 DeepSeek 的网页问，把回复贴回来。</li>
            <li>API 模式：填上你自己的接口，直接在这里生成。</li>
          </ol>
          <p style={{ margin: "8px 0 0" }}>裁封面、排卡片、导出竖屏 PDF 和公众号贴图，都在浏览器里完成，不用 Key。</p>
          <div style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span className={"badge " + modeBadgeClass(mode)}>
              <span className="dot" />
              {"现在是" + MODE_LABEL[mode]}
            </span>
            <button className="btn btn-sm" onClick={openSettings}>去设置</button>
          </div>
        </aside>
      </section>

      <div className="section-head">
        <h2>七个玩法</h2>
        <span>对应 01 到 07 篇教程，不用按顺序，挑顺眼的下手就行</span>
      </div>
      <section className="grid">
        {MODULES.map((m) => (
          <a className="card" key={m.no} href={m.href}>
            <div className="card-top">
              <span className="card-no">{m.no}</span>
              <span className={"progress-pill progress-" + moduleProgress(m.no).state}>{moduleProgress(m.no).label}</span>
            </div>
            <h3>{m.title}</h3>
            <p>{m.desc}</p>
            <div className="card-foot">
              <span className="tag-pill">{m.tag}</span>
              <span className="card-go">打开 →</span>
            </div>
          </a>
        ))}
      </section>

      <div className="home-note">
        这里不会登录任何平台，也不会替你发布。写好的稿子、卡片和提示词都可以导出，投稿前记得自己再读一遍。平台规则会变，动手前以你看到的后台说明为准。
      </div>
    </main>
  );
}

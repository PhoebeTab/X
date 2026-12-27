import { MODE_LABEL, WEB_CHATS } from "../lib/settings";
import { copyText } from "../lib/util";
import { modeBadgeClass } from "./Header";
import { useSettings } from "./SettingsContext";

/** 使用自己的 AI 订阅（免 API Key）时，每一步顶部的复制提示词区域 */
export function WebStepBar({ prompt }: { prompt: string }) {
  const { toast } = useSettings();
  return (
    <div className="web-step">
      <div className="web-step-main">
        <button
          className="btn btn-primary btn-lg"
          onClick={async () => toast((await copyText(prompt)) ? "本步提示词已复制，去聊天窗口粘贴就行" : "复制失败，可以手动选中复制")}
        >
          一键复制本步提示词
        </button>
        <span className="web-step-hint">提示词已经把你填的内容和前面几步的结果拼好了。</span>
      </div>
      <div className="chat-links">
        <span>打开聊天窗口：</span>
        {WEB_CHATS.map((c) => (
          <a key={c.name} className="btn btn-sm" href={c.url} target="_blank" rel="noreferrer">{c.name} ↗</a>
        ))}
      </div>
    </div>
  );
}

/** 侧栏里显示当前用法 */
export function ModePanel() {
  const { mode, settings, openSettings } = useSettings();
  return (
    <div className="panel panel-pad" style={{ fontSize: 13, color: "var(--ink-2)" }}>
      <span className={"badge " + modeBadgeClass(mode)}><span className="dot" />{MODE_LABEL[mode]}</span>
      <p style={{ margin: "8px 0 0" }}>
        {mode === "demo" && "现在每一步给出的都是样稿，方便你先熟悉流程。"}
        {mode === "web" && "复制每一步的提示词去聊天窗口，把回复贴回来，再进入下一步。"}
        {mode === "api" && ("当前模型：" + (settings.model || "未填") + (settings.apiKey ? "" : "，还没填 Key"))}
      </p>
      <button className="btn btn-sm" style={{ marginTop: 10 }} onClick={openSettings}>切换用法</button>
    </div>
  );
}

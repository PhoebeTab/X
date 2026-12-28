import { useEffect, useRef, useState } from "react";
import { PROVIDERS, WEB_CHATS, type ProviderId, type RunMode, type Settings } from "../lib/settings";
import { useSettings } from "./SettingsContext";
import { useVersionCheck } from "../lib/useVersionCheck";
import { UPDATE_SECTION_ID } from "./UpdateNotice";
import { exportBackup, importBackup } from "../lib/backup";
import { downloadText } from "../lib/util";

const MODES: { id: RunMode; name: string; desc: string }[] = [
  { id: "demo", name: "演示模式", desc: "什么都不用准备，每一步都给你看我准备好的样稿，先把流程点一遍。" },
  { id: "web", name: "你自己的 AI 订阅（免 API Key）", desc: "直接用你自己平时的 ChatGPT、Grok、Gemini 或 DeepSeek 网页聊天（不用 API Key）。复制提示词去问，再把回复贴回来。" },
  { id: "api", name: "API 接口模式", desc: "填上你自己的 API Key，在工作台里直接点「运行这一步」。" },
];

export function SettingsModal() {
  const { settings, update, settingsOpen, closeSettings, toast } = useSettings();
  const [draft, setDraft] = useState<Settings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [customModel, setCustomModel] = useState(false);
  const ver = useVersionCheck();
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (settingsOpen) {
      setDraft(settings);
      setShowKey(false);
      const p = PROVIDERS.find((x) => x.id === settings.provider);
      setCustomModel(!p || p.models.length === 0 || !p.models.includes(settings.model));
    }
  }, [settingsOpen, settings]);

  if (!settingsOpen) return null;

  const pick = (id: ProviderId) => {
    const p = PROVIDERS.find((x) => x.id === id)!;
    setDraft((d) => ({
      ...d,
      provider: id,
      baseUrl: id === "custom" ? d.baseUrl : p.baseUrl,
      model: id === "custom" ? d.model : p.model,
    }));
    setCustomModel(id === "custom" || p.models.length === 0);
  };

  const save = () => {
    update({ ...draft, demoMode: draft.mode === "demo" });
    toast("设置已保存，只存在这个浏览器里");
    closeSettings();
  };

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && closeSettings()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="模型设置">
        <div className="modal-head">
          <h2>模型设置</h2>
          <button className="btn btn-ghost btn-sm" onClick={closeSettings}>关闭</button>
        </div>
        <div className="modal-body">
          <div className="field">
            <label>选一种用法</label>
            <div className="mode-list" role="radiogroup" aria-label="用法">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  role="radio"
                  aria-checked={draft.mode === m.id}
                  className={"mode-card" + (draft.mode === m.id ? " on" : "")}
                  onClick={() => setDraft({ ...draft, mode: m.id })}
                >
                  <span className="mode-radio" />
                  <span>
                    <b>{m.name}</b>
                    <span className="mode-desc">{m.desc}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          {draft.mode === "web" && (
            <div className="web-note">
              <div>每一步都会帮你把填好的内容和前面几步的结果拼成完整提示词。复制过去，打开你常用的聊天窗口：</div>
              <div className="chat-links">
                {WEB_CHATS.map((c) => (
                  <a key={c.name} className="btn btn-sm" href={c.url} target="_blank" rel="noreferrer">{c.name} ↗</a>
                ))}
              </div>
              <div>拿到回复后贴回这一步的框里，点「保存并进入下一步」就行。排版、裁封面、导出 PDF 和 PNG 这些都在你的浏览器里完成，不需要 Key。</div>
            </div>
          )}

          {draft.mode === "api" && (
            <>
              <div className="field">
                <label>选一个模型服务</label>
                <div className="provider-grid">
                  {PROVIDERS.map((p) => (
                    <button key={p.id} className={"provider" + (draft.provider === p.id ? " on" : "")} onClick={() => pick(p.id)}>
                      <b>{p.name}</b>
                      <span>{p.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>接口地址（Base URL）</label>
                <input type="text" value={draft.baseUrl} placeholder="https://api.example.com/v1" onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })} />
              </div>

              <div className="row">
                <div className="field">
                  <label>API Key</label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      type={showKey ? "text" : "password"}
                      value={draft.apiKey}
                      placeholder="只存在你自己的浏览器里"
                      autoComplete="off"
                      onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                    />
                    <button className="btn btn-sm" onClick={() => setShowKey((v) => !v)}>{showKey ? "隐藏" : "显示"}</button>
                  </div>
                </div>
                <div className="field">
                  <label>模型名（从新到旧）</label>
                  {(() => {
                    const preset = PROVIDERS.find((x) => x.id === draft.provider);
                    const list = preset?.models ?? [];
                    if (!list.length) {
                      return <input type="text" value={draft.model} placeholder="填写模型名" onChange={(e) => setDraft({ ...draft, model: e.target.value })} />;
                    }
                    const known = list.includes(draft.model);
                    const showCustom = customModel || !known;
                    return (
                      <>
                        <select
                          value={showCustom ? "__custom__" : draft.model}
                          onChange={(e) => {
                            if (e.target.value === "__custom__") {
                              setCustomModel(true);
                              if (known) setDraft({ ...draft, model: "" });
                            } else {
                              setCustomModel(false);
                              setDraft({ ...draft, model: e.target.value });
                            }
                          }}
                        >
                          {list.map((m, idx) => (
                            <option key={m} value={m}>{idx === 0 ? m + "（最新）" : m}</option>
                          ))}
                          <option value="__custom__">自定义模型名…</option>
                        </select>
                        {showCustom && (
                          <input
                            type="text"
                            style={{ marginTop: 6 }}
                            value={draft.model}
                            placeholder="填写任意模型名"
                            onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                          />
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
              {!draft.apiKey.trim() && <div className="notice" style={{ marginBottom: 12 }}>还没填 Key。没有 Key 的话，可以先用「你自己的 AI 订阅」或演示模式。</div>}
            </>
          )}

          <p className="privacy">API Key 只保存在你当前浏览器的本地存储里，不会上传到我这里，也没有服务器经手。换电脑或清缓存后需要重新填。</p>

          <div className="divider" />

          <div className="switch">
            <div className="switch-text">
              <b>生图接口（可选，只在 API 模式下用）</b>
              <span>不开也没关系，封面和插图会给你整理好的提示词，复制去会画图的 AI 就行。</span>
            </div>
            <label className="toggle">
              <input type="checkbox" checked={draft.imageEnabled} onChange={(e) => setDraft({ ...draft, imageEnabled: e.target.checked })} />
              <i />
            </label>
          </div>
          {draft.imageEnabled && (
            <div style={{ marginTop: 12 }}>
              <div className="field">
                <label>生图接口地址</label>
                <input type="text" value={draft.imageBaseUrl} onChange={(e) => setDraft({ ...draft, imageBaseUrl: e.target.value })} />
              </div>
              <div className="row">
                <div className="field">
                  <label>生图模型名</label>
                  <input type="text" value={draft.imageModel} onChange={(e) => setDraft({ ...draft, imageModel: e.target.value })} />
                </div>
                <div className="field">
                  <label>生图 API Key（留空就用上面的 Key）</label>
                  <input type="password" value={draft.imageKey} autoComplete="off" onChange={(e) => setDraft({ ...draft, imageKey: e.target.value })} />
                </div>
              </div>
            </div>
          )}

          <div className="divider" />

          <div className="update-box" id={UPDATE_SECTION_ID}>
            <div className="update-box-head">
              <div>
                <b>版本与更新</b>
                <span className="update-cur">当前版本 v{ver.current}</span>
              </div>
              <button className="btn btn-sm" disabled={ver.checking} onClick={() => void ver.check(true)}>
                {ver.checking ? "检查中…" : "检查更新"}
              </button>
            </div>
            {ver.hasUpdate && ver.latest ? (
              <div className="update-status update-status-new">发现新版本 v{ver.latest}</div>
            ) : ver.checked && !ver.checking && ver.failed ? (
              <div className="update-status">暂时没查到最新版本，可能是网络不通，不影响使用。</div>
            ) : ver.checked && !ver.checking && ver.latest ? (
              <div className="update-status">已经是最新版本。</div>
            ) : null}
            <p className="update-help">
              用 Vercel 部署的话，你的仓库里自带一个更新脚本。平时不跑定时任务，不占 GitHub 额度；打开工作台时会自动检查新版本。
            </p>
            <p className="update-help">
              需要更新时，打开你自己 GitHub 仓库的 <code>Actions</code> 标签页（如果 GitHub 提示要确认，先点一下开启），再点 <code>Sync updates from PhoebeTab/X</code> → <code>Run workflow</code>。同步完成后，Vercel 大约 1 分钟会自动重新部署。
            </p>
          </div>

          <div className="divider" />

          <div className="update-box">
            <div className="update-box-head">
              <div>
                <b>进度备份</b>
                <span className="update-cur">把这个浏览器里的进度导出成 JSON，换设备时再导回来。</span>
              </div>
            </div>
            <div className="tool-row" style={{ marginTop: 10 }}>
              <button
                className="btn btn-sm"
                onClick={() => {
                  downloadText(exportBackup(), "Phoebe工作台进度备份.json");
                  toast("进度备份已导出");
                }}
              >
                导出进度
              </button>
              <button className="btn btn-sm" onClick={() => fileRef.current?.click()}>导入进度</button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                style={{ display: "none" }}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (!window.confirm("导入会替换这个浏览器里现在的工作台进度，要继续吗？")) return;
                  try {
                    importBackup(await file.text());
                    toast("进度已导入，页面马上刷新");
                    window.setTimeout(() => window.location.reload(), 400);
                  } catch (err) {
                    toast((err as Error).message || "导入失败");
                  }
                }}
              />
            </div>
          </div>
        </div>
        <div className="modal-foot">
          <button
            className="btn btn-ghost"
            onClick={() => {
              setDraft({ ...draft, apiKey: "", imageKey: "" });
              toast("已清空 Key，记得点保存");
            }}
          >
            清空 Key
          </button>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn" onClick={closeSettings}>取消</button>
            <button className="btn btn-primary" onClick={save}>保存</button>
          </div>
        </div>
      </div>
    </div>
  );
}

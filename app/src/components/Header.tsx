import { MODE_LABEL } from "../lib/settings";
import { useSettings } from "./SettingsContext";
import { useVersionCheck } from "../lib/useVersionCheck";
import { scrollToUpdateSection } from "./UpdateNotice";

export const X_URL = "https://x.com/PhoebeTab";
export const GH_URL = "https://github.com/PhoebeTab/X";

export function modeBadgeClass(mode: string) {
  return mode === "demo" ? "badge-demo" : mode === "web" ? "badge-web" : "badge-live";
}

export function Header() {
  const { mode, openSettings } = useSettings();
  const { hasUpdate, latest } = useVersionCheck();
  return (
    <header className="topbar">
      <div className="wrap topbar-in">
        <a className="brand" href="#/">
          <img className="brand-mark" src="./phoebe-avatar.png" alt="Phoebe" width={40} height={40} />
          <span>
            <div className="brand-name">Phoebe 的 AI 小副业</div>
            <div className="brand-sub">01 到 07 教程 · 写作工作台 · @PhoebeTab</div>
          </span>
        </a>
        <div className="top-actions">
          {hasUpdate && latest && (
            <button
              className="update-pill"
              onClick={() => {
                openSettings();
                scrollToUpdateSection();
              }}
              title="看看怎么更新"
            >
              发现新版本 v{latest}
            </button>
          )}
          <a className="top-link" href={X_URL} target="_blank" rel="noreferrer">X 主页</a>
          <a className="top-link" href={GH_URL} target="_blank" rel="noreferrer">GitHub</a>
          <button
            className={"badge " + modeBadgeClass(mode)}
            style={{ cursor: "pointer" }}
            onClick={openSettings}
            title="点这里切换用法"
          >
            <span className="dot" />
            {MODE_LABEL[mode]}
          </button>
          <button className="btn btn-sm" onClick={openSettings}>模型设置</button>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="wrap footer">
      <span>Phoebe 的 AI 小副业 · 01 到 07 教程和七合一写作工作台，只分享自己实操过的流程，不承诺收益。</span>
      <span>
        <a href={X_URL} target="_blank" rel="noreferrer">@PhoebeTab</a>
        {" · "}
        <a href={GH_URL} target="_blank" rel="noreferrer">github.com/PhoebeTab/X</a>
      </span>
    </footer>
  );
}

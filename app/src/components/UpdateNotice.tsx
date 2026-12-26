import { useVersionCheck } from "../lib/useVersionCheck";
import { useSettings } from "./SettingsContext";

export const UPDATE_SECTION_ID = "update-section";

export function scrollToUpdateSection() {
  window.setTimeout(() => {
    document.getElementById(UPDATE_SECTION_ID)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, 80);
}

/** 打开工作台时检查到新版本，就在顶栏下面显示一条温和的提示 */
export function UpdateNotice() {
  const { hasUpdate, latest, dismissed, dismiss } = useVersionCheck();
  const { openSettings } = useSettings();
  if (!hasUpdate || dismissed || !latest) return null;
  return (
    <div className="update-bar" role="status">
      <div className="wrap update-bar-in">
        <div className="update-bar-text">
          <b>发现新版本 v{latest}</b>
          <span>
            打开你自己 GitHub 仓库的 <code>Actions</code> → <code>Sync updates from PhoebeTab/X</code> → <code>Run workflow</code>，点一下就能同步，不用配任何密钥。Vercel 大约 1 分钟后会自动重新部署。
          </span>
        </div>
        <div className="update-bar-actions">
          <button
            className="btn btn-sm"
            onClick={() => {
              openSettings();
              scrollToUpdateSection();
            }}
          >
            看更新说明
          </button>
          <button className="btn btn-ghost btn-sm" onClick={dismiss} aria-label="关闭新版本提示">知道了</button>
        </div>
      </div>
    </div>
  );
}

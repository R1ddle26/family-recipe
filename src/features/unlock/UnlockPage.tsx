import { Eye, EyeOff, KeyRound } from "lucide-react";
import { type FormEvent, useState } from "react";
import { ArchiveAuthenticationError, ArchiveCorruptError } from "../../content/loadEncryptedArchive";

export function UnlockPage({ onUnlock }: { onUnlock: (password: string) => Promise<void> }) {
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onUnlock(password);
      setPassword("");
    } catch (caught) {
      if (caught instanceof ArchiveAuthenticationError) setError("密码不正确，请重试");
      else if (caught instanceof ArchiveCorruptError) setError("菜谱数据校验失败，请联系维护人");
      else setError("菜谱暂时无法加载，请检查网络后重试");
    } finally {
      setBusy(false);
    }
  };

  return <main className="unlock-page"><form className="unlock-panel" onSubmit={submit}>
    <div className="unlock-mark"><KeyRound size={26} /></div>
    <span className="eyebrow">家庭专用</span>
    <h1>家里吃什么</h1>
    <p>输入家庭密码查看菜谱</p>
    <label htmlFor="family-password">家庭密码</label>
    <div className="password-field"><input id="family-password" type={visible ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required /><button type="button" className="icon-button icon-button--small" aria-label={visible ? "隐藏密码" : "显示密码"} onClick={() => setVisible((value) => !value)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
    {error && <p className="unlock-error" role="alert">{error}</p>}
    <button type="submit" className="primary-action full-width" disabled={busy || password.length === 0}>{busy ? "正在解锁…" : "解锁菜谱"}</button>
  </form></main>;
}

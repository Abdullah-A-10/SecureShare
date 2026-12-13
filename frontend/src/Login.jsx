import { useState } from "react";
import * as api from "./api.js";
import { Icon, BrandMark, Segments } from "./ui.jsx";

function strength(pw) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return pw ? Math.max(1, s) : 0;
}
const STRENGTH_LABEL = ["", "Weak", "Fair", "Good", "Strong"];

export default function Login({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const score = strength(password);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "register") await api.register(username, email, password);
      const { access_token } = await api.login(username, password);
      api.setToken(access_token);
      onLogin(await api.me());
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <aside className="auth-hero">
        <div className="brand"><BrandMark />SecureShare</div>
        <div className="auth-floaters" aria-hidden="true">
          <span className="auth-floater floater-lock"><Icon name="lock" size={25} /></span>
          <span className="auth-floater floater-shield"><Icon name="shield" size={22} /></span>
          <span className="auth-floater floater-layers"><Icon name="layers" size={21} /></span>
          <span className="auth-floater floater-key">256</span>
        </div>
        <div>
          <h1>Private network file sharing, sealed by design.</h1>
          <div className="auth-segs">
            <Segments count={32} max={32} />
            <span>32 MB file · 32 sealed segments</span>
          </div>
        </div>
        <ul className="auth-points">
          <li><Icon name="layers" size={16} />Split into 1 MB tamper-evident chunks</li>
          <li><Icon name="lock" size={16} />AES-256-GCM segment encryption</li>
          <li><Icon name="shield" size={16} />SHA-256 integrity verification</li>
          <li><Icon name="activity" size={16} />Full activity audit logs</li>
        </ul>
      </aside>

      <div className="auth-main">
        <form className="auth-form" onSubmit={submit}>
          <div className="segctl fill" role="tablist" aria-label="Sign in or create an account">
            <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setError(""); }}>Sign in</button>
            <button type="button" role="tab" aria-selected={mode === "register"} className={mode === "register" ? "active" : ""} onClick={() => { setMode("register"); setError(""); }}>Create account</button>
          </div>
          <h2>{mode === "login" ? "Welcome back !" : "Create your account"}</h2>
          <p className="muted">{mode === "login" ? "Your files are where you left them." : "It takes a minute. You can share your first file right after."}</p>

          <label className="field">
            <span>Username</span>
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus required minLength={3} maxLength={32} autoComplete="username" />
            {mode === "register" && <small>Letters, numbers, dot, dash and underscore. 3 to 32 characters.</small>}
          </label>

          {mode === "register" && (
            <label className="field">
              <span>Email</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </label>
          )}

          <label className="field">
            <span>Password</span>
            <div className="pw">
              <input type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={mode === "register" ? 8 : 1} autoComplete={mode === "register" ? "new-password" : "current-password"} />
              <button type="button" className="pw-eye" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>
                <Icon name={show ? "eyeoff" : "eye"} size={18} />
              </button>
            </div>
          </label>

          {mode === "register" && (
            <div className="meter" aria-live="polite">
              <div className="meter-bars">
                {[1, 2, 3, 4].map((i) => <i key={i} className={i <= score ? `on s${score}` : ""} />)}
              </div>
              <span>{password.length < 8 ? "Use at least 8 characters" : STRENGTH_LABEL[score]}</span>
            </div>
          )}

          {error && <div className="form-error" role="alert"><Icon name="alert" size={16} />{error}</div>}

          <button className="btn primary wide" disabled={busy}>
            {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}
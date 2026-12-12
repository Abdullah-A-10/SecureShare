import { useState } from "react";
import * as api from "./api.js";
import { Icon, Segments, BrandMark } from "./ui.jsx";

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

  const isLogin = mode === "login";
  function switchMode() {
    setMode(isLogin ? "register" : "login");
    setError("");
  }

  return (
    <div className="auth">
      <section className="auth-hero" aria-label="SecureShare security overview">
        <div className="brand"><BrandMark size={36} />SecureShare</div>

        <div className="auth-copy">
          <div>
            <h1>Private network file sharing, sealed by design.</h1>
            <p>Every upload is split, encrypted on disk, and verified end-to-end in your browser.</p>
          </div>
          <div className="seal-card">
            <Segments count={32} max={32} fill />
            <div className="seal-foot">
              <span className="mono-sm">32 MB file · 32 sealed segments</span>
              <span className="mono-sm primary-text">100% verified</span>
            </div>
          </div>
        </div>

        <ul className="auth-points">
          <li><span className="pt-icon"><Icon name="layers" size={16} /></span>Split into 1 MB tamper-evident chunks</li>
          <li><span className="pt-icon"><Icon name="lock" size={16} /></span>AES-256-GCM segment encryption</li>
          <li><span className="pt-icon"><Icon name="verified" size={16} /></span>SHA-256 integrity verification</li>
          <li><span className="pt-icon"><Icon name="activity" size={16} /></span>Full activity audit logs</li>
        </ul>
      </section>

      <main className="auth-main">
        <form className="auth-form" onSubmit={submit}>
          <header>
            <h2>{isLogin ? "Sign in" : "Create your account"}</h2>
            <p>{isLogin ? "Welcome back. Your files are where you left them." : "It takes a minute. You can share your first file right after."}</p>
          </header>

          <div className="auth-fields">
            <label className="field">
              <span>Username</span>
              <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus required minLength={3} maxLength={32} autoComplete="username" />
              {!isLogin && <small>Letters, numbers, dot, dash and underscore. 3 to 32 characters.</small>}
            </label>

            {!isLogin && (
              <label className="field">
                <span>Email</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
              </label>
            )}

            <label className="field">
              <span>Password</span>
              <div className="pw">
                <input type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={isLogin ? 1 : 8} autoComplete={isLogin ? "current-password" : "new-password"} />
                <button type="button" className="pw-eye" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>
                  <Icon name={show ? "eyeoff" : "eye"} size={18} />
                </button>
              </div>
            </label>

            {!isLogin && (
              <div className="meter" aria-live="polite">
                <div className="meter-bars">
                  {[1, 2, 3, 4].map((i) => <i key={i} className={i <= score ? `on s${score}` : ""} />)}
                </div>
                <span>{password.length < 8 ? "Use at least 8 characters" : STRENGTH_LABEL[score]}</span>
              </div>
            )}

            {error && <div className="form-error" role="alert"><Icon name="alert" size={16} />{error}</div>}

            <button className="btn primary wide" disabled={busy}>
              {busy ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
            </button>
          </div>

          <footer className="auth-foot">
            <button type="button" className="link-btn" onClick={switchMode}>
              {isLogin ? "New here? Create an account" : "Already registered? Sign in"}
            </button>
          </footer>
        </form>
      </main>
    </div>
  );
}

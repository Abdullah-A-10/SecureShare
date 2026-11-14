import { useState } from "react";
import * as api from "./api.js";

export default function Login({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
    <div className="center">
      <div className="auth-layout">
        <aside className="auth-aside">
          <div className="brand"><span className="brand-mark">S</span> SecureShare</div>
          <div className="auth-copy">
            <span className="auth-kicker">Private by design</span>
            <h2>Your files.<br />Your people.<br />Your control.</h2>
            <p>A secure space to share important files with the people you trust.</p>
          </div>
          <div className="auth-foot">Encrypted file sharing for your network</div>
        </aside>
        <div className="auth-main">
          <div className="brand mobile-brand"><span className="brand-mark">S</span> SecureShare</div>
          <form className="login" onSubmit={submit}>
            <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
            <p className="muted">{mode === "login" ? "Sign in to access your secure workspace." : "Set up your account to start sharing securely."}</p>

            <label>
              Username
              <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus required minLength={3} maxLength={32} autoComplete="username" />
            </label>
            {mode === "register" && (
              <label>
                Email
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
              </label>
            )}
            <label>
              Password
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={mode === "register" ? 8 : 1} autoComplete={mode === "register" ? "new-password" : "current-password"} />
            </label>
            {mode === "register" && <p className="hint">At least 8 characters. Letters, numbers, . _ - only in the username.</p>}

            {error && <div className="error">{error}</div>}

            <button className="primary" disabled={busy}>
              {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
            </button>
            <button type="button" className="link" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
              {mode === "login" ? "No account? Register" : "Have an account? Sign in"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

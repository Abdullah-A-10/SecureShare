import { useState } from "react";
import * as api from "./api.js";
import { Icon, BrandMark, Segments, CopyButton } from "./ui.jsx";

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
  const [challenge, setChallenge] = useState(null);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const score = strength(password);

  async function submitCredentials(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "register") {
        await api.register(username, email, password);
        setMode("login");
      }
      const ch = await api.login(username, password);
      setChallenge(ch);
      setOtp("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitOtp(e) {
    e.preventDefault();
    const cleaned = otp.replace(/\D/g, "");
    if (cleaned.length !== 6) {
      setError("Enter the 6-digit code from Google Authenticator");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const { access_token } = await api.login2fa(challenge.temp_token, cleaned);
      api.setToken(access_token);
      onLogin(await api.me());
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function backToLogin() {
    setChallenge(null);
    setOtp("");
    setError("");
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
          <li><Icon name="shield" size={16} />Mandatory Google Authenticator 2FA</li>
          <li><Icon name="activity" size={16} />SHA-256 verification &amp; audit logs</li>
        </ul>
      </aside>

      <div className="auth-main">
        {!challenge ? (
          <form className="auth-form" onSubmit={submitCredentials}>
            <div className="segctl fill" role="tablist" aria-label="Sign in or create an account">
              <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setError(""); }}>Sign in</button>
              <button type="button" role="tab" aria-selected={mode === "register"} className={mode === "register" ? "active" : ""} onClick={() => { setMode("register"); setError(""); }}>Create account</button>
            </div>
            <h2>{mode === "login" ? "Welcome back !" : "Create your account"}</h2>
            <p className="muted">{mode === "login" ? "Your files are where you left them." : "It takes a minute. You'll link Google Authenticator right after."}</p>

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
              {busy ? "Please wait…" : mode === "login" ? "Continue" : "Create account"}
            </button>
          </form>
        ) : (
          <form className="auth-form" onSubmit={submitOtp}>
            <div>
              <span className="pill acc">
                <Icon name="shield" size={13} />
                {challenge.setup_required ? "Mandatory 2FA setup" : "Two-factor verification"}
              </span>
            </div>
            <h2>{challenge.setup_required ? "Link Google Authenticator" : "Authenticator code"}</h2>
            <p className="muted">
              {challenge.setup_required
                ? "Two-factor authentication is required for every account. Scan this QR code in Google Authenticator, then enter the 6-digit code to finish signing in."
                : <>Open Google Authenticator and enter the 6-digit code for <strong>{username}</strong>.</>}
            </p>

            {challenge.setup_required && (
              <div className="totp-setup">
                {challenge.qr_data_url && (
                  <div className="totp-qr">
                    <img src={challenge.qr_data_url} alt="Google Authenticator setup QR code" width="168" height="168" />
                  </div>
                )}
                {challenge.secret && (
                  <div className="hashbox totp-key">
                    <div>
                      <span className="muted small-text">Can't scan? Enter setup key manually</span>
                      <code>{challenge.secret}</code>
                    </div>
                    <CopyButton text={challenge.secret} label="Copy" />
                  </div>
                )}
              </div>
            )}

            <label className="field">
              <span>6-digit authenticator code</span>
              <input
                className="otp-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="000000"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                autoFocus
                required
                autoComplete="one-time-code"
              />
            </label>

            {error && <div className="form-error" role="alert"><Icon name="alert" size={16} />{error}</div>}

            <button className="btn primary wide" disabled={busy || otp.length !== 6}>
              {busy ? "Verifying…" : challenge.setup_required ? "Activate 2FA & sign in" : "Verify & sign in"}
            </button>
            <button type="button" className="btn ghost wide" disabled={busy} onClick={backToLogin}>
              Back to sign in
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
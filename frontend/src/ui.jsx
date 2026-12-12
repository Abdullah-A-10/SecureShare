// Small shared pieces: icons, toasts, confirm dialog, charts. Flat on purpose.
import { useEffect, useState, useSyncExternalStore } from "react";

// ---------- icons ----------
const PATHS = {
  dashboard: "M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z",
  files: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  activity: "M22 12h-4l-3 9L9 3l-3 9H2",
  admin: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  upload: "M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14.5v4A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-4",
  download: "M12 4v12m0 0l-4.5-4.5M12 16l4.5-4.5M5 19h14",
  share: "M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4",
  trash: "M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 10v6M14 10v6",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  x: "M6 6l12 12M18 6L6 18",
  copy: "M9 9h11v11H9zM5 15V5h10",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
  moon: "M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z",
  grid: "M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  file: "M6 2h8l5 5v15H6zM14 2v5h5",
  image: "M3 5h18v14H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 16l-5-5-8 8",
  video: "M3 6h12v12H3zM15 10l6-3v10l-6-3",
  audio: "M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  archive: "M3 4h18v4H3zM5 8v12h14V8M10 12h4",
  code: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16",
  eye: "M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  eyeoff: "M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c7 0 11 6 11 6a17 17 0 0 1-3.2 3.9M6.6 6.6A17 17 0 0 0 1 12s4 7 11 7a10 10 0 0 0 4.4-1",
  alert: "M12 3l10 18H2zM12 10v5M12 18h.01",
  logout: "M9 21H5V3h4M16 17l5-5-5-5M21 12H9",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  plus: "M12 5v14M5 12h14",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
  verified: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5",
  inbox: "M3 13h5l1.5 3h5l1.5-3h5M5.5 5h13L21 13v6H3v-6z",
  doc: "M6 2h8l5 5v15H6zM14 2v5h5M9 13h6M9 17h6",
};

export function Icon({ name, size = 18, className = "" }) {
  return (
    <svg
      className={"icon " + className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name] || PATHS.file} />
    </svg>
  );
}

const S_RIBBON =
  "M 27 3 H 13.5 C 8.2 3 4.5 6.4 4.5 11 C 4.5 15.6 8 18.8 12.6 18.8 H 16.4 L 13.2 14 C 11.7 12.2 12.5 10.6 14.6 10.6 H 19.2 C 23.8 10.6 27 7.6 27 3 Z";

export function BrandMark({ size = 32 }) {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <path className="s-top" d={S_RIBBON} />
        <path className="s-bot" d={S_RIBBON} transform="rotate(180 16 16)" />
      </svg>
    </span>
  );
}

// ---------- people ----------
export function Avatar({ name, size = 28 }) {
  const n = name || "?";
  return (
    <span
      className="avatar"
      title={n}
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.36) }}
    >
      {n.slice(0, 2)}
    </span>
  );
}

export function AvatarStack({ names, max = 3 }) {
  if (!names.length) return <span className="muted small-text">Only you</span>;
  return (
    <span className="avatars">
      {names.slice(0, max).map((n) => (
        <Avatar key={n} name={n} size={24} />
      ))}
      {names.length > max && <span className="avatar more">+{names.length - max}</span>}
    </span>
  );
}

// ---------- the signature: a file as sealed 1 MB segments ----------
// Mirrors the real storage format: each segment is sealed on its own, and the last one carries a stop flag.
export function Segments({ size, count, max = 40, fill = false }) {
  const n = count || Math.max(1, Math.ceil(size / 1048576));
  const cells = [];
  if (n <= max) {
    for (let i = 0; i < n; i++) cells.push(<span key={i} className={i === n - 1 ? "seg last" : "seg"} style={{ "--i": i }} />);
  } else {
    for (let i = 0; i < max - 2; i++) cells.push(<span key={i} className="seg" style={{ "--i": i }} />);
    cells.push(<span key="more" className="segs-more">+{n - (max - 1)}</span>);
    cells.push(<span key="last" className="seg last" style={{ "--i": max - 2 }} />);
  }
  return (
    <div className={fill ? "segs fill" : "segs"} role="img" aria-label={`${n} encrypted segments`}>
      {cells}
    </div>
  );
}

// ---------- charts ----------
export function Donut({ parts, center, sub }) {
  const R = 54;
  const C = 2 * Math.PI * R;
  const total = parts.reduce((a, p) => a + p.value, 0);
  let off = 0;
  return (
    <svg viewBox="0 0 140 140" className="donut" role="img" aria-label="Storage by file type">
      <circle cx="70" cy="70" r={R} fill="none" strokeWidth="16" className="donut-track" />
      {total > 0 &&
        parts.map((p) => {
          const len = (p.value / total) * C;
          const dash = Math.max(len - 2, 0.01);
          const el = (
            <circle
              key={p.key}
              cx="70"
              cy="70"
              r={R}
              fill="none"
              stroke={p.color}
              strokeWidth="16"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-off}
              transform="rotate(-90 70 70)"
            >
              <title>{`${p.label}: ${p.text}`}</title>
            </circle>
          );
          off += len;
          return el;
        })}
      <text x="70" y="68" textAnchor="middle" className="donut-n">{center}</text>
      <text x="70" y="86" textAnchor="middle" className="donut-s">{sub}</text>
    </svg>
  );
}

export function StackedBars({ days, title }) {
  const [hover, setHover] = useState(null);
  const W = 600;
  const H = 196;
  const left = 22;
  const base = 172;
  const top = 8;
  const slot = (W - left) / days.length;
  const bw = Math.min(slot * 0.55, 24);
  const max = Math.max(4, ...days.map((d) => d.upload + d.download + d.other));
  const scale = (v) => (v / max) * (base - top);
  const shown = days[hover ?? days.length - 1];
  return (
    <div className="bars">
      <div className="chart-head">
        <div className="card-head">
          {title && <h2>{title}</h2>}
          <div className="legend">
            <span><i className="dot b-upload" />Uploads</span>
            <span><i className="dot b-download" />Downloads</span>
            <span><i className="dot b-other" />Other</span>
            <span><i className="dot b-failed" />Failed</span>
          </div>
        </div>
        <p className="bars-read" aria-live="polite">
          <strong>{shown.full}:</strong> {shown.upload} uploaded · {shown.download} downloaded · {shown.other} other
          {shown.failed > 0 && <span className="bad-text"> · {shown.failed} failed</span>}
        </p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Activity over the last 14 days" onMouseLeave={() => setHover(null)}>
        {[0.5, 1].map((f) => (
          <line key={f} x1={left} x2={W} y1={base - (base - top) * f} y2={base - (base - top) * f} className="grid-line" />
        ))}
        <line x1={left} x2={W} y1={base} y2={base} className="axis-line" />
        {[0, 0.5, 1].map((f) => (
          <text key={f} x={left - 6} y={base - (base - top) * f + 3} textAnchor="end" className="axis-text">{Math.round(max * f)}</text>
        ))}
        {days.map((d, i) => {
          const x = left + i * slot + (slot - bw) / 2;
          let y = base;
          const layers = [
            ["b-upload", d.upload],
            ["b-download", d.download],
            ["b-other", d.other],
          ];
          const empty = !d.upload && !d.download && !d.other;
          return (
            <g key={d.key} className={hover === i ? "bar-day hot" : "bar-day"}>
              {empty && <rect x={x} y={base - 4} width={bw} height="4" rx="2" className="b-empty" />}
              {layers.map(([cls, v]) => {
                if (!v) return null;
                const h = scale(v);
                y -= h;
                return <rect key={cls} x={x} y={y} width={bw} height={Math.max(h - 1, 1)} rx="3" className={cls} />;
              })}
              {d.failed > 0 && (
                <>
                  <circle cx={x + bw / 2} cy={(empty ? base - 4 : y) - 9} r="6" className="b-failed-ring" />
                  <circle cx={x + bw / 2} cy={(empty ? base - 4 : y) - 9} r="4.5" className="b-failed" />
                </>
              )}
              {i % 2 === (days.length - 1) % 2 && (
                <text x={x + bw / 2} y={H - 4} textAnchor="middle" className="axis-text">{d.short}</text>
              )}
              <rect
                x={left + i * slot}
                y="0"
                width={slot}
                height={H}
                fill="transparent"
                tabIndex={0}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={`${d.full}: ${d.upload} uploads, ${d.download} downloads, ${d.other} other`}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ---------- controls ----------
export function Toggle({ on, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      className={on ? "switch on" : "switch"}
      onClick={() => onChange(!on)}
    >
      <span />
    </button>
  );
}

export function CopyButton({ text, label = "Copy" }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const t = document.createElement("textarea");
      t.value = text;
      document.body.appendChild(t);
      t.select();
      try {
        document.execCommand("copy");
      } catch {}
      t.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  }
  return (
    <button type="button" className="btn small ghost" onClick={copy}>
      <Icon name={done ? "check" : "copy"} size={14} />
      {done ? "Copied" : label}
    </button>
  );
}

export function EmptyState({ icon, title, text, action }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon name={icon} size={22} /></span>
      <strong>{title}</strong>
      <p>{text}</p>
      {action}
    </div>
  );
}

// ---------- toasts ----------
let toasts = [];
let nextId = 1;
const subs = new Set();
const emit = () => subs.forEach((f) => f());

function dismiss(id) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}
function push(type, text) {
  const id = nextId++;
  toasts = [...toasts, { id, type, text }];
  emit();
  setTimeout(() => dismiss(id), type === "err" ? 8000 : 4500);
}
export const toast = { ok: (t) => push("ok", t), err: (t) => push("err", t) };

export function Toaster() {
  const list = useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => toasts
  );
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={"toast " + t.type}>
          <Icon name={t.type === "ok" ? "check" : "alert"} size={16} />
          <span>{t.text}</span>
          <button className="toast-x" onClick={() => dismiss(t.id)} aria-label="Dismiss"><Icon name="x" size={14} /></button>
        </div>
      ))}
    </div>
  );
}

// ---------- confirm dialog (replaces window.confirm) ----------
let setConfirmState = null;
export function askConfirm(opts) {
  return new Promise((resolve) => {
    if (!setConfirmState) return resolve(window.confirm(opts.title));
    setConfirmState({ ...opts, resolve });
  });
}

export function ConfirmHost() {
  const [s, set] = useState(null);
  useEffect(() => {
    setConfirmState = set;
    return () => {
      setConfirmState = null;
    };
  }, []);
  useEffect(() => {
    if (!s) return;
    const onKey = (e) => {
      if (e.key === "Escape") close(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  if (!s) return null;
  function close(v) {
    s.resolve(v);
    set(null);
  }
  return (
    <div className="scrim center-scrim" onClick={() => close(false)}>
      <div className="dialog" role="alertdialog" aria-labelledby="cf-title" onClick={(e) => e.stopPropagation()}>
        <h3 id="cf-title">{s.title}</h3>
        {s.body && <p className="muted">{s.body}</p>}
        <div className="dialog-actions">
          <button className="btn ghost" onClick={() => close(false)}>Cancel</button>
          <button className={s.danger ? "btn danger-solid" : "btn primary"} autoFocus onClick={() => close(true)}>
            {s.action || "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}

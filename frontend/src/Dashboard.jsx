import { useEffect, useMemo, useState } from "react";
import * as api from "./api.js";
import { fmtSize, timeAgo, dayKey, fileKind, KINDS, ACTION_LABEL, ACTION_ICON, parseDate, failedLabel } from "./util.js";
import { Icon, Segments, Donut, StackedBars, EmptyState } from "./ui.jsx";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function Dashboard({ me, go }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    Promise.all([api.listFiles(), api.listShares(), api.myTransfers()])
      .then(([files, shares, transfers]) => setData({ files, shares, transfers }))
      .catch((e) => setError(e.message));
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const view = useMemo(() => {
    if (!data) return null;
    const owned = data.files.filter((f) => f.owner_id === me.id);
    const incoming = data.files.filter((f) => f.owner_id !== me.id);
    const storage = owned.reduce((a, f) => a + f.size, 0);
    const sharedOut = new Set(data.shares.map((s) => s.file_id)).size;
    const segments = owned.reduce((a, f) => a + Math.max(1, Math.ceil(f.size / 1048576)), 0);

    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      days.push({
        key: dayKey(d),
        short: i === 0 ? "Today" : String(d.getDate()),
        full: i === 0 ? "Today" : d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }),
        upload: 0, download: 0, other: 0, failed: 0,
      });
    }
    const byKey = Object.fromEntries(days.map((d) => [d.key, d]));
    for (const t of data.transfers) {
      const d = byKey[dayKey(parseDate(t.created_at))];
      if (!d) continue;
      if (t.status !== "success") d.failed++;
      if (t.action === "upload") d.upload++;
      else if (t.action === "download") d.download++;
      else d.other++;
    }
    const failed = days.reduce((a, d) => a + d.failed, 0);

    const kinds = {};
    for (const f of owned) kinds[fileKind(f.original_name)] = (kinds[fileKind(f.original_name)] || 0) + f.size;
    const parts = Object.entries(kinds)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => ({ key: k, value: v, label: KINDS[k].label, color: KINDS[k].color, text: fmtSize(v) }));

    return { owned, incoming, storage, sharedOut, segments, days, failed, parts };
  }, [data, me.id]);

  const secure = location.protocol === "https:";
  const expiry = api.tokenExpiry();
  const minsLeft = expiry ? Math.max(0, Math.round((expiry - now) / 60000)) : null;

  if (error) return <div className="page"><div className="form-error"><Icon name="alert" size={16} />{error}</div></div>;
  if (!view)
    return (
      <div className="page">
        <div className="skel" style={{ height: 56, width: 320 }} />
        <div className="skel" style={{ height: 300 }} />
        <div className="skel" style={{ height: 220 }} />
      </div>
    );

  const checks = [
    { ok: true, title: "Files are encrypted on disk", text: "AES-256-GCM, sealed in 1 MB segments" },
    secure
      ? { ok: true, title: "Connection is encrypted", text: "You're on HTTPS" }
      : { ok: false, title: "Connection is not encrypted", text: "Fine for development. Open the HTTPS address on a shared network." },
    api.canHash()
      ? { ok: true, title: "Downloads are checked", text: "Your browser verifies each file's SHA-256" }
      : { ok: false, title: "Downloads can't be checked here", text: "Browsers only hash on HTTPS or localhost" },
    minsLeft === null
      ? { ok: true, title: "Session active", text: "" }
      : { ok: minsLeft > 10, title: minsLeft === 0 ? "Session has expired" : `Session ends in ${minsLeft} min`, text: minsLeft > 10 ? "You'll be asked to sign in again after that" : "Save your work. You'll be signed out soon" },
    view.failed === 0
      ? { ok: true, title: "No failed events", text: "Nothing went wrong in the last 14 days" }
      : { ok: false, title: `${view.failed} failed ${view.failed === 1 ? "event" : "events"}`, text: "Check the Activity tab for details" },
  ];
  const passing = checks.filter((c) => c.ok).length;
  const recent = data.transfers.slice(0, 6);
  const names = Object.fromEntries(data.files.map((f) => [f.id, f.original_name]));
  const nothing = data.files.length === 0;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{greeting()}, {me.username}</h1>
          <p>{nothing ? "Your vault is empty. Upload a file to see it sealed." : "Here's what's happening in your vault."}</p>
        </div>
        <button className="btn primary" onClick={() => go("files")}><Icon name="upload" size={16} />Upload files</button>
      </header>

      <section className="panel hero">
        <div className="hero-stats">
          <div className="stat"><b>{view.owned.length}</b><span>files you own</span></div>
          <div className="stat"><b>{fmtSize(view.storage)}</b><span>stored, encrypted</span></div>
          <div className="stat"><b>{view.sharedOut}</b><span>shared with others</span></div>
          <div className="stat"><b>{view.incoming.length}</b><span>shared with you</span></div>
        </div>
        <div className="hero-chart">
          <h2>Activity in the last 14 days</h2>
          <StackedBars days={view.days} />
        </div>
        <div className="hero-segs">
          <div>
            <h2>Your vault, sealed</h2>
            <p className="muted">{view.segments === 0 ? "Segments appear here as you upload." : `${view.segments} ${view.segments === 1 ? "segment" : "segments"} across ${view.owned.length} ${view.owned.length === 1 ? "file" : "files"}. Each one is encrypted and authenticated on its own.`}</p>
          </div>
          {view.segments > 0 && <Segments count={view.segments} max={60} />}
        </div>
      </section>

      <div className="cols">
        <section className="panel">
          <div className="panel-head">
            <h2>Security checks</h2>
            <span className={passing === checks.length ? "pill ok" : "pill warn"}>{passing} of {checks.length} passing</span>
          </div>
          <ul className="checks">
            {checks.map((c) => (
              <li key={c.title} className={c.ok ? "ok" : "warn"}>
                <span className="check-mark"><Icon name={c.ok ? "check" : "alert"} size={14} /></span>
                <div>
                  <strong>{c.title}</strong>
                  {c.text && <span>{c.text}</span>}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="panel-head"><h2>Storage by type</h2></div>
          {view.parts.length === 0 ? (
            <EmptyState icon="upload" title="Nothing stored yet" text="Files you upload are grouped here by type." action={<button className="btn small" onClick={() => go("files")}>Go to files</button>} />
          ) : (
            <div className="donut-wrap">
              <Donut parts={view.parts} center={fmtSize(view.storage)} sub="used" />
              <ul className="legend-list">
                {view.parts.map((p) => (
                  <li key={p.key}><i className="dot" style={{ background: p.color }} />{p.label}<span>{p.text}</span></li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Recent activity</h2>
          <button className="btn small ghost" onClick={() => go("activity")}>See all</button>
        </div>
        {recent.length === 0 ? (
          <EmptyState icon="activity" title="No activity yet" text="Uploads, downloads and shares will show up here." />
        ) : (
          <ul className="recent">
            {recent.map((t) => (
              <li key={t.id} className={t.status === "success" ? "" : "failed"}>
                <span className="tl-icon"><Icon name={ACTION_ICON[t.action] || "activity"} size={15} /></span>
                <span className="recent-main">
                  {t.status === "success" ? ACTION_LABEL[t.action] || t.action : failedLabel(t.action)}
                  {t.file_id && names[t.file_id] && <b> {names[t.file_id]}</b>}
                </span>
                <span className="muted">{timeAgo(t.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

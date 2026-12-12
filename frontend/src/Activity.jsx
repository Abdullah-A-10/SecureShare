import { useEffect, useMemo, useState } from "react";
import * as api from "./api.js";
import { parseDate, dayKey, dayLabel, ACTION_LABEL, ACTION_ICON, prettyDetail } from "./util.js";
import { Icon, EmptyState } from "./ui.jsx";

export default function Activity({ me }) {
  const [rows, setRows] = useState([]);
  const [names, setNames] = useState({});
  const [fileNames, setFileNames] = useState({});
  const [everyone, setEveryone] = useState(false);
  const [action, setAction] = useState("all");
  const [onlyFailed, setOnlyFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const isAdmin = me.role === "admin";

  useEffect(() => {
    setLoading(true);
    setError("");
    (async () => {
      try {
        const files = await api.listFiles();
        setFileNames(Object.fromEntries(files.map((f) => [f.id, f.original_name])));
        if (everyone) {
          const [t, users] = await Promise.all([api.allTransfers(), api.adminUsers()]);
          setNames(Object.fromEntries(users.map((u) => [u.id, u.username])));
          setRows(t);
        } else {
          setRows(await api.myTransfers());
        }
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [everyone]);

  const counts = useMemo(() => {
    const c = {};
    for (const r of rows) c[r.action] = (c[r.action] || 0) + 1;
    return c;
  }, [rows]);
  const failedCount = rows.filter((r) => r.status !== "success").length;

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = [];
    for (const r of rows) {
      if (action !== "all" && r.action !== action) continue;
      if (onlyFailed && r.status === "success") continue;
      const fname = r.file_id ? fileNames[r.file_id] || "" : "";
      const who = everyone ? names[r.user_id] || "" : "";
      if (q && !`${ACTION_LABEL[r.action] || r.action} ${fname} ${who} ${r.detail}`.toLowerCase().includes(q)) continue;
      const d = parseDate(r.created_at);
      const key = dayKey(d);
      let g = out[out.length - 1];
      if (!g || g.key !== key) {
        g = { key, label: dayLabel(d), items: [] };
        out.push(g);
      }
      g.items.push({ ...r, fname, who, d });
    }
    return out;
  }, [rows, action, onlyFailed, query, fileNames, names, everyone]);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Activity</h1>
          <p>{everyone ? "Everything every user has done, newest first." : "Your sign-ins, uploads, downloads and shares, newest first."}</p>
        </div>
        {isAdmin && (
          <label className="check-row check-box">
            <input type="checkbox" checked={everyone} onChange={(e) => setEveryone(e.target.checked)} />
            Show all users
          </label>
        )}
      </header>

      {error && <div className="form-error" role="alert"><Icon name="alert" size={16} />{error}</div>}

      <section aria-label="Activity filters" className="card filters">
        <div className="filters-top">
          <div className="search">
            <Icon name="search" size={18} />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search activity" aria-label="Search activity" />
          </div>
          <label className={onlyFailed ? "chip square active bad" : "chip square"}>
            <input type="checkbox" checked={onlyFailed} onChange={(e) => setOnlyFailed(e.target.checked)} hidden />
            <Icon name="alert" size={16} />Failed only<em>{failedCount}</em>
          </label>
        </div>

        <div className="chips" role="group" aria-label="Filter by action">
          <button type="button" className={action === "all" ? "chip active" : "chip"} onClick={() => setAction("all")}>Everything<em>{rows.length}</em></button>
          {Object.keys(ACTION_LABEL).filter((a) => counts[a]).map((a) => (
            <button key={a} type="button" className={action === a ? "chip active" : "chip"} onClick={() => setAction(action === a ? "all" : a)}>
              <Icon name={ACTION_ICON[a]} size={15} />{ACTION_LABEL[a]}<em>{counts[a]}</em>
            </button>
          ))}
        </div>
      </section>

      {loading ? (
        <div className="card"><div className="skel" style={{ height: 200 }} /></div>
      ) : groups.length === 0 ? (
        <div className="card">
          <div className="well">
            <EmptyState icon="activity" title={rows.length ? "No events match" : "No activity yet"} text={rows.length ? "Clear a filter to see more." : "Sign-ins, uploads and shares will be recorded here."} />
          </div>
        </div>
      ) : (
        groups.map((g) => (
          <article key={g.key} className="card flush">
            <header className="card-bar tinted">
              <h2>{g.label}</h2>
              <span className="mono-sm muted">{g.items.length} {g.items.length === 1 ? "event" : "events"}</span>
            </header>
            <ul className="rows hover">
              {g.items.map((r) => (
                <li key={r.id} className={r.status === "success" ? "" : "failed"}>
                  <span className={r.status === "success" && r.action === "register" ? "tl-icon good" : "tl-icon"}>
                    <Icon name={ACTION_ICON[r.action] || "activity"} size={18} />
                  </span>
                  <div className="row-main">
                    <strong className="row-title">
                      <span className="t">
                        {everyone && r.who && <span className="tl-who">{r.who} </span>}
                        {ACTION_LABEL[r.action] || r.action}
                        {r.fname && <span className="row-file"> {r.fname}</span>}
                      </span>
                      {r.status !== "success" && <span className="pill bad">Failed</span>}
                    </strong>
                    {r.detail && <span className="mono-sm">{prettyDetail(r.detail)}</span>}
                  </div>
                  <time className="row-time" title={r.d.toLocaleString()}>{r.d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time>
                </li>
              ))}
            </ul>
          </article>
        ))
      )}
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import * as api from "./api.js";
import { timeAgo, failedLabel } from "./util.js";
import { Icon, Avatar, Toggle, toast, askConfirm } from "./ui.jsx";

export default function Admin({ me }) {
  const [users, setUsers] = useState([]);
  const [events, setEvents] = useState([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      const [u, t] = await Promise.all([api.adminUsers(), api.allTransfers()]);
      setUsers(u);
      setEvents(t);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function update(u, patch, confirm) {
    if (confirm && !(await askConfirm(confirm))) return;
    try {
      await api.adminUpdateUser(u.id, patch);
      toast.ok(patch.role ? `${u.username} is now ${patch.role === "admin" ? "an admin" : "a regular user"}` : `${u.username} ${patch.is_active ? "can sign in again" : "is disabled"}`);
      await load();
    } catch (e) {
      toast.err(e.message);
    }
  }

  const byId = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);
  const perUser = useMemo(() => {
    const c = {};
    for (const t of events) {
      c[t.user_id] = c[t.user_id] || { ok: 0, bad: 0 };
      c[t.user_id][t.status === "success" ? "ok" : "bad"]++;
    }
    return Object.entries(c)
      .map(([id, v]) => ({ id, name: byId[id] ? byId[id].username : id.slice(0, 8), ...v }))
      .sort((a, b) => b.ok + b.bad - (a.ok + a.bad))
      .slice(0, 6);
  }, [events, byId]);
  const failed = events.filter((t) => t.status !== "success");
  const okCount = events.length - failed.length;
  const maxEvents = Math.max(1, ...perUser.map((p) => p.ok + p.bad));
  const q = query.trim().toLowerCase();
  const shown = users.filter((u) => !q || u.username.includes(q) || u.email.toLowerCase().includes(q));

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Admin</h1>
          <p>Control who can sign in, and keep an eye on what's going wrong.</p>
        </div>
      </header>
      {error && <div className="form-error" role="alert"><Icon name="alert" size={16} />{error}</div>}

      <section className="bento">
        <div className="span-5 kpis two">
          <article className="kpi">
            <span className="kpi-label">Users</span>
            <span className="kpi-value">{users.length}</span>
          </article>
          <article className="kpi">
            <span className="kpi-label">Admins</span>
            <span className="kpi-value">{users.filter((u) => u.role === "admin").length}</span>
          </article>
          <article className="kpi">
            <span className="kpi-label">Disabled</span>
            <span className="kpi-value">{users.filter((u) => !u.is_active).length}</span>
          </article>
          <article className="kpi">
            <span className="kpi-label">Failed of last {events.length}</span>
            <span className={failed.length ? "kpi-value bad-text" : "kpi-value"}>{failed.length}</span>
          </article>
        </div>

        <article className="card span-7" style={{ justifyContent: "space-between" }}>
          <header className="card-head">
            <h2>Who's been active</h2>
            <div className="legend">
              <span><i className="dot b-upload" />Success ({okCount})</span>
              <span><i className="dot b-failed" />Failed ({failed.length})</span>
            </div>
          </header>
          {perUser.length === 0 ? (
            <p className="muted">No activity recorded yet.</p>
          ) : (
            <ul className="hbars">
              {perUser.map((p) => (
                <li key={p.id}>
                  <span className="owner"><Avatar name={p.name} size={32} />{p.name}</span>
                  <div className="hbar" title={`${p.ok} succeeded, ${p.bad} failed`}>
                    <i className="ok" style={{ width: `${(p.ok / maxEvents) * 100}%` }} />
                    <i className="bad" style={{ width: `${(p.bad / maxEvents) * 100}%` }} />
                  </div>
                  <span className="mono-md">{p.ok + p.bad}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="card-sub">Share of the last {events.length} authentication and vault events per account.</p>
        </article>
      </section>

      {failed.length > 0 && (
        <article className="card flush">
          <header className="card-bar">
            <h2>Recent failures</h2>
            <span className="pill bad mono-pill" role="status">{failed.length}</span>
          </header>
          <ul className="rows compact">
            {failed.slice(0, 5).map((t) => (
              <li key={t.id} className="failed">
                <span className="tl-icon"><Icon name="alert" size={16} /></span>
                <span className="row-main">
                  <span>
                    <strong>{byId[t.user_id] ? byId[t.user_id].username : "Unknown"}</strong> · {failedLabel(t.action)}
                    {t.detail && <span className="muted"> ({t.detail})</span>}
                  </span>
                </span>
                <span className="row-time">{timeAgo(t.created_at)}</span>
              </li>
            ))}
          </ul>
        </article>
      )}

      <article className="card flush">
        <header className="card-bar">
          <h2>People</h2>
          <div className="search compact">
            <Icon name="search" size={16} />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a user" aria-label="Find a user" />
          </div>
        </header>
        {loading ? (
          <div style={{ padding: 24 }}><div className="skel" style={{ height: 160 }} /></div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((u) => {
                  const self = u.id === me.id;
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="person">
                          <Avatar name={u.username} size={36} />
                          <div>
                            <strong>{u.username}{self && <span className="pill">You</span>}</strong>
                            <span className="mono-sm">{u.email} · joined {timeAgo(u.created_at)}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={u.role === "admin" ? "pill acc" : "pill"}>{u.role === "admin" ? "Admin" : "Member"}</span>
                      </td>
                      <td>
                        <label className="check-row" title={self ? "You can't disable your own account" : ""}>
                          <Toggle on={u.is_active} disabled={self} label={`${u.username} can sign in`} onChange={(on) => update(u, { is_active: on }, on ? null : { title: `Disable ${u.username}?`, body: "They are signed out immediately and can't sign in until you enable them again.", action: "Disable", danger: true })} />
                          <span>{u.is_active ? "Active" : "Disabled"}</span>
                        </label>
                      </td>
                      <td className="right">
                        <button type="button" className="btn small" disabled={self} onClick={() => update(u, { role: u.role === "admin" ? "user" : "admin" }, { title: `Make ${u.username} ${u.role === "admin" ? "a regular user" : "an admin"}?`, body: u.role === "admin" ? "They lose access to user management and the full audit log." : "Admins can disable accounts, change roles and read every user's activity.", action: u.role === "admin" ? "Demote" : "Make admin" })}>
                          {u.role === "admin" ? "Demote" : "Make admin"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={4} className="muted">No users match "{query}".</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  );
}

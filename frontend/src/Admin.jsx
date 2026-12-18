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

      <section className="panel hero admin-hero">
        <div className="hero-stats">
          <div className="stat"><b>{users.length}</b><span>users</span></div>
          <div className="stat"><b>{users.filter((u) => u.role === "admin").length}</b><span>admins</span></div>
          <div className="stat"><b>{users.filter((u) => !u.is_active).length}</b><span>disabled</span></div>
          <div className="stat"><b className={failed.length ? "bad-text" : ""}>{failed.length}</b><span>failed of the last {events.length} events</span></div>
        </div>
        <div className="hero-chart">
          <h2>Who's been active</h2>
          {perUser.length === 0 ? <p className="muted">No activity recorded yet.</p> : (
            <ul className="hbars">
              {perUser.map((p) => (
                <li key={p.id}>
                  <span className="owner"><Avatar name={p.name} size={22} />{p.name}</span>
                  <div className="hbar" title={`${p.ok} succeeded, ${p.bad} failed`}>
                    <i className="ok" style={{ width: `${(p.ok / maxEvents) * 100}%` }} />
                    <i className="bad" style={{ width: `${(p.bad / maxEvents) * 100}%` }} />
                  </div>
                  <span className="muted small-text">{p.ok + p.bad}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {failed.length > 0 && (
        <section className="panel">
          <div className="panel-head"><h2>Recent failures</h2><span className="pill bad">{failed.length}</span></div>
          <ul className="recent">
            {failed.slice(0, 5).map((t) => (
              <li key={t.id} className="failed">
                <span className="tl-icon"><Icon name="alert" size={15} /></span>
                <span className="recent-main"><b>{byId[t.user_id] ? byId[t.user_id].username : "Unknown"}</b> · {failedLabel(t.action)}{t.detail && <em> ({t.detail})</em>}</span>
                <span className="muted">{timeAgo(t.created_at)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel">
        <div className="panel-head">
          <h2>People</h2>
          <div className="search compact"><Icon name="search" size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a user" aria-label="Find a user" /></div>
        </div>
        {loading ? <div className="skel" style={{ height: 160 }} /> : (
          <ul className="people">
            {shown.map((u) => {
              const self = u.id === me.id;
              return (
                <li key={u.id}>
                  <Avatar name={u.username} size={36} />
                  <div className="people-main">
                    <strong>{u.username}{self && <span className="pill">You</span>}</strong>
                    <span className="muted small-text">{u.email} · joined {timeAgo(u.created_at)}</span>
                  </div>
                  <span className={u.totp_enabled ? "pill ok" : "pill warn"}>{u.totp_enabled ? "2FA active" : "2FA pending"}</span>
                  <span className={u.role === "admin" ? "pill acc" : "pill"}>{u.role === "admin" ? "Admin" : "Member"}</span>
                  <label className="check-row" title={self ? "You can't disable your own account" : ""}>
                    <Toggle on={u.is_active} disabled={self} label={`${u.username} can sign in`} onChange={(on) => update(u, { is_active: on }, on ? null : { title: `Disable ${u.username}?`, body: "They are signed out immediately and can't sign in until you enable them again.", action: "Disable", danger: true })} />
                    <span className="small-text">{u.is_active ? "Active" : "Disabled"}</span>
                  </label>
                  <button className="btn small" disabled={self} onClick={() => update(u, { role: u.role === "admin" ? "user" : "admin" }, { title: `Make ${u.username} ${u.role === "admin" ? "a regular user" : "an admin"}?`, body: u.role === "admin" ? "They lose access to user management and the full audit log." : "Admins can disable accounts, change roles and read every user's activity.", action: u.role === "admin" ? "Demote" : "Make admin" })}>
                    {u.role === "admin" ? "Demote" : "Make admin"}
                  </button>
                </li>
              );
            })}
            {shown.length === 0 && <li className="muted">No users match "{query}".</li>}
          </ul>
        )}
      </section>
    </div>
  );
}

import { useEffect, useState } from "react";
import * as api from "./api.js";
import { fmtDate } from "./util.js";

export default function Admin({ me }) {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      setUsers(await api.adminUsers());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function update(u, patch, confirmText) {
    if (confirmText && !window.confirm(confirmText)) return;
    setError("");
    try {
      await api.adminUpdateUser(u.id, patch);
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">WORKSPACE SETTINGS</span>
          <h2>User management</h2>
          <p>Manage access and roles across your workspace.</p>
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      <div className="card tablewrap">
        <table>
          <thead>
            <tr><th>Username</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th></th></tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan="6" className="muted">Loading…</td></tr>}
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.username}{u.id === me.id && <span className="badge">you</span>}</td>
                <td>{u.email}</td>
                <td>{u.role}</td>
                <td><span className={u.is_active ? "badge ok" : "badge bad"}>{u.is_active ? "active" : "disabled"}</span></td>
                <td>{fmtDate(u.created_at)}</td>
                <td className="actions">
                  {u.id !== me.id && (
                    <>
                      <button className="small" onClick={() => update(u, { is_active: !u.is_active }, u.is_active ? `Disable ${u.username}? They will be signed out immediately.` : null)}>
                        {u.is_active ? "Disable" : "Enable"}
                      </button>
                      <button className="small" onClick={() => update(u, { role: u.role === "admin" ? "user" : "admin" }, `Make ${u.username} ${u.role === "admin" ? "a regular user" : "an admin"}?`)}>
                        {u.role === "admin" ? "Demote" : "Make admin"}
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

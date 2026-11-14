import { useEffect, useState } from "react";
import * as api from "./api.js";
import { fmtDate } from "./util.js";

export default function Activity({ me }) {
  const [rows, setRows] = useState([]);
  const [names, setNames] = useState({});
  const [everyone, setEveryone] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const isAdmin = me.role === "admin";

  useEffect(() => {
    setLoading(true);
    setError("");
    (async () => {
      try {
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

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">SECURITY OVERVIEW</span>
          <h2>Activity</h2>
          <p>Review recent file transfers and account activity.</p>
        </div>
        {isAdmin && (
          <label className="check">
            <input type="checkbox" checked={everyone} onChange={(e) => setEveryone(e.target.checked)} />
            Show all users
          </label>
        )}
      </div>
      {error && <div className="error">{error}</div>}
      <div className="card tablewrap">
        <table>
          <thead>
            <tr><th>When</th>{everyone && <th>User</th>}<th>Action</th><th>Result</th><th>Detail</th></tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan="5" className="muted">Loading…</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan="5" className="muted">No activity yet.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{fmtDate(r.created_at)}</td>
                {everyone && <td>{names[r.user_id] || r.user_id.slice(0, 8)}</td>}
                <td>{r.action.replaceAll("_", " ")}</td>
                <td><span className={r.status === "success" ? "badge ok" : "badge bad"}>{r.status}</span></td>
                <td className="detail">{r.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

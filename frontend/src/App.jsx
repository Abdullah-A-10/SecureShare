import { useEffect, useState } from "react";
import * as api from "./api.js";
import Login from "./Login.jsx";
import Files from "./Files.jsx";
import Activity from "./Activity.jsx";
import Admin from "./Admin.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(api.hasToken());
  const [tab, setTab] = useState("files");

  function logout() {
    api.setToken("");
    setUser(null);
    setTab("files");
  }

  useEffect(() => {
    api.setUnauthorizedHandler(logout);
    if (api.hasToken()) {
      api.me().then(setUser).catch(logout).finally(() => setBooting(false));
    }
  }, []);

  if (booting) return <div className="center muted">Loading…</div>;
  if (!user) return <Login onLogin={setUser} />;

  const tabs = [
    ["files", "Files"],
    ["activity", "Activity"],
    ...(user.role === "admin" ? [["admin", "Admin"]] : []),
  ];

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand"><span className="brand-mark">S</span> SecureShare</div>
        <span className="workspace-pill">PRIVATE WORKSPACE</span>
        <nav>
          {tabs.map(([key, label]) => (
            <button key={key} className={tab === key ? "tab active" : "tab"} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </nav>
        <div className="who">
          <span className="avatar">{user.username.slice(0, 2)}</span>
          <span>
            {user.username}
            {user.role === "admin" && <span className="badge">admin</span>}
          </span>
          <button className="ghost" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>
      <main>
        {tab === "files" && <Files me={user} />}
        {tab === "activity" && <Activity me={user} />}
        {tab === "admin" && user.role === "admin" && <Admin me={user} />}
      </main>
    </div>
  );
}

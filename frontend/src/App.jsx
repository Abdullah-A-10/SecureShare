import { useEffect, useState } from "react";
import * as api from "./api.js";
import Login from "./Login.jsx";
import Dashboard from "./Dashboard.jsx";
import Files from "./Files.jsx";
import Activity from "./Activity.jsx";
import Admin from "./Admin.jsx";
import { Icon, Avatar, Toaster, ConfirmHost } from "./ui.jsx";

const TABS = ["dashboard", "files", "activity", "admin"];

function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem("theme");
      if (saved) return saved;
    } catch {}
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("theme", theme);
    } catch {}
  }, [theme]);
  return [theme, setTheme];
}

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(api.hasToken());
  const [theme, setTheme] = useTheme();
  const [tab, setTab] = useState(() => {
    const h = location.hash.slice(1);
    return TABS.includes(h) ? h : "dashboard";
  });

  function go(t) {
    setTab(t);
    history.replaceState(null, "", "#" + t);
  }

  function logout() {
    api.setToken("");
    setUser(null);
    go("dashboard");
  }

  useEffect(() => {
    api.setUnauthorizedHandler(logout);
    if (api.hasToken()) {
      api.me().then(setUser).catch(logout).finally(() => setBooting(false));
    }
  }, []);

  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");

  if (booting) return <div className="boot">Loading…</div>;
  if (!user)
    return (
      <>
        <Login onLogin={setUser} />
        <Toaster />
      </>
    );

  const isAdmin = user.role === "admin";
  const nav = [
    ["dashboard", "Dashboard", "dashboard"],
    ["files", "Files", "files"],
    ["activity", "Activity", "activity"],
    ...(isAdmin ? [["admin", "Admin", "admin"]] : []),
  ];
  const active = tab === "admin" && !isAdmin ? "dashboard" : tab;
  const secure = location.protocol === "https:";

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand"><span className="brand-mark">S</span>SecureShare</div>
        <nav aria-label="Main">
          {nav.map(([key, label, icon]) => (
            <button key={key} className={active === key ? "nav-item active" : "nav-item"} onClick={() => go(key)} aria-current={active === key ? "page" : undefined}>
              <Icon name={icon} size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className={secure ? "conn ok" : "conn warn"} title={secure ? "Traffic to the server is encrypted" : "Plain HTTP: fine for development, not for a shared network"}>
            <Icon name={secure ? "lock" : "alert"} size={14} />
            {secure ? "Encrypted connection" : "Unencrypted (HTTP)"}
          </div>
          <div className="user-chip">
            <Avatar name={user.username} size={32} />
            <div>
              <strong>{user.username}</strong>
              <span>{isAdmin ? "Administrator" : "Member"}</span>
            </div>
          </div>
          <div className="foot-actions">
            <button className="btn side-btn" onClick={toggleTheme}>
              <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
              {theme === "dark" ? "Light" : "Dark"}
            </button>
            <button className="btn side-btn" onClick={logout}>
              <Icon name="logout" size={16} />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="mobilebar">
        <div className="brand"><span className="brand-mark">S</span>SecureShare</div>
        <div>
          <button className="btn icon-btn" onClick={toggleTheme} aria-label="Switch theme"><Icon name={theme === "dark" ? "sun" : "moon"} /></button>
          <button className="btn icon-btn" onClick={logout} aria-label="Sign out"><Icon name="logout" /></button>
        </div>
      </div>

      <main className="main">
        {active === "dashboard" && <Dashboard me={user} go={go} />}
        {active === "files" && <Files me={user} />}
        {active === "activity" && <Activity me={user} />}
        {active === "admin" && isAdmin && <Admin me={user} />}
      </main>
      <Toaster />
      <ConfirmHost />
    </div>
  );
}

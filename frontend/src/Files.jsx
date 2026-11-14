import { useCallback, useEffect, useRef, useState } from "react";
import * as api from "./api.js";
import { fmtSize, fmtDate } from "./util.js";

export default function Files({ me }) {
  const [files, setFiles] = useState([]);
  const [shares, setShares] = useState([]);
  const [filter, setFilter] = useState("all"); // all | mine | shared
  const [uploads, setUploads] = useState([]);
  const [busy, setBusy] = useState({}); // fileId -> download progress or "deleting"
  const [shareFor, setShareFor] = useState(null);
  const [notice, setNotice] = useState(null); // {type, text}
  const [loading, setLoading] = useState(true);
  const [dragging, setDragging] = useState(false);
  const uploadStates = useRef({}); // upload id -> resumable state (session id etc.)
  const inputRef = useRef();

  const reload = useCallback(async () => {
    try {
      const [f, s] = await Promise.all([api.listFiles(), api.listShares()]);
      setFiles(f);
      setShares(s);
    } catch (e) {
      setNotice({ type: "error", text: e.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // ---------- uploads ----------
  function patchUpload(id, patch) {
    setUploads((list) => list.map((u) => (u.id === id ? { ...u, ...patch } : u)));
  }

  async function runUpload(item) {
    patchUpload(item.id, { status: "uploading", error: "" });
    try {
      await api.uploadFile(item.file, uploadStates.current[item.id], (p) => patchUpload(item.id, { progress: p }));
      patchUpload(item.id, { status: "done", progress: 1 });
      delete uploadStates.current[item.id];
      reload();
      setTimeout(() => setUploads((l) => l.filter((u) => u.id !== item.id)), 4000);
    } catch (e) {
      patchUpload(item.id, { status: "failed", error: e.message });
    }
  }

  function addFiles(fileList) {
    const items = [...fileList].map((file) => ({
      id: crypto.randomUUID ? crypto.randomUUID() : String(Math.random()),
      file,
      progress: 0,
      status: "queued",
      error: "",
    }));
    items.forEach((it) => (uploadStates.current[it.id] = {}));
    setUploads((l) => [...l, ...items]);
    // upload one after another to keep the server and the browser calm
    (async () => {
      for (const it of items) await runUpload(it);
    })();
  }

  async function cancelUpload(item) {
    const st = uploadStates.current[item.id];
    if (st && st.sessionId) await api.abortUpload(st.sessionId);
    delete uploadStates.current[item.id];
    setUploads((l) => l.filter((u) => u.id !== item.id));
  }

  // ---------- file actions ----------
  async function download(f) {
    setBusy((b) => ({ ...b, [f.id]: 0 }));
    setNotice(null);
    try {
      const { verified } = await api.downloadFile(f, (p) => setBusy((b) => ({ ...b, [f.id]: p })));
      setNotice({
        type: "ok",
        text: verified
          ? `Downloaded ${f.original_name}. SHA-256 verified ✓`
          : `Downloaded ${f.original_name}. (Browser can't verify SHA-256 on plain HTTP; use HTTPS to enable this check.)`,
      });
    } catch (e) {
      setNotice({ type: "error", text: e.message });
    } finally {
      setBusy((b) => {
        const { [f.id]: _, ...rest } = b;
        return rest;
      });
    }
  }

  async function remove(f) {
    if (!window.confirm(`Delete "${f.original_name}"? This can't be undone and removes access for everyone it's shared with.`)) return;
    setBusy((b) => ({ ...b, [f.id]: "deleting" }));
    try {
      await api.deleteFile(f.id);
      await reload();
    } catch (e) {
      setNotice({ type: "error", text: e.message });
    } finally {
      setBusy((b) => {
        const { [f.id]: _, ...rest } = b;
        return rest;
      });
    }
  }

  const visible = files.filter((f) => (filter === "mine" ? f.owner_id === me.id : filter === "shared" ? f.owner_id !== me.id : true));
  const sharesFor = (id) => shares.filter((s) => s.file_id === id);

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">YOUR SECURE LIBRARY</span>
          <h2>Your files</h2>
          <p>Manage your uploads and the files shared with you.</p>
        </div>
      </div>
      <div
        className={dragging ? "drop active" : "drop"}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); }}
        onClick={() => inputRef.current.click()}
      >
        <input ref={inputRef} type="file" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
        <span className="drop-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" />
            <path d="M5 14.5v4A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-4" />
          </svg>
        </span>
        <strong>Drop files here <span className="drop-cta">or browse</span></strong>
        <div className="hint">Encrypted on the server with AES-256-GCM. Large files upload in resumable chunks.</div>
      </div>

      {uploads.length > 0 && (
        <div className="card uploads">
          {uploads.map((u) => (
            <div className="upload" key={u.id}>
              <div className="row">
                <span className="name">{u.file.name}</span>
                <span className="muted">{fmtSize(u.file.size)}</span>
                {u.status === "failed" && (
                  <>
                    <button className="small" onClick={() => runUpload(u)}>Resume</button>
                    <button className="small ghost" onClick={() => cancelUpload(u)}>Cancel</button>
                  </>
                )}
                {u.status === "done" && <span className="okText">Done ✓</span>}
                {u.status === "queued" && <span className="muted">Waiting…</span>}
              </div>
              <div className="bar"><div style={{ width: `${Math.round(u.progress * 100)}%` }} className={u.status === "failed" ? "fill bad" : "fill"} /></div>
              {u.error && <div className="error">{u.error}</div>}
            </div>
          ))}
        </div>
      )}

      {notice && <div className={notice.type === "error" ? "error" : "success"} onClick={() => setNotice(null)}>{notice.text}</div>}

      <div className="row spread files-toolbar">
        <div className="seg">
          {[["all", "All"], ["mine", "Mine"], ["shared", "Shared with me"]].map(([k, label]) => (
            <button key={k} className={filter === k ? "active" : ""} onClick={() => setFilter(k)}>{label}</button>
          ))}
        </div>
      </div>

      <div className="card tablewrap">
        <table>
          <thead>
            <tr><th>Name</th><th>Size</th><th>Owner</th><th>Added</th><th>SHA-256</th><th></th></tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan="6" className="muted">Loading…</td></tr>}
            {!loading && visible.length === 0 && <tr><td colSpan="6" className="muted">Nothing here yet.</td></tr>}
            {visible.map((f) => {
              const mine = f.owner_id === me.id;
              const st = busy[f.id];
              const sc = sharesFor(f.id).length;
              return (
                <tr key={f.id}>
                  <td className="name">{f.original_name}{!mine && <span className="badge">shared</span>}{mine && sc > 0 && <span className="badge">shared with {sc}</span>}</td>
                  <td>{fmtSize(f.size)}</td>
                  <td>{mine ? "you" : f.owner_username}</td>
                  <td>{fmtDate(f.created_at)}</td>
                  <td><code title={f.sha256}>{f.sha256.slice(0, 10)}…</code></td>
                  <td className="actions">
                    {typeof st === "number" ? (
                      <span className="muted">{Math.round(st * 100)}%</span>
                    ) : st === "deleting" ? (
                      <span className="muted">Deleting…</span>
                    ) : (
                      <>
                        <button className="small" onClick={() => download(f)}>Download</button>
                        {mine && <button className="small" onClick={() => setShareFor(f)}>Share</button>}
                        {mine && <button className="small danger" onClick={() => remove(f)}>Delete</button>}
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {shareFor && (
        <ShareDialog
          file={shareFor}
          shares={sharesFor(shareFor.id)}
          onClose={() => setShareFor(null)}
          onChanged={reload}
        />
      )}
    </div>
  );
}

function ShareDialog({ file, shares, onClose, onChanged }) {
  const [username, setUsername] = useState("");
  const [canDownload, setCanDownload] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api.createShare(file.id, username.trim(), canDownload);
      setUsername("");
      await onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id) {
    setError("");
    try {
      await api.revokeShare(id);
      await onChanged();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="card dialog" onClick={(e) => e.stopPropagation()}>
        <div className="row spread">
          <h3>Share "{file.original_name}"</h3>
          <button className="ghost small" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={add} className="row">
          <input placeholder="Username to share with" value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus />
          <button className="primary" disabled={busy}>Share</button>
        </form>
        <label className="check">
          <input type="checkbox" checked={canDownload} onChange={(e) => setCanDownload(e.target.checked)} />
          Allow download
        </label>
        {error && <div className="error">{error}</div>}
        <h4>People with access</h4>
        {shares.length === 0 && <p className="muted">Only you.</p>}
        {shares.map((s) => (
          <div className="row spread listrow" key={s.id}>
            <span>{s.shared_with_username}{!s.can_download && <span className="badge">no download</span>}</span>
            <button className="small danger" onClick={() => revoke(s.id)}>Revoke</button>
          </div>
        ))}
      </div>
    </div>
  );
}

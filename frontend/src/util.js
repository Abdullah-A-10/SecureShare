export function fmtSize(n) {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v >= 10 ? 0 : 1)} ${units[i]}`;
}

// The backend stores UTC timestamps; SQLite returns them without a timezone suffix.
export function parseDate(s) {
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + "Z");
}

export function fmtDate(s) {
  return s ? parseDate(s).toLocaleString() : "";
}

export function timeAgo(s) {
  const d = parseDate(s);
  const sec = Math.round((Date.now() - d.getTime()) / 1000);
  if (sec < 45) return "just now";
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24);
  if (days < 7) return `${days} d ago`;
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function dayKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function dayLabel(d) {
  const today = new Date();
  const yest = new Date();
  yest.setDate(today.getDate() - 1);
  if (dayKey(d) === dayKey(today)) return "Today";
  if (dayKey(d) === dayKey(yest)) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
}

// ---------- file kinds ----------
const EXT = {
  doc: ["pdf", "doc", "docx", "txt", "md", "rtf", "odt", "ppt", "pptx"],
  sheet: ["xls", "xlsx", "csv", "ods"],
  image: ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "heic"],
  video: ["mp4", "mov", "mkv", "avi", "webm"],
  audio: ["mp3", "wav", "flac", "m4a", "ogg"],
  archive: ["zip", "rar", "7z", "tar", "gz"],
  code: ["js", "jsx", "ts", "tsx", "py", "java", "c", "cpp", "h", "cs", "html", "css", "json", "sql", "sh", "v", "vhd"],
};

export const KINDS = {
  doc: { label: "Documents", icon: "file", color: "var(--k-doc)" },
  sheet: { label: "Spreadsheets", icon: "file", color: "var(--k-sheet)" },
  image: { label: "Images", icon: "image", color: "var(--k-image)" },
  video: { label: "Video", icon: "video", color: "var(--k-video)" },
  audio: { label: "Audio", icon: "audio", color: "var(--k-audio)" },
  archive: { label: "Archives", icon: "archive", color: "var(--k-archive)" },
  code: { label: "Code", icon: "code", color: "var(--k-code)" },
  other: { label: "Other", icon: "file", color: "var(--k-other)" },
};

export function fileKind(name) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  for (const [kind, list] of Object.entries(EXT)) if (list.includes(ext)) return kind;
  return "other";
}

// ---------- audit log wording ----------
export const ACTION_LABEL = {
  register: "Account created",
  "2fa_setup": "2FA enrolled",
  login: "Signed in",
  upload: "Uploaded",
  download: "Downloaded",
  delete: "Deleted",
  share: "Shared",
  revoke_share: "Access revoked",
  admin_update_user: "Admin changed a user",
};

export const ACTION_ICON = {
  register: "plus",
  "2fa_setup": "shield",
  login: "user",
  upload: "upload",
  download: "download",
  delete: "trash",
  share: "share",
  revoke_share: "x",
  admin_update_user: "admin",
};

export function prettyDetail(detail) {
  return (detail || "")
    .replace(/sha256=([a-f0-9]{8})[a-f0-9]{56}/g, "fingerprint $1…")
    .replace(/^with=/, "with ")
    .replace(/^single /, "")
    .replace(/^resumable /, "resumable, ");
}

export function failedLabel(action) {
  return action === "login" ? "Sign-in failed" : `${ACTION_LABEL[action] || action} failed`;
}

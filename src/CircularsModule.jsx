import React, { useState, useMemo, useEffect } from "react";
import { useLang, fmtNum, fmtDate, fmtShortDate } from "./i18n.js";
import { useElasticIndicator } from "./motion";
import { EditHistoryBadge } from "./AuditLogModule.jsx";

export const CIRCULAR_CATEGORIES = [
  { id: "ভর্তি", bn: "ভর্তি সার্কুলার", en: "Admission Circular" },
  { id: "পরীক্ষা", bn: "পরীক্ষা সার্কুলার", en: "Exam Circular" },
  { id: "ছুটি ও বিজ্ঞপ্তি", bn: "ছুটি ও বিজ্ঞপ্তি", en: "Holiday & Notice" },
  { id: "নিয়োগ", bn: "নিয়োগ সার্কুলার", en: "Recruitment Circular" },
  { id: "প্রশাসনিক", bn: "প্রশাসনিক আদেশ", en: "Administrative Order" },
  { id: "অন্যান্য", bn: "অন্যান্য সার্কুলার", en: "Other Circular" },
];

const CIRC_IDB_NAME = "school_circular_files_v1";
const CIRC_IDB_STORE = "files";

function openCircIdb() {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(CIRC_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(CIRC_IDB_STORE)) {
        db.createObjectStore(CIRC_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IDB open failed"));
  });
}

async function saveCircularFileToIdb(id, dataUrl) {
  try {
    const db = await openCircIdb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(CIRC_IDB_STORE, "readwrite");
      tx.objectStore(CIRC_IDB_STORE).put(dataUrl, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal fallback
  }
}

async function loadCircularFileFromIdb(id) {
  try {
    const db = await openCircIdb();
    const val = await new Promise((resolve, reject) => {
      const tx = db.transaction(CIRC_IDB_STORE, "readonly");
      const req = tx.objectStore(CIRC_IDB_STORE).get(id);
      req.onsuccess = () => resolve(req.result || "");
      req.onerror = () => reject(req.error);
    });
    db.close();
    return val;
  } catch {
    return "";
  }
}

async function removeCircularFileFromIdb(id) {
  try {
    const db = await openCircIdb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(CIRC_IDB_STORE, "readwrite");
      tx.objectStore(CIRC_IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

function makeCircularId() {
  return `cir-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("File read failed"));
    reader.readAsDataURL(file);
  });
}

function dataUrlToBlobUrl(dataUrl) {
  try {
    if (!dataUrl || !dataUrl.startsWith("data:")) return dataUrl;
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx <= 0) return dataUrl;
    const header = dataUrl.slice(5, commaIdx);
    const mime = header.split(";")[0] || "application/octet-stream";
    const bin = atob(dataUrl.slice(commaIdx + 1));
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([arr], { type: mime }));
  } catch {
    return dataUrl;
  }
}

function safeFileUrl(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("data:application/pdf;") || trimmed.startsWith("data:image/")) {
    return trimmed;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
    } catch {
      return "";
    }
  }
  return "";
}

function detectCircularFileKind(file) {
  const name = String(file?.name || "").toLowerCase();
  const mime = String(file?.type || "").toLowerCase();
  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    return { ok: true, kind: "pdf", mimeType: "application/pdf" };
  }
  if (mime === "image/jpeg" || mime === "image/jpg" || name.endsWith(".jpg") || name.endsWith(".jpeg")) {
    return { ok: true, kind: "image", mimeType: "image/jpeg" };
  }
  if (mime === "image/png" || name.endsWith(".png")) {
    return { ok: true, kind: "image", mimeType: "image/png" };
  }
  if (mime === "image/webp" || name.endsWith(".webp")) {
    return { ok: true, kind: "image", mimeType: "image/webp" };
  }
  return { ok: false, kind: "", mimeType: mime };
}

function formatFileSize(bytes, lang) {
  const b = Number(bytes || 0);
  if (!b) return "";
  if (b < 1024) return `${fmtNum(b, lang)} B`;
  if (b < 1024 * 1024) return `${fmtNum((b / 1024).toFixed(1), lang)} KB`;
  return `${fmtNum((b / (1024 * 1024)).toFixed(2), lang)} MB`;
}

function getCatLabel(catId, lang) {
  const found = CIRCULAR_CATEGORIES.find(c => c.id === catId);
  if (!found) return catId || (lang === "en" ? "Circular" : "সার্কুলার");
  return lang === "en" ? found.en : found.bn;
}

function CircularPreviewModal({ item, src, loading, onClose }) {
  const { lang, L } = useLang();
  if (!item) return null;
  const isPdf = item.fileType === "pdf" || String(item.mimeType || "").includes("pdf");
  const isImage = item.fileType === "image" || String(item.mimeType || "").startsWith("image/");
  const safeDownloadHref = safeFileUrl(item.fileUrl) || src;

  return (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal xl" style={{ maxWidth: 880 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2 style={{ margin: "0 0 4px" }}>{item.title}</h2>
            <div className="circular-meta" style={{ marginTop: 2 }}>
              <span>{getCatLabel(item.category, lang)}</span>
              {item.date && <><span>·</span><span>{fmtDate(item.date, lang)}</span></>}
              {item.refNo && <><span>·</span><span>{L("স্মারক নং:", "Ref:")} {item.refNo}</span></>}
              {item.fileName && <><span>·</span><span>{item.fileName}</span></>}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {safeDownloadHref && (
              <a
                href={safeDownloadHref}
                download={item.fileName || `${item.title}.pdf`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-brand btn-sm"
              >
                {L("ডাউনলোড ↗", "Download ↗")}
              </a>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              {L("বন্ধ করুন", "Close")}
            </button>
          </div>
        </div>

        {item.description && (
          <p style={{ margin: "0 0 12px", color: "var(--ink2)", fontSize: 14.5 }}>{item.description}</p>
        )}

        {loading && (
          <div className="empty" style={{ padding: "36px 16px" }}>
            {L("সার্কুলার ফাইল লোড হচ্ছে...", "Loading circular file...")}
          </div>
        )}

        {!loading && !src && (
          <div className="empty" style={{ padding: "28px 16px" }}>
            <b>{L("সংযুক্ত ফাইলটি প্রিভিউয়ের জন্য পাওয়া যায়নি", "Attached file unavailable for preview")}</b>
            {item.fileUrl ? L("উপরের ডাউনলোড বাটনে ক্লিক করে সরাসরি ফাইলটি দেখুন।", "Use the Download button above to open the file directly.") : ""}
          </div>
        )}

        {!loading && src && isPdf && (
          <div style={{ border: "1px solid var(--line)", borderRadius: 10, overflow: "hidden", background: "#fff", height: "72vh", minHeight: 420 }}>
            <iframe
              src={src}
              title={item.title}
              style={{ width: "100%", height: "100%", border: "none" }}
            />
          </div>
        )}

        {!loading && src && isImage && (
          <div style={{ border: "1px solid var(--line)", borderRadius: 10, overflow: "auto", background: "var(--surface2)", maxHeight: "75vh", textAlign: "center", padding: 10 }}>
            <img src={src} alt={item.title} style={{ maxWidth: "100%", margin: "0 auto", borderRadius: 6 }} />
          </div>
        )}
      </div>
    </div>
  );
}

function useCircularPreview() {
  const [previewItem, setPreviewItem] = useState(null);
  const [previewSrc, setPreviewSrc] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);

  const closePreview = () => {
    if (previewSrc && previewSrc.startsWith("blob:")) {
      URL.revokeObjectURL(previewSrc);
    }
    setPreviewItem(null);
    setPreviewSrc("");
    setPreviewLoading(false);
  };

  const openPreview = async item => {
    if (!item) return;
    if (previewSrc && previewSrc.startsWith("blob:")) {
      URL.revokeObjectURL(previewSrc);
    }
    setPreviewItem(item);
    setPreviewSrc("");
    setPreviewLoading(true);
    try {
      const remoteUrl = safeFileUrl(item.fileUrl);
      if (remoteUrl) {
        setPreviewSrc(remoteUrl);
        return;
      }
      const inlineUrl = safeFileUrl(item.fileDataUrl);
      if (inlineUrl) {
        setPreviewSrc(inlineUrl.startsWith("data:") ? dataUrlToBlobUrl(inlineUrl) : inlineUrl);
        return;
      }
      const fromIdb = await loadCircularFileFromIdb(item.id);
      const safeIdb = safeFileUrl(fromIdb);
      if (safeIdb) {
        setPreviewSrc(safeIdb.startsWith("data:") ? dataUrlToBlobUrl(safeIdb) : safeIdb);
      }
    } finally {
      setPreviewLoading(false);
    }
  };

  return { previewItem, previewSrc, previewLoading, openPreview, closePreview };
}

/* ================================================================
   পাবলিক ল্যান্ডিং পেজ — হেডারের "সার্কুলার" বাটন ভিউ
================================================================ */
export function CircularsPublicSection({ circulars, onBackHome, canManage, onOpenConsoleCirculars, onOpenRecruitmentForm }) {
  const { lang, L } = useLang();
  const [catFilter, setCatFilter] = useState("all");
  const catBarRef = useElasticIndicator(catFilter);
  const [search, setSearch] = useState("");
  const { previewItem, previewSrc, previewLoading, openPreview, closePreview } = useCircularPreview();

  const sorted = useMemo(() => {
    const arr = Array.isArray(circulars) ? circulars.slice() : [];
    arr.sort((a, b) => {
      const dCmp = String(b.date || "").localeCompare(String(a.date || ""));
      if (dCmp !== 0) return dCmp;
      return String(b.uploadedAt || "").localeCompare(String(a.uploadedAt || ""));
    });
    return arr;
  }, [circulars]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sorted.filter(item => {
      if (catFilter !== "all" && item.category !== catFilter) return false;
      if (!q) return true;
      return (
        String(item.title || "").toLowerCase().includes(q) ||
        String(item.refNo || "").toLowerCase().includes(q) ||
        String(item.description || "").toLowerCase().includes(q) ||
        String(item.category || "").toLowerCase().includes(q)
      );
    });
  }, [sorted, catFilter, search]);

  const renderDateBox = rawDate => {
    const sd = fmtShortDate(rawDate || new Date().toISOString().slice(0, 10), lang);
    const dayStr = typeof sd === "object" ? sd.day : fmtNum(rawDate || "—", lang);
    const monStr = typeof sd === "object" ? sd.month : "";
    return <div className="notice-date">{dayStr}<small>{monStr}</small></div>;
  };

  return (
    <section className="section">
      <div className="cls-sec-head">
        <div className="sec-head">
          <h2>{L("প্রতিষ্ঠানের সার্কুলারসমূহ", "Institution Circulars")}</h2>
          <p>{L("প্রতিষ্ঠান কর্তৃক প্রকাশিত ও আপলোডকৃত অফিস আদেশ, ভর্তি ও পরীক্ষার সার্কুলার এবং বিজ্ঞপ্তি", "Official circulars, office orders, admission & exam notifications uploaded by the institution")}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {onOpenRecruitmentForm && (
            <button type="button" className="btn btn-accent btn-sm" onClick={onOpenRecruitmentForm}>
              🧑‍🏫 {L("নিয়োগ আবেদন ফর্ম (Recruitment)", "Recruitment Application Form")}
            </button>
          )}
          {canManage && onOpenConsoleCirculars && (
            <button type="button" className="btn btn-brand btn-sm" onClick={onOpenConsoleCirculars}>
              {L("+ সার্কুলার আপলোড / পরিচালনা", "+ Upload / Manage Circulars")}
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBackHome}>
            {L("← হোমপেজে ফিরুন", "← Back to Home")}
          </button>
        </div>
      </div>

      <div className="edu-filter-bar" ref={catBarRef} role="tablist" aria-label={L("সার্কুলার ক্যাটাগরি", "Circular category filter")}>
        <button
          type="button"
          role="tab"
          aria-selected={catFilter === "all"}
          className={`edu-filter-btn${catFilter === "all" ? " on" : ""}`}
          onClick={() => setCatFilter("all")}
        >
          {L(`সব সার্কুলার (${fmtNum(sorted.length, lang)})`, `All Circulars (${sorted.length})`)}
        </button>
        {CIRCULAR_CATEGORIES.map(cat => {
          const cnt = sorted.filter(c => c.category === cat.id).length;
          return (
            <button
              type="button"
              key={cat.id}
              role="tab"
              aria-selected={catFilter === cat.id}
              className={`edu-filter-btn${catFilter === cat.id ? " on" : ""}`}
              onClick={() => {
                setCatFilter(cat.id);
                if (cat.id === "নিয়োগ" && onOpenRecruitmentForm) {
                  onOpenRecruitmentForm();
                }
              }}
            >
              {lang === "en" ? cat.en : cat.bn} ({fmtNum(cnt, lang)})
            </button>
          );
        })}
      </div>

      {catFilter === "নিয়োগ" && onOpenRecruitmentForm && (
        <div className="card" style={{ marginBottom: 14, border: "1.5px solid var(--brand)", background: "var(--brand-soft)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <div>
              <b style={{ color: "var(--brand-dark)", fontSize: 15 }}>
                🧑‍🏫 {L("নিয়োগ সার্কুলার — অনলাইন চাকরির আবেদন ফর্ম", "Recruitment Circular — Online Job Application Form")}
              </b>
              <div style={{ fontSize: 13.5, color: "var(--ink2)", marginTop: 2 }}>
                {L(
                  "শিক্ষক বা অফিস স্টাফ পদের জন্য আবেদন করতে ফর্মটি পূরণ করে ছবি, স্বাক্ষর ও সনদপত্র আপলোড করুন।",
                  "Click to open the recruitment application form for Teaching or Office Staff positions."
                )}
              </div>
            </div>
            <button type="button" className="btn btn-brand" onClick={onOpenRecruitmentForm}>
              📝 {L("নিয়োগ আবেদন ফর্ম খুলুন", "Open Recruitment Form")}
            </button>
          </div>
        </div>
      )}

      <div className="card">
        <div className="toolbar" style={{ marginBottom: 8 }}>
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={L("শিরোনাম বা স্মারক নম্বর দিয়ে খুঁজুন…", "Search by title or memo number…")}
          />
          <span className="sp"></span>
          <span style={{ fontSize: 13.5, color: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>
            {L(`প্রদর্শিত: ${fmtNum(filtered.length, lang)}টি`, `Showing: ${filtered.length}`)}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="empty">
            <b>{sorted.length === 0 ? L("এখনো কোনো সার্কুলার আপলোড করা হয়নি", "No circulars uploaded yet") : L("খোঁজার সাথে কোনো সার্কুলার মেলেনি", "No matching circulars found")}</b>
            {sorted.length === 0
              ? L("অ্যাডমিন কনসোলের “সার্কুলার” মডিউল থেকে প্রতিষ্ঠান কর্তৃক সার্কুলার আপলোড করলে এখানে সাথে সাথে দেখা যাবে।", "Circulars uploaded by the institution from the Admin Console will appear here.")
              : L("অন্য ক্যাটাগরি বা ভিন্ন শব্দ দিয়ে খুঁজে দেখুন।", "Try another category or search term.")}
          </div>
        ) : (
          filtered.map(item => {
            const hasFile = Boolean(item.fileUrl || item.fileDataUrl || item.hasAttachment);
            const downloadHref = safeFileUrl(item.fileUrl) || safeFileUrl(item.fileDataUrl);
            const sizeTxt = formatFileSize(item.fileSize, lang);
            return (
              <div className="notice-item" key={item.id}>
                {renderDateBox(item.date)}
                <div className="notice-body">
                  <h3>{item.title}</h3>
                  {item.description && <p>{item.description}</p>}
                  <div className="circular-meta">
                    <span>{getCatLabel(item.category, lang)}</span>
                    {item.refNo && <><span>·</span><span>{L("স্মারক:", "Ref:")} {item.refNo}</span></>}
                    {hasFile && (
                      <>
                        <span>·</span>
                        <span>{item.fileType === "pdf" ? "PDF" : L("ছবি", "Image")}{sizeTxt ? ` (${sizeTxt})` : ""}</span>
                      </>
                    )}
                    {item.uploadedBy && <><span>·</span><span>{item.uploadedBy}</span></>}
                  </div>
                </div>
                <div className="circular-actions">
                  {hasFile && (
                    <button type="button" className="mini-btn" onClick={() => openPreview(item)}>
                      {L("দেখুন", "View")}
                    </button>
                  )}
                  {downloadHref && (
                    <a
                      href={downloadHref}
                      download={item.fileName || `${item.title}.pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mini-btn circular-dl-btn"
                    >
                      {L("ডাউনলোড ↗", "Download ↗")}
                    </a>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <CircularPreviewModal
        item={previewItem}
        src={previewSrc}
        loading={previewLoading}
        onClose={closePreview}
      />
    </section>
  );
}

/* ================================================================
   অ্যাডমিন কনসোল — সার্কুলার আপলোড ও ব্যবস্থাপনা মডিউল
================================================================ */
export default function CircularsModule({
  data,
  setData,
  user,
  authToken,
  isStudent,
  canEdit = true,
  canDelete = true,
  toast,
}) {
  const { lang, L } = useLang();
  const allowEdit = !isStudent && canEdit;
  const allowDelete = !isStudent && canDelete;
  const circulars = Array.isArray(data?.circulars) ? data.circulars : [];

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("প্রশাসনিক");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [refNo, setRefNo] = useState("");
  const [description, setDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [filterCat, setFilterCat] = useState("all");
  const [search, setSearch] = useState("");
  const { previewItem, previewSrc, previewLoading, openPreview, closePreview } = useCircularPreview();

  const sorted = useMemo(() => {
    const arr = circulars.slice();
    arr.sort((a, b) => {
      const dCmp = String(b.date || "").localeCompare(String(a.date || ""));
      if (dCmp !== 0) return dCmp;
      return String(b.uploadedAt || "").localeCompare(String(a.uploadedAt || ""));
    });
    return arr;
  }, [circulars]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sorted.filter(item => {
      if (filterCat !== "all" && item.category !== filterCat) return false;
      if (!q) return true;
      return (
        String(item.title || "").toLowerCase().includes(q) ||
        String(item.refNo || "").toLowerCase().includes(q) ||
        String(item.description || "").toLowerCase().includes(q)
      );
    });
  }, [sorted, filterCat, search]);

  const handleFilePick = e => {
    const f = e.target.files?.[0];
    if (!f) {
      setSelectedFile(null);
      return;
    }
    const kindInfo = detectCircularFileKind(f);
    if (!kindInfo.ok) {
      toast(L("শুধুমাত্র PDF, JPG, PNG অথবা WebP ফাইল আপলোড করা যাবে", "Only PDF, JPG, PNG, or WebP files are allowed"), true);
      e.target.value = "";
      return;
    }
    if (f.size > 45 * 1024 * 1024) {
      toast(L("ফাইলের আকার ৪৫MB-এর বেশি হতে পারবে না", "File size must be under 45MB"), true);
      e.target.value = "";
      return;
    }
    setSelectedFile(f);
    if (!title.trim()) {
      const baseName = String(f.name || "").replace(/\.[^.]+$/, "");
      if (baseName) setTitle(baseName);
    }
  };

  const handlePublish = async e => {
    e.preventDefault();
    if (!allowEdit) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      toast(L("সার্কুলারের শিরোনাম লিখুন", "Enter circular title"), true);
      return;
    }
    if (!selectedFile && !description.trim()) {
      toast(L("সার্কুলারের ফাইল (PDF/ছবি) নির্বাচন করুন অথবা সংক্ষিপ্ত বিবরণ লিখুন", "Attach a PDF/image file or enter a circular description"), true);
      return;
    }

    setUploading(true);
    try {
      const id = makeCircularId();
      let fileUrl = "";
      let storagePath = "";
      let fileDataUrl = "";
      let fileName = "";
      let fileType = "";
      let mimeType = "";
      let fileSize = 0;

      if (selectedFile) {
        const kindInfo = detectCircularFileKind(selectedFile);
        const dataUrl = await readFileAsDataUrl(selectedFile);
        fileName = selectedFile.name || `${cleanTitle}.${kindInfo.kind === "pdf" ? "pdf" : "jpg"}`;
        fileType = kindInfo.kind;
        mimeType = kindInfo.mimeType;
        fileSize = Number(selectedFile.size || 0);

        if (authToken) {
          try {
            const resp = await fetch("/api/media/upload", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: "Bearer " + authToken,
              },
              body: JSON.stringify({
                base64Data: dataUrl,
                mimeType: kindInfo.mimeType,
                title: cleanTitle,
                category: "circular",
                saveToGallery: false,
              }),
            });
            const json = await resp.json().catch(() => ({}));
            if (resp.ok && json.ok && json.url) {
              fileUrl = json.url;
              storagePath = json.storagePath || "";
            }
          } catch {
            // Fall through to IndexedDB / inline fallback
          }
        }

        await saveCircularFileToIdb(id, dataUrl);
        if (!fileUrl && dataUrl.length <= 2_500_000) {
          fileDataUrl = dataUrl;
        }
      }

      const newCircular = {
        id,
        title: cleanTitle,
        category,
        date: date || new Date().toISOString().slice(0, 10),
        refNo: refNo.trim(),
        description: description.trim(),
        fileName,
        fileType,
        mimeType,
        fileSize,
        fileUrl,
        storagePath,
        fileDataUrl,
        hasAttachment: Boolean(selectedFile),
        uploadedBy: user?.isMasterAdmin || user?.isSuper
          ? L("অধ্যক্ষ / অ্যাডমিন", "Principal / Admin")
          : (user?.id || L("অফিস প্রশাসন", "Administration")),
        uploadedAt: new Date().toISOString(),
      };

      setData(prev => ({
        ...prev,
        circulars: [newCircular, ...(Array.isArray(prev.circulars) ? prev.circulars : [])],
      }));

      setTitle("");
      setRefNo("");
      setDescription("");
      setSelectedFile(null);
      const inputEl = document.getElementById("circular-file-input");
      if (inputEl) inputEl.value = "";
      toast(L("সার্কুলার সফলভাবে আপলোড ও প্রকাশিত হয়েছে — হোমপেজের “সার্কুলার” বাটনে দেখা যাবে", "Circular published — now live under Header Circulars"));
    } catch {
      toast(L("সার্কুলার আপলোড করতে সমস্যা হয়েছে", "Failed to upload circular"), true);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async item => {
    if (!allowDelete || !item?.id) return;
    await removeCircularFileFromIdb(item.id);
    setData(prev => ({
      ...prev,
      circulars: (Array.isArray(prev.circulars) ? prev.circulars : []).filter(x => x.id !== item.id),
    }));
    toast(L("সার্কুলার মুছে ফেলা হয়েছে", "Circular deleted"));
  };

  const withAttachmentCount = circulars.filter(c => c.fileUrl || c.fileDataUrl || c.hasAttachment).length;

  return (
    <div>
      <h1>{L("সার্কুলার ব্যবস্থাপনা", "Circulars Management")}</h1>

      {allowEdit && (
        <form className="card" style={{ marginBottom: 18 }} onSubmit={handlePublish}>
          <h3 style={{ marginTop: 0 }}>{L("নতুন সার্কুলার আপলোড করুন", "Upload New Circular")}</h3>
          <div className="form-grid">
            <div className="full">
              <label>{L("সার্কুলারের শিরোনাম *", "Circular Title *")}</label>
              <input
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder={L("যেমন: বার্ষিক পরীক্ষা ২০২৬ সংক্রান্ত জরুরি সার্কুলার", "e.g. Urgent Circular regarding Annual Exam 2026")}
                required
              />
            </div>
            <div>
              <label>{L("সার্কুলারের ধরন", "Category")}</label>
              <select value={category} onChange={e => setCategory(e.target.value)}>
                {CIRCULAR_CATEGORIES.map(cat => (
                  <option key={cat.id} value={cat.id}>{lang === "en" ? cat.en : cat.bn}</option>
                ))}
              </select>
            </div>
            <div>
              <label>{L("প্রকাশের তারিখ", "Publish Date")}</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} />
            </div>
            <div>
              <label>{L("স্মারক নম্বর (ঐচ্ছিক)", "Memo / Ref No. (Optional)")}</label>
              <input
                value={refNo}
                onChange={e => setRefNo(e.target.value)}
                placeholder={L("যেমন: প্রা.বি./২০২৬/১২৪", "e.g. Memo-2026/124")}
              />
            </div>
            <div>
              <label>{L("ফাইল নির্বাচন (PDF / JPG / PNG / WebP)", "Attach File (PDF / JPG / PNG / WebP)")}</label>
              <input
                id="circular-file-input"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={handleFilePick}
                disabled={uploading}
              />
            </div>
            <div className="full">
              <label>{L("সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)", "Summary / Description (Optional)")}</label>
              <textarea
                rows={2}
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder={L("সংশ্লিষ্ট সবার অবগতির জন্য সার্কুলারের মূল বিষয়বস্তু সংক্ষেপে লিখুন", "Brief summary of the circular")}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 14 }}>
            <button type="submit" className="btn btn-brand" disabled={uploading}>
              {uploading ? L("আপলোড হচ্ছে...", "Uploading...") : L("📤 সার্কুলার প্রকাশ করুন", "📤 Publish Circular")}
            </button>
            {selectedFile && (
              <span style={{ fontSize: 13.5, color: "var(--brand)", fontWeight: 600 }}>
                {selectedFile.name} ({formatFileSize(selectedFile.size, lang)})
              </span>
            )}
          </div>
        </form>
      )}

      <div className="card">
        <div className="toolbar">
          <select
            value={filterCat}
            onChange={e => setFilterCat(e.target.value)}
            style={{ maxWidth: 220 }}
          >
            <option value="all">{L("সব ক্যাটাগরি", "All Categories")}</option>
            {CIRCULAR_CATEGORIES.map(cat => (
              <option key={cat.id} value={cat.id}>{lang === "en" ? cat.en : cat.bn}</option>
            ))}
          </select>
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={L("শিরোনাম বা স্মারক নম্বর খুঁজুন…", "Search title or ref no…")}
          />
          <span className="sp"></span>
          <span style={{ fontSize: 13.5, color: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>
            {L(`মোট ${fmtNum(filtered.length, lang)}টি`, `Total ${filtered.length}`)}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="empty">
            <b>{L("কোনো সার্কুলার পাওয়া যায়নি", "No circulars found")}</b>
            {L("উপরের ফরম থেকে পিডিএফ বা ছবিসহ সার্কুলার আপলোড করুন।", "Upload a circular PDF or image using the form above.")}
          </div>
        ) : (
          filtered.map(item => {
            const hasFile = Boolean(item.fileUrl || item.fileDataUrl || item.hasAttachment);
            const downloadHref = safeFileUrl(item.fileUrl) || safeFileUrl(item.fileDataUrl);
            const sizeTxt = formatFileSize(item.fileSize, lang);
            const sd = fmtShortDate(item.date, lang);
            const dayStr = typeof sd === "object" ? sd.day : fmtNum(item.date || "—", lang);
            const monStr = typeof sd === "object" ? sd.month : "";
            return (
              <div className="notice-item" key={item.id}>
                <div className="notice-date">{dayStr}<small>{monStr}</small></div>
                <div className="notice-body">
                  <h3>{item.title}</h3>
                  {item.description && <p>{item.description}</p>}
                  <div className="circular-meta">
                    <span>{getCatLabel(item.category, lang)}</span>
                    {item.refNo && <><span>·</span><span>{L("স্মারক:", "Ref:")} {item.refNo}</span></>}
                    {hasFile && (
                      <>
                        <span>·</span>
                        <span>{item.fileType === "pdf" ? "PDF" : L("ছবি", "Image")}{sizeTxt ? ` (${sizeTxt})` : ""}</span>
                      </>
                    )}
                    {item.uploadedBy && <><span>·</span><span>{item.uploadedBy}</span></>}
                  </div>
                </div>
                <div className="circular-actions">
                  <EditHistoryBadge
                    collectionKey="circulars"
                    recordId={item.id}
                    label={item.title}
                  />
                  {hasFile && (
                    <button type="button" className="mini-btn" onClick={() => openPreview(item)}>
                      {L("দেখুন", "View")}
                    </button>
                  )}
                  {downloadHref && (
                    <a
                      href={downloadHref}
                      download={item.fileName || `${item.title}.pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mini-btn circular-dl-btn"
                    >
                      {L("ডাউনলোড ↗", "Download ↗")}
                    </a>
                  )}
                  {allowDelete && (
                    <button type="button" className="mini-btn red" onClick={() => handleDelete(item)}>
                      {L("মুছুন", "Delete")}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <CircularPreviewModal
        item={previewItem}
        src={previewSrc}
        loading={previewLoading}
        onClose={closePreview}
      />
    </div>
  );
}

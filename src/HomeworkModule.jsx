import React, { useState, useMemo, useEffect } from "react";
import { useLang, fmtNum, fmtDate, fmtShortDate, fmtYear, tClass, tSection, tSubject, tDay } from "./i18n.js";
import { EditHistoryBadge } from "./AuditLogModule.jsx";

const HW_IDB_NAME = "school_homework_files_v1";
const HW_IDB_STORE = "files";

function openHwIdb() {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(HW_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HW_IDB_STORE)) {
        db.createObjectStore(HW_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IDB open failed"));
  });
}

async function saveHomeworkFileToIdb(id, dataUrl) {
  try {
    const db = await openHwIdb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(HW_IDB_STORE, "readwrite");
      tx.objectStore(HW_IDB_STORE).put(dataUrl, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal fallback
  }
}

async function loadHomeworkFileFromIdb(id) {
  try {
    const db = await openHwIdb();
    const val = await new Promise((resolve, reject) => {
      const tx = db.transaction(HW_IDB_STORE, "readonly");
      const req = tx.objectStore(HW_IDB_STORE).get(id);
      req.onsuccess = () => resolve(req.result || "");
      req.onerror = () => reject(req.error);
    });
    db.close();
    return val;
  } catch {
    return "";
  }
}

async function removeHomeworkFileFromIdb(id) {
  try {
    const db = await openHwIdb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(HW_IDB_STORE, "readwrite");
      tx.objectStore(HW_IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

function makeHomeworkId() {
  return `hw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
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
  if (
    trimmed.startsWith("data:application/pdf;") ||
    trimmed.startsWith("data:image/jpeg;") ||
    trimmed.startsWith("data:image/jpg;") ||
    trimmed.startsWith("data:image/png;") ||
    trimmed.startsWith("data:image/webp;")
  ) {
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

function detectHomeworkFileKind(file) {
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

function getWeekdayNameBn(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "";
  const dt = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return "";
  const bnDays = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];
  return bnDays[dt.getDay()] || "";
}

function getFormatSummary(item, lang) {
  const hasFile = Boolean(item?.fileUrl || item?.fileDataUrl || item?.hasAttachment);
  const hasText = Boolean(String(item?.writtenText || "").trim());
  if (hasFile && hasText) {
    return item.fileType === "pdf"
      ? (lang === "en" ? "PDF + Written" : "PDF ও লিখিত")
      : (lang === "en" ? "Image + Written" : "ছবি ও লিখিত");
  }
  if (hasFile) {
    return item.fileType === "pdf"
      ? "PDF"
      : (lang === "en" ? "Image (JPG/PNG)" : "ছবি (JPG/PNG)");
  }
  return lang === "en" ? "Written" : "লিখিত";
}

function triggerWrittenHomeworkDownload(item, schoolName, lang) {
  if (!item) return;
  const lines = [
    schoolName ? schoolName : (lang === "en" ? "School Homework" : "বিদ্যালয়ের বাড়ির কাজ"),
    "=".repeat(44),
    `${lang === "en" ? "Title" : "শিরোনাম"}: ${item.title || item.subject || ""}`,
    `${lang === "en" ? "Year" : "সাল"}: ${item.year || ""}`,
    `${lang === "en" ? "Class" : "শ্রেণি"}: ${tClass(item.cls, lang)}`,
    `${lang === "en" ? "Section" : "শাখা"}: ${item.section === "সব শাখা" ? (lang === "en" ? "All Sections" : "সব শাখা") : tSection(item.section, lang)}`,
    `${lang === "en" ? "Subject" : "বিষয়"}: ${tSubject(item.subject, lang)}`,
    `${lang === "en" ? "Date" : "তারিখ"}: ${fmtDate(item.date, lang)}`,
    item.uploadedBy ? `${lang === "en" ? "Teacher" : "শিক্ষক"}: ${item.uploadedBy}` : "",
    "-".repeat(44),
    String(item.writtenText || "").trim() || (lang === "en" ? "See attached file." : "সংযুক্ত ফাইল দেখুন।"),
    "",
  ].filter(Boolean);
  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const safeBase = String(item.subject || item.title || "homework")
    .replace(/[\\/:*?"<>|]/g, "_")
    .trim();
  a.download = `${safeBase || "homework"}-${item.date || "task"}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function resolveAndDownloadHomeworkFile(item, schoolName, lang) {
  if (!item) return;
  const remoteUrl = safeFileUrl(item.fileUrl);
  if (remoteUrl) {
    const a = document.createElement("a");
    a.href = remoteUrl;
    a.download = item.fileName || `${item.subject || "homework"}-${item.date || "file"}`;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }
  const inlineOrIdb = safeFileUrl(item.fileDataUrl) || safeFileUrl(await loadHomeworkFileFromIdb(item.id));
  if (inlineOrIdb) {
    const blobUrl = inlineOrIdb.startsWith("data:") ? dataUrlToBlobUrl(inlineOrIdb) : inlineOrIdb;
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = item.fileName || `${item.subject || "homework"}-${item.date || "file"}.${item.fileType === "pdf" ? "pdf" : "jpg"}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (blobUrl.startsWith("blob:")) {
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
    }
    return;
  }
  if (String(item.writtenText || "").trim()) {
    triggerWrittenHomeworkDownload(item, schoolName, lang);
  }
}

function HomeworkPreviewModal({ item, src, loading, schoolName, onClose }) {
  const { lang, L } = useLang();
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [item?.id, src]);

  if (!item) return null;
  const isPdf = item.fileType === "pdf" || String(item.mimeType || "").includes("pdf");
  const isImage = item.fileType === "image" || String(item.mimeType || "").startsWith("image/");
  const hasFile = Boolean(item.fileUrl || item.fileDataUrl || item.hasAttachment);
  const safeDownloadHref = safeFileUrl(item.fileUrl) || src;
  const secLabel = item.section === "সব শাখা" ? L("সব শাখা", "All Sections") : tSection(item.section, lang);

  return (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal xl" style={{ maxWidth: 880 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2 style={{ margin: "0 0 4px" }}>{item.title || tSubject(item.subject, lang)}</h2>
            <div className="circular-meta" style={{ marginTop: 2 }}>
              <span>{fmtYear(item.year, lang)}</span>
              <span>·</span>
              <span>{tClass(item.cls, lang)}</span>
              <span>·</span>
              <span>{secLabel}</span>
              <span>·</span>
              <span>{tSubject(item.subject, lang)}</span>
              {item.date && <><span>·</span><span>{fmtDate(item.date, lang)}</span></>}
              {item.uploadedBy && <><span>·</span><span>{item.uploadedBy}</span></>}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {hasFile && safeDownloadHref && (
              <a
                href={safeDownloadHref}
                download={item.fileName || `${item.subject || "homework"}-${item.date || "file"}.${isPdf ? "pdf" : "jpg"}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-brand btn-sm"
              >
                {L("ফাইল ডাউনলোড ↗", "Download File ↗")}
              </a>
            )}
            {String(item.writtenText || "").trim() && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => triggerWrittenHomeworkDownload(item, schoolName, lang)}
              >
                {L("লিখিত অংশ ডাউনলোড", "Download Text")}
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              {L("বন্ধ করুন", "Close")}
            </button>
          </div>
        </div>

        {String(item.writtenText || "").trim() && (
          <div className="hw-written-box">
            <div className="hw-written-head">{L("লিখিত বাড়ির কাজ ও নির্দেশনা", "Written Homework & Instructions")}</div>
            <div className="hw-written-body">{item.writtenText}</div>
          </div>
        )}

        {hasFile && loading && (
          <div className="empty" style={{ padding: "36px 16px" }}>
            {L("সংযুক্ত ফাইল লোড হচ্ছে...", "Loading attached file...")}
          </div>
        )}

        {hasFile && !loading && !src && (
          <div className="empty" style={{ padding: "28px 16px" }}>
            <b>{L("সংযুক্ত ফাইলটি প্রিভিউয়ের জন্য পাওয়া যায়নি", "Attached file unavailable for preview")}</b>
            {item.fileUrl ? L("উপরের ডাউনলোড বাটনে ক্লিক করে সরাসরি ফাইলটি দেখুন।", "Use the Download button above to open the file directly.") : ""}
          </div>
        )}

        {hasFile && !loading && src && isPdf && (
          <div style={{ border: "1px solid var(--line)", borderRadius: 10, overflow: "hidden", background: "#fff", height: "70vh", minHeight: 400 }}>
            <iframe
              src={src}
              title={item.title || item.subject}
              style={{ width: "100%", height: "100%", border: "none" }}
            />
          </div>
        )}

        {hasFile && !loading && src && isImage && (
          <div style={{ border: "1px solid var(--line)", borderRadius: 10, overflow: "auto", background: "var(--surface2)", maxHeight: "72vh", textAlign: "center", padding: 10 }}>
            {!imgFailed ? (
              <img
                src={src}
                alt={item.title || item.subject}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                style={{ maxWidth: "100%", margin: "0 auto", borderRadius: 6 }}
              />
            ) : (
              <div className="empty" style={{ padding: "28px 16px" }}>
                <b>{L("ছবিটি লোড করা যায়নি", "Could not render image preview")}</b>
                {L("উপরের ফাইল ডাউনলোড বাটনে ক্লিক করে ছবিটি দেখুন।", "Use the Download File button above to open the image.")}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function useHomeworkPreview() {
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
    const hasFile = Boolean(item.fileUrl || item.fileDataUrl || item.hasAttachment);
    if (!hasFile) {
      setPreviewLoading(false);
      return;
    }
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
      const fromIdb = await loadHomeworkFileFromIdb(item.id);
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

function collectSubjectsForSelection({
  clsName,
  secName,
  classes,
  allSchoolSubjectNames,
  normalizeClassSections,
  normalizeSectionSubjects,
  subjects,
  homeworkList,
}) {
  const seen = new Set();
  const out = [];
  const push = s => {
    const clean = String(s || "").trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push(clean);
  };

  if (clsName && clsName !== "all") {
    const clsObj = (classes || []).find(c => c.name === clsName);
    if (clsObj && typeof normalizeClassSections === "function") {
      const secs = normalizeClassSections(clsObj);
      const targetSecs = secName && secName !== "all" && secName !== "সব শাখা"
        ? secs.filter(s => s.name === secName)
        : secs;
      (targetSecs.length ? targetSecs : secs).forEach(sec => {
        if (typeof normalizeSectionSubjects === "function") {
          normalizeSectionSubjects(clsObj, sec, subjects || []).forEach(sb => push(sb?.name));
        }
      });
    }
  }

  (homeworkList || []).forEach(hw => {
    if (!hw) return;
    if (clsName && clsName !== "all" && hw.cls !== clsName) return;
    if (secName && secName !== "all" && hw.section !== "সব শাখা" && hw.section !== secName) return;
    push(hw.subject);
  });

  if (!clsName || clsName === "all" || out.length === 0) {
    (allSchoolSubjectNames || []).forEach(push);
  }
  return out;
}

/* ================================================================
   পাবলিক ও শিক্ষার্থী ভিউ — হেডারের "বাড়ির কাজ" বাটন ক্লিক করলে প্রদর্শিত হয়
   ধাপ: ১. সাল -> ২. শ্রেণি -> ৩. শাখা -> ৪. তারিখ -> ৫. বিষয় -> তারিখ তালিকা -> ক্লিকে বাড়ির কাজ
================================================================ */
export function HomeworkPublicSection({
  homework,
  classes,
  subjects,
  availableYears,
  activeYear,
  schoolName,
  allSchoolSubjectNames,
  normalizeClassSections,
  normalizeSectionSubjects,
  onBackHome,
  canManage,
  onOpenConsoleHomework,
}) {
  const { lang, L } = useLang();
  const { hiddenClsSet, hiddenSecSet } = useMemo(() => {
    const clsSet = new Set();
    const secSet = new Set();
    const norm = v => String(v || "").trim().replace(/\s+/g, " ");
    (classes || []).forEach(c => {
      if (!c || !c.name) return;
      const cn = norm(c.name);
      const sd = Array.isArray(c.sectionDetails) ? c.sectionDetails : [];
      const allSecsHidden = sd.length > 0 && sd.every(s => s && s.hidden);
      if (c.hidden || allSecsHidden) clsSet.add(cn);
      sd.forEach(s => {
        const sn = norm(s?.name);
        if (sn && (c.hidden || (s && s.hidden))) secSet.add(`${cn}::${sn}`);
      });
    });
    return { hiddenClsSet: clsSet, hiddenSecSet: secSet };
  }, [classes]);
  const visibleClasses = useMemo(
    () => (classes || []).filter(c => c && !c.hidden && !(Array.isArray(c.sectionDetails) && c.sectionDetails.length > 0 && c.sectionDetails.every(s => s && s.hidden))),
    [classes]
  );
  const list = useMemo(
    () => (Array.isArray(homework) ? homework : []).filter(h => {
      if (!h) return false;
      const cn = String(h.cls || "").trim().replace(/\s+/g, " ");
      const sn = String(h.section || "").trim().replace(/\s+/g, " ");
      if (hiddenClsSet.has(cn)) return false;
      if (sn && sn !== "সব শাখা" && sn !== "সব বিভাগ" && hiddenSecSet.has(`${cn}::${sn}`)) return false;
      return true;
    }),
    [homework, hiddenClsSet, hiddenSecSet]
  );

  const yearOptions = useMemo(() => {
    const set = new Set((availableYears || []).map(String));
    if (activeYear) set.add(String(activeYear));
    list.forEach(item => {
      if (item?.year) set.add(String(item.year));
    });
    return Array.from(set).filter(Boolean).sort((a, b) => Number(a) - Number(b));
  }, [availableYears, activeYear, list]);

  const [selectedYear, setSelectedYear] = useState(() => String(activeYear || yearOptions[0] || ""));
  const [selectedClass, setSelectedClass] = useState("all");
  const [selectedSection, setSelectedSection] = useState("all");
  const [selectedDateFilter, setSelectedDateFilter] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [clickedDate, setClickedDate] = useState("");

  const { previewItem, previewSrc, previewLoading, openPreview, closePreview } = useHomeworkPreview();

  const classOptions = useMemo(() => {
    const seen = new Set();
    const out = [];
    visibleClasses.forEach(c => {
      if (c?.name && !seen.has(c.name)) {
        seen.add(c.name);
        out.push(c.name);
      }
    });
    list.forEach(hw => {
      if (hw?.cls && !seen.has(hw.cls)) {
        seen.add(hw.cls);
        out.push(hw.cls);
      }
    });
    return out;
  }, [visibleClasses, list]);

  const sectionOptions = useMemo(() => {
    const seen = new Set();
    const out = [];
    const push = s => {
      const clean = String(s || "").trim();
      if (!clean || clean === "সব শাখা" || seen.has(clean)) return;
      seen.add(clean);
      out.push(clean);
    };
    if (selectedClass !== "all") {
      const clsObj = visibleClasses.find(c => c.name === selectedClass);
      if (clsObj && typeof normalizeClassSections === "function") {
        normalizeClassSections(clsObj).forEach(s => push(s?.name));
      }
      list.forEach(hw => {
        if (hw?.cls === selectedClass) push(hw.section);
      });
    } else {
      visibleClasses.forEach(c => {
        if (typeof normalizeClassSections === "function") {
          normalizeClassSections(c).forEach(s => push(s?.name));
        }
      });
      list.forEach(hw => push(hw?.section));
    }
    return out;
  }, [selectedClass, visibleClasses, normalizeClassSections, list]);

  useEffect(() => {
    if (selectedSection !== "all" && selectedSection !== "সব শাখা" && !sectionOptions.includes(selectedSection)) {
      setSelectedSection("all");
    }
  }, [sectionOptions, selectedSection]);

  const subjectOptions = useMemo(
    () =>
      collectSubjectsForSelection({
        clsName: selectedClass,
        secName: selectedSection,
        classes: visibleClasses,
        allSchoolSubjectNames,
        normalizeClassSections,
        normalizeSectionSubjects,
        subjects,
        homeworkList: list,
      }),
    [selectedClass, selectedSection, visibleClasses, allSchoolSubjectNames, normalizeClassSections, normalizeSectionSubjects, subjects, list]
  );

  useEffect(() => {
    if (selectedSubject !== "all" && !subjectOptions.includes(selectedSubject)) {
      setSelectedSubject("all");
    }
  }, [subjectOptions, selectedSubject]);

  const matchingHomework = useMemo(() => {
    return list
      .filter(item => {
        if (!item) return false;
        if (selectedYear !== "all" && String(item.year || "") !== String(selectedYear)) return false;
        if (selectedClass !== "all" && item.cls !== selectedClass) return false;
        if (selectedSection !== "all") {
          if (selectedSection === "সব শাখা") {
            if (item.section !== "সব শাখা") return false;
          } else if (item.section !== selectedSection && item.section !== "সব শাখা") {
            return false;
          }
        }
        if (selectedDateFilter && item.date !== selectedDateFilter) return false;
        if (selectedSubject !== "all" && item.subject !== selectedSubject) return false;
        return true;
      })
      .sort((a, b) => {
        const dCmp = String(b.date || "").localeCompare(String(a.date || ""));
        if (dCmp !== 0) return dCmp;
        return String(b.uploadedAt || "").localeCompare(String(a.uploadedAt || ""));
      });
  }, [list, selectedYear, selectedClass, selectedSection, selectedDateFilter, selectedSubject]);

  const availableDates = useMemo(() => {
    const byDate = new Map();
    matchingHomework.forEach(item => {
      const dt = String(item.date || "").trim();
      if (!dt) return;
      if (!byDate.has(dt)) {
        byDate.set(dt, { date: dt, items: [], subjects: new Set(), classes: new Set() });
      }
      const bucket = byDate.get(dt);
      bucket.items.push(item);
      if (item.subject) bucket.subjects.add(item.subject);
      if (item.cls) bucket.classes.add(item.cls);
    });
    return Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [matchingHomework]);

  useEffect(() => {
    if (selectedDateFilter) {
      setClickedDate(selectedDateFilter);
      return;
    }
    if (clickedDate && !availableDates.some(d => d.date === clickedDate)) {
      setClickedDate("");
    }
  }, [selectedDateFilter, availableDates, clickedDate]);

  const selectedDateBucket = useMemo(() => {
    if (!clickedDate) return null;
    return availableDates.find(d => d.date === clickedDate) || null;
  }, [clickedDate, availableDates]);

  const resetFilters = () => {
    setSelectedYear(String(activeYear || yearOptions[0] || "all"));
    setSelectedClass("all");
    setSelectedSection("all");
    setSelectedDateFilter("");
    setSelectedSubject("all");
    setClickedDate("");
  };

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
          <h2>{L("দৈনিক বাড়ির কাজ (Homework)", "Daily Homework")}</h2>
          <p>{L("প্রথমে সাল, শ্রেণি, শাখা, তারিখ ও বিষয় নির্বাচন করুন — এরপর তারিখে ক্লিক করে বাড়ির কাজ দেখুন ও ডাউনলোড করুন", "Select year, class, section, date, and subject — then click a date to view and download homework")}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {canManage && onOpenConsoleHomework && (
            <button type="button" className="btn btn-brand btn-sm" onClick={onOpenConsoleHomework}>
              {L("+ বাড়ির কাজ আপলোড / পরিচালনা", "+ Upload / Manage Homework")}
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBackHome}>
            {L("← হোমপেজে ফিরুন", "← Back to Home")}
          </button>
        </div>
      </div>

      {/* ধাপ ১–৫: সাল → শ্রেণি → শাখা → তারিখ → বিষয় */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="hw-filter-grid">
          <div>
            <label htmlFor="hw-pub-year">{L("১. সাল", "1. Academic Year")}</label>
            <select id="hw-pub-year" value={selectedYear} onChange={e => setSelectedYear(e.target.value)}>
              <option value="all">{L("সব সাল", "All Years")}</option>
              {yearOptions.map(yr => (
                <option key={yr} value={yr}>{fmtYear(yr, lang)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="hw-pub-cls">{L("২. শ্রেণি", "2. Class")}</label>
            <select id="hw-pub-cls" value={selectedClass} onChange={e => setSelectedClass(e.target.value)}>
              <option value="all">{L("সব শ্রেণি", "All Classes")}</option>
              {classOptions.map(c => (
                <option key={c} value={c}>{tClass(c, lang)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="hw-pub-sec">{L("৩. শাখা", "3. Section")}</label>
            <select id="hw-pub-sec" value={selectedSection} onChange={e => setSelectedSection(e.target.value)}>
              <option value="all">{L("সব শাখা", "All Sections")}</option>
              {sectionOptions.map(sec => (
                <option key={sec} value={sec}>{tSection(sec, lang)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="hw-pub-date">{L("৪. তারিখ", "4. Date")}</label>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                id="hw-pub-date"
                type="date"
                value={selectedDateFilter}
                onChange={e => {
                  const val = e.target.value;
                  setSelectedDateFilter(val);
                  setClickedDate(val);
                }}
              />
              {selectedDateFilter && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ flexShrink: 0, padding: "5px 10px" }}
                  onClick={() => {
                    setSelectedDateFilter("");
                    setClickedDate("");
                  }}
                  title={L("তারিখ ফিল্টার মুছুন", "Clear date filter")}
                >
                  ×
                </button>
              )}
            </div>
          </div>
          <div>
            <label htmlFor="hw-pub-sub">{L("৫. বিষয়", "5. Subject")}</label>
            <select id="hw-pub-sub" value={selectedSubject} onChange={e => setSelectedSubject(e.target.value)}>
              <option value="all">{L("সব বিষয়", "All Subjects")}</option>
              {subjectOptions.map(sub => (
                <option key={sub} value={sub}>{tSubject(sub, lang)}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="hw-filter-foot">
          <div style={{ fontSize: 13.5, color: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>
            {L(
              `পাওয়া গেছে: ${fmtNum(availableDates.length, lang)}টি তারিখে মোট ${fmtNum(matchingHomework.length, lang)}টি বাড়ির কাজ`,
              `Found ${matchingHomework.length} homework items across ${availableDates.length} dates`
            )}
          </div>
          <button type="button" className="mini-btn" onClick={resetFilters}>
            {L("ফিল্টার রিসেট", "Reset Filters")}
          </button>
        </div>
      </div>

      {/* তারিখের তালিকা (ক্লিক করলে ঐ তারিখের বাড়ির কাজ দেখাবে) */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>{L("তারিখ নির্বাচন করুন", "Select a Date")}</h3>
          <span style={{ fontSize: 13.5, color: "var(--muted)" }}>
            {availableDates.length > 0
              ? L("যেকোনো তারিখে ক্লিক করলে ঐ দিনের বাড়ির কাজ নিচে দেখা যাবে", "Click any date card to view & download that day's homework below")
              : L("নির্বাচিত ফিল্টারে কোনো তারিখ পাওয়া যায়নি", "No dates match the selected filters")}
          </span>
        </div>

        {availableDates.length === 0 ? (
          <div className="empty">
            <b>{list.length === 0 ? L("এখনো কোনো বাড়ির কাজ আপলোড করা হয়নি", "No homework uploaded yet") : L("এই ফিল্টারে কোনো বাড়ির কাজ পাওয়া যায়নি", "No homework found for selected filters")}</b>
            {list.length === 0
              ? L("শিক্ষক বা অ্যাডমিন কনসোলের “বাড়ির কাজ” মডিউল থেকে আপলোড করলে এখানে দেখা যাবে।", "Homework uploaded by teachers from the Console will appear here.")
              : L("সাল, শ্রেণি, শাখা, তারিখ বা বিষয় পরিবর্তন করে আবার চেষ্টা করুন।", "Try changing year, class, section, date, or subject.")}
          </div>
        ) : (
          <div className="hw-date-grid">
            {availableDates.map(bucket => {
              const isSelected = clickedDate === bucket.date;
              const weekday = getWeekdayNameBn(bucket.date);
              const subList = Array.from(bucket.subjects).map(sb => tSubject(sb, lang)).join(", ");
              const clsList = Array.from(bucket.classes).map(c => tClass(c, lang)).join(", ");
              return (
                <button
                  type="button"
                  key={bucket.date}
                  className={`hw-date-card${isSelected ? " on" : ""}`}
                  aria-pressed={isSelected}
                  onClick={() => setClickedDate(isSelected && !selectedDateFilter ? "" : bucket.date)}
                >
                  {renderDateBox(bucket.date)}
                  <div className="hw-date-info">
                    <div className="hw-date-title">
                      {fmtDate(bucket.date, lang)}{weekday ? ` · ${tDay(weekday, lang)}` : ""}
                    </div>
                    <div className="hw-date-sub">
                      <span>{L(`${fmtNum(bucket.items.length, lang)}টি বাড়ির কাজ`, `${bucket.items.length} homework`)}</span>
                      {clsList && <><span>·</span><span>{clsList}</span></>}
                      {subList && <><span>·</span><span>{subList}</span></>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* নির্বাচিত তারিখের বাড়ির কাজসমূহ */}
      {availableDates.length > 0 && !clickedDate && (
        <div className="card empty">
          <b>{L("উপরের যেকোনো একটি তারিখে ক্লিক করুন", "Click any date card above")}</b>
          {L("তারিখে ক্লিক করলেই সেই তারিখের PDF, ছবি (JPG) বা লিখিত বাড়ির কাজ দেখতে ও ডাউনলোড করতে পারবেন।", "Selecting a date displays all PDF, JPG/image, or written homework items for viewing and download.")}
        </div>
      )}

      {clickedDate && (
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>
              {L(
                `${fmtDate(clickedDate, lang)} তারিখের বাড়ির কাজ`,
                `Homework for ${fmtDate(clickedDate, lang)}`
              )}
            </h3>
            <span style={{ fontSize: 13.5, color: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>
              {L(`মোট ${fmtNum(selectedDateBucket?.items.length || 0, lang)}টি`, `Total: ${selectedDateBucket?.items.length || 0}`)}
            </span>
          </div>

          {!selectedDateBucket || selectedDateBucket.items.length === 0 ? (
            <div className="empty">
              <b>{L("এই তারিখে কোনো বাড়ির কাজ নেই", "No homework found on this date")}</b>
              {L("অন্য তারিখ বা বিষয় নির্বাচন করুন।", "Please select another date or subject.")}
            </div>
          ) : (
            selectedDateBucket.items.map(item => {
              const hasFile = Boolean(item.fileUrl || item.fileDataUrl || item.hasAttachment);
              const hasText = Boolean(String(item.writtenText || "").trim());
              const secLabel = item.section === "সব শাখা" ? L("সব শাখা", "All Sections") : tSection(item.section, lang);
              const sizeTxt = formatFileSize(item.fileSize, lang);
              return (
                <div className="notice-item" key={item.id}>
                  {renderDateBox(item.date)}
                  <div className="notice-body">
                    <h3>{item.title || tSubject(item.subject, lang)}</h3>
                    {hasText && (
                      <p style={{ whiteSpace: "pre-wrap", marginTop: 4 }}>{item.writtenText}</p>
                    )}
                    <div className="circular-meta">
                      <span>{fmtYear(item.year, lang)}</span>
                      <span>·</span>
                      <span>{tClass(item.cls, lang)}</span>
                      <span>·</span>
                      <span>{secLabel}</span>
                      <span>·</span>
                      <span>{tSubject(item.subject, lang)}</span>
                      <span>·</span>
                      <span>{getFormatSummary(item, lang)}{sizeTxt ? ` (${sizeTxt})` : ""}</span>
                      {item.uploadedBy && <><span>·</span><span>{item.uploadedBy}</span></>}
                    </div>
                  </div>
                  <div className="circular-actions">
                    <button type="button" className="mini-btn" onClick={() => openPreview(item)}>
                      {L("দেখুন", "View")}
                    </button>
                    <button
                      type="button"
                      className="mini-btn circular-dl-btn"
                      onClick={() => resolveAndDownloadHomeworkFile(item, schoolName, lang)}
                    >
                      {hasFile ? L("ডাউনলোড ↗", "Download ↗") : L("ডাউনলোড (.txt)", "Download (.txt)")}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      <HomeworkPreviewModal
        item={previewItem}
        src={previewSrc}
        loading={previewLoading}
        schoolName={schoolName}
        onClose={closePreview}
      />
    </section>
  );
}

/* ================================================================
   অ্যাডমিন / শিক্ষক কনসোল — বাড়ির কাজ আপলোড ও ব্যবস্থাপনা মডিউল
================================================================ */
export default function HomeworkModule({
  data,
  setData,
  user,
  authToken,
  isStudent,
  canEdit = true,
  canDelete = true,
  activeYear,
  availableYears,
  classOptions,
  allSchoolSubjectNames,
  normalizeClassSections,
  normalizeSectionSubjects,
  toast,
}) {
  const { lang, L } = useLang();
  const allowEdit = !isStudent && canEdit;
  const allowDelete = !isStudent && canDelete;
  const { hiddenClsSet, hiddenSecSet } = useMemo(() => {
    const clsSet = new Set();
    const secSet = new Set();
    const norm = v => String(v || "").trim().replace(/\s+/g, " ");
    (data?.classes || []).forEach(c => {
      if (!c || !c.name) return;
      const cn = norm(c.name);
      const sd = Array.isArray(c.sectionDetails) ? c.sectionDetails : [];
      const allSecsHidden = sd.length > 0 && sd.every(s => s && s.hidden);
      if (c.hidden || allSecsHidden) clsSet.add(cn);
      sd.forEach(s => {
        const sn = norm(s?.name);
        if (sn && (c.hidden || (s && s.hidden))) secSet.add(`${cn}::${sn}`);
      });
    });
    return { hiddenClsSet: clsSet, hiddenSecSet: secSet };
  }, [data?.classes]);
  const visibleClasses = useMemo(
    () => (data?.classes || []).filter(c => c && !c.hidden && !(Array.isArray(c.sectionDetails) && c.sectionDetails.length > 0 && c.sectionDetails.every(s => s && s.hidden))),
    [data?.classes]
  );
  const homeworkList = useMemo(
    () => (Array.isArray(data?.homework) ? data.homework : []).filter(hw => {
      if (!hw) return false;
      const cn = String(hw.cls || "").trim().replace(/\s+/g, " ");
      const sn = String(hw.section || "").trim().replace(/\s+/g, " ");
      if (hiddenClsSet.has(cn)) return false;
      if (sn && sn !== "সব শাখা" && sn !== "সব বিভাগ" && hiddenSecSet.has(`${cn}::${sn}`)) return false;
      return true;
    }),
    [data?.homework, hiddenClsSet, hiddenSecSet]
  );
  const schoolName = data?.settings?.name || "";

  const yearOptions = useMemo(() => {
    const set = new Set((availableYears || []).map(String));
    if (activeYear) set.add(String(activeYear));
    homeworkList.forEach(item => {
      if (item?.year) set.add(String(item.year));
    });
    return Array.from(set).filter(Boolean).sort((a, b) => Number(a) - Number(b));
  }, [availableYears, activeYear, homeworkList]);

  const clsList = useMemo(() => {
    if (Array.isArray(classOptions)) return classOptions;
    return visibleClasses.map(c => c.name).filter(Boolean);
  }, [classOptions, visibleClasses]);

  const [formYear, setFormYear] = useState(() => String(activeYear || yearOptions[0] || "2026"));
  const [formClass, setFormClass] = useState(() => clsList[0] || "প্লে");
  const [formSection, setFormSection] = useState("সব শাখা");
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formSubject, setFormSubject] = useState("");
  const [customSubject, setCustomSubject] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [writtenText, setWrittenText] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [filterYear, setFilterYear] = useState("all");
  const [filterClass, setFilterClass] = useState("all");
  const [filterSection, setFilterSection] = useState("all");
  const [filterDate, setFilterDate] = useState("");
  const [filterSubject, setFilterSubject] = useState("all");
  const [search, setSearch] = useState("");

  const { previewItem, previewSrc, previewLoading, openPreview, closePreview } = useHomeworkPreview();

  useEffect(() => {
    if (activeYear) setFormYear(String(activeYear));
  }, [activeYear]);

  const formSections = useMemo(() => {
    const clsObj = visibleClasses.find(c => c.name === formClass);
    if (clsObj && typeof normalizeClassSections === "function") {
      return normalizeClassSections(clsObj).map(s => s.name).filter(Boolean);
    }
    return ["ক", "খ", "গ"];
  }, [visibleClasses, formClass, normalizeClassSections]);

  useEffect(() => {
    if (formSection !== "সব শাখা" && !formSections.includes(formSection)) {
      setFormSection("সব শাখা");
    }
  }, [formSections, formSection]);

  const formSubjectOptions = useMemo(
    () =>
      collectSubjectsForSelection({
        clsName: formClass,
        secName: formSection === "সব শাখা" ? "all" : formSection,
        classes: visibleClasses,
        allSchoolSubjectNames,
        normalizeClassSections,
        normalizeSectionSubjects,
        subjects: data?.subjects,
        homeworkList,
      }),
    [formClass, formSection, visibleClasses, data?.subjects, allSchoolSubjectNames, normalizeClassSections, normalizeSectionSubjects, homeworkList]
  );

  useEffect(() => {
    if (formSubject === "__custom__") return;
    if (!formSubject || !formSubjectOptions.includes(formSubject)) {
      setFormSubject(formSubjectOptions[0] || "");
    }
  }, [formSubjectOptions, formSubject]);

  const handleFilePick = e => {
    const f = e.target.files?.[0];
    if (!f) {
      setSelectedFile(null);
      return;
    }
    const kindInfo = detectHomeworkFileKind(f);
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
    if (!formTitle.trim()) {
      const baseName = String(f.name || "").replace(/\.[^.]+$/, "");
      if (baseName) setFormTitle(baseName);
    }
  };

  const handlePublish = async e => {
    e.preventDefault();
    if (!allowEdit) return;
    const resolvedSubject = formSubject === "__custom__" ? customSubject.trim() : formSubject.trim();
    if (!formYear || !formClass || !formDate || !resolvedSubject) {
      toast(L("সাল, শ্রেণি, তারিখ ও বিষয় সঠিকভাবে নির্বাচন করুন", "Select year, class, date, and subject"), true);
      return;
    }
    const cleanText = writtenText.trim();
    if (!selectedFile && !cleanText) {
      toast(L("PDF/ছবি ফাইল নির্বাচন করুন অথবা লিখিত বাড়ির কাজ লিখুন", "Attach a PDF/image file or enter written homework"), true);
      return;
    }

    const cleanTitle = formTitle.trim() || `${tSubject(resolvedSubject, lang)} — ${L("বাড়ির কাজ", "Homework")}`;
    setUploading(true);
    try {
      const id = makeHomeworkId();
      let fileUrl = "";
      let storagePath = "";
      let fileDataUrl = "";
      let fileName = "";
      let fileType = "";
      let mimeType = "";
      let fileSize = 0;

      if (selectedFile) {
        const kindInfo = detectHomeworkFileKind(selectedFile);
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
                category: "homework",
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

        await saveHomeworkFileToIdb(id, dataUrl);
        if (!fileUrl && dataUrl.length <= 2_500_000) {
          fileDataUrl = dataUrl;
        }
      }

      const newHomework = {
        id,
        year: String(formYear),
        cls: formClass,
        section: formSection || "সব শাখা",
        date: formDate,
        subject: resolvedSubject,
        title: cleanTitle,
        writtenText: cleanText,
        fileName,
        fileType,
        mimeType,
        fileSize,
        fileUrl,
        storagePath,
        fileDataUrl,
        hasAttachment: Boolean(selectedFile),
        uploadedBy: user?.isMasterAdmin || user?.isSuper
          ? L("অ্যাডমিন / শিক্ষক", "Admin / Teacher")
          : (user?.id || L("বিষয় শিক্ষক", "Subject Teacher")),
        uploadedAt: new Date().toISOString(),
      };

      setData(prev => ({
        ...prev,
        homework: [newHomework, ...(Array.isArray(prev.homework) ? prev.homework : [])],
      }));

      setFormTitle("");
      setWrittenText("");
      setCustomSubject("");
      setSelectedFile(null);
      const inputEl = document.getElementById("hw-file-input");
      if (inputEl) inputEl.value = "";
      toast(L("বাড়ির কাজ সফলভাবে আপলোড হয়েছে — হেডারের “বাড়ির কাজ” বাটনে শিক্ষার্থীরা দেখতে ও ডাউনলোড করতে পারবে", "Homework published — students can now view & download it under Header Homework"));
    } catch {
      toast(L("বাড়ির কাজ আপলোড করতে সমস্যা হয়েছে", "Failed to upload homework"), true);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async item => {
    if (!allowDelete || !item?.id) return;
    await removeHomeworkFileFromIdb(item.id);
    setData(prev => ({
      ...prev,
      homework: (Array.isArray(prev.homework) ? prev.homework : []).filter(x => x.id !== item.id),
    }));
    toast(L("বাড়ির কাজ মুছে ফেলা হয়েছে", "Homework deleted"));
  };

  const filterSections = useMemo(() => {
    const seen = new Set();
    const out = [];
    const push = s => {
      const clean = String(s || "").trim();
      if (!clean || clean === "সব শাখা" || seen.has(clean)) return;
      seen.add(clean);
      out.push(clean);
    };
    if (filterClass !== "all") {
      const clsObj = visibleClasses.find(c => c.name === filterClass);
      if (clsObj && typeof normalizeClassSections === "function") {
        normalizeClassSections(clsObj).forEach(s => push(s.name));
      }
    }
    homeworkList.forEach(hw => {
      if (filterClass === "all" || hw.cls === filterClass) push(hw.section);
    });
    return out;
  }, [filterClass, visibleClasses, normalizeClassSections, homeworkList]);

  const filterSubjectOptions = useMemo(() => {
    const set = new Set();
    homeworkList.forEach(hw => {
      if (filterClass !== "all" && hw.cls !== filterClass) return;
      if (hw?.subject) set.add(hw.subject);
    });
    return Array.from(set);
  }, [homeworkList, filterClass]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return homeworkList
      .filter(item => {
        if (!item) return false;
        if (filterYear !== "all" && String(item.year || "") !== String(filterYear)) return false;
        if (filterClass !== "all" && item.cls !== filterClass) return false;
        if (filterSection !== "all") {
          if (filterSection === "সব শাখা") {
            if (item.section !== "সব শাখা") return false;
          } else if (item.section !== filterSection && item.section !== "সব শাখা") {
            return false;
          }
        }
        if (filterDate && item.date !== filterDate) return false;
        if (filterSubject !== "all" && item.subject !== filterSubject) return false;
        if (!q) return true;
        return (
          String(item.title || "").toLowerCase().includes(q) ||
          String(item.subject || "").toLowerCase().includes(q) ||
          String(item.writtenText || "").toLowerCase().includes(q) ||
          String(item.cls || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const dCmp = String(b.date || "").localeCompare(String(a.date || ""));
        if (dCmp !== 0) return dCmp;
        return String(b.uploadedAt || "").localeCompare(String(a.uploadedAt || ""));
      });
  }, [homeworkList, filterYear, filterClass, filterSection, filterDate, filterSubject, search]);

  const renderDateBox = rawDate => {
    const sd = fmtShortDate(rawDate || new Date().toISOString().slice(0, 10), lang);
    const dayStr = typeof sd === "object" ? sd.day : fmtNum(rawDate || "—", lang);
    const monStr = typeof sd === "object" ? sd.month : "";
    return <div className="notice-date">{dayStr}<small>{monStr}</small></div>;
  };

  return (
    <div>
      <h1>{L("বাড়ির কাজ ব্যবস্থাপনা", "Homework Management")}</h1>

      {allowEdit && (
        <form className="card" style={{ marginBottom: 18 }} onSubmit={handlePublish}>
          <h3 style={{ marginTop: 0 }}>{L("নতুন বাড়ির কাজ আপলোড করুন", "Upload New Homework")}</h3>
          <div className="form-grid">
            <div>
              <label>{L("১. সাল *", "1. Academic Year *")}</label>
              <select value={formYear} onChange={e => setFormYear(e.target.value)} required>
                {yearOptions.map(yr => (
                  <option key={yr} value={yr}>{fmtYear(yr, lang)}</option>
                ))}
              </select>
            </div>
            <div>
              <label>{L("২. শ্রেণি *", "2. Class *")}</label>
              <select value={formClass} onChange={e => setFormClass(e.target.value)} required>
                {clsList.map(c => (
                  <option key={c} value={c}>{tClass(c, lang)}</option>
                ))}
              </select>
            </div>
            <div>
              <label>{L("৩. শাখা *", "3. Section *")}</label>
              <select value={formSection} onChange={e => setFormSection(e.target.value)} required>
                <option value="সব শাখা">{L("সব শাখা", "All Sections")}</option>
                {formSections.map(sec => (
                  <option key={sec} value={sec}>{tSection(sec, lang)}</option>
                ))}
              </select>
            </div>
            <div>
              <label>{L("৪. তারিখ *", "4. Date *")}</label>
              <input type="date" value={formDate} onChange={e => setFormDate(e.target.value)} required />
            </div>
            <div>
              <label>{L("৫. বিষয় *", "5. Subject *")}</label>
              <select value={formSubject} onChange={e => setFormSubject(e.target.value)} required>
                {formSubjectOptions.map(sb => (
                  <option key={sb} value={sb}>{tSubject(sb, lang)}</option>
                ))}
                <option value="__custom__">{L("+ অন্য বিষয় লিখুন", "+ Custom Subject")}</option>
              </select>
            </div>
            {formSubject === "__custom__" && (
              <div>
                <label>{L("কাস্টম বিষয়ের নাম *", "Custom Subject Name *")}</label>
                <input
                  value={customSubject}
                  onChange={e => setCustomSubject(e.target.value)}
                  placeholder={L("বিষয়ের নাম লিখুন", "Enter subject name")}
                  required
                />
              </div>
            )}
            <div>
              <label>{L("শিরোনাম (ঐচ্ছিক)", "Title (Optional)")}</label>
              <input
                value={formTitle}
                onChange={e => setFormTitle(e.target.value)}
                placeholder={L("যেমন: অধ্যায় ৪ — অনুশীলনী ১–৫", "e.g. Chapter 4 — Exercises 1–5")}
              />
            </div>
            <div className="full">
              <label>{L("লিখিত বাড়ির কাজ / নির্দেশনা (লিখিত বা ফাইল যেকোনো একটি দিন)", "Written Homework / Instructions (enter text or attach file)")}</label>
              <textarea
                rows={4}
                value={writtenText}
                onChange={e => setWrittenText(e.target.value)}
                placeholder={L("শিক্ষার্থীদের জন্য লিখিত বাড়ির কাজ, পৃষ্ঠা নম্বর বা অনুশীলনীর নির্দেশনা এখানে লিখুন…", "Write homework tasks, page numbers, or instructions here…")}
              />
            </div>
            <div className="full">
              <label>{L("ফাইল সংযুক্ত করুন — PDF বা JPG/PNG/WebP ছবি (ঐচ্ছিক, সর্বোচ্চ ৪৫MB)", "Attach File — PDF or JPG/PNG/WebP Image (Optional, max 45MB)")}</label>
              <input
                id="hw-file-input"
                type="file"
                accept="application/pdf,.pdf,image/jpeg,.jpg,.jpeg,image/png,.png,image/webp,.webp"
                onChange={handleFilePick}
              />
              {selectedFile && (
                <div style={{ marginTop: 6, fontSize: 13, color: "var(--brand)" }}>
                  {L("নির্বাচিত ফাইল:", "Selected:")} {selectedFile.name} ({formatFileSize(selectedFile.size, lang)})
                </div>
              )}
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap", alignItems: "center" }}>
            <button type="submit" className="btn btn-brand" disabled={uploading}>
              {uploading ? L("আপলোড হচ্ছে…", "Uploading…") : L("বাড়ির কাজ প্রকাশ করুন", "Publish Homework")}
            </button>
            <span style={{ fontSize: 13, color: "var(--muted)" }}>
              {L("প্রকাশ করার সাথে সাথে হেডারের “বাড়ির কাজ” বাটনে শিক্ষার্থীরা দেখতে ও ডাউনলোড করতে পারবে।", "Immediately visible to students under the Header Homework page.")}
            </span>
          </div>
        </form>
      )}

      <div className="card">
        <div className="hw-filter-grid" style={{ marginBottom: 10 }}>
          <div>
            <label>{L("সাল", "Year")}</label>
            <select value={filterYear} onChange={e => setFilterYear(e.target.value)}>
              <option value="all">{L("সব সাল", "All Years")}</option>
              {yearOptions.map(yr => (
                <option key={yr} value={yr}>{fmtYear(yr, lang)}</option>
              ))}
            </select>
          </div>
          <div>
            <label>{L("শ্রেণি", "Class")}</label>
            <select value={filterClass} onChange={e => setFilterClass(e.target.value)}>
              <option value="all">{L("সব শ্রেণি", "All Classes")}</option>
              {clsList.map(c => (
                <option key={c} value={c}>{tClass(c, lang)}</option>
              ))}
            </select>
          </div>
          <div>
            <label>{L("শাখা", "Section")}</label>
            <select value={filterSection} onChange={e => setFilterSection(e.target.value)}>
              <option value="all">{L("সব শাখা", "All Sections")}</option>
              {filterSections.map(sec => (
                <option key={sec} value={sec}>{tSection(sec, lang)}</option>
              ))}
            </select>
          </div>
          <div>
            <label>{L("তারিখ", "Date")}</label>
            <input type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)} />
          </div>
          <div>
            <label>{L("বিষয়", "Subject")}</label>
            <select value={filterSubject} onChange={e => setFilterSubject(e.target.value)}>
              <option value="all">{L("সব বিষয়", "All Subjects")}</option>
              {filterSubjectOptions.map(sb => (
                <option key={sb} value={sb}>{tSubject(sb, lang)}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="toolbar" style={{ marginBottom: 10 }}>
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={L("শিরোনাম, বিষয় বা লিখিত অংশ দিয়ে খুঁজুন…", "Search by title, subject, or text…")}
          />
          <span className="sp"></span>
          <span style={{ fontSize: 13.5, color: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>
            {L(`প্রদর্শিত: ${fmtNum(filtered.length, lang)}টি`, `Showing: ${filtered.length}`)}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="empty">
            <b>{homeworkList.length === 0 ? L("এখনো কোনো বাড়ির কাজ আপলোড করা হয়নি", "No homework uploaded yet") : L("খোঁজার সাথে কোনো বাড়ির কাজ মেলেনি", "No matching homework found")}</b>
          </div>
        ) : (
          filtered.map(item => {
            const hasFile = Boolean(item.fileUrl || item.fileDataUrl || item.hasAttachment);
            const secLabel = item.section === "সব শাখা" ? L("সব শাখা", "All Sections") : tSection(item.section, lang);
            const sizeTxt = formatFileSize(item.fileSize, lang);
            return (
              <div className="notice-item" key={item.id}>
                {renderDateBox(item.date)}
                <div className="notice-body">
                  <h3>{item.title || tSubject(item.subject, lang)}</h3>
                  {item.writtenText && <p style={{ whiteSpace: "pre-wrap" }}>{item.writtenText}</p>}
                  <div className="circular-meta">
                    <span>{fmtYear(item.year, lang)}</span>
                    <span>·</span>
                    <span>{tClass(item.cls, lang)}</span>
                    <span>·</span>
                    <span>{secLabel}</span>
                    <span>·</span>
                    <span>{tSubject(item.subject, lang)}</span>
                    <span>·</span>
                    <span>{getFormatSummary(item, lang)}{sizeTxt ? ` (${sizeTxt})` : ""}</span>
                    {item.uploadedBy && <><span>·</span><span>{item.uploadedBy}</span></>}
                  </div>
                </div>
                <div className="circular-actions">
                  <EditHistoryBadge
                    collectionKey="homework"
                    recordId={item.id}
                    label={item.title || item.subject}
                  />
                  <button type="button" className="mini-btn" onClick={() => openPreview(item)}>
                    {L("দেখুন", "View")}
                  </button>
                  <button
                    type="button"
                    className="mini-btn circular-dl-btn"
                    onClick={() => resolveAndDownloadHomeworkFile(item, schoolName, lang)}
                  >
                    {hasFile ? L("ডাউনলোড ↗", "Download ↗") : L("ডাউনলোড (.txt)", "Download (.txt)")}
                  </button>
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

      <HomeworkPreviewModal
        item={previewItem}
        src={previewSrc}
        loading={previewLoading}
        schoolName={schoolName}
        onClose={closePreview}
      />
    </div>
  );
}

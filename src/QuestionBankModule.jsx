import React, { useState, useMemo, useEffect } from "react";
import { EditHistoryBadge } from "./AuditLogModule.jsx";
import {
  useLang,
  fmtNum,
  fmtYear,
  fmtDate,
  tClass,
  tSubject,
  normalizeYearId,
  BUILTIN_YEARS,
  DEFAULT_ACTIVE_YEAR,
} from "./i18n.js";

function sortYearListSafe(list) {
  const set = new Set([...BUILTIN_YEARS, ...(Array.isArray(list) ? list : []).map(normalizeYearId)]);
  return Array.from(set).filter(Boolean).sort((a, b) => Number(a) - Number(b));
}

const QB_EXAMS = [
  { id: "class_test", bn: "শ্রেণি পরীক্ষা", en: "Class Test" },
  { id: "half_yearly", bn: "ষান্মাসিক পরীক্ষা", en: "Half-Yearly Exam" },
  { id: "annual", bn: "বার্ষিক পরীক্ষা", en: "Annual Exam" },
  { id: "test_exam", bn: "নির্বাচনী পরীক্ষা", en: "Test Exam" },
];

const QB_IDB_NAME = "school_question_bank_files_v1";
const QB_IDB_STORE = "files";

function openQbIdb() {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(QB_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(QB_IDB_STORE)) {
        db.createObjectStore(QB_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IDB open failed"));
  });
}

async function saveFileToIdb(id, dataUrl) {
  try {
    const db = await openQbIdb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(QB_IDB_STORE, "readwrite");
      tx.objectStore(QB_IDB_STORE).put(dataUrl, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal fallback
  }
}

async function loadFileFromIdb(id) {
  try {
    const db = await openQbIdb();
    const val = await new Promise((resolve, reject) => {
      const tx = db.transaction(QB_IDB_STORE, "readonly");
      const req = tx.objectStore(QB_IDB_STORE).get(id);
      req.onsuccess = () => resolve(req.result || "");
      req.onerror = () => reject(req.error);
    });
    db.close();
    return val;
  } catch {
    return "";
  }
}

async function removeFileFromIdb(id) {
  try {
    const db = await openQbIdb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(QB_IDB_STORE, "readwrite");
      tx.objectStore(QB_IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

function makeQbId() {
  return `qb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function formatBytes(bytes, lang) {
  const b = Number(bytes || 0);
  if (!b) return "—";
  if (b < 1024) return `${fmtNum(b, lang)} B`;
  if (b < 1024 * 1024) return `${fmtNum((b / 1024).toFixed(1), lang)} KB`;
  return `${fmtNum((b / (1024 * 1024)).toFixed(2), lang)} MB`;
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

function detectQuestionFileKind(file) {
  const name = String(file?.name || "").toLowerCase();
  const mime = String(file?.type || "").toLowerCase();
  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    return { ok: true, kind: "pdf", mimeType: "application/pdf" };
  }
  if (mime === "image/jpeg" || mime === "image/jpg" || name.endsWith(".jpg") || name.endsWith(".jpeg")) {
    return { ok: true, kind: "jpg", mimeType: "image/jpeg" };
  }
  return { ok: false, kind: "", mimeType: mime };
}

export default function QuestionBankModule({
  data,
  setData,
  user,
  authToken,
  isMaster,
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
  const curActiveYr = normalizeYearId(activeYear || data?.activeYear || DEFAULT_ACTIVE_YEAR);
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
  const questions = useMemo(
    () => (Array.isArray(data?.questionBank) ? data.questionBank : []).filter(q => {
      if (!q) return false;
      const cn = String(q.cls || "").trim().replace(/\s+/g, " ");
      const sn = String(q.section || "").trim().replace(/\s+/g, " ");
      if (hiddenClsSet.has(cn)) return false;
      if (sn && sn !== "সব শাখা" && sn !== "সব বিভাগ" && hiddenSecSet.has(`${cn}::${sn}`)) return false;
      return true;
    }),
    [data?.questionBank, hiddenClsSet, hiddenSecSet]
  );

  const yearChoices = useMemo(() => {
    const extra = questions.map(q => q?.year).filter(Boolean);
    return sortYearListSafe([...(availableYears || []), curActiveYr, ...extra]);
  }, [availableYears, curActiveYr, questions]);

  // Step 1 -> Step 2 -> Step 3 selection state
  const [selYear, setSelYear] = useState(curActiveYr);
  const [selExamType, setSelExamType] = useState("half_yearly");
  const [selClass, setSelClass] = useState(() => (classOptions && classOptions[0]) || "");

  // Active sub-tab: upload | review
  const [tab, setTab] = useState("upload");

  // Uploader metadata
  const [uploaderName, setUploaderName] = useState(() => {
    const teachers = Array.isArray(data?.teachers) ? data.teachers : [];
    const uid = String(user?.id || "").trim();
    const matched = teachers.find(
      t =>
        (t.email && t.email.toLowerCase() === uid.toLowerCase()) ||
        (t.teacherCode && t.teacherCode.toLowerCase() === uid.toLowerCase()) ||
        (t.name && t.name.toLowerCase() === uid.toLowerCase())
    );
    return matched ? matched.name : (isMaster ? L("অ্যাডমিন / শিক্ষক", "Admin / Teacher") : uid || L("শিক্ষক", "Teacher"));
  });
  const [uploadNote, setUploadNote] = useState("");
  const [customSubject, setCustomSubject] = useState("");
  const [uploadingSubject, setUploadingSubject] = useState("");

  // Review tab filters
  const [revExamFilter, setRevExamFilter] = useState("সব");
  const [revClassFilter, setRevClassFilter] = useState("সব");
  const [revStatusFilter, setRevStatusFilter] = useState("pending");
  const [revSearch, setRevSearch] = useState("");

  // Preview & Disapprove modals
  const [previewItem, setPreviewItem] = useState(null);
  const [previewSrc, setPreviewSrc] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [disapproveTarget, setDisapproveTarget] = useState(null);
  const [disapproveReason, setDisapproveReason] = useState("");

  useEffect(() => {
    setSelYear(curActiveYr);
  }, [curActiveYr]);

  useEffect(() => {
    if (classOptions && classOptions.length > 0 && !classOptions.includes(selClass)) {
      setSelClass(classOptions[0]);
    }
  }, [classOptions, selClass]);

  // Resolve all subjects configured for selected class
  const classSubjects = useMemo(() => {
    const list = [];
    const seen = new Set();
    const pushSub = nm => {
      const clean = String(nm || "").trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        list.push(clean);
      }
    };
    const clsObj = visibleClasses.find(c => c.name === selClass);
    if (clsObj) {
      normalizeClassSections(clsObj).forEach(sec => {
        normalizeSectionSubjects(clsObj, sec, data?.subjects || []).forEach(sb => pushSub(sb.name));
      });
      if (Array.isArray(clsObj.boardBooks)) {
        clsObj.boardBooks.forEach(bb => pushSub(bb.title));
      }
    }
    (data?.subjects || []).forEach(s => {
      const rawCls = String(s.classes || "");
      if (rawCls === "সব শ্রেণি" || rawCls.split(",").map(x => x.trim()).includes(selClass)) {
        pushSub(s.name);
      }
    });
    if (list.length === 0) {
      (allSchoolSubjectNames || []).forEach(pushSub);
    }
    // Also include any subject already uploaded for this Year+Exam+Class
    questions.forEach(q => {
      if (q.year === selYear && q.examType === selExamType && q.cls === selClass) {
        pushSub(q.subject);
      }
    });
    return list;
  }, [visibleClasses, data?.subjects, selClass, selYear, selExamType, allSchoolSubjectNames, questions]);

  const examLabel = examId => {
    const found = QB_EXAMS.find(ex => ex.id === examId);
    if (!found) return examId || "";
    return lang === "en" ? found.en : found.bn;
  };

  const updateQuestions = updater => {
    setData(prev => {
      const cur = Array.isArray(prev.questionBank) ? prev.questionBank : [];
      const next = typeof updater === "function" ? updater(cur) : updater;
      return { ...prev, questionBank: next };
    });
  };

  // Counts for selected Year
  const yearStats = useMemo(() => {
    const inYear = questions.filter(q => normalizeYearId(q.year) === normalizeYearId(selYear));
    return {
      total: inYear.length,
      pending: inYear.filter(q => (q.status || "pending") === "pending").length,
      approved: inYear.filter(q => q.status === "approved").length,
      disapproved: inYear.filter(q => q.status === "disapproved").length,
    };
  }, [questions, selYear]);

  const slotQuestionsMap = useMemo(() => {
    const map = new Map();
    questions.forEach(q => {
      if (normalizeYearId(q.year) !== normalizeYearId(selYear)) return;
      if (q.examType !== selExamType || q.cls !== selClass) return;
      if (!map.has(q.subject)) map.set(q.subject, []);
      map.get(q.subject).push(q);
    });
    map.forEach(arr => {
      arr.sort((a, b) => String(b.uploadedAt || "").localeCompare(String(a.uploadedAt || "")));
    });
    return map;
  }, [questions, selYear, selExamType, selClass]);

  const handleUploadFile = async (subjectName, file) => {
    if (!canEdit) return;
    const cleanSubject = String(subjectName || "").trim();
    if (!cleanSubject) {
      toast(L("বিষয়ের নাম লিখুন", "Enter a subject name"), true);
      return;
    }
    if (!selClass) {
      toast(L("প্রথমে শ্রেণি নির্বাচন করুন", "Select a class first"), true);
      return;
    }
    if (!file) return;

    const kindInfo = detectQuestionFileKind(file);
    if (!kindInfo.ok) {
      toast(
        L(
          "শুধুমাত্র PDF (.pdf) অথবা JPG (.jpg / .jpeg) ফাইল আপলোড করা যাবে!",
          "Only PDF (.pdf) or JPG (.jpg / .jpeg) files are allowed!"
        ),
        true
      );
      return;
    }
    if (file.size > 45 * 1024 * 1024) {
      toast(L("ফাইলের আকার ৪৫MB-এর বেশি হতে পারবে না", "File size must be under 45MB"), true);
      return;
    }

    setUploadingSubject(cleanSubject);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const id = makeQbId();
      let fileUrl = "";
      let storagePath = "";
      let fileDataUrl = "";

      if (authToken) {
        try {
          const res = await fetch("/api/media/upload", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: "Bearer " + authToken,
            },
            body: JSON.stringify({
              base64Data: dataUrl,
              mimeType: kindInfo.mimeType,
              title: `${selClass} - ${cleanSubject} (${selYear})`,
              category: "question-bank",
              saveToGallery: false,
            }),
          });
          const json = await res.json().catch(() => ({}));
          if (res.ok && json.ok && json.url) {
            fileUrl = json.url;
            storagePath = json.storagePath || "";
          }
        } catch {
          // Storage unavailable -> fall through to IndexedDB / inline fallback
        }
      }

      // Always keep local IndexedDB copy for instant offline preview; attach inline dataUrl if storage wasn't used and size <= 1.8MB
      await saveFileToIdb(id, dataUrl);
      if (!fileUrl && dataUrl.length <= 2_500_000) {
        fileDataUrl = dataUrl;
      }

      if (!fileUrl && !fileDataUrl) {
        toast(
          L(
            "ফাইলটি শুধুমাত্র এই ব্রাউজারে সংরক্ষিত হয়েছে (বড় ফাইল অনলাইন সিঙ্কের জন্য Supabase Storage বাকেট প্রয়োজন)",
            "Saved locally in this browser (Supabase Storage bucket required for multi-device sync of large files)"
          ),
          false
        );
      }

      const nowIso = new Date().toISOString();
      const newRecord = {
        id,
        year: normalizeYearId(selYear),
        examType: selExamType,
        cls: selClass,
        subject: cleanSubject,
        fileName: file.name || `${cleanSubject}.${kindInfo.kind}`,
        fileType: kindInfo.kind, // pdf | jpg
        mimeType: kindInfo.mimeType,
        fileSize: Number(file.size || 0),
        fileUrl,
        storagePath,
        fileDataUrl,
        note: uploadNote.trim(),
        uploadedBy: uploaderName.trim() || user?.id || L("শিক্ষক", "Teacher"),
        uploadedById: user?.id || "",
        uploadedByRole: isMaster ? "master" : "teacher",
        uploadedAt: nowIso,
        status: "pending",
        reviewedBy: "",
        reviewedAt: "",
        reviewNote: "",
      };

      updateQuestions(prev => [newRecord, ...prev]);
      setCustomSubject("");
      setUploadNote("");
      toast(
        L(
          `"${tSubject(cleanSubject, "bn")}" প্রশ্নপত্র আপলোড হয়েছে — অ্যাডমিন অ্যাপ্রুভালের জন্য পেন্ডিং রয়েছে`,
          `"${tSubject(cleanSubject, "en")}" uploaded — pending admin approval`
        )
      );
    } catch {
      toast(L("ফাইল আপলোড করতে সমস্যা হয়েছে", "Failed to upload question file"), true);
    } finally {
      setUploadingSubject("");
    }
  };

  const resolveItemFileSource = async item => {
    if (!item) return "";
    if (item.fileUrl) return item.fileUrl;
    if (item.fileDataUrl) return item.fileDataUrl;
    const localBlob = await loadFileFromIdb(item.id);
    return localBlob || "";
  };

  const openPreview = async item => {
    setPreviewItem(item);
    setPreviewSrc("");
    setPreviewLoading(true);
    const src = await resolveItemFileSource(item);
    if (src && src.startsWith("data:") && item.fileType === "pdf") {
      setPreviewSrc(dataUrlToBlobUrl(src));
    } else {
      setPreviewSrc(src);
    }
    setPreviewLoading(false);
  };

  const closePreview = () => {
    if (previewSrc && previewSrc.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(previewSrc);
      } catch {
        // Ignore
      }
    }
    setPreviewItem(null);
    setPreviewSrc("");
  };

  const downloadItemFile = async item => {
    const src = await resolveItemFileSource(item);
    if (!src) {
      toast(L("ফাইলটি খুঁজে পাওয়া যায়নি", "File source not found"), true);
      return;
    }
    const href = src.startsWith("data:") ? dataUrlToBlobUrl(src) : src;
    const a = document.createElement("a");
    a.href = href;
    a.download = item.fileName || `${item.subject}.${item.fileType || "pdf"}`;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (href.startsWith("blob:")) {
      setTimeout(() => URL.revokeObjectURL(href), 2000);
    }
  };

  const handleApprove = item => {
    if (!isMaster) {
      toast(L("শুধুমাত্র মাস্টার অ্যাডমিন প্রশ্ন অ্যাপ্রুভ করতে পারবেন", "Only Master Admin can approve questions"), true);
      return;
    }
    const nowIso = new Date().toISOString();
    updateQuestions(prev =>
      prev.map(q =>
        q.id === item.id
          ? {
              ...q,
              status: "approved",
              reviewedBy: user?.id || L("অ্যাডমিন", "Admin"),
              reviewedAt: nowIso,
              reviewNote: "",
            }
          : q
      )
    );
    if (previewItem?.id === item.id) {
      setPreviewItem(prev => (prev ? { ...prev, status: "approved", reviewedAt: nowIso, reviewNote: "" } : null));
    }
    toast(L(`"${tSubject(item.subject, "bn")}" প্রশ্নপত্র অ্যাপ্রুভ করা হয়েছে`, `"${tSubject(item.subject, "en")}" question approved`));
  };

  const handleDisapproveConfirm = e => {
    e.preventDefault();
    if (!isMaster || !disapproveTarget) return;
    const nowIso = new Date().toISOString();
    const note = disapproveReason.trim();
    const targetId = disapproveTarget.id;
    updateQuestions(prev =>
      prev.map(q =>
        q.id === targetId
          ? {
              ...q,
              status: "disapproved",
              reviewedBy: user?.id || L("অ্যাডমিন", "Admin"),
              reviewedAt: nowIso,
              reviewNote: note,
            }
          : q
      )
    );
    if (previewItem?.id === targetId) {
      setPreviewItem(prev => (prev ? { ...prev, status: "disapproved", reviewedAt: nowIso, reviewNote: note } : null));
    }
    setDisapproveTarget(null);
    setDisapproveReason("");
    toast(L("প্রশ্নপত্রটি ডিসঅ্যাপ্রুভ করা হয়েছে", "Question paper disapproved"));
  };

  const handleDeleteQuestion = async item => {
    if (!canDelete) return;
    if (!isMaster && item.status === "approved") {
      toast(L("অ্যাপ্রুভড প্রশ্ন শুধুমাত্র অ্যাডমিন ডিলিট করতে পারবেন", "Approved questions can only be deleted by Admin"), true);
      return;
    }
    await removeFileFromIdb(item.id);
    updateQuestions(prev => prev.filter(q => q.id !== item.id));
    if (previewItem?.id === item.id) closePreview();
    toast(L("প্রশ্নপত্রটি ডিলিট করা হয়েছে", "Question paper deleted"));
  };

  const filteredReviewList = useMemo(() => {
    const qLower = revSearch.trim().toLowerCase();
    return questions
      .filter(item => {
        if (normalizeYearId(item.year) !== normalizeYearId(selYear)) return false;
        if (revExamFilter !== "সব" && item.examType !== revExamFilter) return false;
        if (revClassFilter !== "সব" && item.cls !== revClassFilter) return false;
        const st = item.status || "pending";
        if (revStatusFilter !== "সব" && st !== revStatusFilter) return false;
        if (qLower) {
          return (
            String(item.subject || "").toLowerCase().includes(qLower) ||
            String(item.cls || "").toLowerCase().includes(qLower) ||
            String(item.fileName || "").toLowerCase().includes(qLower) ||
            String(item.uploadedBy || "").toLowerCase().includes(qLower)
          );
        }
        return true;
      })
      .slice()
      .sort((a, b) => String(b.uploadedAt || "").localeCompare(String(a.uploadedAt || "")));
  }, [questions, selYear, revExamFilter, revClassFilter, revStatusFilter, revSearch]);

  const statusPill = st => {
    if (st === "approved") return <span className="pill pill-ok">✅ {L("অ্যাপ্রুভড", "Approved")}</span>;
    if (st === "disapproved") return <span className="pill pill-bad">❌ {L("ডিসঅ্যাপ্রুভড", "Disapproved")}</span>;
    return <span className="pill pill-warn">⏳ {L("পেন্ডিং", "Pending")}</span>;
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {/* Header */}
      <div className="no-print">
        <h1 style={{ margin: 0 }}>📂 {L("প্রশ্ন ব্যাংক", "Question Bank")} ({fmtYear(selYear, lang)})</h1>
      </div>

      {/* KPI Strip */}
      <div className="stat-grid">
        <div className="stat">
          <div className="v">{fmtNum(yearStats.total, lang)}</div>
          <span>{L(`মোট প্রশ্ন (${fmtYear(selYear, lang)})`, `Total Questions (${selYear})`)}</span>
        </div>
        <div className="stat" style={{ borderColor: yearStats.pending > 0 ? "#d97706" : undefined }}>
          <div className="v" style={{ color: yearStats.pending > 0 ? "#b45309" : undefined }}>
            {fmtNum(yearStats.pending, lang)}
          </div>
          <span>{L("পেন্ডিং (অপেক্ষমাণ)", "Pending Approval")}</span>
        </div>
        <div className="stat hi">
          <div className="v">{fmtNum(yearStats.approved, lang)}</div>
          <span>{L("অ্যাপ্রুভড প্রশ্ন", "Approved Questions")}</span>
        </div>
        <div className="stat">
          <div className="v" style={{ color: yearStats.disapproved > 0 ? "var(--danger)" : undefined }}>
            {fmtNum(yearStats.disapproved, lang)}
          </div>
          <span>{L("ডিসঅ্যাপ্রুভড প্রশ্ন", "Disapproved Questions")}</span>
        </div>
      </div>

      {/* Mode Switch Tabs */}
      <div className="card" style={{ padding: "12px 14px" }}>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`btn btn-sm ${tab === "upload" ? "btn-brand" : "btn-ghost"}`}
            onClick={() => setTab("upload")}
          >
            📤 {L("১. প্রশ্নপত্র আপলোড", "1. Upload Questions")}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === "review" ? "btn-brand" : "btn-ghost"}`}
            onClick={() => setTab("review")}
          >
            ⏳ {L("২. পেন্ডিং ও অনুমোদন", "2. Pending & Review")} ({fmtNum(yearStats.pending, lang)})
          </button>
        </div>
      </div>

      {/* ================================================================
          TAB 1: CASCADING UPLOAD FLOW (YEAR -> EXAM -> CLASS -> SUBJECTS)
      ================================================================ */}
      {tab === "upload" && (
        <div style={{ display: "grid", gap: 14 }}>
          {/* 3-Step Cascading Filter Card */}
          <div className="card">
            <h3 style={{ marginTop: 0, marginBottom: 10 }}>
              🎯 {L("সাল, পরীক্ষা ও শ্রেণি", "Year, Exam & Class")}
            </h3>
            <div className="form-grid">
              <div>
                <label>{L("সাল *", "Year *")}</label>
                <select value={selYear} onChange={e => setSelYear(normalizeYearId(e.target.value))}>
                  {yearChoices.map(y => (
                    <option key={y} value={y}>{fmtYear(y, lang)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>{L("পরীক্ষার নাম *", "Exam Name *")}</label>
                <select value={selExamType} onChange={e => setSelExamType(e.target.value)}>
                  {QB_EXAMS.map(ex => (
                    <option key={ex.id} value={ex.id}>{lang === "en" ? ex.en : ex.bn}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>{L("৩. শ্রেণি নির্বাচন করুন *", "3. Select Class *")}</label>
                <select value={selClass} onChange={e => setSelClass(e.target.value)}>
                  {(classOptions || []).map(c => (
                    <option key={c} value={c}>{tClass(c, lang)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>{L("শিক্ষক / আপলোডকারীর নাম", "Teacher / Uploader Name")}</label>
                <input
                  list="qb-teachers-datalist"
                  value={uploaderName}
                  onChange={e => setUploaderName(e.target.value)}
                  placeholder={L("শিক্ষকের নাম লিখুন বা বাছাই করুন", "Select or enter teacher name")}
                />
                <datalist id="qb-teachers-datalist">
                  {(data?.teachers || []).map(t => (
                    <option key={t.id} value={t.name} />
                  ))}
                </datalist>
              </div>
              <div className="full">
                <label>{L("প্রশ্নের সেট / সংক্ষিপ্ত মন্তব্য (ঐচ্ছিক)", "Question Set / Optional Note")}</label>
                <input
                  value={uploadNote}
                  onChange={e => setUploadNote(e.target.value)}
                  placeholder={L("যেমন: সেট-ক, পূর্ণমান ১০০, সময় ৩ ঘণ্টা", "e.g. Set-A, Full Marks 100, Duration 3h")}
                />
              </div>
            </div>
          </div>

          {/* Subject-wise Question Paper Upload Board */}
          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0 }}>
                  📚 {fmtYear(selYear, lang)} · {examLabel(selExamType)} · {tClass(selClass, lang)} — {L("সকল বিষয়ের প্রশ্নপত্র", "All Subjects Question Papers")}
                </h3>
                <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 3 }}>
                  {L(
                    "প্রতিটি বিষয়ের পাশে থাকা বাটনে ক্লিক করে PDF বা JPG ফাইল আপলোড করুন। আপলোডের সাথে সাথে প্রশ্নটি পেন্ডিং তালিকায় যুক্ত হবে।",
                    "Upload a PDF or JPG file for each subject below. Uploaded files go to Pending status for Admin approval."
                  )}
                </div>
              </div>
              {yearStats.pending > 0 && (
                <button type="button" className="btn btn-accent btn-sm" onClick={() => setTab("review")}>
                  ⏳ {L("পেন্ডিং প্রশ্ন দেখুন", "Review Pending")} ({fmtNum(yearStats.pending, lang)}) →
                </button>
              )}
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 52 }}>{L("ক্র.নং", "SL")}</th>
                    <th style={{ minWidth: 165 }}>{L("বিষয়ের নাম", "Subject Name")}</th>
                    <th style={{ minWidth: 210 }}>{L("আপলোডকৃত ফাইল (PDF / JPG)", "Uploaded File (PDF / JPG)")}</th>
                    <th style={{ minWidth: 130 }}>{L("অবস্থা", "Status")}</th>
                    <th style={{ minWidth: 230 }}>{L("আপলোড ও অ্যাকশন", "Upload & Actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {classSubjects.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: "center", padding: 20, color: "var(--muted)" }}>
                        {L("এই শ্রেণিতে কোনো বিষয় যোগ করা নেই। নিচে কাস্টম বিষয়ের নাম লিখে প্রশ্ন আপলোড করুন।", "No subjects configured for this class yet. Use the custom subject uploader below.")}
                      </td>
                    </tr>
                  ) : (
                    classSubjects.map((subName, idx) => {
                      const items = slotQuestionsMap.get(subName) || [];
                      const isBusy = uploadingSubject === subName;
                      return (
                        <tr key={subName}>
                          <td style={{ textAlign: "center" }}>{fmtNum(idx + 1, lang)}</td>
                          <td>
                            <b>{tSubject(subName, lang)}</b>
                          </td>
                          <td>
                            {items.length === 0 ? (
                              <span style={{ color: "var(--muted)", fontSize: 13 }}>
                                {L("এখনো আপলোড হয়নি", "Not uploaded yet")}
                              </span>
                            ) : (
                              <div style={{ display: "grid", gap: 6 }}>
                                {items.map(it => (
                                  <div
                                    key={it.id}
                                    style={{
                                      padding: "6px 8px",
                                      borderRadius: 7,
                                      border: "1px solid var(--line)",
                                      background: "var(--surface2)",
                                      fontSize: 12.5,
                                    }}
                                  >
                                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                      <span className="pill" style={{ background: it.fileType === "pdf" ? "#fee2e2" : "#e0f2fe", color: it.fileType === "pdf" ? "#991b1b" : "#075985" }}>
                                        {it.fileType === "pdf" ? "📄 PDF" : "🖼 JPG"}
                                      </span>
                                      <b style={{ wordBreak: "break-word" }}>{it.fileName}</b>
                                      <span style={{ color: "var(--muted)" }}>({formatBytes(it.fileSize, lang)})</span>
                                    </div>
                                    <div style={{ color: "var(--muted)", fontSize: 11.5, marginTop: 3 }}>
                                      {L("শিক্ষক:", "By:")} {it.uploadedBy || "—"} · {fmtDate((it.uploadedAt || "").slice(0, 10), lang)}
                                      {it.note ? ` · ${it.note}` : ""}
                                    </div>
                                    {it.reviewNote && (
                                      <div style={{ color: "var(--danger)", fontSize: 11.5, marginTop: 2 }}>
                                        {L("অ্যাডমিন মন্তব্য:", "Admin Note:")} {it.reviewNote}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                          <td>
                            {items.length === 0 ? (
                              <span className="pill">{L("ফাঁকা", "Empty")}</span>
                            ) : (
                              <div style={{ display: "grid", gap: 6 }}>
                                {items.map(it => (
                                  <div key={it.id}>{statusPill(it.status || "pending")}</div>
                                ))}
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ display: "grid", gap: 6 }}>
                              {canEdit && (
                                <label
                                  className="btn btn-brand btn-sm"
                                  style={{
                                    margin: 0,
                                    cursor: isBusy ? "wait" : "pointer",
                                    opacity: isBusy ? 0.7 : 1,
                                    justifyContent: "center",
                                  }}
                                >
                                  {isBusy
                                    ? L("আপলোড হচ্ছে…", "Uploading…")
                                    : items.length > 0
                                    ? `📤 ${L("নতুন / পুনরায় আপলোড (PDF/JPG)", "Upload / Replace (PDF/JPG)")}`
                                    : `📤 ${L("PDF / JPG আপলোড করুন", "Upload PDF / JPG")}`}
                                  <input
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,application/pdf,image/jpeg"
                                    disabled={isBusy}
                                    style={{ display: "none" }}
                                    onChange={e => {
                                      const f = e.target.files && e.target.files[0];
                                      e.target.value = "";
                                      if (f) handleUploadFile(subName, f);
                                    }}
                                  />
                                </label>
                              )}
                              {items.map(it => (
                                <div key={it.id} style={{ display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" }}>
                                  <EditHistoryBadge
                                    collectionKey="questionBank"
                                    recordId={it.id}
                                    label={it.title || it.subject}
                                  />
                                  <button type="button" className="mini-btn" onClick={() => openPreview(it)}>
                                    👁 {L("দেখুন", "View")}
                                  </button>
                                  <button type="button" className="mini-btn" onClick={() => downloadItemFile(it)}>
                                    ⬇ {L("ডাউনলোড", "Download")}
                                  </button>
                                  {isMaster && (it.status || "pending") !== "approved" && (
                                    <button type="button" className="mini-btn" style={{ background: "#dcfce7", color: "#166534", borderColor: "#86efac" }} onClick={() => handleApprove(it)}>
                                      ✓ {L("অ্যাপ্রুভ", "Approve")}
                                    </button>
                                  )}
                                  {isMaster && (it.status || "pending") !== "disapproved" && (
                                    <button type="button" className="mini-btn" style={{ background: "#fef3c7", color: "#92400e", borderColor: "#fde68a" }} onClick={() => { setDisapproveTarget(it); setDisapproveReason(it.reviewNote || ""); }}>
                                      ✕ {L("ডিসঅ্যাপ্রুভ", "Disapprove")}
                                    </button>
                                  )}
                                  {canDelete && (isMaster || it.status !== "approved") && (
                                    <button type="button" className="mini-btn red" onClick={() => handleDeleteQuestion(it)}>
                                      {L("ডিলিট", "Delete")}
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Extra / Custom Subject Question Upload */}
            {canEdit && (
              <div style={{ marginTop: 14, padding: 12, borderRadius: 10, background: "var(--surface2)", border: "1px dashed var(--line)" }}>
                <b style={{ display: "block", marginBottom: 8 }}>
                  ➕ {L("অন্যান্য / কাস্টম বিষয়ের প্রশ্ন আপলোড করুন", "Upload Question for Another / Custom Subject")}
                </b>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    style={{ flex: "1 1 220px", maxWidth: 320 }}
                    value={customSubject}
                    onChange={e => setCustomSubject(e.target.value)}
                    placeholder={L("বিষয়ের নাম লিখুন (যেমন: তথ্য ও যোগাযোগ প্রযুক্তি)", "Enter subject name (e.g. ICT)")}
                  />
                  <label className="btn btn-accent btn-sm" style={{ margin: 0, cursor: "pointer" }}>
                    📤 {L("PDF / JPG বেছে নিয়ে আপলোড করুন", "Choose PDF / JPG & Upload")}
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,application/pdf,image/jpeg"
                      style={{ display: "none" }}
                      onChange={e => {
                        const f = e.target.files && e.target.files[0];
                        e.target.value = "";
                        if (f) handleUploadFile(customSubject, f);
                      }}
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================
          TAB 2: PENDING & ADMIN APPROVAL QUEUE
      ================================================================ */}
      {tab === "review" && (
        <div style={{ display: "grid", gap: 14 }}>
          <div className="card">
            <div className="toolbar">
              <select style={{ maxWidth: 130 }} value={selYear} onChange={e => setSelYear(normalizeYearId(e.target.value))}>
                {yearChoices.map(y => (
                  <option key={y} value={y}>{fmtYear(y, lang)}</option>
                ))}
              </select>
              <select style={{ maxWidth: 175 }} value={revExamFilter} onChange={e => setRevExamFilter(e.target.value)}>
                <option value="সব">{L("সকল পরীক্ষা", "All Exams")}</option>
                {QB_EXAMS.map(ex => (
                  <option key={ex.id} value={ex.id}>{lang === "en" ? ex.en : ex.bn}</option>
                ))}
              </select>
              <select style={{ maxWidth: 160 }} value={revClassFilter} onChange={e => setRevClassFilter(e.target.value)}>
                <option value="সব">{L("সকল শ্রেণি", "All Classes")}</option>
                {(classOptions || []).map(c => (
                  <option key={c} value={c}>{tClass(c, lang)}</option>
                ))}
              </select>
              <select style={{ maxWidth: 175 }} value={revStatusFilter} onChange={e => setRevStatusFilter(e.target.value)}>
                <option value="pending">{L("পেন্ডিং (অপেক্ষমাণ)", "Pending Only")}</option>
                <option value="সব">{L("সকল অবস্থা", "All Statuses")}</option>
                <option value="approved">{L("অ্যাপ্রুভড", "Approved")}</option>
                <option value="disapproved">{L("ডিসঅ্যাপ্রুভড", "Disapproved")}</option>
              </select>
              <input
                style={{ maxWidth: 220 }}
                value={revSearch}
                onChange={e => setRevSearch(e.target.value)}
                placeholder={L("বিষয় / শিক্ষক / ফাইল খুঁজুন…", "Search subject / teacher / file…")}
              />
            </div>

            {filteredReviewList.length === 0 ? (
              <div className="empty" style={{ padding: "28px 16px" }}>
                <b>{L("এই ফিল্টারে কোনো প্রশ্নপত্র পাওয়া যায়নি", "No Question Papers Found")}</b>
                {L("শিক্ষকগণ প্রশ্ন আপলোড করলে এখানে পেন্ডিং তালিকায় দেখা যাবে।", "Uploaded question papers will appear here for review.")}
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: 46 }}>{L("ক্র.নং", "SL")}</th>
                      <th>{L("সাল ও পরীক্ষা", "Year & Exam")}</th>
                      <th>{L("শ্রেণি ও বিষয়", "Class & Subject")}</th>
                      <th>{L("ফাইল (PDF / JPG)", "File (PDF / JPG)")}</th>
                      <th>{L("আপলোডকারী ও তারিখ", "Uploader & Date")}</th>
                      <th>{L("অবস্থা", "Status")}</th>
                      <th style={{ minWidth: 260 }}>{L("অ্যাডমিন অ্যাকশন", "Admin Actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReviewList.map((item, idx) => {
                      const st = item.status || "pending";
                      return (
                        <tr key={item.id}>
                          <td style={{ textAlign: "center" }}>{fmtNum(idx + 1, lang)}</td>
                          <td>
                            <b>{fmtYear(item.year, lang)}</b>
                            <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{examLabel(item.examType)}</div>
                          </td>
                          <td>
                            <b>{tSubject(item.subject, lang)}</b>
                            <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{tClass(item.cls, lang)}</div>
                          </td>
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              <span className="pill" style={{ background: item.fileType === "pdf" ? "#fee2e2" : "#e0f2fe", color: item.fileType === "pdf" ? "#991b1b" : "#075985" }}>
                                {item.fileType === "pdf" ? "📄 PDF" : "🖼 JPG"}
                              </span>
                              <span style={{ fontWeight: 600, fontSize: 13, wordBreak: "break-word" }}>{item.fileName}</span>
                            </div>
                            <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 2 }}>
                              {formatBytes(item.fileSize, lang)}
                              {item.note ? ` · ${item.note}` : ""}
                            </div>
                          </td>
                          <td>
                            <b>{item.uploadedBy || "—"}</b>
                            <div style={{ fontSize: 12, color: "var(--muted)" }}>{fmtDate((item.uploadedAt || "").slice(0, 10), lang)}</div>
                          </td>
                          <td>
                            {statusPill(st)}
                            {item.reviewNote && (
                              <div style={{ fontSize: 11.5, color: "var(--danger)", marginTop: 4 }}>
                                {item.reviewNote}
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                              <EditHistoryBadge
                                collectionKey="questionBank"
                                recordId={item.id}
                                label={item.title || item.subject}
                              />
                              <button type="button" className="mini-btn" onClick={() => openPreview(item)}>
                                👁 {L("দেখুন", "Preview")}
                              </button>
                              <button type="button" className="mini-btn" onClick={() => downloadItemFile(item)}>
                                ⬇ {L("ডাউনলোড", "Download")}
                              </button>
                              {isMaster && st !== "approved" && (
                                <button
                                  type="button"
                                  className="mini-btn"
                                  style={{ background: "#dcfce7", color: "#166534", borderColor: "#86efac", fontWeight: 700 }}
                                  onClick={() => handleApprove(item)}
                                >
                                  ✅ {L("অ্যাপ্রুভ", "Approve")}
                                </button>
                              )}
                              {isMaster && st !== "disapproved" && (
                                <button
                                  type="button"
                                  className="mini-btn"
                                  style={{ background: "#fef3c7", color: "#92400e", borderColor: "#fde68a", fontWeight: 700 }}
                                  onClick={() => {
                                    setDisapproveTarget(item);
                                    setDisapproveReason(item.reviewNote || "");
                                  }}
                                >
                                  ❌ {L("ডিসঅ্যাপ্রুভ", "Disapprove")}
                                </button>
                              )}
                              {canDelete && (isMaster || st !== "approved") && (
                                <button
                                  type="button"
                                  className="mini-btn red"
                                  onClick={() => handleDeleteQuestion(item)}
                                >
                                  🗑 {L("ডিলিট", "Delete")}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Question Preview Modal */}
      {previewItem && (
        <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) closePreview(); }}>
          <div className="modal wide" style={{ maxWidth: 900, width: "95vw" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 10 }}>
              <div>
                <h2 style={{ margin: 0 }}>
                  {previewItem.fileType === "pdf" ? "📄" : "🖼"} {tSubject(previewItem.subject, lang)} — {tClass(previewItem.cls, lang)}
                </h2>
                <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 3 }}>
                  {fmtYear(previewItem.year, lang)} · {examLabel(previewItem.examType)} · {L("আপলোড:", "Uploaded by:")} {previewItem.uploadedBy} ({fmtDate((previewItem.uploadedAt || "").slice(0, 10), lang)})
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                {statusPill(previewItem.status || "pending")}
                <button type="button" className="btn btn-ghost btn-sm" onClick={closePreview}>✕</button>
              </div>
            </div>

            {previewItem.note && (
              <div className="note-box" style={{ marginBottom: 10 }}>
                <b>{L("মন্তব্য:", "Note:")}</b> {previewItem.note}
              </div>
            )}

            <div style={{ border: "1px solid var(--line)", borderRadius: 10, background: "#f8fafc", minHeight: 360, maxHeight: "62vh", overflow: "auto", display: "flex", alignItems: "center", justifyContent: "center", padding: 8 }}>
              {previewLoading ? (
                <div style={{ padding: 30, color: "var(--muted)" }}>{L("প্রশ্নপত্র লোড হচ্ছে…", "Loading question paper…")}</div>
              ) : !previewSrc ? (
                <div style={{ padding: 30, textAlign: "center", color: "var(--muted)" }}>
                  {L("ফাইল প্রিভিউ পাওয়া যায়নি। ডাউনলোড বাটনে ক্লিক করে দেখুন।", "Preview unavailable. Please try downloading the file.")}
                </div>
              ) : previewItem.fileType === "pdf" ? (
                <iframe
                  title={previewItem.fileName || "Question PDF"}
                  src={previewSrc}
                  style={{ width: "100%", height: "58vh", border: "none", borderRadius: 6, background: "#fff" }}
                />
              ) : (
                <img
                  src={previewSrc}
                  alt={previewItem.fileName || "Question Image"}
                  style={{ maxWidth: "100%", maxHeight: "58vh", objectFit: "contain", borderRadius: 6 }}
                />
              )}
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14, justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadItemFile(previewItem)}>
                  ⬇ {L("ফাইল ডাউনলোড", "Download File")}
                </button>
                {isMaster && (previewItem.status || "pending") !== "approved" && (
                  <button type="button" className="btn btn-brand btn-sm" onClick={() => handleApprove(previewItem)}>
                    ✅ {L("অ্যাপ্রুভ করুন", "Approve Question")}
                  </button>
                )}
                {isMaster && (previewItem.status || "pending") !== "disapproved" && (
                  <button
                    type="button"
                    className="btn btn-accent btn-sm"
                    onClick={() => {
                      setDisapproveTarget(previewItem);
                      setDisapproveReason(previewItem.reviewNote || "");
                    }}
                  >
                    ❌ {L("ডিসঅ্যাপ্রুভ করুন", "Disapprove")}
                  </button>
                )}
                {canDelete && (isMaster || previewItem.status !== "approved") && (
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteQuestion(previewItem)}>
                    🗑 {L("ডিলিট করুন", "Delete")}
                  </button>
                )}
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={closePreview}>
                {L("বন্ধ করুন", "Close")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Disapprove Reason Modal */}
      {disapproveTarget && (
        <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setDisapproveTarget(null); }}>
          <form className="modal" onSubmit={handleDisapproveConfirm}>
            <h2>❌ {L("প্রশ্নপত্র ডিসঅ্যাপ্রুভ করুন", "Disapprove Question Paper")}</h2>
            <p className="sub">
              {tSubject(disapproveTarget.subject, lang)} · {tClass(disapproveTarget.cls, lang)} ({fmtYear(disapproveTarget.year, lang)})
            </p>
            <div>
              <label>{L("ডিসঅ্যাপ্রুভের কারণ / সংশোধনী নোট (ঐচ্ছিক)", "Reason / Revision Note (Optional)")}</label>
              <textarea
                rows={3}
                value={disapproveReason}
                onChange={e => setDisapproveReason(e.target.value)}
                placeholder={L("যেমন: ছবিটি অস্পষ্ট, পুনরায় পরিষ্কার PDF আপলোড করুন", "e.g. Image is blurry, please upload a clear PDF")}
              />
            </div>
            <div style={{ display: "flex", gap: 9, marginTop: 14 }}>
              <button type="submit" className="btn btn-danger" style={{ flex: 1 }}>
                {L("ডিসঅ্যাপ্রুভ নিশ্চিত করুন", "Confirm Disapprove")}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setDisapproveTarget(null)}>
                {L("বাতিল", "Cancel")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

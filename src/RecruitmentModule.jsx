import React, { useState, useMemo } from "react";
import { useLang, fmtNum, fmtDate } from "./i18n.js";
import { useElasticIndicator } from "./motion";
import { EditHistoryBadge } from "./AuditLogModule.jsx";

export const RECRUITMENT_DESIGNATION_OPTIONS = [
  { v: "সহকারী শিক্ষক", bn: "সহকারী শিক্ষক (Teachers)", en: "Assistant Teacher (Teachers)" },
  { v: "সিনিয়র শিক্ষক", bn: "সিনিয়র শিক্ষক (Teachers)", en: "Senior Teacher (Teachers)" },
  { v: "শিক্ষক", bn: "শিক্ষক (Teachers)", en: "Teacher (Teachers)" },
  { v: "জুনিয়র শিক্ষক", bn: "জুনিয়র শিক্ষক (Teachers)", en: "Junior Teacher (Teachers)" },
  { v: "ধর্মীয় শিক্ষক", bn: "ধর্মীয় শিক্ষক (Teachers)", en: "Religious Teacher (Teachers)" },
  { v: "প্রভাষক", bn: "প্রভাষক (Teachers)", en: "Lecturer (Teachers)" },
  { v: "প্রধান শিক্ষক", bn: "প্রধান শিক্ষক (Teachers)", en: "Head Teacher (Teachers)" },
  { v: "সহকারী প্রধান শিক্ষক", bn: "সহকারী প্রধান শিক্ষক (Teachers)", en: "Assistant Head Teacher (Teachers)" },
  { v: "অফিস সহকারী", bn: "অফিস সহকারী (Office Staff)", en: "Office Assistant (Office Staff)" },
  { v: "কম্পিউটার অপারেটর", bn: "কম্পিউটার অপারেটর (Office Staff)", en: "Computer Operator (Office Staff)" },
  { v: "হিসাবরক্ষক", bn: "হিসাবরক্ষক (Office Staff)", en: "Accountant (Office Staff)" },
  { v: "লাইব্রেরিয়ান", bn: "লাইব্রেরিয়ান (Office Staff)", en: "Librarian (Office Staff)" },
  { v: "ল্যাব অ্যাসিস্ট্যান্ট", bn: "ল্যাব অ্যাসিস্ট্যান্ট (Office Staff)", en: "Lab Assistant (Office Staff)" },
  { v: "দপ্তরি", bn: "দপ্তরি (Office Staff)", en: "Office Peon (Office Staff)" },
  { v: "আয়া", bn: "আয়া (Office Staff)", en: "Attendant / Aya (Office Staff)" },
  { v: "নিরাপত্তা প্রহরী", bn: "নিরাপত্তা প্রহরী (Office Staff)", en: "Security Guard (Office Staff)" },
];

export const EDUCATION_LEVEL_OPTIONS = [
  "এস.এস.সি / দাখিল (SSC)",
  "এইচ.এস.সি / আলিম (HSC)",
  "অনার্স / ফাজিল / স্নাতক (Honours)",
  "মাস্টার্স / কামিল / স্নাতকোত্তর (Masters)",
  "অন্যান্য (Other)",
];

const BOARD_SUGGESTIONS = [
  "ঢাকা",
  "রাজশাহী",
  "কুমিল্লা",
  "যশোর",
  "চট্টগ্রাম",
  "বরিশাল",
  "সিলেট",
  "দিনাজপুর",
  "ময়মনসিংহ",
  "মাদরাসা শিক্ষা বোর্ড",
  "কারিগরি শিক্ষা বোর্ড",
  "জাতীয় বিশ্ববিদ্যালয়",
  "ঢাকা বিশ্ববিদ্যালয়",
];

export function isTeacherDesignation(designation) {
  const s = String(designation || "").trim().toLowerCase();
  if (!s) return false;
  const teacherKeywords = [
    "শিক্ষক",
    "শিক্ষিকা",
    "প্রভাষক",
    "অধ্যাপক",
    "অধ্যক্ষ",
    "উপাধ্যক্ষ",
    "প্রশিক্ষক",
    "teacher",
    "lecturer",
    "professor",
    "instructor",
    "headmaster",
    "headmistress",
    "principal",
    "faculty",
    "tutor",
  ];
  return teacherKeywords.some((kw) => s.includes(kw));
}

function makeRecUid(prefix = "item") {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function safeAssetUrl(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^data:(?:image\/(?:jpeg|jpg|png|webp|gif|x-icon|vnd\.microsoft\.icon)|application\/pdf);base64,[A-Za-z0-9+/=\r\n]+$/i.test(s)) {
    return s;
  }
  if (/^\/(?:assets|api\/media)\/[A-Za-z0-9._\-\/]+$/.test(s) && !s.includes("..")) {
    return s;
  }
  if (/^https?:\/\//i.test(s)) {
    try {
      const parsed = new URL(s);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
    } catch {
      return "";
    }
  }
  return "";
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

function readAndCompressImage(file, maxSide = 720, quality = 0.84) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      if (file.size <= 350 * 1024 || typeof Image === "undefined") {
        resolve(dataUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const cv = document.createElement("canvas");
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const isPng = file.type === "image/png";
        const out = isPng ? cv.toDataURL("image/png") : cv.toDataURL("image/jpeg", quality);
        resolve(out);
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error("Read failed"));
    reader.readAsDataURL(file);
  });
}

function readPdfOrImageFile(file) {
  return new Promise((resolve, reject) => {
    const mime = String(file?.type || "").toLowerCase();
    const name = String(file?.name || "").toLowerCase();
    const isPdf = mime === "application/pdf" || name.endsWith(".pdf");
    const isImage =
      mime === "image/jpeg" ||
      mime === "image/jpg" ||
      mime === "image/png" ||
      mime === "image/webp" ||
      /\.(jpe?g|png|webp)$/i.test(name);

    if (!isPdf && !isImage) {
      reject(new Error("INVALID_TYPE"));
      return;
    }
    if (isPdf) {
      if (file.size > 7 * 1024 * 1024) {
        reject(new Error("TOO_LARGE_PDF"));
        return;
      }
      const r = new FileReader();
      r.onload = () =>
        resolve({
          dataUrl: String(r.result || ""),
          name: file.name || "certificate.pdf",
          mimeType: "application/pdf",
        });
      r.onerror = () => reject(new Error("READ_FAILED"));
      r.readAsDataURL(file);
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      reject(new Error("TOO_LARGE_IMG"));
      return;
    }
    readAndCompressImage(file, 1080, 0.82)
      .then((dataUrl) =>
        resolve({
          dataUrl,
          name: file.name || "certificate.jpg",
          mimeType: dataUrl.startsWith("data:image/png") ? "image/png" : "image/jpeg",
        })
      )
      .catch(() => reject(new Error("READ_FAILED")));
  });
}

function suggestNextEducationLevel(existingList) {
  const used = new Set((existingList || []).map((e) => String(e.level || "")));
  for (const opt of EDUCATION_LEVEL_OPTIONS) {
    if (!used.has(opt)) return opt;
  }
  return EDUCATION_LEVEL_OPTIONS[EDUCATION_LEVEL_OPTIONS.length - 1];
}

function emptyEduDraft(existingList) {
  return {
    level: suggestNextEducationLevel(existingList),
    customLevel: "",
    department: "",
    institution: "",
    board: "",
    result: "",
    year: "",
    certificateDataUrl: "",
    certificateName: "",
    certificateMimeType: "",
  };
}

function emptyExpDraft() {
  return {
    organization: "",
    designation: "",
    duration: "",
    details: "",
  };
}

/* ================================================================
   সনদ / সংযুক্ত ফাইল প্রিভিউ মোডাল
================================================================ */
export function CertificateViewerModal({ cert, onClose }) {
  const { L } = useLang();
  const safeUrl = useMemo(() => {
    const raw = safeAssetUrl(cert?.url || cert?.certificateUrl || cert?.certificateDataUrl || "");
    if (!raw) return "";
    return raw.startsWith("data:application/pdf") ? dataUrlToBlobUrl(raw) : raw;
  }, [cert]);

  if (!cert) return null;
  const isPdf =
    String(cert.mimeType || "").includes("pdf") ||
    String(cert.url || "").startsWith("data:application/pdf") ||
    String(cert.url || "").toLowerCase().includes(".pdf");

  return (
    <div className="modal-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal xl" style={{ maxWidth: 820 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
          <div>
            <h2 style={{ margin: 0 }}>{cert.title || L("শিক্ষাগত সনদ", "Educational Certificate")}</h2>
            {cert.name && <p className="sub" style={{ margin: "2px 0 0" }}>{cert.name}</p>}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {safeUrl && (
              <a
                href={safeUrl}
                download={cert.name || "certificate"}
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
        {!safeUrl ? (
          <div className="empty">{L("সনদটি প্রদর্শনের জন্য পাওয়া যায়নি।", "Certificate unavailable.")}</div>
        ) : isPdf ? (
          <div style={{ border: "1px solid var(--line)", borderRadius: 10, overflow: "hidden", height: "70vh", minHeight: 400, background: "#fff" }}>
            <iframe src={safeUrl} title={cert.title || "Certificate"} style={{ width: "100%", height: "100%", border: "none" }} />
          </div>
        ) : (
          <div style={{ border: "1px solid var(--line)", borderRadius: 10, padding: 10, background: "var(--surface2)", maxHeight: "75vh", overflow: "auto", textAlign: "center" }}>
            <img src={safeUrl} alt={cert.title || "Certificate"} style={{ maxWidth: "100%", borderRadius: 8 }} />
          </div>
        )}
      </div>
    </div>
  );
}

/* ================================================================
   ১) একীভূত আবেদন ফর্ম (Circular Recruitment, New Teacher & New Staff)
================================================================ */
export function RecruitmentPublicModal({
  schoolName,
  onClose,
  toast,
  onSubmitted,
  onSaveRecord,
  mode = "recruitment", // "recruitment" | "teacher" | "staff"
  defaultDesignation = "",
}) {
  const { lang, L } = useLang();

  const [designation, setDesignation] = useState(defaultDesignation || "");
  const [nameBn, setNameBn] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [motherName, setMotherName] = useState("");
  const [phone, setPhone] = useState("");
  const [presentAddress, setPresentAddress] = useState("");
  const [permanentAddress, setPermanentAddress] = useState("");
  const [sameAddress, setSameAddress] = useState(false);

  const [educations, setEducations] = useState([]);
  const [eduDraft, setEduDraft] = useState(() => emptyEduDraft([]));
  const [eduFormVisible, setEduFormVisible] = useState(true);

  const [experiences, setExperiences] = useState([]);
  const [expDraft, setExpDraft] = useState(() => emptyExpDraft());
  const [expFormVisible, setExpFormVisible] = useState(true);

  const [stage, setStage] = useState("details"); // "details" | "uploads" | "done"
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [signatureDataUrl, setSignatureDataUrl] = useState("");
  const [formErr, setFormErr] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedApp, setSubmittedApp] = useState(null);

  const resolvedDesignation = designation.trim();
  const isDirectSave = mode === "teacher" || mode === "staff";

  const handleToggleSameAddress = (checked) => {
    setSameAddress(checked);
    if (checked) {
      setPermanentAddress(presentAddress);
    }
  };

  const handlePresentAddrChange = (val) => {
    setPresentAddress(val);
    if (sameAddress) {
      setPermanentAddress(val);
    }
  };

  const resolveDraftLevel = (d) =>
    d.level === "অন্যান্য (Other)" && d.customLevel.trim() ? d.customLevel.trim() : d.level;

  const hasTypedEdu = (d) =>
    Boolean(d.department.trim() || d.institution.trim() || d.board.trim() || d.result.trim() || d.year.trim() || d.certificateDataUrl);

  const hasTypedExp = (d) =>
    Boolean(d.organization.trim() || d.designation.trim() || d.duration.trim() || d.details.trim());

  const handleEduCertPick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const res = await readPdfOrImageFile(f);
      setEduDraft((prev) => ({
        ...prev,
        certificateDataUrl: res.dataUrl,
        certificateName: res.name,
        certificateMimeType: res.mimeType,
      }));
      setFormErr("");
    } catch (err) {
      const code = String(err?.message || "");
      if (code === "INVALID_TYPE") {
        setFormErr(L("সনদের জন্য শুধুমাত্র JPG, PNG, WebP অথবা PDF ফাইল দিন।", "Only JPG, PNG, WebP, or PDF files are allowed for certificates."));
      } else if (code === "TOO_LARGE_PDF") {
        setFormErr(L("পিডিএফ সনদ ৭MB-এর কম হতে হবে।", "PDF certificate must be under 7MB."));
      } else {
        setFormErr(L("সনদ ফাইলটি পড়া যায়নি।", "Could not read certificate file."));
      }
    }
  };

  const handleAddEducation = () => {
    setFormErr("");
    const levelLabel = resolveDraftLevel(eduDraft);
    if (!levelLabel) {
      setFormErr(L("শিক্ষাগত যোগ্যতার স্তর নির্বাচন করুন বা লিখুন।", "Select or enter education level."));
      return;
    }
    if (!eduDraft.institution.trim() || !eduDraft.result.trim() || !eduDraft.year.trim()) {
      setFormErr(L("শিক্ষা প্রতিষ্ঠানের নাম, ফলাফল (ক্লাস বা পয়েন্ট) এবং পাসের সাল পূরণ করুন।", "Fill in Institution Name, Result, and Passing Year before clicking Add."));
      return;
    }
    const newEdu = {
      id: makeRecUid("edu"),
      level: levelLabel,
      department: eduDraft.department.trim(),
      institution: eduDraft.institution.trim(),
      board: eduDraft.board.trim(),
      result: eduDraft.result.trim(),
      year: eduDraft.year.trim(),
      certificateDataUrl: eduDraft.certificateDataUrl || "",
      certificateName: eduDraft.certificateName || "",
      certificateMimeType: eduDraft.certificateMimeType || "",
    };
    const nextList = [...educations, newEdu];
    setEducations(nextList);
    setEduDraft(emptyEduDraft(nextList));
    setEduFormVisible(true);
    if (toast) toast(L(`${levelLabel} যোগ হয়েছে — চাইলে পরবর্তী স্তরের ফর্ম পূরণ করুন`, `${levelLabel} added — fill next qualification if any`));
  };

  const handleAddExperience = () => {
    setFormErr("");
    if (!expDraft.organization.trim() || !expDraft.designation.trim()) {
      setFormErr(L("অভিজ্ঞতা যোগ করতে প্রতিষ্ঠানের নাম ও পদবি লিখুন।", "Enter organization and designation to add experience."));
      return;
    }
    const newExp = {
      id: makeRecUid("exp"),
      organization: expDraft.organization.trim(),
      designation: expDraft.designation.trim(),
      duration: expDraft.duration.trim(),
      details: expDraft.details.trim(),
    };
    setExperiences((prev) => [...prev, newExp]);
    setExpDraft(emptyExpDraft());
    setExpFormVisible(true);
    if (toast) toast(L("অভিজ্ঞতা যোগ হয়েছে — চাইলে আরও অভিজ্ঞতা যোগ করুন", "Experience added"));
  };

  const handleSaveStage1 = (e) => {
    e.preventDefault();
    setFormErr("");

    if (!resolvedDesignation) {
      setFormErr(L("পদবী লিখুন।", "Please enter a designation."));
      return;
    }
    if (!nameBn.trim() || !nameEn.trim() || !fatherName.trim() || !motherName.trim() || !phone.trim()) {
      setFormErr(L("বাংলা নাম, ইংরেজি নাম, পিতার নাম, মাতার নাম এবং মোবাইল নাম্বার আবশ্যক।", "Please fill Bangla Name, English Name, Father's Name, Mother's Name, and Mobile Number."));
      return;
    }
    const effPerm = sameAddress ? presentAddress.trim() : permanentAddress.trim();
    if (!presentAddress.trim() || !effPerm) {
      setFormErr(L("বর্তমান ঠিকানা এবং স্থায়ী ঠিকানা উভয়ই পূরণ করুন।", "Please fill both Present and Permanent Address."));
      return;
    }

    let finalEdus = [...educations];
    if (hasTypedEdu(eduDraft)) {
      const lvl = resolveDraftLevel(eduDraft);
      if (!lvl || !eduDraft.institution.trim() || !eduDraft.result.trim() || !eduDraft.year.trim()) {
        setFormErr(L("চলমান শিক্ষাগত যোগ্যতার ফর্মের প্রতিষ্ঠান, ফলাফল ও সাল পূরণ করে “অ্যাড” করুন।", "Complete Institution, Result & Year in the current qualification form."));
        return;
      }
      finalEdus.push({
        id: makeRecUid("edu"),
        level: lvl,
        department: eduDraft.department.trim(),
        institution: eduDraft.institution.trim(),
        board: eduDraft.board.trim(),
        result: eduDraft.result.trim(),
        year: eduDraft.year.trim(),
        certificateDataUrl: eduDraft.certificateDataUrl || "",
        certificateName: eduDraft.certificateName || "",
        certificateMimeType: eduDraft.certificateMimeType || "",
      });
      setEducations(finalEdus);
      setEduDraft(emptyEduDraft(finalEdus));
    }

    if (finalEdus.length === 0) {
      setFormErr(L("কমপক্ষে একটি শিক্ষাগত যোগ্যতা পূরণ করে অ্যাড করুন।", "Please add at least one Educational Qualification."));
      return;
    }

    if (hasTypedExp(expDraft)) {
      const nextExp = {
        id: makeRecUid("exp"),
        organization: expDraft.organization.trim(),
        designation: expDraft.designation.trim(),
        duration: expDraft.duration.trim(),
        details: expDraft.details.trim(),
      };
      setExperiences((prev) => [...prev, nextExp]);
      setExpDraft(emptyExpDraft());
    }

    setStage("uploads");
    if (toast) toast(L("তথ্য সংরক্ষিত হয়েছে — এবার ছবি ও স্বাক্ষর আপলোড করুন", "Form info saved — now upload your Photo & Signature"));
  };

  const handlePhotoPick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(f.type || "")) {
      setFormErr(L("ছবির জন্য JPG, PNG অথবা WebP ফাইল দিন।", "Please upload JPG, PNG, or WebP image for photo."));
      return;
    }
    const url = await readAndCompressImage(f, 520, 0.85);
    setPhotoDataUrl(url);
    setFormErr("");
  };

  const handleSignaturePick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(f.type || "")) {
      setFormErr(L("স্বাক্ষরের জন্য JPG, PNG অথবা WebP ফাইল দিন।", "Please upload JPG, PNG, or WebP image for signature."));
      return;
    }
    const url = await readAndCompressImage(f, 480, 0.86);
    setSignatureDataUrl(url);
    setFormErr("");
  };

  const handleFinalSubmit = async () => {
    setFormErr("");
    if (!photoDataUrl || !signatureDataUrl) {
      setFormErr(L("ছবি এবং স্বাক্ষর উভয়ই আপলোড করুন।", "Please upload both Photo and Signature."));
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        designation: resolvedDesignation,
        nameBn: nameBn.trim(),
        nameEn: nameEn.trim(),
        fatherName: fatherName.trim(),
        motherName: motherName.trim(),
        phone: phone.trim(),
        presentAddress: presentAddress.trim(),
        permanentAddress: sameAddress ? presentAddress.trim() : permanentAddress.trim(),
        sameAddress,
        educations: educations.map((ed) => ({
          ...ed,
          certificateUrl: ed.certificateUrl || ed.certificateDataUrl || "",
        })),
        experiences,
        photoDataUrl,
        signatureDataUrl,
      };
      if (isDirectSave && onSaveRecord) {
        const res = await onSaveRecord(payload);
        if (res === false) return;
        onClose();
        return;
      }
      const res = await fetch("/api/school/recruitment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setFormErr(json.message || L("আবেদন জমা দেওয়া যায়নি — পুনরায় চেষ্টা করুন।", "Failed to submit application."));
        return;
      }
      setSubmittedApp(json.application);
      setStage("done");
      if (onSubmitted) onSubmitted(json.application);
      if (toast) toast(L("নিয়োগ আবেদন সফলভাবে জমা হয়েছে!", "Recruitment application submitted successfully!"));
    } catch {
      setFormErr(L("সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।", "Could not connect to server."));
    } finally {
      setSubmitting(false);
    }
  };

  const bothUploaded = Boolean(photoDataUrl && signatureDataUrl);
  const modalTitle =
    mode === "teacher"
      ? L("👨‍🏫 নতুন শিক্ষক যোগ করুন (New Teacher)", "👨‍🏫 Add New Teacher")
      : mode === "staff"
      ? L("🧑‍💼 নতুন অফিস কর্মী যোগ করুন (New Staff)", "🧑‍💼 Add New Office Staff")
      : L("🧑‍🏫 নিয়োগ আবেদন ফর্ম (Recruitment Application)", "🧑‍🏫 Recruitment Application Form");

  return (
    <div className="modal-bg" onClick={(e) => { if (e.target === e.currentTarget && !submitting) onClose(); }}>
      <div className="modal xl" style={{ maxWidth: 860 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: "0 0 3px" }}>{modalTitle}</h2>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} disabled={submitting}>
            {L("বন্ধ করুন ✕", "Close ✕")}
          </button>
        </div>

        {/* ধাপ নির্দেশক */}
        <div className="rec-step-bar">
          <div className={`rec-step-item ${stage === "details" ? "active" : "done"}`}>
            <b>১</b>
            <span>{L("তথ্য, শিক্ষা ও অভিজ্ঞতা", "Details, Education & Experience")}</span>
          </div>
          <div className={`rec-step-item ${stage === "uploads" ? "active" : stage === "done" ? "done" : ""}`}>
            <b>২</b>
            <span>{L("ছবি ও স্বাক্ষর আপলোড ও সাবমিট", "Photo, Signature & Submit")}</span>
          </div>
          <div className={`rec-step-item ${stage === "done" ? "active done" : ""}`}>
            <b>৩</b>
            <span>
              {mode === "teacher"
                ? L("Teachers শীটে সংরক্ষিত", "Saved to Teachers")
                : mode === "staff"
                ? L("Office Staff শীটে সংরক্ষিত", "Saved to Office Staff")
                : L("আবেদন সম্পন্ন (পেন্ডিং)", "Submitted (Pending)")}
            </span>
          </div>
        </div>

        {formErr && (
          <div className="adm-scan-msg err" style={{ marginBottom: 12 }}>
            ⚠ {formErr}
          </div>
        )}

        {stage === "details" && (
          <form onSubmit={handleSaveStage1}>
            {/* মৌলিক তথ্য */}
            <div className="rec-section-box">
              <h3 className="rec-section-title">{L("১. আবেদনকারীর প্রাথমিক তথ্য", "1. Applicant Basic Information")}</h3>
              <div className="form-grid">
                <div className="full">
                  <label>{L("পদবী *", "Designation *")}</label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder={
                      mode === "teacher"
                        ? L("পদবী লিখুন (যেমন: সহকারী শিক্ষক, প্রভাষক)", "Enter designation (e.g. Assistant Teacher, Lecturer)")
                        : mode === "staff"
                        ? L("পদবী লিখুন (যেমন: অফিস সহকারী, হিসাবরক্ষক)", "Enter designation (e.g. Office Assistant, Accountant)")
                        : L("পদবী লিখুন (যেমন: সহকারী শিক্ষক / অফিস সহকারী)", "Enter designation (e.g. Assistant Teacher / Office Assistant)")
                    }
                    required
                  />
                  {mode === "recruitment" && resolvedDesignation && (
                    <div style={{ fontSize: 12, color: "var(--brand-dark)", fontWeight: 600, marginTop: 4 }}>
                      {isTeacherDesignation(resolvedDesignation)
                        ? L("চূড়ান্ত অনুমোদনের পর: Teachers শীটে যুক্ত হবে", "On Final Approval: Routes to Teachers Sheet")
                        : L("চূড়ান্ত অনুমোদনের পর: Office Staff শীটে যুক্ত হবে", "On Final Approval: Routes to Office Staff Sheet")}
                    </div>
                  )}
                </div>

                <div>
                  <label>{L("নাম (বাংলায়) *", "Name (Bangla) *")}</label>
                  <input
                    value={nameBn}
                    onChange={(e) => setNameBn(e.target.value)}
                    placeholder={L("যেমন: মোঃ রফিকুল ইসলাম", "Bangla Full Name")}
                    required
                  />
                </div>
                <div>
                  <label>{L("নাম (ইংরেজিতে) *", "Name (English) *")}</label>
                  <input
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    placeholder="e.g. Md. Rafiqul Islam"
                    required
                  />
                </div>
                <div>
                  <label>{L("পিতার নাম *", "Father's Name *")}</label>
                  <input
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    placeholder={L("পিতার পূর্ণ নাম", "Father's Full Name")}
                    required
                  />
                </div>
                <div>
                  <label>{L("মাতার নাম *", "Mother's Name *")}</label>
                  <input
                    value={motherName}
                    onChange={(e) => setMotherName(e.target.value)}
                    placeholder={L("মাতার পূর্ণ নাম", "Mother's Full Name")}
                    required
                  />
                </div>
                <div>
                  <label>{L("মোবাইল নাম্বার *", "Mobile Number *")}</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    required
                  />
                </div>
                <div className="full">
                  <label>{L("বর্তমান ঠিকানা *", "Present Address *")}</label>
                  <textarea
                    rows={2}
                    value={presentAddress}
                    onChange={(e) => handlePresentAddrChange(e.target.value)}
                    placeholder={L("গ্রাম/মহল্লা, ডাকঘর, উপজেলা, জেলা", "Village/Area, Post, Upazila, District")}
                    required
                  />
                </div>
                <div className="full">
                  <div className="adm-addr-head">
                    <label style={{ margin: 0 }}>{L("স্থায়ী ঠিকানা *", "Permanent Address *")}</label>
                    <label className="adm-check-label">
                      <input
                        type="checkbox"
                        checked={sameAddress}
                        onChange={(e) => handleToggleSameAddress(e.target.checked)}
                      />
                      <span>{L("বর্তমান ও স্থায়ী ঠিকানা একই হলে টিক দিন", "Same as Present Address")}</span>
                    </label>
                  </div>
                  <textarea
                    rows={2}
                    value={sameAddress ? presentAddress : permanentAddress}
                    onChange={(e) => {
                      if (!sameAddress) setPermanentAddress(e.target.value);
                    }}
                    readOnly={sameAddress}
                    placeholder={L("স্থায়ী ঠিকানা লিখুন", "Permanent Address")}
                    required
                    style={sameAddress ? { background: "var(--surface2)", color: "var(--muted)" } : undefined}
                  />
                </div>
              </div>
            </div>

            {/* ২. শিক্ষাগত যোগ্যতা (অ্যাড বাটন সহ ডায়নামিক ফর্ম) */}
            <div className="rec-section-box">
              <div className="rec-section-head">
                <h3 className="rec-section-title" style={{ margin: 0 }}>
                  {L("২. শিক্ষাগত যোগ্যতা (এস.এস.সি, এইচ.এস.সি, অনার্স, মাস্টার্স ও অন্যান্য)", "2. Educational Qualifications (SSC, HSC, Honours, Masters & Other)")}
                </h3>
                {!eduFormVisible && (
                  <button
                    type="button"
                    className="btn btn-brand btn-sm"
                    onClick={() => {
                      setEduDraft(emptyEduDraft(educations));
                      setEduFormVisible(true);
                    }}
                  >
                    {L("+ নতুন যোগ্যতা অ্যাড", "+ Add Qualification")}
                  </button>
                )}
              </div>

              {educations.length > 0 && (
                <div className="rec-added-list">
                  {educations.map((ed, idx) => (
                    <div className="rec-added-card" key={ed.id || idx}>
                      <div style={{ flex: 1, minWidth: 200 }}>
                        <div style={{ fontWeight: 700, color: "var(--brand-dark)", fontSize: 14 }}>
                          {fmtNum(idx + 1, lang)}. {ed.level}{ed.department ? ` (${ed.department})` : ""} — {ed.institution}
                        </div>
                        <div style={{ fontSize: 13, color: "var(--ink2)", marginTop: 2 }}>
                          {ed.department ? `${L("বিভাগ / বিষয়:", "Dept / Subject:")} ${ed.department} · ` : ""}
                          {ed.board ? `${L("বোর্ড/বিশ্ববিদ্যালয়:", "Board:")} ${ed.board} · ` : ""}
                          {L("ফলাফল:", "Result:")} <b>{ed.result}</b> · {L("সাল:", "Year:")} <b>{fmtNum(ed.year, lang)}</b>
                          {ed.certificateName && (
                            <> · <span className="pill pill-ok" style={{ fontSize: 11 }}>📎 {ed.certificateName}</span></>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="mini-btn red"
                        onClick={() => setEducations((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        {L("সরান", "Remove")}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {eduFormVisible && (
                <div className="rec-subform-card">
                  <div className="form-grid">
                    <div>
                      <label>{L("স্তর *", "Level *")}</label>
                      <select
                        value={eduDraft.level}
                        onChange={(e) => setEduDraft((prev) => ({ ...prev, level: e.target.value }))}
                      >
                        {EDUCATION_LEVEL_OPTIONS.map((lv) => (
                          <option key={lv} value={lv}>{lv}</option>
                        ))}
                      </select>
                    </div>
                    {eduDraft.level === "অন্যান্য (Other)" && (
                      <div>
                        <label>{L("অন্যান্য স্তরের নাম *", "Specify Other Level *")}</label>
                        <input
                          value={eduDraft.customLevel}
                          onChange={(e) => setEduDraft((prev) => ({ ...prev, customLevel: e.target.value }))}
                          placeholder={L("যেমন: বি.এড / ডিপ্লোমা", "e.g. B.Ed / Diploma")}
                        />
                      </div>
                    )}
                    <div>
                      <label>{L("বিভাগ / বিষয়", "Department / Subject")}</label>
                      <input
                        value={eduDraft.department}
                        onChange={(e) => setEduDraft((prev) => ({ ...prev, department: e.target.value }))}
                        placeholder={L("যেমন: বিজ্ঞান / মানবিক / বাংলা / গণিত", "e.g. Science / Bangla / Mathematics")}
                      />
                    </div>
                    <div>
                      <label>{L("শিক্ষা প্রতিষ্ঠানের নাম *", "Institution Name *")}</label>
                      <input
                        value={eduDraft.institution}
                        onChange={(e) => setEduDraft((prev) => ({ ...prev, institution: e.target.value }))}
                        placeholder={L("বিদ্যালয় / কলেজ / বিশ্ববিদ্যালয়ের নাম", "School / College / University")}
                      />
                    </div>
                    <div>
                      <label>{L("বোর্ড / বিশ্ববিদ্যালয়", "Board / University")}</label>
                      <input
                        list="rec-board-list"
                        value={eduDraft.board}
                        onChange={(e) => setEduDraft((prev) => ({ ...prev, board: e.target.value }))}
                        placeholder={L("যেমন: ঢাকা / রাজশাহী / জাতীয় বিশ্ববিদ্যালয়", "e.g. Dhaka / National Univ.")}
                      />
                      <datalist id="rec-board-list">
                        {BOARD_SUGGESTIONS.map((b) => (
                          <option key={b} value={b} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label>{L("ফলাফল (ক্লাস বা পয়েন্ট) *", "Result (Class or GPA/Point) *")}</label>
                      <input
                        value={eduDraft.result}
                        onChange={(e) => setEduDraft((prev) => ({ ...prev, result: e.target.value }))}
                        placeholder={L("যেমন: GPA 5.00 / ১ম শ্রেণি", "e.g. GPA 5.00 / 1st Class")}
                      />
                    </div>
                    <div>
                      <label>{L("পাসের সাল *", "Passing Year *")}</label>
                      <input
                        value={eduDraft.year}
                        onChange={(e) => setEduDraft((prev) => ({ ...prev, year: e.target.value }))}
                        placeholder="e.g. 2018"
                      />
                    </div>
                    <div className="full">
                      <label>{L("সনদ আপলোড (JPG / PNG / PDF)", "Upload Certificate (JPG / PNG / PDF)")}</label>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <input
                          type="file"
                          accept="application/pdf,image/jpeg,image/jpg,image/png,image/webp"
                          onChange={handleEduCertPick}
                          style={{ flex: 1, minWidth: 220 }}
                        />
                        {eduDraft.certificateName && (
                          <span className="pill pill-ok">
                            ✓ {eduDraft.certificateName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn btn-brand btn-sm"
                      onClick={handleAddEducation}
                    >
                      {L("+ অ্যাড (পরবর্তী যোগ্যতা যোগ করুন)", "+ Add (Save & Open Next)")}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* ৩. অভিজ্ঞতা (অ্যাড বাটন সহ ডায়নামিক ফর্ম) */}
            <div className="rec-section-box">
              <div className="rec-section-head">
                <h3 className="rec-section-title" style={{ margin: 0 }}>
                  {L("৩. অভিজ্ঞতা (যদি থাকে)", "3. Work Experience (Optional)")}
                </h3>
                {!expFormVisible && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setExpDraft(emptyExpDraft());
                      setExpFormVisible(true);
                    }}
                  >
                    {L("+ অভিজ্ঞতা অ্যাড", "+ Add Experience")}
                  </button>
                )}
              </div>

              {experiences.length > 0 && (
                <div className="rec-added-list">
                  {experiences.map((ex, idx) => (
                    <div className="rec-added-card" key={ex.id || idx}>
                      <div style={{ flex: 1, minWidth: 200 }}>
                        <div style={{ fontWeight: 700, color: "var(--brand-dark)", fontSize: 14 }}>
                          {fmtNum(idx + 1, lang)}. {ex.designation || L("অভিজ্ঞতা", "Experience")} — {ex.organization}
                        </div>
                        <div style={{ fontSize: 13, color: "var(--ink2)", marginTop: 2 }}>
                          {ex.duration ? `${L("সময়কাল:", "Duration:")} ${ex.duration}` : ""}
                          {ex.details ? `${ex.duration ? " · " : ""}${ex.details}` : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="mini-btn red"
                        onClick={() => setExperiences((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        {L("সরান", "Remove")}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {expFormVisible && (
                <div className="rec-subform-card">
                  <div className="form-grid">
                    <div>
                      <label>{L("প্রতিষ্ঠানের নাম", "Organization Name")}</label>
                      <input
                        value={expDraft.organization}
                        onChange={(e) => setExpDraft((prev) => ({ ...prev, organization: e.target.value }))}
                        placeholder={L("পূর্ববর্তী স্কুল / প্রতিষ্ঠানের নাম", "Previous School / Organization")}
                      />
                    </div>
                    <div>
                      <label>{L("পদবি", "Designation")}</label>
                      <input
                        value={expDraft.designation}
                        onChange={(e) => setExpDraft((prev) => ({ ...prev, designation: e.target.value }))}
                        placeholder={L("যেমন: সহকারী শিক্ষক", "e.g. Assistant Teacher")}
                      />
                    </div>
                    <div>
                      <label>{L("সময়কাল", "Duration")}</label>
                      <input
                        value={expDraft.duration}
                        onChange={(e) => setExpDraft((prev) => ({ ...prev, duration: e.target.value }))}
                        placeholder={L("যেমন: ২ বছর (২০২৩–২০২৫)", "e.g. 2 Years (2023–2025)")}
                      />
                    </div>
                    <div>
                      <label>{L("কাজের বিবরণ (ঐচ্ছিক)", "Details (Optional)")}</label>
                      <input
                        value={expDraft.details}
                        onChange={(e) => setExpDraft((prev) => ({ ...prev, details: e.target.value }))}
                        placeholder={L("সংক্ষিপ্ত বিবরণ", "Brief summary")}
                      />
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={handleAddExperience}
                    >
                      {L("+ অ্যাড (পরবর্তী অভিজ্ঞতা যোগ করুন)", "+ Add Experience")}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 16, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                {L("বাতিল", "Cancel")}
              </button>
              <button type="submit" className="btn btn-brand">
                {L("💾 সেভ করুন ও ছবি/স্বাক্ষর আপলোডে যান →", "💾 Save & Proceed to Photo/Signature →")}
              </button>
            </div>
          </form>
        )}

        {stage === "uploads" && (
          <div>
            <div className="rec-summary-strip">
              <div>
                <b>{nameBn}</b> ({nameEn}) · <span className="pill pill-ok">{resolvedDesignation}</span>
                <div style={{ fontSize: 13, color: "var(--ink2)", marginTop: 4 }}>
                  {L("মোবাইল:", "Phone:")} {phone} · {L("শিক্ষাগত যোগ্যতা:", "Education:")} {fmtNum(educations.length, lang)}টি · {L("অভিজ্ঞতা:", "Experience:")} {fmtNum(experiences.length, lang)}টি
                </div>
              </div>
              <button type="button" className="mini-btn" onClick={() => setStage("details")} disabled={submitting}>
                {L("✏️ তথ্য পরিবর্তন করুন", "✏️ Edit Info")}
              </button>
            </div>

            <div className="rec-upload-grid">
              <div className="rec-upload-box">
                <h3 style={{ margin: "0 0 8px", fontSize: 15, color: "var(--brand-dark)" }}>
                  📷 {L("পাসপোর্ট ছবি *", "Applicant Photo *")}
                </h3>
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={handlePhotoPick}
                  disabled={submitting}
                />
                {photoDataUrl && (
                  <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 10 }}>
                    <img
                      src={photoDataUrl}
                      alt={L("আবেদনকারীর ছবি", "Applicant Photo")}
                      style={{ width: 88, height: 102, objectFit: "cover", borderRadius: 10, border: "2px solid var(--brand)", background: "#fff" }}
                    />
                    <button type="button" className="mini-btn red" onClick={() => setPhotoDataUrl("")} disabled={submitting}>
                      {L("ছবি সরান", "Remove")}
                    </button>
                  </div>
                )}
              </div>

              <div className="rec-upload-box">
                <h3 style={{ margin: "0 0 8px", fontSize: 15, color: "var(--brand-dark)" }}>
                  ✍️ {L("স্বাক্ষর *", "Signature *")}
                </h3>
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={handleSignaturePick}
                  disabled={submitting}
                />
                {signatureDataUrl && (
                  <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 10 }}>
                    <img
                      src={signatureDataUrl}
                      alt={L("আবেদনকারীর স্বাক্ষর", "Applicant Signature")}
                      style={{ width: 160, height: 58, objectFit: "contain", borderRadius: 8, border: "1.5px solid var(--brand)", background: "#fff", padding: 4 }}
                    />
                    <button type="button" className="mini-btn red" onClick={() => setSignatureDataUrl("")} disabled={submitting}>
                      {L("স্বাক্ষর সরান", "Remove")}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 16, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-ghost" onClick={() => setStage("details")} disabled={submitting}>
                {L("← পূর্বের ধাপ", "← Back")}
              </button>
              {bothUploaded && (
                <button
                  type="button"
                  className="btn btn-brand"
                  onClick={handleFinalSubmit}
                  disabled={submitting}
                >
                  {submitting
                    ? L("জমা হচ্ছে...", "Submitting...")
                    : L("📨 সাবমিট অ্যাপলিকেশন", "📨 Submit Application")}
                </button>
              )}
            </div>
          </div>
        )}

        {stage === "done" && submittedApp && (
          <div style={{ padding: "8px 0" }}>
            <div className="promo-result-banner">
              <div>
                <h3 style={{ margin: "0 0 4px", color: "#14532d" }}>
                  ✅ {L("আপনার নিয়োগ আবেদন সফলভাবে জমা হয়েছে!", "Recruitment Application Submitted Successfully!")}
                </h3>
                <div style={{ fontSize: 13.5 }}>
                  {L(
                    "আপনার আবেদনটি অ্যাডমিন প্যানেলের “রিকুইটমেন্ট” শীটে পেন্ডিং অবস্থায় জমা রয়েছে।",
                    "Your application is now pending review in the Admin Panel Recruitment sheet."
                  )}
                </div>
              </div>
            </div>
            <div className="stu-id-box" style={{ marginBottom: 14 }}>
              <div>
                <small style={{ display: "block", fontSize: 11.5, color: "var(--muted)", fontWeight: 700 }}>
                  {L("আবেদন নম্বর (Application No)", "Application Number")}
                </small>
                <span className="stu-id-code">{submittedApp.applicationNo || submittedApp.id}</span>
              </div>
              <span className="pill pill-warn">{L("⏳ পেন্ডিং (Pending)", "⏳ Pending")}</span>
            </div>
            <div className="adm-detail-grid" style={{ marginBottom: 16 }}>
              <div className="adm-detail-item"><small>{L("পদবী", "Designation")}</small><b>{submittedApp.designation}</b></div>
              <div className="adm-detail-item"><small>{L("নাম", "Name")}</small><b>{submittedApp.nameBn} ({submittedApp.nameEn})</b></div>
              <div className="adm-detail-item"><small>{L("মোবাইল", "Mobile")}</small><b>{submittedApp.phone}</b></div>
              <div className="adm-detail-item"><small>{L("শিক্ষাগত যোগ্যতা", "Qualifications")}</small><b>{fmtNum((submittedApp.educations || []).length, lang)}টি</b></div>
            </div>
            <button type="button" className="btn btn-brand btn-block" onClick={onClose}>
              {L("সম্পন্ন করুন", "Done")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================================================================
   PDF সহায়ক ফাংশন (Applicant-wise ও All-Applicants A4 Portrait)
================================================================ */
function makeRecPdfEl(tag, styles = {}, text = "") {
  const node = document.createElement(tag);
  Object.assign(node.style, styles);
  if (text !== undefined && text !== null && text !== "") {
    node.textContent = String(text);
  }
  return node;
}

async function toInlinePdfDataUrl(src) {
  const clean = safeAssetUrl(src || "");
  if (!clean) return "";
  if (clean.startsWith("data:")) return clean;
  try {
    const res = await fetch(clean, { credentials: "same-origin" });
    if (!res.ok) return "";
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(typeof fr.result === "string" ? fr.result : "");
      fr.onerror = () => resolve("");
      fr.readAsDataURL(blob);
    });
  } catch {
    return "";
  }
}

function triggerPdfBlobDownload(pdf, filename) {
  const blob = pdf.output("blob");
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try {
      URL.revokeObjectURL(blobUrl);
      a.remove();
    } catch {
      // ignore
    }
  }, 4000);
}

function getRecStatusLabel(status, L) {
  if (status === "approved") return L("চূড়ান্ত অনুমোদিত", "Final Approved");
  if (status === "provisional") return L("সাময়িক অনুমোদিত", "Provisional Approved");
  return L("পেন্ডিং", "Pending");
}

function sanitizePdfFilename(s, fallback = "applicant") {
  const cleaned = String(s || "")
    .trim()
    .replace(/[^\w\u0980-\u09FF\-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 48);
  return cleaned || fallback;
}

function buildApplicantPdfPageNode({
  app,
  settings,
  logoDataUrl,
  photoDataUrl,
  sigDataUrl,
  principalSigDataUrl,
  movedSheet,
  lang,
  L,
  pageNote,
}) {
  const schoolName = settings?.name || L("আমার স্কুল", "My School");
  const schoolAddr = settings?.address || "";
  const schoolPhone = settings?.phone || "";
  const isTeacher = isTeacherDesignation(app.designation);
  const targetLabel = isTeacher ? "Teachers" : "Office Staff";
  const statusText = getRecStatusLabel(app.status, L);
  const statusColor =
    app.status === "approved"
      ? { bg: "#dcfce7", fg: "#166534", br: "#86efac" }
      : app.status === "provisional"
      ? { bg: "#fef3c7", fg: "#92400e", br: "#f59e0b" }
      : { bg: "#f1f5f9", fg: "#334155", br: "#cbd5e1" };

  const page = makeRecPdfEl("div", {
    width: "794px",
    minHeight: "1120px",
    boxSizing: "border-box",
    padding: "28px 34px 24px",
    background: "#ffffff",
    color: "#0f172a",
    fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, -apple-system, sans-serif",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
  });

  const top = makeRecPdfEl("div");

  // Header
  const hdr = makeRecPdfEl("div", {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "14px",
    borderBottom: "3px solid #123f24",
    paddingBottom: "12px",
    marginBottom: "16px",
  });
  const brandLeft = makeRecPdfEl("div", { display: "flex", alignItems: "center", gap: "12px", flex: "1" });
  const logoBox = makeRecPdfEl("div", {
    width: "54px",
    height: "54px",
    borderRadius: "10px",
    border: "1.5px solid #1d6b3c",
    background: "#f4f6f1",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    flex: "none",
    fontSize: "24px",
  });
  if (logoDataUrl) {
    const img = document.createElement("img");
    img.src = logoDataUrl;
    img.alt = schoolName;
    Object.assign(img.style, { width: "100%", height: "100%", objectFit: "contain" });
    logoBox.appendChild(img);
  } else {
    logoBox.textContent = "🏫";
  }
  const titleWrap = makeRecPdfEl("div");
  titleWrap.appendChild(
    makeRecPdfEl("div", { fontSize: "20px", fontWeight: "800", color: "#123f24", lineHeight: "1.2" }, schoolName)
  );
  if (schoolAddr || schoolPhone) {
    titleWrap.appendChild(
      makeRecPdfEl(
        "div",
        { fontSize: "11.5px", color: "#475569", marginTop: "2px", fontWeight: "600" },
        [schoolAddr, schoolPhone].filter(Boolean).join(" · ")
      )
    );
  }
  titleWrap.appendChild(
    makeRecPdfEl(
      "div",
      { fontSize: "12.5px", fontWeight: "700", color: "#1d6b3c", marginTop: "4px" },
      `${L("নিয়োগ আবেদন ফর্ম (পূর্ণাঙ্গ তথ্য)", "Recruitment Application — Full Profile")} · #${app.applicationNo || app.id}`
    )
  );
  brandLeft.appendChild(logoBox);
  brandLeft.appendChild(titleWrap);

  const photoBox = makeRecPdfEl("div", {
    width: "82px",
    height: "96px",
    borderRadius: "10px",
    border: "2px solid #1d6b3c",
    background: "#edf1e6",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    flex: "none",
    fontSize: "30px",
    fontWeight: "800",
    color: "#123f24",
  });
  if (photoDataUrl) {
    const pImg = document.createElement("img");
    pImg.src = photoDataUrl;
    pImg.alt = app.nameBn || "Photo";
    Object.assign(pImg.style, { width: "100%", height: "100%", objectFit: "cover" });
    photoBox.appendChild(pImg);
  } else {
    photoBox.textContent = (app.nameBn || app.nameEn || "A").slice(0, 1);
  }
  hdr.appendChild(brandLeft);
  hdr.appendChild(photoBox);
  top.appendChild(hdr);

  // Status & target ribbon
  const ribbon = makeRecPdfEl("div", {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px",
    padding: "9px 13px",
    borderRadius: "8px",
    background: "#f8faf7",
    border: "1px solid #cbd5e1",
    marginBottom: "14px",
  });
  const ribbonLeft = makeRecPdfEl("div", { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" });
  ribbonLeft.appendChild(
    makeRecPdfEl(
      "span",
      {
        fontSize: "11.5px",
        fontWeight: "700",
        padding: "3px 9px",
        borderRadius: "999px",
        background: statusColor.bg,
        color: statusColor.fg,
        border: `1px solid ${statusColor.br}`,
      },
      statusText
    )
  );
  ribbonLeft.appendChild(
    makeRecPdfEl(
      "span",
      {
        fontSize: "11.5px",
        fontWeight: "700",
        padding: "3px 9px",
        borderRadius: "999px",
        background: isTeacher ? "#dcfce7" : "#e0f2fe",
        color: isTeacher ? "#166534" : "#0369a1",
        border: `1px solid ${isTeacher ? "#86efac" : "#7dd3fc"}`,
      },
      `${L("পদবির ধরন:", "Category:")} ${targetLabel}`
    )
  );
  if (movedSheet) {
    ribbonLeft.appendChild(
      makeRecPdfEl(
        "span",
        {
          fontSize: "11.5px",
          fontWeight: "700",
          padding: "3px 9px",
          borderRadius: "999px",
          background: "#166534",
          color: "#ffffff",
        },
        movedSheet === "teachers"
          ? L("✓ Teachers শীটে যুক্ত", "✓ Added to Teachers")
          : L("✓ Office Staff শীটে যুক্ত", "✓ Added to Office Staff")
      )
    );
  }
  ribbon.appendChild(ribbonLeft);
  ribbon.appendChild(
    makeRecPdfEl(
      "div",
      { fontSize: "11.5px", color: "#334155", fontWeight: "700" },
      `${L("আবেদনের তারিখ:", "Submitted:")} ${app.submittedAt ? fmtDate(app.submittedAt.slice(0, 10), lang) : "—"}`
    )
  );
  top.appendChild(ribbon);

  // Personal info grid
  const secTitleStyle = {
    fontSize: "13px",
    fontWeight: "800",
    color: "#123f24",
    margin: "12px 0 6px",
    paddingBottom: "3px",
    borderBottom: "1.5px solid #e2efe3",
  };
  top.appendChild(makeRecPdfEl("div", secTitleStyle, L("১. ব্যক্তিগত ও যোগাযোগের তথ্য", "1. Personal & Contact Information")));

  const grid = makeRecPdfEl("div", {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "7px",
    marginBottom: "12px",
  });
  const addInfo = (label, value, full = false) => {
    const cell = makeRecPdfEl("div", {
      border: "1px solid #d8dfd0",
      borderRadius: "6px",
      padding: "6px 10px",
      background: "#fafbf8",
      gridColumn: full ? "1 / -1" : "auto",
    });
    cell.appendChild(makeRecPdfEl("div", { fontSize: "10px", fontWeight: "700", color: "#53634e", marginBottom: "1px" }, label));
    cell.appendChild(makeRecPdfEl("div", { fontSize: "12.5px", fontWeight: "700", color: "#18261a", wordBreak: "break-word" }, value || "—"));
    grid.appendChild(cell);
  };
  addInfo(L("আবেদিত পদবী", "Applied Designation"), app.designation);
  addInfo(L("আবেদন নম্বর", "Application No"), `#${app.applicationNo || app.id}`);
  addInfo(L("নাম (বাংলায়)", "Name (Bangla)"), app.nameBn);
  addInfo(L("নাম (ইংরেজিতে)", "Name (English)"), app.nameEn);
  addInfo(L("পিতার নাম", "Father's Name"), app.fatherName);
  addInfo(L("মাতার নাম", "Mother's Name"), app.motherName);
  addInfo(L("মোবাইল নাম্বার", "Mobile Number"), app.phone);
  addInfo(L("নির্ধারিত শীট", "Target Sheet"), targetLabel);
  addInfo(L("বর্তমান ঠিকানা", "Present Address"), app.presentAddress, true);
  addInfo(L("স্থায়ী ঠিকানা", "Permanent Address"), app.permanentAddress, true);
  if (app.provisionalApprovedAt || app.finalApprovedAt) {
    if (app.provisionalApprovedAt) {
      addInfo(L("সাময়িক অনুমোদনের তারিখ", "Provisional Approved At"), fmtDate(app.provisionalApprovedAt.slice(0, 10), lang));
    }
    if (app.finalApprovedAt) {
      addInfo(L("চূড়ান্ত অনুমোদনের তারিখ", "Final Approved At"), fmtDate(app.finalApprovedAt.slice(0, 10), lang));
    }
  }
  top.appendChild(grid);

  // Education Table
  top.appendChild(makeRecPdfEl("div", secTitleStyle, L("২. শিক্ষাগত যোগ্যতা (Educational Qualifications)", "2. Educational Qualifications")));
  const edus = Array.isArray(app.educations) ? app.educations : [];
  if (edus.length === 0) {
    top.appendChild(
      makeRecPdfEl("div", { fontSize: "12px", color: "#64748b", padding: "8px 0" }, L("কোনো শিক্ষাগত যোগ্যতা যুক্ত করা হয়নি।", "No educational qualifications listed."))
    );
  } else {
    const tbl = makeRecPdfEl("table", { width: "100%", borderCollapse: "collapse", fontSize: "11px", marginBottom: "10px" });
    const thead = document.createElement("thead");
    const hRow = document.createElement("tr");
    [
      L("ক্রম", "#"),
      L("স্তর", "Level"),
      L("বিভাগ / বিষয়", "Dept / Subject"),
      L("শিক্ষা প্রতিষ্ঠান", "Institution"),
      L("বোর্ড", "Board"),
      L("ফলাফল", "Result"),
      L("সাল", "Year"),
      L("সনদ", "Cert"),
    ].forEach((col, i) => {
      hRow.appendChild(
        makeRecPdfEl(
          "th",
          {
            background: "#e2efe3",
            color: "#123f24",
            border: "1px solid #94a3b8",
            padding: "5px 6px",
            textAlign: i === 0 || i === 6 ? "center" : "left",
            fontWeight: "700",
          },
          col
        )
      );
    });
    thead.appendChild(hRow);
    tbl.appendChild(thead);
    const tbody = document.createElement("tbody");
    edus.forEach((ed, idx) => {
      const tr = document.createElement("tr");
      const bg = idx % 2 === 1 ? "#f8faf7" : "#ffffff";
      [
        fmtNum(idx + 1, lang),
        ed.level || "—",
        ed.department || "—",
        ed.institution || "—",
        ed.board || "—",
        ed.result || "—",
        ed.year ? fmtNum(ed.year, lang) : "—",
        ed.certificateUrl ? L("সংযুক্ত", "Yes") : "—",
      ].forEach((val, i) => {
        tr.appendChild(
          makeRecPdfEl(
            "td",
            {
              background: bg,
              border: "1px solid #cbd5e1",
              padding: "5px 6px",
              verticalAlign: "top",
              textAlign: i === 0 || i === 6 ? "center" : "left",
              fontWeight: i === 1 || i === 5 ? "700" : "400",
            },
            val
          )
        );
      });
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    top.appendChild(tbl);
  }

  // Experience Table
  top.appendChild(makeRecPdfEl("div", secTitleStyle, L("৩. কর্মঅভিজ্ঞতা (Work Experience)", "3. Work Experience")));
  const exps = Array.isArray(app.experiences) ? app.experiences : [];
  if (exps.length === 0) {
    top.appendChild(
      makeRecPdfEl("div", { fontSize: "12px", color: "#64748b", padding: "6px 0" }, L("কোনো কর্মঅভিজ্ঞতা যুক্ত করা হয়নি।", "No work experience listed."))
    );
  } else {
    const tbl = makeRecPdfEl("table", { width: "100%", borderCollapse: "collapse", fontSize: "11px", marginBottom: "10px" });
    const thead = document.createElement("thead");
    const hRow = document.createElement("tr");
    [
      L("ক্রম", "#"),
      L("প্রতিষ্ঠান", "Organization"),
      L("পদবি", "Designation"),
      L("সময়কাল", "Duration"),
      L("বিবরণ", "Details"),
    ].forEach((col, i) => {
      hRow.appendChild(
        makeRecPdfEl(
          "th",
          {
            background: "#e2efe3",
            color: "#123f24",
            border: "1px solid #94a3b8",
            padding: "5px 6px",
            textAlign: i === 0 ? "center" : "left",
            fontWeight: "700",
          },
          col
        )
      );
    });
    thead.appendChild(hRow);
    tbl.appendChild(thead);
    const tbody = document.createElement("tbody");
    exps.forEach((ex, idx) => {
      const tr = document.createElement("tr");
      const bg = idx % 2 === 1 ? "#f8faf7" : "#ffffff";
      [
        fmtNum(idx + 1, lang),
        ex.organization || "—",
        ex.designation || "—",
        ex.duration || "—",
        ex.details || "—",
      ].forEach((val, i) => {
        tr.appendChild(
          makeRecPdfEl(
            "td",
            {
              background: bg,
              border: "1px solid #cbd5e1",
              padding: "5px 6px",
              verticalAlign: "top",
              textAlign: i === 0 ? "center" : "left",
              fontWeight: i === 2 ? "700" : "400",
            },
            val
          )
        );
      });
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    top.appendChild(tbl);
  }

  // Footer with signatures
  const bottom = makeRecPdfEl("div", { marginTop: "24px" });
  const sigRow = makeRecPdfEl("div", {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-end",
    gap: "24px",
    paddingTop: "12px",
  });
  const mkSig = (label, src) => {
    const col = makeRecPdfEl("div", { textAlign: "center", width: "210px" });
    const imgWrap = makeRecPdfEl("div", {
      height: "44px",
      display: "flex",
      alignItems: "flex-end",
      justifyContent: "center",
      marginBottom: "4px",
    });
    if (src) {
      const im = document.createElement("img");
      im.src = src;
      im.alt = label;
      Object.assign(im.style, { maxHeight: "42px", maxWidth: "160px", objectFit: "contain" });
      imgWrap.appendChild(im);
    }
    col.appendChild(imgWrap);
    col.appendChild(
      makeRecPdfEl(
        "div",
        {
          borderTop: "1.5px solid #1e293b",
          paddingTop: "5px",
          fontSize: "11.5px",
          fontWeight: "700",
          color: "#1e293b",
        },
        label
      )
    );
    return col;
  };
  sigRow.appendChild(mkSig(L("আবেদনকারীর স্বাক্ষর", "Applicant's Signature"), sigDataUrl));
  sigRow.appendChild(mkSig(L("অধ্যক্ষ / কর্তৃপক্ষের স্বাক্ষর", "Principal / Authority Signature"), principalSigDataUrl));
  bottom.appendChild(sigRow);

  const metaFoot = makeRecPdfEl("div", {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: "14px",
    paddingTop: "8px",
    borderTop: "1px solid #e2e8f0",
    fontSize: "10px",
    color: "#64748b",
  });
  metaFoot.appendChild(
    makeRecPdfEl("span", {}, `${schoolName} · ${L("ডাউনলোড তারিখ:", "Generated:")} ${fmtDate(new Date().toISOString().slice(0, 10), lang)}`)
  );
  metaFoot.appendChild(makeRecPdfEl("span", { fontWeight: "700" }, pageNote || ""));
  bottom.appendChild(metaFoot);

  page.appendChild(top);
  page.appendChild(bottom);
  return page;
}

async function renderNodeToPdfPages(pdf, html2canvas, node, isFirstPdfPage) {
  const canvas = await html2canvas(node, {
    scale: 2,
    useCORS: true,
    allowTaint: false,
    backgroundColor: "#ffffff",
    logging: false,
    width: 794,
    windowWidth: 794,
  });
  const pdfW = 210;
  const pdfH = 297;
  const imgW = pdfW;
  const imgH = (canvas.height * imgW) / canvas.width;

  if (imgH <= pdfH + 2) {
    if (!isFirstPdfPage) pdf.addPage("a4", "portrait");
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, imgW, Math.min(imgH, pdfH), undefined, "FAST");
    return;
  }

  // Tall page slice across multiple A4 pages cleanly
  const pageCanvasH = Math.floor((canvas.width * pdfH) / pdfW);
  let offsetY = 0;
  let firstSlice = true;
  while (offsetY < canvas.height - 2) {
    const sliceH = Math.min(pageCanvasH, canvas.height - offsetY);
    const sliceCanvas = document.createElement("canvas");
    sliceCanvas.width = canvas.width;
    sliceCanvas.height = sliceH;
    const ctx = sliceCanvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      ctx.drawImage(canvas, 0, offsetY, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
    }
    if (!isFirstPdfPage || !firstSlice) pdf.addPage("a4", "portrait");
    const slicePdfH = (sliceH * pdfW) / canvas.width;
    pdf.addImage(sliceCanvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, pdfW, slicePdfH, undefined, "FAST");
    offsetY += sliceH;
    firstSlice = false;
  }
}

async function exportSingleApplicantPdf({ app, settings, movedSheet, lang, L, toast }) {
  if (typeof window !== "undefined" && window.__SCHOOL_SITE_LOCKED__) {
    window.__SCHOOL_SITE_LOCKED_NOTIFY__?.("download");
    return;
  }
  if (!app) return;
  let host = null;
  try {
    if (document.fonts && document.fonts.ready) {
      await Promise.race([
        document.fonts.ready.catch(() => {}),
        new Promise((r) => setTimeout(r, 900)),
      ]);
    }
    const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
      import("jspdf"),
      import("html2canvas"),
    ]);

    const [logoDataUrl, photoDataUrl, sigDataUrl, principalSigDataUrl] = await Promise.all([
      toInlinePdfDataUrl(settings?.headerLogo || settings?.idLogo || ""),
      toInlinePdfDataUrl(app.photoUrl || ""),
      toInlinePdfDataUrl(app.signatureUrl || ""),
      toInlinePdfDataUrl(settings?.principalSignature || ""),
    ]);

    host = document.createElement("div");
    Object.assign(host.style, {
      position: "fixed",
      left: "-99999px",
      top: "0",
      width: "794px",
      background: "#ffffff",
      pointerEvents: "none",
      zIndex: "-1",
    });
    document.body.appendChild(host);

    const node = buildApplicantPdfPageNode({
      app,
      settings,
      logoDataUrl,
      photoDataUrl,
      sigDataUrl,
      principalSigDataUrl,
      movedSheet,
      lang,
      L,
      pageNote: `${L("পৃষ্ঠা", "Page")} ${fmtNum(1, lang)} / ${fmtNum(1, lang)}`,
    });
    host.appendChild(node);

    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    await renderNodeToPdfPages(pdf, html2canvas, node, true);

    const safeName = sanitizePdfFilename(app.nameEn || app.nameBn || app.id);
    const safeNo = sanitizePdfFilename(app.applicationNo || app.id, "app");
    triggerPdfBlobDownload(pdf, `recruitment-${safeName}-${safeNo}.pdf`);
    if (toast) toast(L(`${app.nameBn || app.nameEn}-এর PDF ডাউনলোড হয়েছে`, `Downloaded PDF for ${app.nameBn || app.nameEn}`));
  } catch (err) {
    console.error("Single recruitment PDF failed:", err);
    if (toast) toast(L("PDF তৈরি করা যায়নি", "Failed to generate PDF"), true);
  } finally {
    if (host && host.parentNode) host.parentNode.removeChild(host);
  }
}

async function exportAllApplicantsPdf({ apps, tabLabel, settings, getMovedSheet, lang, L, toast, onProgress }) {
  if (typeof window !== "undefined" && window.__SCHOOL_SITE_LOCKED__) {
    window.__SCHOOL_SITE_LOCKED_NOTIFY__?.("download");
    return;
  }
  const list = Array.isArray(apps) ? apps : [];
  if (list.length === 0) {
    if (toast) toast(L("ডাউনলোড করার মতো কোনো আবেদন নেই", "No applications to download"), true);
    return;
  }
  let host = null;
  try {
    if (document.fonts && document.fonts.ready) {
      await Promise.race([
        document.fonts.ready.catch(() => {}),
        new Promise((r) => setTimeout(r, 900)),
      ]);
    }
    const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
      import("jspdf"),
      import("html2canvas"),
    ]);

    const [logoDataUrl, principalSigDataUrl] = await Promise.all([
      toInlinePdfDataUrl(settings?.headerLogo || settings?.idLogo || ""),
      toInlinePdfDataUrl(settings?.principalSignature || ""),
    ]);

    host = document.createElement("div");
    Object.assign(host.style, {
      position: "fixed",
      left: "-99999px",
      top: "0",
      width: "794px",
      background: "#ffffff",
      pointerEvents: "none",
      zIndex: "-1",
    });
    document.body.appendChild(host);

    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const schoolName = settings?.name || L("আমার স্কুল", "My School");
    const schoolAddr = settings?.address || "";
    const schoolPhone = settings?.phone || "";

    // Page 1: Executive Summary Table
    if (onProgress) onProgress(`0/${list.length}`);
    const summaryPage = makeRecPdfEl("div", {
      width: "794px",
      minHeight: "1120px",
      boxSizing: "border-box",
      padding: "28px 34px 24px",
      background: "#ffffff",
      color: "#0f172a",
      fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, -apple-system, sans-serif",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
    });
    const sumTop = makeRecPdfEl("div");
    const hdr = makeRecPdfEl("div", {
      display: "flex",
      alignItems: "center",
      gap: "12px",
      borderBottom: "3px solid #123f24",
      paddingBottom: "12px",
      marginBottom: "14px",
    });
    const logoBox = makeRecPdfEl("div", {
      width: "52px",
      height: "52px",
      borderRadius: "10px",
      border: "1.5px solid #1d6b3c",
      background: "#f4f6f1",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      flex: "none",
      fontSize: "22px",
    });
    if (logoDataUrl) {
      const im = document.createElement("img");
      im.src = logoDataUrl;
      im.alt = schoolName;
      Object.assign(im.style, { width: "100%", height: "100%", objectFit: "contain" });
      logoBox.appendChild(im);
    } else {
      logoBox.textContent = "🏫";
    }
    const hText = makeRecPdfEl("div", { flex: "1" });
    hText.appendChild(makeRecPdfEl("div", { fontSize: "20px", fontWeight: "800", color: "#123f24" }, schoolName));
    if (schoolAddr || schoolPhone) {
      hText.appendChild(
        makeRecPdfEl("div", { fontSize: "11.5px", color: "#475569", fontWeight: "600" }, [schoolAddr, schoolPhone].filter(Boolean).join(" · "))
      );
    }
    hText.appendChild(
      makeRecPdfEl(
        "div",
        { fontSize: "13px", fontWeight: "700", color: "#1d6b3c", marginTop: "3px" },
        `${L("সকল নিয়োগ আবেদনকারীর পূর্ণাঙ্গ বিবরণী", "All Recruitment Applicants — Summary & Full Profiles")} (${tabLabel})`
      )
    );
    hdr.appendChild(logoBox);
    hdr.appendChild(hText);
    sumTop.appendChild(hdr);

    // KPI Cards
    const teacherCnt = list.filter((a) => isTeacherDesignation(a.designation)).length;
    const staffCnt = list.length - teacherCnt;
    const approvedCnt = list.filter((a) => a.status === "approved").length;
    const kpiRow = makeRecPdfEl("div", {
      display: "grid",
      gridTemplateColumns: "repeat(4, 1fr)",
      gap: "10px",
      marginBottom: "14px",
    });
    const mkKpi = (label, val, bg, fg, br) => {
      const c = makeRecPdfEl("div", {
        background: bg,
        border: `1px solid ${br}`,
        borderRadius: "8px",
        padding: "9px 11px",
        textAlign: "center",
      });
      c.appendChild(makeRecPdfEl("div", { fontSize: "10.5px", fontWeight: "700", color: fg }, label));
      c.appendChild(makeRecPdfEl("div", { fontSize: "20px", fontWeight: "800", color: fg, marginTop: "2px" }, fmtNum(val, lang)));
      return c;
    };
    kpiRow.appendChild(mkKpi(L("মোট আবেদন", "Total"), list.length, "#f1f5f9", "#0f172a", "#cbd5e1"));
    kpiRow.appendChild(mkKpi(L("শিক্ষক পদ", "Teachers"), teacherCnt, "#dcfce7", "#166534", "#86efac"));
    kpiRow.appendChild(mkKpi(L("অফিস কর্মী", "Office Staff"), staffCnt, "#e0f2fe", "#0369a1", "#7dd3fc"));
    kpiRow.appendChild(mkKpi(L("চূড়ান্ত অ্যাপ্রুভ", "Final Approved"), approvedCnt, "#fef3c7", "#92400e", "#fcd34d"));
    sumTop.appendChild(kpiRow);

    // Summary Table
    const tbl = makeRecPdfEl("table", { width: "100%", borderCollapse: "collapse", fontSize: "10.5px" });
    const thead = document.createElement("thead");
    const hRow = document.createElement("tr");
    [
      L("#", "#"),
      L("আবেদন নং", "App No"),
      L("নাম", "Applicant Name"),
      L("পদবি", "Designation"),
      L("ধরন", "Target"),
      L("মোবাইল", "Mobile"),
      L("অবস্থা", "Status"),
      L("শীট স্ট্যাটাস", "Sheet"),
    ].forEach((col, i) => {
      hRow.appendChild(
        makeRecPdfEl(
          "th",
          {
            background: "#e2efe3",
            color: "#123f24",
            border: "1px solid #94a3b8",
            padding: "5px 6px",
            textAlign: i === 0 ? "center" : "left",
            fontWeight: "700",
          },
          col
        )
      );
    });
    thead.appendChild(hRow);
    tbl.appendChild(thead);
    const tbody = document.createElement("tbody");
    list.forEach((a, idx) => {
      const tr = document.createElement("tr");
      const bg = idx % 2 === 1 ? "#f8faf7" : "#ffffff";
      const moved = getMovedSheet ? getMovedSheet(a) : "";
      [
        fmtNum(idx + 1, lang),
        a.applicationNo || a.id,
        `${a.nameBn || ""}${a.nameEn ? ` (${a.nameEn})` : ""}`,
        a.designation || "—",
        isTeacherDesignation(a.designation) ? "Teachers" : "Office Staff",
        a.phone || "—",
        getRecStatusLabel(a.status, L),
        moved === "teachers" ? "✓ Teachers" : moved === "employees" ? "✓ Office Staff" : "—",
      ].forEach((val, i) => {
        tr.appendChild(
          makeRecPdfEl(
            "td",
            {
              background: bg,
              border: "1px solid #cbd5e1",
              padding: "5px 6px",
              verticalAlign: "top",
              textAlign: i === 0 ? "center" : "left",
              fontWeight: i === 2 ? "700" : "400",
            },
            val
          )
        );
      });
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    sumTop.appendChild(tbl);

    const sumFoot = makeRecPdfEl("div", {
      display: "flex",
      justifyContent: "space-between",
      marginTop: "14px",
      paddingTop: "8px",
      borderTop: "1px solid #e2e8f0",
      fontSize: "10px",
      color: "#64748b",
    });
    sumFoot.appendChild(
      makeRecPdfEl("span", {}, `${schoolName} · ${L("ডাউনলোড তারিখ:", "Generated:")} ${fmtDate(new Date().toISOString().slice(0, 10), lang)}`)
    );
    sumFoot.appendChild(makeRecPdfEl("span", { fontWeight: "700" }, L("সারসংক্ষেপ তালিকা — পরবর্তী পৃষ্ঠাগুলোতে পূর্ণাঙ্গ তথ্য", "Summary List — Full Profiles Follow")));
    summaryPage.appendChild(sumTop);
    summaryPage.appendChild(sumFoot);
    host.appendChild(summaryPage);
    await renderNodeToPdfPages(pdf, html2canvas, summaryPage, true);
    host.innerHTML = "";

    // Individual Full Profile Pages
    const totalProfiles = list.length;
    for (let i = 0; i < totalProfiles; i++) {
      const app = list[i];
      if (onProgress) onProgress(`${i + 1}/${totalProfiles}`);
      const [photoDataUrl, sigDataUrl] = await Promise.all([
        toInlinePdfDataUrl(app.photoUrl || ""),
        toInlinePdfDataUrl(app.signatureUrl || ""),
      ]);
      const pNode = buildApplicantPdfPageNode({
        app,
        settings,
        logoDataUrl,
        photoDataUrl,
        sigDataUrl,
        principalSigDataUrl,
        movedSheet: getMovedSheet ? getMovedSheet(app) : "",
        lang,
        L,
        pageNote: `${L("আবেদনকারী", "Applicant")} ${fmtNum(i + 1, lang)} / ${fmtNum(totalProfiles, lang)}`,
      });
      host.appendChild(pNode);
      await renderNodeToPdfPages(pdf, html2canvas, pNode, false);
      host.innerHTML = "";
    }

    const safeTab = sanitizePdfFilename(tabLabel, "all");
    triggerPdfBlobDownload(pdf, `recruitment-all-applicants-${safeTab}.pdf`);
    if (toast) toast(L(`মোট ${fmtNum(list.length, lang)} জন আবেদনকারীর A4 PDF ডাউনলোড হয়েছে`, `Downloaded A4 PDF for ${list.length} applicants`));
  } catch (err) {
    console.error("All recruitment PDF failed:", err);
    if (toast) toast(L("সকল আবেদনকারীর PDF তৈরি করা যায়নি", "Failed to generate all applicants PDF"), true);
  } finally {
    if (host && host.parentNode) host.parentNode.removeChild(host);
    if (onProgress) onProgress("");
  }
}

/* ================================================================
   ২) অ্যাডমিন প্যানেল: পূর্ণাঙ্গ তথ্য দেখা (View Modal) ও PDF ডাউনলোড
================================================================ */
function RecruitmentViewModal({
  app,
  settings,
  movedSheet,
  canEdit,
  isBusy,
  onMoveToSheet,
  onEdit,
  onViewCert,
  onClose,
  toast,
}) {
  const { lang, L } = useLang();
  const [pdfBusy, setPdfBusy] = useState(false);
  if (!app) return null;

  const schoolName = settings?.name || L("আমার স্কুল", "My School");
  const schoolAddr = settings?.address || "";
  const schoolPhone = settings?.phone || "";
  const logoSrc = safeAssetUrl(settings?.idLogo || settings?.headerLogo || "");
  const photoSrc = safeAssetUrl(app.photoUrl || "");
  const sigSrc = safeAssetUrl(app.signatureUrl || "");
  const isTeacher = isTeacherDesignation(app.designation);

  const handleDownloadA4Pdf = async () => {
    setPdfBusy(true);
    try {
      await exportSingleApplicantPdf({ app, settings, movedSheet, lang, L, toast });
    } finally {
      setPdfBusy(false);
    }
  };

  const handlePrintPdf = () => {
    document.body.classList.add("printing-recruitment");
    const cleanup = () => {
      document.body.classList.remove("printing-recruitment");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 80);
  };

  return (
    <div className="modal-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal xl" style={{ maxWidth: 900 }}>
        <div className="no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0 }}>👤 {L("আবেদনকারীর পূর্ণাঙ্গ তথ্য", "Applicant Full Information")}</h2>
            <p className="sub" style={{ margin: "2px 0 0" }}>
              {app.nameBn}{app.nameEn ? ` (${app.nameEn})` : ""} · #{app.applicationNo || app.id}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-brand btn-sm"
              onClick={handleDownloadA4Pdf}
              disabled={pdfBusy}
            >
              {pdfBusy ? L("⏳ PDF তৈরি হচ্ছে…", "⏳ Generating…") : L("📄 A4 PDF ডাউনলোড", "📄 Download A4 PDF")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handlePrintPdf}>
              🖨 {L("প্রিন্ট", "Print")}
            </button>
            {canEdit && onEdit && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onEdit(app)}>
                ✏️ {L("এডিট", "Edit")}
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              {L("বন্ধ করুন", "Close")}
            </button>
          </div>
        </div>

        {/* চূড়ান্ত অ্যাপ্রুভ হলে Teachers / Office Staff শীটে পাঠানোর বার */}
        {app.status === "approved" && (
          <div className="rec-move-bar no-print">
            {movedSheet ? (
              <>
                <div style={{ fontWeight: 700, color: "#166534", fontSize: 13.5 }}>
                  {movedSheet === "teachers"
                    ? L("✅ এই আবেদনকারী ইতিমধ্যেই “Teachers” শীটে যুক্ত আছেন।", "✅ This applicant has already been moved to the Teachers sheet.")
                    : L("✅ এই আবেদনকারী ইতিমধ্যেই “Office Staff” শীটে যুক্ত আছেন।", "✅ This applicant has already been moved to the Office Staff sheet.")}
                </div>
                <span className="rec-moved-badge">
                  {movedSheet === "teachers" ? "✓ Teachers" : "✓ Office Staff"}
                </span>
              </>
            ) : (
              <>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#065f46" }}>
                  {L(
                    "চূড়ান্ত অনুমোদিত! সংশ্লিষ্ট শীটে যুক্ত করতে সিলেক্ট করুন:",
                    "Final Approved! Move this applicant to the target sheet:"
                  )}
                </div>
                {canEdit && onMoveToSheet && (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className={isTeacher ? "btn btn-brand btn-sm" : "btn btn-ghost btn-sm"}
                      onClick={() => onMoveToSheet(app, "teachers")}
                      disabled={isBusy}
                    >
                      → {L("Move to Teachers", "Move to Teachers")}
                    </button>
                    <button
                      type="button"
                      className={!isTeacher ? "btn btn-brand btn-sm" : "btn btn-ghost btn-sm"}
                      onClick={() => onMoveToSheet(app, "employees")}
                      disabled={isBusy}
                    >
                      → {L("Move to Office Staff", "Move to Office Staff")}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <div className="full-info-preview-box rec-pdf-print-area" style={{ maxHeight: "70vh", marginTop: 0 }}>
          <div className="full-info-pdf-sheet">
            <div className="full-info-pdf-head">
              <div className="full-info-pdf-brand">
                <div className="full-info-pdf-logo">
                  {logoSrc ? <img src={logoSrc} alt={schoolName} /> : "🏫"}
                </div>
                <div>
                  <h3 className="full-info-pdf-title">{schoolName}</h3>
                  <p className="full-info-pdf-sub">
                    {schoolAddr}{schoolPhone ? ` · ${schoolPhone}` : ""}
                  </p>
                  <p className="full-info-pdf-sub" style={{ color: "#1d6b3c", fontWeight: 700, marginTop: 3 }}>
                    {L("নিয়োগ আবেদন ফর্ম (Recruitment Application Form)", "Recruitment Application Form")} · #{app.applicationNo || app.id}
                  </p>
                </div>
              </div>
              <div className="full-info-pdf-photo">
                {photoSrc ? <img src={photoSrc} alt={app.nameBn} /> : (app.nameBn || "A").slice(0, 1)}
              </div>
            </div>

            <div className="full-info-single-grid" style={{ marginBottom: 14 }}>
              <div className="full-info-single-item">
                <small>{L("আবেদিত পদবী", "Applied Designation")}</small>
                <b>{app.designation}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("আবেদনের অবস্থা ও তারিখ", "Status & Date")}</small>
                <b>
                  {getRecStatusLabel(app.status, L)}{" "}
                  · {app.submittedAt ? fmtDate(app.submittedAt.slice(0, 10), lang) : "—"}
                </b>
              </div>
              <div className="full-info-single-item">
                <small>{L("নাম (বাংলায়)", "Name (Bangla)")}</small>
                <b>{app.nameBn}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("নাম (ইংরেজিতে)", "Name (English)")}</small>
                <b>{app.nameEn}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("পিতার নাম", "Father's Name")}</small>
                <b>{app.fatherName}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("মাতার নাম", "Mother's Name")}</small>
                <b>{app.motherName}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("মোবাইল নাম্বার", "Mobile Number")}</small>
                <b>{app.phone}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("নির্ধারিত শীট", "Target Sheet")}</small>
                <b>
                  {isTeacher ? "Teachers" : "Office Staff"}
                  {movedSheet ? (movedSheet === "teachers" ? " (✓ Added to Teachers)" : " (✓ Added to Office Staff)") : ""}
                </b>
              </div>
              <div className="full-info-single-item full">
                <small>{L("বর্তমান ঠিকানা", "Present Address")}</small>
                <b>{app.presentAddress}</b>
              </div>
              <div className="full-info-single-item full">
                <small>{L("স্থায়ী ঠিকানা", "Permanent Address")}</small>
                <b>{app.permanentAddress}</b>
              </div>
              {app.provisionalApprovedAt && (
                <div className="full-info-single-item">
                  <small>{L("সাময়িক অনুমোদনের তারিখ", "Provisional Approved At")}</small>
                  <b>{fmtDate(app.provisionalApprovedAt.slice(0, 10), lang)}</b>
                </div>
              )}
              {app.finalApprovedAt && (
                <div className="full-info-single-item">
                  <small>{L("চূড়ান্ত অনুমোদনের তারিখ", "Final Approved At")}</small>
                  <b>{fmtDate(app.finalApprovedAt.slice(0, 10), lang)}</b>
                </div>
              )}
            </div>

            <h4 style={{ margin: "12px 0 6px", color: "#123f24", fontSize: 13.5 }}>
              {L("শিক্ষাগত যোগ্যতা (Educational Qualifications)", "Educational Qualifications")}
            </h4>
            <table className="full-info-pdf-table" style={{ marginBottom: 14 }}>
              <thead>
                <tr>
                  <th>{L("ক্রম", "#")}</th>
                  <th>{L("স্তর", "Level")}</th>
                  <th>{L("বিভাগ / বিষয়", "Dept / Subject")}</th>
                  <th>{L("শিক্ষা প্রতিষ্ঠান", "Institution")}</th>
                  <th>{L("বোর্ড / বিশ্ববিদ্যালয়", "Board")}</th>
                  <th>{L("ফলাফল", "Result")}</th>
                  <th>{L("সাল", "Year")}</th>
                  <th>{L("সনদ", "Certificate")}</th>
                </tr>
              </thead>
              <tbody>
                {(app.educations || []).length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", color: "#64748b" }}>
                      {L("কোনো শিক্ষাগত যোগ্যতা যুক্ত করা হয়নি", "No educational qualifications listed")}
                    </td>
                  </tr>
                ) : (
                  (app.educations || []).map((ed, idx) => (
                    <tr key={ed.id || idx}>
                      <td>{fmtNum(idx + 1, lang)}</td>
                      <td><b>{ed.level}</b></td>
                      <td>{ed.department || "—"}</td>
                      <td>{ed.institution}</td>
                      <td>{ed.board || "—"}</td>
                      <td><b>{ed.result}</b></td>
                      <td>{fmtNum(ed.year, lang)}</td>
                      <td>
                        {safeAssetUrl(ed.certificateUrl) ? (
                          <button
                            type="button"
                            className="mini-btn no-print"
                            onClick={() =>
                              onViewCert?.({
                                title: `${app.nameBn} — ${ed.level} ${L("সনদ", "Certificate")}`,
                                url: ed.certificateUrl,
                                name: ed.certificateName,
                                mimeType: ed.certificateMimeType,
                              })
                            }
                          >
                            📎 {L("দেখুন", "View")}
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            <h4 style={{ margin: "12px 0 6px", color: "#123f24", fontSize: 13.5 }}>
              {L("কর্মঅভিজ্ঞতা (Work Experience)", "Work Experience")}
            </h4>
            {!Array.isArray(app.experiences) || app.experiences.length === 0 ? (
              <div style={{ fontSize: 12.5, color: "#64748b", marginBottom: 14 }}>
                {L("কোনো অভিজ্ঞতা যুক্ত করা হয়নি", "No experience listed")}
              </div>
            ) : (
              <table className="full-info-pdf-table" style={{ marginBottom: 14 }}>
                <thead>
                  <tr>
                    <th>{L("ক্রম", "#")}</th>
                    <th>{L("প্রতিষ্ঠান", "Organization")}</th>
                    <th>{L("পদবি", "Designation")}</th>
                    <th>{L("সময়কাল", "Duration")}</th>
                    <th>{L("বিবরণ", "Details")}</th>
                  </tr>
                </thead>
                <tbody>
                  {app.experiences.map((ex, idx) => (
                    <tr key={ex.id || idx}>
                      <td>{fmtNum(idx + 1, lang)}</td>
                      <td>{ex.organization}</td>
                      <td><b>{ex.designation}</b></td>
                      <td>{ex.duration || "—"}</td>
                      <td>{ex.details || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="full-info-pdf-foot">
              <div style={{ textAlign: "center" }}>
                {sigSrc && (
                  <img
                    src={sigSrc}
                    alt={L("আবেদনকারীর স্বাক্ষর", "Applicant Signature")}
                    style={{ maxHeight: 42, maxWidth: 150, objectFit: "contain", display: "block", margin: "0 auto 4px" }}
                  />
                )}
                <div className="esp-sig-line">{L("আবেদনকারীর স্বাক্ষর", "Applicant's Signature")}</div>
              </div>
              <div style={{ textAlign: "center" }}>
                <div className="esp-sig-line" style={{ marginTop: sigSrc ? 46 : 0 }}>
                  {L("অধ্যক্ষ / কর্তৃপক্ষের স্বাক্ষর", "Principal / Authority")}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================================================================
   ৩) অ্যাডমিন প্যানেল: আবেদন এডিট মোডাল
================================================================ */
function RecruitmentEditModal({ app, onSave, onClose }) {
  const { L } = useLang();
  const [f, setF] = useState(() => ({
    designation: app.designation || "",
    nameBn: app.nameBn || "",
    nameEn: app.nameEn || "",
    fatherName: app.fatherName || "",
    motherName: app.motherName || "",
    phone: app.phone || "",
    presentAddress: app.presentAddress || "",
    permanentAddress: app.permanentAddress || "",
    sameAddress: Boolean(app.sameAddress),
    educations: Array.isArray(app.educations) ? app.educations.map((e) => ({ ...e })) : [],
    experiences: Array.isArray(app.experiences) ? app.experiences.map((e) => ({ ...e })) : [],
    photoUrl: app.photoUrl || "",
    photoDataUrl: "",
    signatureUrl: app.signatureUrl || "",
    signatureDataUrl: "",
  }));
  const [saving, setSaving] = useState(false);

  const updateEdu = (idx, key, val) => {
    setF((prev) => ({
      ...prev,
      educations: prev.educations.map((item, i) => (i === idx ? { ...item, [key]: val } : item)),
    }));
  };

  const updateExp = (idx, key, val) => {
    setF((prev) => ({
      ...prev,
      experiences: prev.experiences.map((item, i) => (i === idx ? { ...item, [key]: val } : item)),
    }));
  };

  const handleCertReplace = async (idx, e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const res = await readPdfOrImageFile(file);
      setF((prev) => ({
        ...prev,
        educations: prev.educations.map((item, i) =>
          i === idx
            ? {
                ...item,
                certificateDataUrl: res.dataUrl,
                certificateName: res.name,
                certificateMimeType: res.mimeType,
              }
            : item
        ),
      }));
    } catch {
      // ignore invalid
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(app.id, f);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-bg" onClick={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}>
      <form className="modal xl" style={{ maxWidth: 820 }} onSubmit={handleSave}>
        <h2 style={{ margin: "0 0 10px" }}>✏️ {L("নিয়োগ আবেদন সম্পাদনা", "Edit Recruitment Application")} — #{app.applicationNo || app.id}</h2>
        <div className="form-grid">
          <div>
            <label>{L("পদবী *", "Designation *")}</label>
            <input
              type="text"
              value={f.designation}
              onChange={(e) => setF((p) => ({ ...p, designation: e.target.value }))}
              placeholder={L("পদবী লিখুন", "Enter designation")}
              required
            />
          </div>
          <div>
            <label>{L("মোবাইল নাম্বার *", "Mobile *")}</label>
            <input value={f.phone} onChange={(e) => setF((p) => ({ ...p, phone: e.target.value }))} required />
          </div>
          <div>
            <label>{L("নাম (বাংলা) *", "Name (Bangla) *")}</label>
            <input value={f.nameBn} onChange={(e) => setF((p) => ({ ...p, nameBn: e.target.value }))} required />
          </div>
          <div>
            <label>{L("নাম (ইংরেজি) *", "Name (English) *")}</label>
            <input value={f.nameEn} onChange={(e) => setF((p) => ({ ...p, nameEn: e.target.value }))} required />
          </div>
          <div>
            <label>{L("পিতার নাম *", "Father's Name *")}</label>
            <input value={f.fatherName} onChange={(e) => setF((p) => ({ ...p, fatherName: e.target.value }))} required />
          </div>
          <div>
            <label>{L("মাতার নাম *", "Mother's Name *")}</label>
            <input value={f.motherName} onChange={(e) => setF((p) => ({ ...p, motherName: e.target.value }))} required />
          </div>
          <div className="full">
            <label>{L("বর্তমান ঠিকানা *", "Present Address *")}</label>
            <input value={f.presentAddress} onChange={(e) => setF((p) => ({ ...p, presentAddress: e.target.value }))} required />
          </div>
          <div className="full">
            <label>{L("স্থায়ী ঠিকানা *", "Permanent Address *")}</label>
            <input value={f.permanentAddress} onChange={(e) => setF((p) => ({ ...p, permanentAddress: e.target.value }))} required />
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <b>{L("শিক্ষাগত যোগ্যতা", "Educational Qualifications")}</b>
            <button
              type="button"
              className="mini-btn"
              onClick={() =>
                setF((p) => ({
                  ...p,
                  educations: [
                    ...p.educations,
                    { id: makeRecUid("edu"), level: "অন্যান্য (Other)", department: "", institution: "", board: "", result: "", year: "" },
                  ],
                }))
              }
            >
              {L("+ যোগ করুন", "+ Add Row")}
            </button>
          </div>
          {f.educations.map((ed, idx) => (
            <div key={ed.id || idx} className="rec-subform-card" style={{ marginBottom: 8 }}>
              <div className="form-grid">
                <div>
                  <label>{L("স্তর", "Level")}</label>
                  <input value={ed.level} onChange={(e) => updateEdu(idx, "level", e.target.value)} required />
                </div>
                <div>
                  <label>{L("বিভাগ / বিষয়", "Department / Subject")}</label>
                  <input value={ed.department || ""} onChange={(e) => updateEdu(idx, "department", e.target.value)} placeholder={L("যেমন: বিজ্ঞান / বাংলা / হিসাববিজ্ঞান", "e.g. Science / Bangla")} />
                </div>
                <div>
                  <label>{L("শিক্ষা প্রতিষ্ঠান", "Institution")}</label>
                  <input value={ed.institution} onChange={(e) => updateEdu(idx, "institution", e.target.value)} required />
                </div>
                <div>
                  <label>{L("বোর্ড", "Board")}</label>
                  <input value={ed.board || ""} onChange={(e) => updateEdu(idx, "board", e.target.value)} />
                </div>
                <div>
                  <label>{L("ফলাফল", "Result")}</label>
                  <input value={ed.result || ""} onChange={(e) => updateEdu(idx, "result", e.target.value)} />
                </div>
                <div>
                  <label>{L("সাল", "Year")}</label>
                  <input value={ed.year || ""} onChange={(e) => updateEdu(idx, "year", e.target.value)} />
                </div>
                <div>
                  <label>{L("সনদ পরিবর্তন (ঐচ্ছিক)", "Replace Certificate")}</label>
                  <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => handleCertReplace(idx, e)} />
                </div>
              </div>
              {f.educations.length > 1 && (
                <button
                  type="button"
                  className="mini-btn red"
                  style={{ marginTop: 6 }}
                  onClick={() => setF((p) => ({ ...p, educations: p.educations.filter((_, i) => i !== idx) }))}
                >
                  {L("সারি মুছুন", "Remove Row")}
                </button>
              )}
            </div>
          ))}
        </div>

        <div style={{ marginTop: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <b>{L("অভিজ্ঞতা", "Experiences")}</b>
            <button
              type="button"
              className="mini-btn"
              onClick={() =>
                setF((p) => ({
                  ...p,
                  experiences: [...p.experiences, { id: makeRecUid("exp"), organization: "", designation: "", duration: "", details: "" }],
                }))
              }
            >
              {L("+ যোগ করুন", "+ Add Row")}
            </button>
          </div>
          {f.experiences.map((ex, idx) => (
            <div key={ex.id || idx} className="rec-subform-card" style={{ marginBottom: 8 }}>
              <div className="form-grid">
                <div>
                  <label>{L("প্রতিষ্ঠান", "Organization")}</label>
                  <input value={ex.organization} onChange={(e) => updateExp(idx, "organization", e.target.value)} />
                </div>
                <div>
                  <label>{L("পদবি", "Designation")}</label>
                  <input value={ex.designation} onChange={(e) => updateExp(idx, "designation", e.target.value)} />
                </div>
                <div>
                  <label>{L("সময়কাল", "Duration")}</label>
                  <input value={ex.duration || ""} onChange={(e) => updateExp(idx, "duration", e.target.value)} />
                </div>
                <div>
                  <label>{L("বিবরণ", "Details")}</label>
                  <input value={ex.details || ""} onChange={(e) => updateExp(idx, "details", e.target.value)} />
                </div>
              </div>
              <button
                type="button"
                className="mini-btn red"
                style={{ marginTop: 6 }}
                onClick={() => setF((p) => ({ ...p, experiences: p.experiences.filter((_, i) => i !== idx) }))}
              >
                {L("সরান", "Remove")}
              </button>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 16 }}>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            {L("বাতিল", "Cancel")}
          </button>
          <button type="submit" className="btn btn-brand" disabled={saving}>
            {saving ? L("সংরক্ষণ হচ্ছে...", "Saving...") : L("আপডেট সংরক্ষণ করুন", "Save Changes")}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ================================================================
   ৪) অ্যাডমিন প্যানেল: "রিকুইটমেন্ট" শীট মডিউল (তালিকা ভিউ)
================================================================ */
export function RecruitmentAdminModule({
  applications = [],
  teachers = [],
  employees = [],
  settings,
  canEdit = true,
  canDelete = true,
  onUpdateApplication,
  onDeleteApplication,
  onFinalApproveApplication,
  onMoveToSheet,
  onRefresh,
  toast,
}) {
  const { lang, L } = useLang();
  const [tab, setTab] = useState("pending"); // "pending" | "provisional" | "approved" | "all"
  const recTabsRef = useElasticIndicator(tab);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all"); // "all" | "teachers" | "employees"
  const [viewApp, setViewApp] = useState(null);
  const [editApp, setEditApp] = useState(null);
  const [certPreview, setCertPreview] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [singlePdfId, setSinglePdfId] = useState("");
  const [allPdfProgress, setAllPdfProgress] = useState("");

  // কোনো আবেদনকারী ইতিমধ্যেই Teachers বা Office Staff শীটে যুক্ত আছেন কিনা তা শনাক্তকরণ
  const getMovedSheet = (app) => {
    if (!app) return "";
    if (app.linkedRecordId) {
      if ((teachers || []).some((t) => t && t.id === app.linkedRecordId)) return "teachers";
      if ((employees || []).some((e) => e && e.id === app.linkedRecordId)) return "employees";
    }
    return "";
  };

  // ভিউ মোডাল খোলা অবস্থায় ডেটা আপডেট হলে সিঙ্ক রাখা
  const activeViewApp = useMemo(() => {
    if (!viewApp) return null;
    return (applications || []).find((a) => a.id === viewApp.id) || viewApp;
  }, [applications, viewApp]);

  const counts = useMemo(() => {
    const arr = Array.isArray(applications) ? applications : [];
    return {
      pending: arr.filter((a) => a.status === "pending").length,
      provisional: arr.filter((a) => a.status === "provisional").length,
      approved: arr.filter((a) => a.status === "approved").length,
      all: arr.length,
    };
  }, [applications]);

  const filtered = useMemo(() => {
    const arr = Array.isArray(applications) ? applications : [];
    const q = search.trim().toLowerCase();
    return arr.filter((a) => {
      if (tab !== "all" && a.status !== tab) return false;
      if (typeFilter === "teachers" && !isTeacherDesignation(a.designation)) return false;
      if (typeFilter === "employees" && isTeacherDesignation(a.designation)) return false;
      if (!q) return true;
      return (
        String(a.nameBn || "").toLowerCase().includes(q) ||
        String(a.nameEn || "").toLowerCase().includes(q) ||
        String(a.designation || "").toLowerCase().includes(q) ||
        String(a.phone || "").toLowerCase().includes(q) ||
        String(a.applicationNo || "").toLowerCase().includes(q)
      );
    });
  }, [applications, tab, typeFilter, search]);

  const handleProvisionalApprove = async (app) => {
    if (!canEdit) return;
    setBusyId(app.id);
    try {
      const ok = await onUpdateApplication(app.id, { status: "provisional" });
      if (ok && toast) {
        toast(L(`${app.nameBn}-কে সাময়িকভাবে অনুমোদন দেওয়া হয়েছে`, `${app.nameBn} provisionally approved`));
      }
    } finally {
      setBusyId("");
    }
  };

  const handleFinalApprove = async (app) => {
    if (!canEdit) return;
    setBusyId(app.id);
    try {
      await onFinalApproveApplication(app);
    } finally {
      setBusyId("");
    }
  };

  const handleMoveToSheet = async (app, targetSheet) => {
    if (!canEdit || !onMoveToSheet) return;
    if (targetSheet !== "teachers" && targetSheet !== "employees") return;
    setBusyId(app.id);
    try {
      await onMoveToSheet(app, targetSheet);
    } finally {
      setBusyId("");
    }
  };

  const handleDelete = async (id) => {
    if (!canDelete) return;
    setBusyId(id);
    try {
      await onDeleteApplication(id);
      setConfirmDeleteId(null);
      if (viewApp && viewApp.id === id) setViewApp(null);
    } finally {
      setBusyId("");
    }
  };

  const handleSaveEdit = async (id, patchBody) => {
    if (!canEdit) return;
    const ok = await onUpdateApplication(id, patchBody);
    if (ok) {
      setEditApp(null);
      if (toast) toast(L("নিয়োগ আবেদন আপডেট হয়েছে", "Application updated"));
    }
  };

  const handleSinglePdf = async (app) => {
    if (!app || singlePdfId) return;
    setSinglePdfId(app.id);
    try {
      await exportSingleApplicantPdf({
        app,
        settings,
        movedSheet: getMovedSheet(app),
        lang,
        L,
        toast,
      });
    } finally {
      setSinglePdfId("");
    }
  };

  const handleAllPdf = async () => {
    if (allPdfProgress || filtered.length === 0) return;
    const tabName =
      tab === "pending"
        ? "Pending"
        : tab === "provisional"
        ? "Provisional"
        : tab === "approved"
        ? "Final_Approved"
        : "All";
    await exportAllApplicantsPdf({
      apps: filtered,
      tabLabel: tabName,
      settings,
      getMovedSheet,
      lang,
      L,
      toast,
      onProgress: setAllPdfProgress,
    });
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
        <div>
          <h1 style={{ margin: "0 0 2px" }}>🧑‍🏫 {L("নিয়োগ আবেদন", "Recruitment")}</h1>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-brand btn-sm"
            onClick={handleAllPdf}
            disabled={Boolean(allPdfProgress) || filtered.length === 0}
          >
            {allPdfProgress
              ? L(`⏳ PDF তৈরি হচ্ছে… (${allPdfProgress})`, `⏳ Generating… (${allPdfProgress})`)
              : L(
                  `📄 সকল আবেদনকারীর PDF (${fmtNum(filtered.length, lang)})`,
                  `📄 All Applicants PDF (${filtered.length})`
                )}
          </button>
          {onRefresh && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onRefresh}>
              ↻ {L("রিফ্রেশ", "Refresh")}
            </button>
          )}
        </div>
      </div>

      {/* ট্যাব বার */}
      <div className="stu-sheet-tabs" ref={recTabsRef}>
        <button
          type="button"
          className={`stu-sheet-tab ${tab === "pending" ? "on" : ""}`}
          onClick={() => setTab("pending")}
        >
          <span>⏳ {L("পেন্ডিং", "Pending")}</span>
          <span className="stu-tab-badge">{fmtNum(counts.pending, lang)}</span>
        </button>
        <button
          type="button"
          className={`stu-sheet-tab ${tab === "provisional" ? "on" : ""}`}
          onClick={() => setTab("provisional")}
        >
          <span>🟡 {L("সাময়িক অ্যাপ্রুভ", "Provisional Approved")}</span>
          <span className="stu-tab-badge">{fmtNum(counts.provisional, lang)}</span>
        </button>
        <button
          type="button"
          className={`stu-sheet-tab ${tab === "approved" ? "on" : ""}`}
          onClick={() => setTab("approved")}
        >
          <span>✅ {L("চূড়ান্ত অ্যাপ্রুভ", "Final Approved")}</span>
          <span className="stu-tab-badge">{fmtNum(counts.approved, lang)}</span>
        </button>
        <button
          type="button"
          className={`stu-sheet-tab ${tab === "all" ? "on" : ""}`}
          onClick={() => setTab("all")}
        >
          <span>📋 {L("সকল আবেদন", "All")}</span>
          <span className="stu-tab-badge">{fmtNum(counts.all, lang)}</span>
        </button>
      </div>

      <div className="toolbar" style={{ marginBottom: 14 }}>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={L("নাম, পদবী, মোবাইল বা আবেদন নম্বর খুঁজুন…", "Search name, designation, mobile or application no…")}
        />
        <select
          className="rec-filter-select"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label={L("পদবির ধরন", "Category filter")}
        >
          <option value="all">{L("সকল ধরন", "All Types")}</option>
          <option value="teachers">{L("শিক্ষক পদ (Teachers)", "Teachers")}</option>
          <option value="employees">{L("অফিস কর্মী (Office Staff)", "Office Staff")}</option>
        </select>
        <span className="sp" />
        <span style={{ fontSize: 13.5, color: "var(--muted)" }}>
          {L(`মোট: ${fmtNum(filtered.length, lang)}টি`, `Showing: ${filtered.length}`)}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty">
          <b>{L("কোনো নিয়োগ আবেদন নেই", "No applications found")}</b>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 42 }}>#</th>
                <th>{L("আবেদনকারী", "Applicant")}</th>
                <th>{L("পদবি ও লক্ষ্য শীট", "Designation & Target")}</th>
                <th>{L("মোবাইল", "Mobile")}</th>
                <th>{L("অবস্থা", "Status")}</th>
                <th>{L("তারিখ", "Date")}</th>
                <th style={{ minWidth: 270 }}>{L("অ্যাকশন", "Action")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((app, idx) => {
                const targetIsTeacher = isTeacherDesignation(app.designation);
                const photoSrc = safeAssetUrl(app.photoUrl || "");
                const movedSheet = getMovedSheet(app);
                const isBusy = busyId === app.id;
                const isPdfBusy = singlePdfId === app.id;
                return (
                  <tr key={app.id}>
                    <td>{fmtNum(idx + 1, lang)}</td>
                    <td>
                      <div className="rec-applicant-cell">
                        <div className="rec-list-avatar">
                          {photoSrc ? (
                            <img src={photoSrc} alt={app.nameBn} />
                          ) : (
                            <span>{(app.nameBn || app.nameEn || "A").slice(0, 1)}</span>
                          )}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <button
                            type="button"
                            className="rec-applicant-name"
                            onClick={() => setViewApp(app)}
                          >
                            {app.nameBn || app.nameEn}
                          </button>
                          <div style={{ fontSize: 12, color: "var(--muted)" }}>
                            {app.nameEn ? `${app.nameEn} · ` : ""}#{app.applicationNo || app.id}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{app.designation}</div>
                      <span className={`rec-target-chip ${targetIsTeacher ? "teacher" : ""}`}>
                        {targetIsTeacher ? "Teachers" : "Office Staff"}
                      </span>
                    </td>
                    <td>{fmtNum(app.phone || "—", lang)}</td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
                        {app.status === "pending" && (
                          <span className="pill pill-warn">{L("⏳ পেন্ডিং", "⏳ Pending")}</span>
                        )}
                        {app.status === "provisional" && (
                          <span className="pill" style={{ background: "#fef3c7", color: "#92400e", border: "1px solid #f59e0b" }}>
                            {L("🟡 সাময়িক অ্যাপ্রুভ", "🟡 Provisional")}
                          </span>
                        )}
                        {app.status === "approved" && (
                          <span className="pill pill-ok">
                            {L("✅ চূড়ান্ত অ্যাপ্রুভ", "✅ Final Approved")}
                          </span>
                        )}
                        {movedSheet && (
                          <span className="rec-moved-badge">
                            {movedSheet === "teachers"
                              ? L("✓ Teachers-এ যুক্ত", "✓ In Teachers")
                              : L("✓ Office Staff-এ যুক্ত", "✓ In Office Staff")}
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ whiteSpace: "nowrap", fontSize: 13 }}>
                      {app.submittedAt ? fmtDate(app.submittedAt.slice(0, 10), lang) : "—"}
                    </td>
                    <td>
                      <div className="row-actions" style={{ flexWrap: "wrap", gap: 5 }}>
                        <button
                          type="button"
                          className="mini-btn"
                          style={{ background: "var(--brand-soft)", color: "var(--brand-dark)", borderColor: "var(--brand)" }}
                          onClick={() => setViewApp(app)}
                          disabled={isBusy}
                        >
                          👁 {L("দেখুন", "View")}
                        </button>
                        <button
                          type="button"
                          className="mini-btn"
                          onClick={() => handleSinglePdf(app)}
                          disabled={isBusy || Boolean(singlePdfId)}
                        >
                          {isPdfBusy ? "⏳…" : "📄 PDF"}
                        </button>

                        {canEdit && (
                          <button
                            type="button"
                            className="mini-btn"
                            onClick={() => setEditApp(app)}
                            disabled={isBusy}
                          >
                            ✏️ {L("এডিট", "Edit")}
                          </button>
                        )}

                        {canEdit && app.status === "pending" && (
                          <button
                            type="button"
                            className="mini-btn"
                            style={{ background: "#d97706", color: "#fff", borderColor: "#b45309" }}
                            onClick={() => handleProvisionalApprove(app)}
                            disabled={isBusy}
                          >
                            🟡 {L("সাময়িক অ্যাপ্রুভ", "Provisional")}
                          </button>
                        )}

                        {canEdit && app.status === "provisional" && (
                          <button
                            type="button"
                            className="mini-btn"
                            style={{ background: "var(--brand)", color: "#fff", borderColor: "var(--brand)" }}
                            onClick={() => handleFinalApprove(app)}
                            disabled={isBusy}
                          >
                            ✅ {L("চূড়ান্ত অ্যাপ্রুভ", "Final Approve")}
                          </button>
                        )}

                        {canEdit && app.status === "approved" && !movedSheet && onMoveToSheet && (
                          <select
                            className="rec-move-select"
                            value=""
                            disabled={isBusy}
                            aria-label={L("শীটে পাঠান", "Move to sheet")}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === "teachers" || val === "employees") {
                                handleMoveToSheet(app, val);
                              }
                            }}
                          >
                            <option value="">{L("→ Move to…", "→ Move to…")}</option>
                            <option value="teachers">
                              {targetIsTeacher
                                ? L("→ Teachers শীট ★", "→ Teachers ★")
                                : L("→ Teachers শীট", "→ Teachers")}
                            </option>
                            <option value="employees">
                              {!targetIsTeacher
                                ? L("→ Office Staff শীট ★", "→ Office Staff ★")
                                : L("→ Office Staff শীট", "→ Office Staff")}
                            </option>
                          </select>
                        )}

                        <EditHistoryBadge
                          collectionKey="recruitmentApplications"
                          recordId={app.id}
                          label={app.nameBn || app.nameEn || app.id}
                        />

                        {canDelete && (confirmDeleteId === app.id ? (
                          <>
                            <button
                              type="button"
                              className="mini-btn red"
                              style={{ background: "var(--danger)", color: "#fff" }}
                              onClick={() => handleDelete(app.id)}
                              disabled={isBusy}
                            >
                              {L("নিশ্চিত", "Confirm")}
                            </button>
                            <button
                              type="button"
                              className="mini-btn"
                              onClick={() => setConfirmDeleteId(null)}
                              disabled={isBusy}
                            >
                              {L("বাতিল", "Cancel")}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="mini-btn red"
                            onClick={() => setConfirmDeleteId(app.id)}
                            disabled={isBusy}
                          >
                            🗑
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {activeViewApp && (
        <RecruitmentViewModal
          app={activeViewApp}
          settings={settings}
          movedSheet={getMovedSheet(activeViewApp)}
          canEdit={canEdit}
          isBusy={busyId === activeViewApp.id}
          onMoveToSheet={handleMoveToSheet}
          onEdit={(a) => setEditApp(a)}
          onViewCert={(cert) => setCertPreview(cert)}
          onClose={() => setViewApp(null)}
          toast={toast}
        />
      )}

      {editApp && (
        <RecruitmentEditModal
          app={editApp}
          onSave={handleSaveEdit}
          onClose={() => setEditApp(null)}
        />
      )}

      {certPreview && (
        <CertificateViewerModal
          cert={certPreview}
          onClose={() => setCertPreview(null)}
        />
      )}
    </div>
  );
}

export default RecruitmentAdminModule;

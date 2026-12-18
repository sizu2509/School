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
            <p className="sub" style={{ margin: 0 }}>
              {schoolName || L("প্রতিষ্ঠান", "Institution")} ·{" "}
              {L(
                "তথ্য, শিক্ষাগত যোগ্যতা, অভিজ্ঞতা, ছবি ও স্বাক্ষর দিয়ে ফর্ম সম্পন্ন করুন",
                "Complete details, qualifications, experience, photo & signature"
              )}
            </p>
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
                <h3 style={{ margin: "0 0 6px", fontSize: 15, color: "var(--brand-dark)" }}>
                  📷 {L("১. পাসপোর্ট সাইজের ছবি আপলোড *", "1. Upload Applicant Photo *")}
                </h3>
                <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "var(--muted)" }}>
                  {L("স্পষ্ট JPG, PNG বা WebP ছবি নির্বাচন করুন।", "Select a clear JPG, PNG, or WebP portrait photo.")}
                </p>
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
                <h3 style={{ margin: "0 0 6px", fontSize: 15, color: "var(--brand-dark)" }}>
                  ✍️ {L("২. স্বাক্ষর আপলোড *", "2. Upload Signature *")}
                </h3>
                <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "var(--muted)" }}>
                  {L("সাদা কাগজে করা স্বাক্ষরের স্পষ্ট ছবি (JPG / PNG) আপলোড করুন।", "Upload clear signature image (JPG / PNG).")}
                </p>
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

            {!bothUploaded && (
              <div className="note-box" style={{ marginTop: 12 }}>
                {L("ছবি এবং স্বাক্ষর উভয়ই আপলোড করার পর “সাবমিট অ্যাপলিকেশন” বাটনটি প্রদর্শিত হবে।", "The “Submit Application” button will appear once both Photo and Signature are uploaded.")}
              </div>
            )}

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
   ২) অ্যাডমিন প্যানেল: PDF প্রিভিউ ও ডাউনলোড মোডাল
================================================================ */
function RecruitmentPdfModal({ app, settings, onClose }) {
  const { lang, L } = useLang();
  if (!app) return null;

  const schoolName = settings?.name || L("আমার স্কুল", "My School");
  const schoolAddr = settings?.address || "";
  const schoolPhone = settings?.phone || "";
  const logoSrc = safeAssetUrl(settings?.idLogo || "");
  const photoSrc = safeAssetUrl(app.photoUrl || "");
  const sigSrc = safeAssetUrl(app.signatureUrl || "");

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
      <div className="modal xl" style={{ maxWidth: 880 }}>
        <div className="no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
          <h2 style={{ margin: 0 }}>📄 {L("আবেদন ফর্ম PDF প্রিভিউ", "Application Form PDF Preview")}</h2>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn btn-brand btn-sm" onClick={handlePrintPdf}>
              {L("🖨 PDF ডাউনলোড / প্রিন্ট", "🖨 Download PDF / Print")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              {L("বন্ধ করুন", "Close")}
            </button>
          </div>
        </div>

        <div className="full-info-preview-box rec-pdf-print-area" style={{ maxHeight: "74vh" }}>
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
                  {app.status === "approved"
                    ? L("চূড়ান্ত অনুমোদিত", "Final Approved")
                    : app.status === "provisional"
                    ? L("সাময়িক অনুমোদিত", "Provisional Approved")
                    : L("পেন্ডিং", "Pending")}{" "}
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
                <b>{isTeacherDesignation(app.designation) ? "Teachers" : "Office Staff"}</b>
              </div>
              <div className="full-info-single-item full">
                <small>{L("বর্তমান ঠিকানা", "Present Address")}</small>
                <b>{app.presentAddress}</b>
              </div>
              <div className="full-info-single-item full">
                <small>{L("স্থায়ী ঠিকানা", "Permanent Address")}</small>
                <b>{app.permanentAddress}</b>
              </div>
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
                {(app.educations || []).map((ed, idx) => (
                  <tr key={ed.id || idx}>
                    <td>{fmtNum(idx + 1, lang)}</td>
                    <td><b>{ed.level}</b></td>
                    <td>{ed.department || "—"}</td>
                    <td>{ed.institution}</td>
                    <td>{ed.board || "—"}</td>
                    <td><b>{ed.result}</b></td>
                    <td>{fmtNum(ed.year, lang)}</td>
                    <td>{ed.certificateUrl ? (ed.certificateName || L("সংযুক্ত", "Attached")) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {Array.isArray(app.experiences) && app.experiences.length > 0 && (
              <>
                <h4 style={{ margin: "12px 0 6px", color: "#123f24", fontSize: 13.5 }}>
                  {L("কর্মঅভিজ্ঞতা (Work Experience)", "Work Experience")}
                </h4>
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
              </>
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
   ৪) অ্যাডমিন প্যানেল: "রিকুইটমেন্ট" শীট মডিউল
================================================================ */
export function RecruitmentAdminModule({
  applications = [],
  settings,
  canEdit = true,
  canDelete = true,
  onUpdateApplication,
  onDeleteApplication,
  onFinalApproveApplication,
  onRefresh,
  toast,
}) {
  const { lang, L } = useLang();
  const [tab, setTab] = useState("pending"); // "pending" | "provisional" | "approved" | "all"
  const recTabsRef = useElasticIndicator(tab);
  const [search, setSearch] = useState("");
  const [pdfApp, setPdfApp] = useState(null);
  const [editApp, setEditApp] = useState(null);
  const [certPreview, setCertPreview] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busyId, setBusyId] = useState("");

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
      if (!q) return true;
      return (
        String(a.nameBn || "").toLowerCase().includes(q) ||
        String(a.nameEn || "").toLowerCase().includes(q) ||
        String(a.designation || "").toLowerCase().includes(q) ||
        String(a.phone || "").toLowerCase().includes(q) ||
        String(a.applicationNo || "").toLowerCase().includes(q)
      );
    });
  }, [applications, tab, search]);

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

  const handleDelete = async (id) => {
    if (!canDelete) return;
    setBusyId(id);
    try {
      await onDeleteApplication(id);
      setConfirmDeleteId(null);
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

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
        <div>
          <h1 style={{ margin: "0 0 2px" }}>🧑‍🏫 {L("রিকুইটমেন্ট (নিয়োগ আবেদন)", "Recruitment Applications")}</h1>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--muted)" }}>
            {L(
              "পেন্ডিং → সাময়িক অ্যাপ্রুভ → চূড়ান্ত অ্যাপ্রুভ (পদবি অনুযায়ী স্বয়ংক্রিয়ভাবে Teachers অথবা Office Staff শীটে জমা হবে)",
              "Pending → Provisional Approval → Final Approval (routes automatically to Teachers or Office Staff sheet)"
            )}
          </p>
        </div>
        {onRefresh && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onRefresh}>
            ↻ {L("রিফ্রেশ", "Refresh")}
          </button>
        )}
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
        <span className="sp" />
        <span style={{ fontSize: 13.5, color: "var(--muted)" }}>
          {L(`মোট: ${fmtNum(filtered.length, lang)}টি`, `Showing: ${filtered.length}`)}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty">
          <b>{L("এই তালিকায় কোনো নিয়োগ আবেদন নেই", "No recruitment applications in this tab")}</b>
          {tab === "pending" &&
            L("হোমপেজের সার্কুলার → নিয়োগ সার্কুলার থেকে কেউ আবেদন করলে এখানে পেন্ডিং হিসেবে দেখাবে।", "Applications submitted from Homepage Circular → Recruitment Circular will appear here as Pending.")}
        </div>
      ) : (
        <div style={{ display: "grid", gap: 14 }}>
          {filtered.map((app) => {
            const targetIsTeacher = isTeacherDesignation(app.designation);
            const photoSrc = safeAssetUrl(app.photoUrl || "");
            const sigSrc = safeAssetUrl(app.signatureUrl || "");
            const isBusy = busyId === app.id;
            return (
              <div className="card rec-admin-card" key={app.id}>
                <div className="rec-admin-top">
                  <div style={{ display: "flex", gap: 12, alignItems: "flex-start", flex: 1, minWidth: 260 }}>
                    <div className="rec-admin-photo">
                      {photoSrc ? (
                        <img src={photoSrc} alt={app.nameBn} />
                      ) : (
                        <span>{(app.nameBn || "A").slice(0, 1)}</span>
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                        <h3 style={{ margin: 0, fontSize: 17 }}>{app.nameBn}</h3>
                        <span style={{ fontSize: 13.5, color: "var(--muted)" }}>({app.nameEn})</span>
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
                            {app.routedTo === "employees" || (!app.routedTo && !targetIsTeacher)
                              ? L("✅ চূড়ান্ত অ্যাপ্রুভ → Office Staff", "✅ Approved → Office Staff")
                              : L("✅ চূড়ান্ত অ্যাপ্রুভ → Teachers", "✅ Approved → Teachers")}
                          </span>
                        )}
                      </div>
                      <div style={{ marginTop: 4, display: "flex", gap: 10, flexWrap: "wrap", fontSize: 13.5, color: "var(--ink2)" }}>
                        <span><b>{L("পদবী:", "Designation:")}</b> {app.designation}</span>
                        <span>·</span>
                        <span>
                          <b>{L("লক্ষ্য শীট:", "Target:")}</b>{" "}
                          <span style={{ color: targetIsTeacher ? "var(--brand-dark)" : "#1d4ed8", fontWeight: 700 }}>
                            {targetIsTeacher ? "Teachers" : "Office Staff"}
                          </span>
                        </span>
                        <span>·</span>
                        <span><b>#{app.applicationNo || app.id}</b></span>
                        <span>·</span>
                        <span>📞 {app.phone}</span>
                      </div>
                      <div style={{ marginTop: 6, fontSize: 13, color: "var(--ink2)", display: "grid", gap: 2 }}>
                        <div>
                          <b>{L("পিতা:", "Father:")}</b> {app.fatherName} · <b>{L("মাতা:", "Mother:")}</b> {app.motherName}
                        </div>
                        <div>
                          <b>{L("বর্তমান ঠিকানা:", "Present:")}</b> {app.presentAddress}
                        </div>
                        <div>
                          <b>{L("স্থায়ী ঠিকানা:", "Permanent:")}</b> {app.permanentAddress}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* আবেদনকারীর স্বাক্ষর ও অ্যাকশন বাটনসমূহ */}
                  <div className="rec-admin-actions-col">
                    {sigSrc && (
                      <div className="rec-sig-thumb-wrap">
                        <img src={sigSrc} alt={L("স্বাক্ষর", "Signature")} />
                        <small>{L("স্বাক্ষর", "Signature")}</small>
                      </div>
                    )}
                    <div className="row-actions" style={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
                      <EditHistoryBadge
                        collectionKey="recruitmentApplications"
                        recordId={app.id}
                        label={app.nameBn || app.nameEn || app.id}
                      />
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={() => setPdfApp(app)}
                        disabled={isBusy}
                      >
                        📄 {L("PDF ডাউনলোড", "Download PDF")}
                      </button>

                      {canEdit && (
                        <button
                          type="button"
                          className="mini-btn"
                          style={{ background: "var(--accent-soft)", color: "var(--ink)", borderColor: "var(--accent)" }}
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
                          🟡 {L("সাময়িক অ্যাপ্রুভ", "Provisional Approve")}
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

                      {canDelete && (confirmDeleteId === app.id ? (
                        <>
                          <button
                            type="button"
                            className="mini-btn red"
                            style={{ background: "var(--danger)", color: "#fff" }}
                            onClick={() => handleDelete(app.id)}
                            disabled={isBusy}
                          >
                            {L("নিশ্চিত মুছুন", "Confirm Delete")}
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
                          🗑 {L("ডিলিট", "Delete")}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* শিক্ষাগত যোগ্যতা ও অভিজ্ঞতা সারসংক্ষেপ */}
                <div className="rec-admin-subgrid">
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--brand-dark)", marginBottom: 4 }}>
                      🎓 {L("শিক্ষাগত যোগ্যতা", "Educational Qualifications")}
                    </div>
                    <div style={{ display: "grid", gap: 5 }}>
                      {(app.educations || []).map((ed, idx) => (
                        <div className="rec-mini-edu" key={ed.id || idx}>
                          <span>
                            <b>{ed.level}</b>{ed.department ? ` [${ed.department}]` : ""} — {ed.institution}
                            {ed.board ? ` (${ed.board})` : ""} · {L("ফলাফল:", "Res:")} <b>{ed.result}</b> · {fmtNum(ed.year, lang)}
                          </span>
                          {safeAssetUrl(ed.certificateUrl) && (
                            <button
                              type="button"
                              className="mini-btn"
                              onClick={() =>
                                setCertPreview({
                                  title: `${app.nameBn} — ${ed.level} ${L("সনদ", "Certificate")}`,
                                  url: ed.certificateUrl,
                                  name: ed.certificateName,
                                  mimeType: ed.certificateMimeType,
                                })
                              }
                            >
                              📎 {L("সনদ দেখুন", "View Cert")}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--brand-dark)", marginBottom: 4 }}>
                      💼 {L("কর্মঅভিজ্ঞতা", "Work Experience")}
                    </div>
                    {!Array.isArray(app.experiences) || app.experiences.length === 0 ? (
                      <div style={{ fontSize: 13, color: "var(--muted)" }}>
                        {L("কোনো অভিজ্ঞতা যুক্ত করা হয়নি", "No experience listed")}
                      </div>
                    ) : (
                      <div style={{ display: "grid", gap: 5 }}>
                        {app.experiences.map((ex, idx) => (
                          <div className="rec-mini-edu" key={ex.id || idx}>
                            <span>
                              <b>{ex.designation}</b> — {ex.organization}
                              {ex.duration ? ` (${ex.duration})` : ""}
                              {ex.details ? ` · ${ex.details}` : ""}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pdfApp && (
        <RecruitmentPdfModal
          app={pdfApp}
          settings={settings}
          onClose={() => setPdfApp(null)}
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

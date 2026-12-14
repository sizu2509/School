import React, { useState, useRef, useEffect } from "react";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import {
  useLang,
  fmtNum,
  fmtMoney,
  fmtDate,
  fmtYear,
  normalizeYearId,
  DEFAULT_ACTIVE_YEAR,
  tClass,
  tSection,
  tCostHead,
} from "./i18n.js";
import { safeAssetUrl } from "./RecruitmentModule.jsx";
import { useElasticIndicator } from "./motion";
import { buildDocumentHeaderThemeVars } from "./themeUtils.js";

async function inlineCloneImages(rootEl) {
  const imgs = Array.from(rootEl.querySelectorAll("img"));
  await Promise.all(
    imgs.map(async img => {
      const src = img.getAttribute("src") || "";
      if (!src) return;
      if (src.startsWith("data:")) {
        if (!img.complete) {
          await new Promise(resolve => {
            img.onload = resolve;
            img.onerror = resolve;
          });
        }
        return;
      }
      try {
        const res = await fetch(src, { mode: "cors", credentials: "same-origin" });
        if (res.ok) {
          const blob = await res.blob();
          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(String(reader.result || ""));
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          if (dataUrl.startsWith("data:")) {
            img.setAttribute("src", dataUrl);
            return;
          }
        }
      } catch {
        // Fallback check for same-origin URL
      }
      try {
        const testUrl = new URL(src, window.location.href);
        if (testUrl.origin !== window.location.origin) {
          img.remove();
        }
      } catch {
        img.remove();
      }
    })
  );
}

export default function AdmissionFormPdfModal({
  admission = null,
  settings = {},
  activeYear,
  costTypes = [],
  showCost = true,
  initialBlank = false,
  onClose,
}) {
  const { lang, L } = useLang();
  const hasFilledData = Boolean(
    admission &&
      (
        admission.name ||
        admission.nameEn ||
        admission.fatherName ||
        admission.motherName ||
        admission.phone ||
        admission.dob ||
        admission.studentUserId
      )
  );
  const [mode, setMode] = useState(initialBlank || !hasFilledData ? "blank" : "filled");
  const modeTabsRef = useElasticIndicator(mode);
  const sheetRef = useRef(null);
  const [downloading, setDownloading] = useState(false);
  const [dlFeedback, setDlFeedback] = useState({ type: "", text: "" });
  const [readyFile, setReadyFile] = useState(null);

  useEffect(() => {
    return () => {
      if (readyFile && readyFile.url) {
        URL.revokeObjectURL(readyFile.url);
      }
    };
  }, [readyFile]);

  const isBlank = mode === "blank" || !admission;
  const a = admission || {};

  const yr = normalizeYearId(a.year || activeYear || DEFAULT_ACTIVE_YEAR);
  const schoolName = settings?.name || L("আদর্শ স্কুল", "Ideal School");
  const schoolMotto = settings?.motto || "";
  const schoolAddr = settings?.address || "";
  const schoolPhone = settings?.phone || "";
  const schoolEmail = settings?.email || "";
  const logoSrc = safeAssetUrl(settings?.headerLogo || settings?.idLogo || "");
  const principalSigSrc = safeAssetUrl(settings?.principalSignature || "");
  const docThemeVars = buildDocumentHeaderThemeVars(settings);

  const photoSrc = !isBlank
    ? safeAssetUrl(a.studentPhotoUrl || a.studentPhotoDataUrl || a.photo || "")
    : "";
  const certSrc = !isBlank
    ? safeAssetUrl(a.birthCertificateUrl || a.birthCertificateDataUrl || "")
    : "";
  const receiptSrc = !isBlank
    ? safeAssetUrl(a.paymentReceiptUrl || a.paymentReceiptDataUrl || "")
    : "";

  const valOrBlank = (v, minWidth = 96) => {
    const s = String(v ?? "").trim();
    if (isBlank) {
      return <span className="adm-pdf-blank-line" style={{ minWidth }} aria-hidden="true" />;
    }
    return s || "—";
  };

  const statusLabel = () => {
    if (isBlank) return L("নতুন আবেদন (অফিস ব্যবহার)", "New Application");
    if (a.status === "approved") return L("অনুমোদিত (Approved)", "Approved");
    if (a.status === "rejected") return L("বাতিল (Rejected)", "Rejected");
    if (a.status === "pending") return L("অপেক্ষমাণ (Pending)", "Pending");
    return L("খসড়া / জমা পূর্ব", "Draft / Pre-Submit");
  };

  const genderLabel = () => {
    if (isBlank) {
      return L("☐ পুরুষ   ☐ মহিলা   ☐ অন্যান্য", "☐ Male   ☐ Female   ☐ Other");
    }
    const g = String(a.gender || "").trim();
    if (g === "Male") return L("পুরুষ (Male)", "Male");
    if (g === "Female") return L("মহিলা (Female)", "Female");
    if (g === "Other") return L("অন্যান্য (Other)", "Other");
    return g || "—";
  };

  const buildPdfFileName = () => {
    if (isBlank) return `online-admission-form-${yr}-blank-A4.pdf`;
    const idSlug = String(a.studentUserId || a.nameEn || a.id || "applicant")
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40);
    return `online-admission-form-${yr}-${idSlug || "applicant"}-A4.pdf`;
  };

  const handleDownloadPdfFile = async () => {
    if (downloading || !sheetRef.current) return;
    setDownloading(true);
    setDlFeedback({
      type: "info",
      text: L("১ পেজের A4 PDF তৈরি হচ্ছে… অনুগ্রহ করে অপেক্ষা করুন।", "Generating single-page A4 PDF… please wait."),
    });
    let offscreenHost = null;
    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      const sourceEl = sheetRef.current;
      offscreenHost = document.createElement("div");
      offscreenHost.style.position = "fixed";
      offscreenHost.style.left = "-99999px";
      offscreenHost.style.top = "0";
      offscreenHost.style.width = "794px";
      offscreenHost.style.background = "#ffffff";
      offscreenHost.style.color = "#18261a";
      offscreenHost.style.padding = "0";
      offscreenHost.style.zIndex = "-1";
      offscreenHost.style.pointerEvents = "none";

      const clone = sourceEl.cloneNode(true);
      clone.classList.add("is-pdf-export");
      clone.style.width = "794px";
      clone.style.maxWidth = "794px";
      clone.style.boxSizing = "border-box";
      clone.style.boxShadow = "none";
      clone.style.borderRadius = "0";
      clone.style.background = "#ffffff";
      offscreenHost.appendChild(clone);
      document.body.appendChild(offscreenHost);

      await inlineCloneImages(clone);
      await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 60)));

      const canvas = await html2canvas(clone, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#ffffff",
        width: 794,
        height: clone.scrollHeight,
        windowWidth: 794,
        logging: false,
      });

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });

      // Strictly fit entire admission form onto ONE single A4 page (210mm x 297mm)
      const marginX = 6;
      const marginY = 6;
      const maxW = 210 - marginX * 2; // 198mm
      const maxH = 297 - marginY * 2; // 285mm
      const scale = Math.min(maxW / canvas.width, maxH / canvas.height);
      const renderW = canvas.width * scale;
      const renderH = canvas.height * scale;
      const offsetX = (210 - renderW) / 2;
      const offsetY = marginY + Math.max(0, (maxH - renderH) / 4);

      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      pdf.addImage(imgData, "JPEG", offsetX, offsetY, renderW, renderH, undefined, "FAST");

      const fileName = buildPdfFileName();
      const pdfBlob = pdf.output("blob");
      const blobUrl = URL.createObjectURL(pdfBlob);
      setReadyFile({ url: blobUrl, name: fileName });
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = fileName;
      link.rel = "noopener";
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();

      setDlFeedback({
        type: "ok",
        text: L(
          `✅ ১ পেজের A4 PDF (${fileName}) ডাউনলোড শুরু হয়েছে।`,
          `✅ Single-page A4 PDF (${fileName}) download started.`
        ),
      });
    } catch (err) {
      console.error("Admission PDF export error:", err);
      setDlFeedback({
        type: "err",
        text: L(
          "সরাসরি PDF তৈরি করতে সমস্যা হয়েছে — 'প্রিন্ট' বাটন দিয়ে Save as PDF চেষ্টা করুন।",
          "Could not generate PDF directly — please try the Print / Save as PDF button."
        ),
      });
    } finally {
      if (offscreenHost && offscreenHost.parentNode) {
        offscreenHost.parentNode.removeChild(offscreenHost);
      }
      setDownloading(false);
    }
  };

  const handlePrintPdf = () => {
    const existingRule = document.getElementById("adm-a4-print-page-style");
    if (existingRule) existingRule.remove();
    const styleEl = document.createElement("style");
    styleEl.id = "adm-a4-print-page-style";
    styleEl.textContent = "@page { size: A4 portrait; margin: 6mm; }";
    document.head.appendChild(styleEl);

    document.body.classList.add("printing-admission");
    const cleanup = () => {
      document.body.classList.remove("printing-admission");
      const r = document.getElementById("adm-a4-print-page-style");
      if (r) r.remove();
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 80);
  };

  const validCosts = Array.isArray(costTypes) ? costTypes : [];
  const totalAnnualCost = validCosts.reduce((sum, item) => sum + (+item?.amount || 0), 0);
  const costPairCount = Math.ceil(validCosts.length / 2);
  const costRows = Array.from({ length: costPairCount }, (_, rIdx) => [
    validCosts[rIdx * 2] || null,
    validCosts[rIdx * 2 + 1] || null,
  ]);

  return (
    <div
      className="modal-bg"
      style={{ zIndex: 1250 }}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal xl" style={{ maxWidth: 920 }}>
        <div
          className="no-print"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
            marginBottom: 10,
          }}
        >
          <div>
            <h2 style={{ margin: 0 }}>
              📄 {L("অনলাইন ভর্তি আবেদন ফরম (১ পেজ A4 PDF)", "Online Admission Form (1-Page A4 PDF)")}
            </h2>
            <p className="sub" style={{ margin: "2px 0 0" }}>
              {L(
                "ফরমটির সকল অপশন এক পেজের A4 আকারে সুন্দরভাবে সাজানো হয়েছে — 'PDF ডাউনলোড' বাটনে ক্লিক করুন।",
                "All admission form fields are cleanly organized onto a single A4 page — click Download PDF."
              )}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-brand btn-sm"
              disabled={downloading}
              onClick={handleDownloadPdfFile}
            >
              {downloading
                ? L("⏳ PDF তৈরি হচ্ছে…", "⏳ Generating PDF…")
                : L("⬇ ১-পেজ A4 PDF ডাউনলোড", "⬇ Download 1-Page A4 PDF")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handlePrintPdf}>
              🖨 {L("প্রিন্ট", "Print")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              {L("বন্ধ করুন", "Close")}
            </button>
          </div>
        </div>

        {dlFeedback.text && (
          <div
            className={`adm-scan-msg no-print ${dlFeedback.type === "err" ? "err" : dlFeedback.type === "ok" ? "ok" : "loading"}`}
            style={{ marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}
          >
            <span>{dlFeedback.text}</span>
            {readyFile && (
              <a
                href={readyFile.url}
                download={readyFile.name}
                className="mini-btn"
                style={{ background: "var(--brand)", color: "#fff", borderColor: "var(--brand)", textDecoration: "none" }}
              >
                ⬇ {L("ফাইল সেভ করুন", "Save PDF File")}
              </a>
            )}
          </div>
        )}

        {admission && (
          <div ref={modeTabsRef} className="role-tabs no-print" style={{ marginBottom: 10 }}>
            <button
              type="button"
              className={mode === "filled" ? "on" : ""}
              onClick={() => { setMode("filled"); setReadyFile(null); setDlFeedback({ type: "", text: "" }); }}
            >
              📝 {L("পূরণকৃত ভর্তি ফরম", "Filled Admission Form")}
            </button>
            <button
              type="button"
              className={mode === "blank" ? "on" : ""}
              onClick={() => { setMode("blank"); setReadyFile(null); setDlFeedback({ type: "", text: "" }); }}
            >
              📄 {L("খালি প্রিন্টযোগ্য ফরম", "Blank Printable Form")}
            </button>
          </div>
        )}

        <div className="full-info-preview-box adm-pdf-print-area" style={{ maxHeight: "74vh" }}>
          <div className="adm-a4-sheet" ref={sheetRef} style={docThemeVars}>
            {/* Institution Letterhead & Photo */}
            <div className="adm-a4-head">
              <div className="adm-a4-brand">
                <div className="adm-a4-logo">
                  {logoSrc ? <img src={logoSrc} alt={schoolName} /> : "🎓"}
                </div>
                <div className="adm-a4-brand-text">
                  <h3 className="adm-a4-title">{schoolName}</h3>
                  {schoolMotto && <p className="adm-a4-motto">{schoolMotto}</p>}
                  {(schoolAddr || schoolPhone || schoolEmail) && (
                    <p className="adm-a4-contact">
                      {[schoolAddr, schoolPhone, schoolEmail].filter(Boolean).join("  ·  ")}
                    </p>
                  )}
                  <div className="adm-a4-banner">
                    {L(
                      `অনলাইন ভর্তি আবেদন ফরম · শিক্ষাবর্ষ ${fmtYear(yr, lang)}`,
                      `Online Admission Application Form · Academic Year ${fmtYear(yr, lang)}`
                    )}
                  </div>
                </div>
              </div>
              <div className="adm-a4-photo-wrap">
                <div className="adm-a4-photo">
                  {photoSrc ? (
                    <img src={photoSrc} alt={a.name || "Student"} />
                  ) : (
                    <span>{L("পাসপোর্ট\nছবি", "Passport\nPhoto")}</span>
                  )}
                </div>
              </div>
            </div>
            <div className="adm-a4-prism" aria-hidden="true" />
            <div className="adm-a4-body">

            {/* Meta Strip */}
            <div className="adm-a4-meta-grid">
              <div className="adm-a4-cell">
                <small>{L("শিক্ষার্থী ইউজার আইডি", "Student User ID")}</small>
                <b>{isBlank ? valOrBlank("", 110) : (a.studentUserId || "—")}</b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("ভর্তিচ্ছু শ্রেণি ও শাখা", "Target Class & Section")}</small>
                <b>
                  {isBlank
                    ? valOrBlank("", 120)
                    : `${a.cls ? tClass(a.cls, lang) : "—"}${a.section ? ` (${tSection(a.section, lang)})` : ""}${a.assignedRoll ? ` · ${L("রোল:", "Roll:")} ${fmtNum(a.assignedRoll, lang)}` : ""}`}
                </b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("আবেদনের তারিখ", "Application Date")}</small>
                <b>
                  {isBlank
                    ? L("....../....../২০....", "....../....../20....")
                    : (a.date ? fmtDate(a.date, lang) : fmtDate(new Date().toISOString().slice(0, 10), lang))}
                </b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("শিক্ষাবর্ষ ও অবস্থা", "Session & Status")}</small>
                <b>{fmtYear(yr, lang)} · {statusLabel()}</b>
              </div>
            </div>

            {/* Section 1: Student & Parent Info */}
            <div className="adm-a4-sec-head">
              <span>{L("১. শিক্ষার্থীর ব্যক্তিগত, জন্ম নিবন্ধন ও অভিভাবকের তথ্য", "1. Student, Birth Certificate & Guardian Information")}</span>
            </div>
            <div className="adm-a4-grid2">
              <div className="adm-a4-cell">
                <small>{L("শিক্ষার্থীর নাম (বাংলা)", "Student Name (Bangla)")}</small>
                <b>{valOrBlank(a.name, 140)}</b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("শিক্ষার্থীর নাম (ইংরেজি)", "Student Name (English)")}</small>
                <b>{valOrBlank(a.nameEn, 140)}</b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("জন্ম তারিখ (Date of Birth)", "Date of Birth")}</small>
                <b>{isBlank ? L("দিন: ...... / মাস: ...... / বছর: ......", "DD: ...... / MM: ...... / YYYY: ........") : (a.dob ? fmtDate(a.dob, lang) : "—")}</b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("লিঙ্গ (Sex / Gender)", "Sex / Gender")}</small>
                <b>{genderLabel()}</b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("পিতার নাম (বাংলা)", "Father's Name (Bangla)")}</small>
                <b>{valOrBlank(a.fatherName, 140)}</b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("পিতার নাম (ইংরেজি)", "Father's Name (English)")}</small>
                <b>{valOrBlank(a.fatherNameEn, 140)}</b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("মাতার নাম (বাংলা)", "Mother's Name (Bangla)")}</small>
                <b>{valOrBlank(a.motherName, 140)}</b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("মাতার নাম (ইংরেজি)", "Mother's Name (English)")}</small>
                <b>{valOrBlank(a.motherNameEn, 140)}</b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("জন্মস্থান (বাংলা)", "Place of Birth (Bangla)")}</small>
                <b>{valOrBlank(a.birthPlace, 120)}</b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("জন্মস্থান (ইংরেজি)", "Place of Birth (English)")}</small>
                <b>{valOrBlank(a.birthPlaceEn, 120)}</b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("জাতীয়তা (Nationality)", "Nationality")}</small>
                <b>{valOrBlank(a.nationality || a.fatherNationality || a.motherNationality, 110)}</b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("অভিভাবকের নাম ও মোবাইল নম্বর", "Guardian Name & Phone")}</small>
                <b>
                  {isBlank
                    ? valOrBlank("", 150)
                    : `${a.guardian || a.fatherName || "—"} · ${fmtNum(a.phone || "—", lang)}`}
                </b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("বর্তমান ঠিকানা", "Present Address")}</small>
                <b>{valOrBlank(a.presentAddress || a.address, 150)}</b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("স্থায়ী ঠিকানা (ইংরেজি)", "Permanent Address (English)")}</small>
                <b>{valOrBlank(a.permanentAddressEn || a.permanentAddress, 150)}</b>
              </div>
            </div>

            {/* Section 2: Payment & Documents */}
            <div className="adm-a4-sec-head">
              <span>{L("২. ভর্তি পেমেন্ট ও সংযুক্ত কাগজপত্র", "2. Admission Payment & Attached Documents")}</span>
            </div>
            <div className="adm-a4-grid2">
              <div className="adm-a4-cell">
                <small>{L("পেমেন্টের মাধ্যম ও অ্যাকাউন্ট", "Payment Method & Account")}</small>
                <b>
                  {isBlank
                    ? L("☐ বিকাশ  ☐ নগদ  ☐ রকেট  ☐ ব্যাংক  ☐ সরাসরি", "☐ bKash  ☐ Nagad  ☐ Rocket  ☐ Bank  ☐ Cash")
                    : `${a.paymentMethod || "—"}${a.paymentAccount ? ` · ${a.paymentAccount}` : ""}`}
                </b>
              </div>
              <div className="adm-a4-cell">
                <small>{L("ট্রানজেকশন আইডি ও পরিশোধিত টাকা", "Transaction ID & Paid Amount")}</small>
                <b>
                  {isBlank
                    ? valOrBlank("", 140)
                    : `${a.paymentTxId || "—"}${Number(a.paymentAmount) > 0 ? ` · ${fmtMoney(a.paymentAmount, lang)}` : ""}`}
                </b>
              </div>
              <div className="adm-a4-cell full">
                <small>{L("সংযুক্ত কাগজপত্র তালিকা", "Submitted Documents Checklist")}</small>
                <b>
                  {isBlank
                    ? L(
                        "☐ জন্ম নিবন্ধন সনদের কপি     ☐ শিক্ষার্থীর পাসপোর্ট ছবি (২ কপি)     ☐ পেমেন্ট মানি রিসিট     ☐ পূর্ববর্তী ছাড়পত্র (যদি থাকে)",
                        "☐ Birth Certificate Copy     ☐ Student Passport Photo (2 copies)     ☐ Payment Receipt     ☐ Previous TC (if any)"
                      )
                    : [
                        `${L("জন্ম নিবন্ধন:", "Birth Cert:")} ${certSrc ? L("সংযুক্ত ✓", "Attached ✓") : L("নেই", "Not Attached")}`,
                        `${L("শিক্ষার্থীর ছবি:", "Photo:")} ${photoSrc ? L("সংযুক্ত ✓", "Attached ✓") : L("নেই", "Not Attached")}`,
                        `${L("মানি রিসিট:", "Receipt:")} ${receiptSrc ? L("সংযুক্ত ✓", "Attached ✓") : L("নেই", "Not Attached")}`,
                      ].join("   ·   ")}
                </b>
              </div>
            </div>

            {!isBlank && (certSrc || receiptSrc) && (
              <div className="adm-a4-doc-grid">
                {certSrc && (
                  <div className="adm-a4-doc-card">
                    <small>{L("জন্ম নিবন্ধন সনদ", "Birth Certificate")}</small>
                    <img src={certSrc} alt={L("জন্ম নিবন্ধন সনদ", "Birth Certificate")} />
                  </div>
                )}
                {receiptSrc && (
                  <div className="adm-a4-doc-card">
                    <small>{L("পেমেন্ট মানি রিসিট", "Payment Receipt")}</small>
                    <img src={receiptSrc} alt={L("পেমেন্ট মানি রিসিট", "Payment Receipt")} />
                  </div>
                )}
              </div>
            )}

            {/* Section 3: Compact 2-Column Annual Fee Structure */}
            {showCost && validCosts.length > 0 && (
              <>
                <div className="adm-a4-sec-head">
                  <span>{L("৩. বার্ষিক ফি ও খরচের বিবরণ", "3. Annual Fee & Cost Structure")}</span>
                  <span style={{ fontWeight: 800 }}>
                    {L("মোট বার্ষিক খরচ:", "Total Annual Cost:")} {fmtMoney(totalAnnualCost, lang)}
                  </span>
                </div>
                <table className="adm-a4-cost-table">
                  <thead>
                    <tr>
                      <th style={{ width: 28 }}>{L("নং", "#")}</th>
                      <th>{L("খরচের খাত", "Cost Head")}</th>
                      <th style={{ textAlign: "right", width: 72 }}>{L("পরিমাণ", "Amount")}</th>
                      <th style={{ width: 28 }}>{L("নং", "#")}</th>
                      <th>{L("খরচের খাত", "Cost Head")}</th>
                      <th style={{ textAlign: "right", width: 72 }}>{L("পরিমাণ", "Amount")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {costRows.map(([leftItem, rightItem], rIdx) => (
                      <tr key={rIdx}>
                        <td>{leftItem ? fmtNum(rIdx * 2 + 1, lang) : ""}</td>
                        <td>{leftItem ? tCostHead(leftItem.name, lang) : ""}</td>
                        <td style={{ textAlign: "right" }}>
                          <b>{leftItem ? fmtMoney(leftItem.amount, lang) : ""}</b>
                        </td>
                        <td>{rightItem ? fmtNum(rIdx * 2 + 2, lang) : ""}</td>
                        <td>{rightItem ? tCostHead(rightItem.name, lang) : ""}</td>
                        <td style={{ textAlign: "right" }}>
                          <b>{rightItem ? fmtMoney(rightItem.amount, lang) : ""}</b>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}

            {/* Declaration */}
            <div className="adm-a4-declaration">
              <b>{L("অঙ্গীকারনামা:", "Declaration:")}</b>{" "}
              {L(
                "আমি ঘোষণা করছি যে, এই ভর্তি আবেদন ফরমে প্রদত্ত সকল তথ্য সম্পূর্ণ সত্য ও সঠিক। বিদ্যালয়ের সকল নিয়ম-কানুন মেনে চলতে বাধ্য থাকব।",
                "I hereby declare that all information provided in this admission form is true and accurate, and I agree to abide by all rules and regulations of the institution."
              )}
            </div>

            {/* Signatures Footer */}
            <div className="adm-a4-foot">
              <div className="adm-a4-sig-box">
                <div className="adm-a4-sig-spacer" />
                <div className="adm-a4-sig-line">
                  {L("আবেদনকারী / অভিভাবকের স্বাক্ষর ও তারিখ", "Applicant / Guardian Signature & Date")}
                </div>
              </div>
              <div className="adm-a4-sig-box">
                <div className="adm-a4-sig-spacer" />
                <div className="adm-a4-sig-line">
                  {L("অফিস সহকারী / যাচাইকারী", "Office Assistant / Verified By")}
                </div>
              </div>
              <div className="adm-a4-sig-box">
                <div className="adm-a4-sig-spacer">
                  {principalSigSrc && (
                    <img
                      src={principalSigSrc}
                      alt={L("প্রধান শিক্ষকের স্বাক্ষর", "Principal Signature")}
                      className="adm-a4-sig-img"
                    />
                  )}
                </div>
                <div className="adm-a4-sig-line">
                  {L("অধ্যক্ষ / প্রধান শিক্ষকের স্বাক্ষর ও সীল", "Principal / Head Teacher Signature & Seal")}
                </div>
              </div>
            </div>
            </div>
            <div className="adm-a4-prism" aria-hidden="true" />
            <div className="adm-a4-footer-bar">
              <span>{schoolName}</span>
              <span>
                {[schoolAddr, schoolPhone].filter(Boolean).join(" · ") ||
                  L(`ভর্তি আবেদন ফরম · শিক্ষাবর্ষ ${fmtYear(yr, lang)}`, `Admission Form · Session ${fmtYear(yr, lang)}`)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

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
        // Fallback: check if same-origin without cors or remove if tainted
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
  const logoSrc = safeAssetUrl(settings?.idLogo || "");
  const principalSigSrc = safeAssetUrl(settings?.principalSignature || "");

  const photoSrc = !isBlank
    ? safeAssetUrl(a.studentPhotoUrl || a.studentPhotoDataUrl || a.photo || "")
    : "";
  const certSrc = !isBlank
    ? safeAssetUrl(a.birthCertificateUrl || a.birthCertificateDataUrl || "")
    : "";
  const receiptSrc = !isBlank
    ? safeAssetUrl(a.paymentReceiptUrl || a.paymentReceiptDataUrl || "")
    : "";

  const valOrBlank = (v, minWidth = 110) => {
    const s = String(v ?? "").trim();
    if (isBlank) {
      return <span className="adm-pdf-blank-line" style={{ minWidth }} aria-hidden="true" />;
    }
    return s || "—";
  };

  const statusLabel = () => {
    if (isBlank) return L("নতুন আবেদন (অফিস ব্যবহার)", "New Application (Office Use)");
    if (a.status === "approved") return L("অনুমোদিত (Approved)", "Approved");
    if (a.status === "rejected") return L("বাতিল (Rejected)", "Rejected");
    if (a.status === "pending") return L("অপেক্ষমাণ (Pending)", "Pending");
    return L("খসড়া / জমা পূর্ব (Draft)", "Draft / Pre-Submit");
  };

  const genderLabel = () => {
    if (isBlank) return <span className="adm-pdf-blank-line" style={{ minWidth: 90 }} />;
    const g = String(a.gender || "").trim();
    if (g === "Male") return L("পুরুষ (Male)", "Male");
    if (g === "Female") return L("মহিলা (Female)", "Female");
    if (g === "Other") return L("অন্যান্য (Other)", "Other");
    return g || "—";
  };

  const buildPdfFileName = () => {
    if (isBlank) return `online-admission-form-${yr}-blank.pdf`;
    const idSlug = String(a.studentUserId || a.nameEn || a.id || "applicant")
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40);
    return `online-admission-form-${yr}-${idSlug || "applicant"}.pdf`;
  };

  const handleDownloadPdfFile = async () => {
    if (downloading || !sheetRef.current) return;
    setDownloading(true);
    setDlFeedback({
      type: "info",
      text: L("PDF ফাইল তৈরি হচ্ছে… অনুগ্রহ করে অপেক্ষা করুন।", "Generating PDF file… please wait."),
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
      clone.style.width = "794px";
      clone.style.maxWidth = "794px";
      clone.style.boxSizing = "border-box";
      clone.style.boxShadow = "none";
      clone.style.border = "none";
      clone.style.borderRadius = "0";
      clone.style.padding = "18px 22px";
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

      const marginX = 8;
      const marginY = 8;
      const usableW = 210 - marginX * 2; // 194mm
      const usableH = 297 - marginY * 2; // 281mm
      const pxPerMm = canvas.width / usableW;
      const pageSlicePx = Math.max(100, Math.floor(usableH * pxPerMm));

      let offsetY = 0;
      let pageIndex = 0;
      while (offsetY < canvas.height) {
        const sliceH = Math.min(pageSlicePx, canvas.height - offsetY);
        const pageCanvas = document.createElement("canvas");
        pageCanvas.width = canvas.width;
        pageCanvas.height = sliceH;
        const ctx = pageCanvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
          ctx.drawImage(canvas, 0, offsetY, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
        }
        const imgData = pageCanvas.toDataURL("image/jpeg", 0.94);
        const imgH = sliceH / pxPerMm;
        if (pageIndex > 0) pdf.addPage();
        pdf.addImage(imgData, "JPEG", marginX, marginY, usableW, imgH, undefined, "FAST");
        offsetY += sliceH;
        pageIndex += 1;
      }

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
          `✅ ${fileName} ডাউনলোড শুরু হয়েছে।`,
          `✅ ${fileName} download started.`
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
    document.body.classList.add("printing-admission");
    const cleanup = () => {
      document.body.classList.remove("printing-admission");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 80);
  };

  const totalAnnualCost = Array.isArray(costTypes)
    ? costTypes.reduce((sum, item) => sum + (+item?.amount || 0), 0)
    : 0;

  return (
    <div
      className="modal-bg"
      style={{ zIndex: 1250 }}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal xl" style={{ maxWidth: 900 }}>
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
              📄 {L("অনলাইন ভর্তি আবেদন ফরম PDF", "Online Admission Form PDF")}
            </h2>
            <p className="sub" style={{ margin: "2px 0 0" }}>
              {L(
                "নিচের 'PDF ডাউনলোড করুন' বাটনে ক্লিক করলে সরাসরি A4 PDF ফাইল সেভ হবে",
                "Click 'Download PDF' below to directly save the A4 PDF file"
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
                : L("⬇ PDF ডাউনলোড করুন", "⬇ Download PDF")}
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
          <div ref={modeTabsRef} className="role-tabs no-print" style={{ marginBottom: 12 }}>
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

        <div className="full-info-preview-box adm-pdf-print-area" style={{ maxHeight: "72vh" }}>
          <div className="full-info-pdf-sheet" ref={sheetRef}>
            <div className="full-info-pdf-head">
              <div className="full-info-pdf-brand">
                <div className="full-info-pdf-logo">
                  {logoSrc ? <img src={logoSrc} alt={schoolName} /> : "🎓"}
                </div>
                <div>
                  <h3 className="full-info-pdf-title">{schoolName}</h3>
                  {schoolMotto && (
                    <p className="full-info-pdf-sub" style={{ fontStyle: "italic" }}>
                      {schoolMotto}
                    </p>
                  )}
                  <p className="full-info-pdf-sub">
                    {[schoolAddr, schoolPhone, schoolEmail].filter(Boolean).join(" · ")}
                  </p>
                  <p
                    className="full-info-pdf-sub"
                    style={{ color: "#1d6b3c", fontWeight: 800, marginTop: 4, fontSize: 13.5 }}
                  >
                    {L(
                      `অনলাইন ভর্তি আবেদন ফরম · শিক্ষাবর্ষ ${fmtYear(yr, lang)}`,
                      `Online Admission Application Form · Session ${fmtYear(yr, lang)}`
                    )}
                  </p>
                </div>
              </div>
              <div className="full-info-pdf-photo" style={{ textAlign: "center" }}>
                {photoSrc ? (
                  <img src={photoSrc} alt={a.name || "Student"} />
                ) : (
                  <span style={{ fontSize: 10.5, lineHeight: 1.3, padding: 6, color: "#46543f" }}>
                    {L("পাসপোর্ট সাইজ ছবি", "Passport Size Photo")}
                  </span>
                )}
              </div>
            </div>

            <div className="full-info-single-grid" style={{ marginBottom: 12 }}>
              <div className="full-info-single-item">
                <small>{L("শিক্ষার্থী ইউজার আইডি", "Student User ID")}</small>
                <b>{isBlank ? valOrBlank("", 130) : (a.studentUserId || "—")}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("আবেদনের তারিখ ও অবস্থা", "Application Date & Status")}</small>
                <b>
                  {isBlank
                    ? L("তারিখ: ....../....../২০....", "Date: ....../....../20....")
                    : `${a.date ? fmtDate(a.date, lang) : fmtDate(new Date().toISOString().slice(0, 10), lang)} · ${statusLabel()}`}
                </b>
              </div>
              <div className="full-info-single-item">
                <small>{L("ভর্তিচ্ছু শ্রেণি ও শাখা", "Target Class & Section")}</small>
                <b>
                  {isBlank
                    ? valOrBlank("", 140)
                    : `${a.cls ? tClass(a.cls, lang) : "—"}${a.section ? ` (${tSection(a.section, lang)})` : ""}${a.assignedRoll ? ` · ${L("রোল:", "Roll:")} ${fmtNum(a.assignedRoll, lang)}` : ""}`}
                </b>
              </div>
              <div className="full-info-single-item">
                <small>{L("শিক্ষাবর্ষ", "Academic Year")}</small>
                <b>{fmtYear(yr, lang)}</b>
              </div>
            </div>

            <h4 className="adm-pdf-sec-heading">
              {L("১. শিক্ষার্থীর ব্যক্তিগত ও জন্ম নিবন্ধন তথ্য", "1. Student & Birth Certificate Information")}
            </h4>
            <div className="full-info-single-grid" style={{ marginBottom: 12 }}>
              <div className="full-info-single-item">
                <small>{L("শিক্ষার্থীর নাম (বাংলা)", "Student Name (Bangla)")}</small>
                <b>{valOrBlank(a.name, 160)}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("শিক্ষার্থীর নাম (ইংরেজি)", "Student Name (English)")}</small>
                <b>{valOrBlank(a.nameEn, 160)}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("জন্ম তারিখ", "Date of Birth")}</small>
                <b>{isBlank ? valOrBlank("", 110) : (a.dob ? fmtDate(a.dob, lang) : "—")}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("লিঙ্গ", "Sex / Gender")}</small>
                <b>{genderLabel()}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("পিতার নাম (বাংলা)", "Father's Name (Bangla)")}</small>
                <b>{valOrBlank(a.fatherName, 150)}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("পিতার নাম (ইংরেজি)", "Father's Name (English)")}</small>
                <b>{valOrBlank(a.fatherNameEn, 150)}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("মাতার নাম (বাংলা)", "Mother's Name (Bangla)")}</small>
                <b>{valOrBlank(a.motherName, 150)}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("মাতার নাম (ইংরেজি)", "Mother's Name (English)")}</small>
                <b>{valOrBlank(a.motherNameEn, 150)}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("জন্মস্থান (বাংলা)", "Place of Birth (Bangla)")}</small>
                <b>{valOrBlank(a.birthPlace, 130)}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("জন্মস্থান (ইংরেজি)", "Place of Birth (English)")}</small>
                <b>{valOrBlank(a.birthPlaceEn, 130)}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("জাতীয়তা", "Nationality")}</small>
                <b>{valOrBlank(a.nationality || a.fatherNationality || a.motherNationality, 110)}</b>
              </div>
              <div className="full-info-single-item">
                <small>{L("অভিভাবকের নাম ও মোবাইল নম্বর", "Guardian Name & Phone")}</small>
                <b>
                  {isBlank
                    ? valOrBlank("", 170)
                    : `${a.guardian || a.fatherName || "—"} · ${fmtNum(a.phone || "—", lang)}`}
                </b>
              </div>
              <div className="full-info-single-item full">
                <small>{L("বর্তমান ঠিকানা", "Present Address")}</small>
                <b>{valOrBlank(a.presentAddress || a.address, 340)}</b>
              </div>
              <div className="full-info-single-item full">
                <small>{L("স্থায়ী ঠিকানা (ইংরেজি)", "Permanent Address (English)")}</small>
                <b>{valOrBlank(a.permanentAddressEn || a.permanentAddress, 340)}</b>
              </div>
            </div>

            <h4 className="adm-pdf-sec-heading">
              {L("২. ভর্তি পেমেন্ট ও সংযুক্ত কাগজপত্র", "2. Admission Payment & Attached Documents")}
            </h4>
            <div className="full-info-single-grid" style={{ marginBottom: 12 }}>
              <div className="full-info-single-item">
                <small>{L("পেমেন্টের মাধ্যম ও অ্যাকাউন্ট", "Payment Method & Account")}</small>
                <b>
                  {isBlank
                    ? L("[ ] বিকাশ   [ ] নগদ   [ ] ব্যাংক   [ ] সরাসরি", "[ ] bKash  [ ] Nagad  [ ] Bank  [ ] Cash")
                    : `${a.paymentMethod || "—"}${a.paymentAccount ? ` · ${a.paymentAccount}` : ""}`}
                </b>
              </div>
              <div className="full-info-single-item">
                <small>{L("ট্রানজেকশন আইডি ও পরিশোধিত টাকা", "Transaction ID & Paid Amount")}</small>
                <b>
                  {isBlank
                    ? valOrBlank("", 150)
                    : `${a.paymentTxId || "—"}${Number(a.paymentAmount) > 0 ? ` · ${fmtMoney(a.paymentAmount, lang)}` : ""}`}
                </b>
              </div>
              <div className="full-info-single-item full">
                <small>{L("সংযুক্ত কাগজপত্র তালিকা", "Submitted Documents Checklist")}</small>
                <b>
                  {isBlank
                    ? L(
                        "[ ] জন্ম নিবন্ধন সনদের কপি    [ ] শিক্ষার্থীর পাসপোর্ট ছবি (২ কপি)    [ ] পেমেন্ট মানি রিসিট",
                        "[ ] Birth Certificate Copy    [ ] Student Passport Photo (2 copies)    [ ] Payment Receipt"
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
              <div className="adm-pdf-doc-grid" style={{ marginBottom: 12 }}>
                {certSrc && (
                  <div className="adm-pdf-doc-card">
                    <small>{L("সংযুক্ত জন্ম নিবন্ধন সনদ", "Attached Birth Certificate")}</small>
                    <img src={certSrc} alt={L("জন্ম নিবন্ধন সনদ", "Birth Certificate")} />
                  </div>
                )}
                {receiptSrc && (
                  <div className="adm-pdf-doc-card">
                    <small>{L("সংযুক্ত পেমেন্ট মানি রিসিট", "Attached Payment Receipt")}</small>
                    <img src={receiptSrc} alt={L("পেমেন্ট মানি রিসিট", "Payment Receipt")} />
                  </div>
                )}
              </div>
            )}

            {showCost && Array.isArray(costTypes) && costTypes.length > 0 && (
              <>
                <h4 className="adm-pdf-sec-heading">
                  {L("৩. বার্ষিক ফি ও খরচের বিবরণ", "3. Annual Fee & Cost Structure")}
                </h4>
                <table className="full-info-pdf-table" style={{ marginBottom: 12 }}>
                  <thead>
                    <tr>
                      <th style={{ width: 48 }}>{L("ক্রম", "SL")}</th>
                      <th>{L("খরচের খাত", "Cost Head")}</th>
                      <th style={{ textAlign: "right" }}>{L("পরিমাণ", "Amount")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {costTypes.map((ct, idx) => (
                      <tr key={ct.id || idx}>
                        <td>{fmtNum(idx + 1, lang)}</td>
                        <td>{tCostHead(ct.name, lang)}</td>
                        <td style={{ textAlign: "right" }}>
                          <b>{fmtMoney(ct.amount, lang)}</b>
                        </td>
                      </tr>
                    ))}
                    <tr>
                      <td colSpan={2}>
                        <b>{L("মোট বার্ষিক খরচ", "Total Annual Cost")}</b>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <b>{fmtMoney(totalAnnualCost, lang)}</b>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </>
            )}

            <div className="adm-pdf-declaration">
              <b>{L("অঙ্গীকারনামা:", "Declaration:")}</b>{" "}
              {L(
                "আমি ঘোষণা করছি যে, এই ভর্তি আবেদন ফরমে প্রদত্ত সকল তথ্য সম্পূর্ণ সত্য ও সঠিক। বিদ্যালয়ের সকল নিয়ম-কানুন মেনে চলতে বাধ্য থাকব।",
                "I hereby declare that all information provided in this admission form is true and accurate, and I agree to abide by all rules and regulations of the institution."
              )}
            </div>

            <div className="full-info-pdf-foot">
              <div style={{ textAlign: "center" }}>
                <div className="esp-sig-line" style={{ marginTop: principalSigSrc ? 40 : 0 }}>
                  {L("আবেদনকারী / অভিভাবকের স্বাক্ষর ও তারিখ", "Applicant / Guardian Signature & Date")}
                </div>
              </div>
              <div style={{ textAlign: "center" }}>
                {principalSigSrc && (
                  <img
                    src={principalSigSrc}
                    alt={L("প্রধান শিক্ষকের স্বাক্ষর", "Principal Signature")}
                    className="id-sig-img"
                    style={{ display: "block", margin: "0 auto 4px" }}
                  />
                )}
                <div className="esp-sig-line">
                  {L("অধ্যক্ষ / প্রধান শিক্ষকের স্বাক্ষর ও সীল", "Principal / Head Teacher Signature & Seal")}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

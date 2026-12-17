import React, { useState, useRef, useEffect } from "react";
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
import { printIsolatedElement } from "./printUtils.js";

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
          return;
        }
        if (!img.complete) {
          await new Promise(resolve => {
            img.onload = resolve;
            img.onerror = () => {
              img.remove();
              resolve();
            };
          });
        } else if (img.naturalWidth === 0) {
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

  const valOrBlank = (v, blankLine = true) => {
    const s = String(v ?? "").trim();
    if (isBlank) {
      return blankLine ? <span className="adm-a4-write-line" aria-hidden="true" /> : "";
    }
    return s || "—";
  };

  const statusLabel = () => {
    if (isBlank) return L("অপেক্ষমাণ / নতুন", "New / Pending");
    if (a.status === "approved") return L("অনুমোদিত", "Approved");
    if (a.status === "rejected") return L("বাতিল", "Rejected");
    if (a.status === "pending") return L("অপেক্ষমাণ", "Pending");
    return L("খসড়া", "Draft");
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
    if (typeof window !== "undefined" && window.__SCHOOL_SITE_LOCKED__) {
      window.__SCHOOL_SITE_LOCKED_NOTIFY__?.("download");
      return;
    }
    if (downloading || !sheetRef.current) return;
    setDownloading(true);
    setDlFeedback({
      type: "info",
      text: L("১ পেজের A4 PDF তৈরি হচ্ছে… অনুগ্রহ করে অপেক্ষা করুন।", "Generating single-page A4 PDF… please wait."),
    });
    let offscreenHost = null;
    try {
      if (document.fonts && document.fonts.ready) {
        await Promise.race([
          document.fonts.ready.catch(() => {}),
          new Promise(resolve => setTimeout(resolve, 1200)),
        ]);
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
      clone.style.background = "#ffffff";
      offscreenHost.appendChild(clone);
      document.body.appendChild(offscreenHost);

      await inlineCloneImages(clone);
      await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 60)));

      const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
        import("jspdf"),
        import("html2canvas"),
      ]);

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

      const marginX = 6;
      const marginY = 6;
      const maxW = 210 - marginX * 2;
      const maxH = 297 - marginY * 2;
      const scale = Math.min(maxW / canvas.width, maxH / canvas.height);
      const renderW = canvas.width * scale;
      const renderH = canvas.height * scale;
      const offsetX = (210 - renderW) / 2;
      const offsetY = marginY;

      const imgData = canvas.toDataURL("image/jpeg", 0.96);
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
    if (!sheetRef.current) return;
    printIsolatedElement(sheetRef.current, {
      pageSizeCss: "@page { size: A4 portrait; margin: 6mm; }",
      maxSinglePageWidthPx: 794,
      maxSinglePageHeightPx: 1054,
      setupClone: clone => {
        clone.classList.add("is-pdf-export", "is-adm-print");
        clone.style.width = "100%";
        clone.style.maxWidth = "none";
        clone.style.margin = "0 auto";
        clone.style.boxShadow = "none";
      },
    });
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
                "প্রতিষ্ঠানের সকল তথ্য, পেমেন্ট ও স্বাক্ষরের অংশ এক পেজের A4 ফরম্যাটে সুসজ্জিতভাবে সাজানো হয়েছে।",
                "Organized neatly onto a single A4 page synced with your homepage header theme."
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
              🖨 {L("প্রিন্ট (১ পেজ A4)", "Print (1-Page A4)")}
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
            {/* Official Letterhead */}
            <div className="adm-a4-head adm-a4-head-official">
              <div className="adm-a4-logo adm-a4-logo-lg">
                {logoSrc ? <img src={logoSrc} alt={schoolName} /> : "🎓"}
              </div>
              <div className="adm-a4-center-brand">
                <h3 className="adm-a4-title">{schoolName}</h3>
                {schoolMotto && <p className="adm-a4-motto">“{schoolMotto}”</p>}
                {(schoolAddr || schoolPhone || schoolEmail) && (
                  <p className="adm-a4-contact">
                    {[schoolAddr, schoolPhone, schoolEmail].filter(Boolean).join("  ·  ")}
                  </p>
                )}
                <div className="adm-a4-banner">
                  {L(
                    `অনলাইন ভর্তি আবেদন ফরম · শিক্ষাবর্ষ ${fmtYear(yr, lang)}`,
                    `ADMISSION APPLICATION FORM · SESSION ${fmtYear(yr, lang)}`
                  )}
                </div>
              </div>
              <div className="adm-a4-photo-wrap">
                <div className="adm-a4-photo">
                  {photoSrc ? (
                    <img src={photoSrc} alt={a.name || "Student"} />
                  ) : (
                    <span>{L("পাসপোর্ট\nসাইজ\nছবি", "Passport\nSize\nPhoto")}</span>
                  )}
                </div>
              </div>
            </div>
            <div className="adm-a4-prism" aria-hidden="true" />

            <div className="adm-a4-body">
              {/* Top Meta Strip */}
              <div className="adm-a4-meta-table-wrap">
                <table className="adm-a4-form-table adm-a4-meta-tbl">
                  <tbody>
                    <tr>
                      <td style={{ width: "26%" }}>
                        <small>{L("ইউজার / ফরম আইডি", "Student User / Form ID")}</small>
                        <b>{isBlank ? valOrBlank("") : (a.studentUserId || "—")}</b>
                      </td>
                      <td style={{ width: "28%" }}>
                        <small>{L("ভর্তিচ্ছু শ্রেণি", "Target Class")}</small>
                        <b>{isBlank ? valOrBlank("") : (a.cls ? tClass(a.cls, lang) : "—")}</b>
                      </td>
                      <td style={{ width: "24%" }}>
                        <small>{L("শাখা / বিভাগ", "Section / Stream")}</small>
                        <b>{isBlank ? valOrBlank("") : (a.section ? tSection(a.section, lang) : "—")}</b>
                      </td>
                      <td style={{ width: "22%" }}>
                        <small>{L("আবেদনের তারিখ", "Application Date")}</small>
                        <b>
                          {isBlank
                            ? L("___ / ___ / ২০___", "___ / ___ / 20___")
                            : (a.date ? fmtDate(a.date, lang) : fmtDate(new Date().toISOString().slice(0, 10), lang))}
                        </b>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Section 1: Student, Birth Cert & Guardian Details */}
              <div className="adm-a4-sec-head">
                <span>{L("১. শিক্ষার্থীর ব্যক্তিগত, জন্ম নিবন্ধন ও অভিভাবকের তথ্য", "1. Student, Birth Certificate & Guardian Information")}</span>
                <span style={{ fontSize: "9.8px", fontWeight: 700 }}>{L(`শিক্ষাবর্ষ: ${fmtYear(yr, lang)}`, `Session: ${fmtYear(yr, lang)}`)}</span>
              </div>
              <table className="adm-a4-form-table">
                <tbody>
                  <tr>
                    <td colSpan={3} style={{ width: "50%" }}>
                      <small>{L("শিক্ষার্থীর নাম (বাংলা)", "Student Name (Bangla)")}</small>
                      <b>{valOrBlank(a.name)}</b>
                    </td>
                    <td colSpan={3} style={{ width: "50%" }}>
                      <small>{L("শিক্ষার্থীর নাম (ইংরেজি)", "Student Name (English)")}</small>
                      <b>{valOrBlank(a.nameEn)}</b>
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={2} style={{ width: "33%" }}>
                      <small>{L("জন্ম তারিখ (Date of Birth)", "Date of Birth")}</small>
                      <b>{isBlank ? L("____ / ____ / ২০____", "____ / ____ / 20____") : (a.dob ? fmtDate(a.dob, lang) : "—")}</b>
                    </td>
                    <td colSpan={2} style={{ width: "39%" }}>
                      <small>{L("লিঙ্গ (Sex / Gender)", "Sex / Gender")}</small>
                      <b>{genderLabel()}</b>
                    </td>
                    <td colSpan={2} style={{ width: "28%" }}>
                      <small>{L("জাতীয়তা (Nationality)", "Nationality")}</small>
                      <b>{valOrBlank(a.nationality || a.fatherNationality || a.motherNationality)}</b>
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={3}>
                      <small>{L("পিতার নাম (বাংলা)", "Father's Name (Bangla)")}</small>
                      <b>{valOrBlank(a.fatherName)}</b>
                    </td>
                    <td colSpan={3}>
                      <small>{L("পিতার নাম (ইংরেজি)", "Father's Name (English)")}</small>
                      <b>{valOrBlank(a.fatherNameEn)}</b>
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={3}>
                      <small>{L("মাতার নাম (বাংলা)", "Mother's Name (Bangla)")}</small>
                      <b>{valOrBlank(a.motherName)}</b>
                    </td>
                    <td colSpan={3}>
                      <small>{L("মাতার নাম (ইংরেজি)", "Mother's Name (English)")}</small>
                      <b>{valOrBlank(a.motherNameEn)}</b>
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={3}>
                      <small>{L("জন্মস্থান (বাংলা)", "Place of Birth (Bangla)")}</small>
                      <b>{valOrBlank(a.birthPlace)}</b>
                    </td>
                    <td colSpan={3}>
                      <small>{L("জন্মস্থান (ইংরেজি)", "Place of Birth (English)")}</small>
                      <b>{valOrBlank(a.birthPlaceEn)}</b>
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={3}>
                      <small>{L("অভিভাবকের নাম (Guardian Name)", "Guardian Name")}</small>
                      <b>{valOrBlank(a.guardian || a.fatherName)}</b>
                    </td>
                    <td colSpan={3}>
                      <small>{L("অভিভাবকের মোবাইল নম্বর (Mobile No.)", "Guardian Mobile Number")}</small>
                      <b>{isBlank ? valOrBlank("") : fmtNum(a.phone || "—", lang)}</b>
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={6}>
                      <small>{L("বর্তমান ঠিকানা (গ্রাম / মহল্লা, ডাকঘর, উপজেলা, জেলা)", "Present Address (Village/Area, Post, Upazila, District)")}</small>
                      <b>{valOrBlank(a.presentAddress || a.address)}</b>
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={6}>
                      <small>{L("স্থায়ী ঠিকানা — ইংরেজিতে (Permanent Address in English)", "Permanent Address (English)")}</small>
                      <b>{valOrBlank(a.permanentAddressEn || a.permanentAddress)}</b>
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Section 2: Payment & Documents */}
              <div className="adm-a4-sec-head">
                <span>{L("২. ভর্তি ফি পেমেন্ট ও সংযুক্ত কাগজপত্র", "2. Admission Fee Payment & Submitted Documents")}</span>
              </div>
              <table className="adm-a4-form-table">
                <tbody>
                  <tr>
                    <td style={{ width: "36%" }}>
                      <small>{L("পেমেন্টের মাধ্যম", "Payment Method")}</small>
                      <b>
                        {isBlank
                          ? L("☐ বিকাশ  ☐ নগদ  ☐ রকেট  ☐ ব্যাংক  ☐ সরাসরি", "☐ bKash  ☐ Nagad  ☐ Rocket  ☐ Bank  ☐ Cash")
                          : (a.paymentMethod || "—")}
                      </b>
                    </td>
                    <td style={{ width: "26%" }}>
                      <small>{L("অ্যাকাউন্ট / রিসিট নং", "Account / Counter")}</small>
                      <b>{valOrBlank(a.paymentAccount)}</b>
                    </td>
                    <td style={{ width: "22%" }}>
                      <small>{L("ট্রানজেকশন আইডি", "Transaction ID")}</small>
                      <b>{valOrBlank(a.paymentTxId)}</b>
                    </td>
                    <td style={{ width: "16%" }}>
                      <small>{L("পরিশোধিত টাকা", "Paid Amount")}</small>
                      <b>{isBlank ? valOrBlank("") : (Number(a.paymentAmount) > 0 ? fmtMoney(a.paymentAmount, lang) : "—")}</b>
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={4}>
                      <small>{L("সংযুক্ত কাগজপত্রের বিবরণ", "Submitted Documents Checklist")}</small>
                      <b>
                        {isBlank
                          ? L(
                              "☐ জন্ম নিবন্ধন সনদের ফটোকপি     ☐ পাসপোর্ট সাইজ ছবি (২ কপি)     ☐ পেমেন্ট মানি রিসিট     ☐ পূর্ববর্তী ছাড়পত্র (যদি থাকে)",
                              "☐ Birth Certificate Photocopy     ☐ Passport Size Photo (2 copies)     ☐ Payment Money Receipt     ☐ Previous TC (if any)"
                            )
                          : [
                              `${L("জন্ম নিবন্ধন:", "Birth Cert:")} ${certSrc ? L("সংযুক্ত ✓", "Attached ✓") : L("নেই", "Not Attached")}`,
                              `${L("শিক্ষার্থীর ছবি:", "Photo:")} ${photoSrc ? L("সংযুক্ত ✓", "Attached ✓") : L("নেই", "Not Attached")}`,
                              `${L("মানি রিসিট:", "Receipt:")} ${receiptSrc ? L("সংযুক্ত ✓", "Attached ✓") : L("নেই", "Not Attached")}`,
                            ].join("    ·    ")}
                      </b>
                    </td>
                  </tr>
                </tbody>
              </table>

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
                    <span>{L("৩. বার্ষিক ফি ও খরচের সংক্ষিপ্ত বিবরণ", "3. Annual Fee & Cost Summary")}</span>
                    <span style={{ fontWeight: 800 }}>
                      {L("মোট বার্ষিক খরচ:", "Total Annual Cost:")} {fmtMoney(totalAnnualCost, lang)}
                    </span>
                  </div>
                  <table className="adm-a4-cost-table">
                    <thead>
                      <tr>
                        <th style={{ width: 26, textAlign: "center" }}>{L("নং", "#")}</th>
                        <th>{L("খরচের খাত", "Cost Head")}</th>
                        <th style={{ textAlign: "right", width: 70 }}>{L("পরিমাণ", "Amount")}</th>
                        <th style={{ width: 26, textAlign: "center" }}>{L("নং", "#")}</th>
                        <th>{L("খরচের খাত", "Cost Head")}</th>
                        <th style={{ textAlign: "right", width: 70 }}>{L("পরিমাণ", "Amount")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {costRows.map(([leftItem, rightItem], rIdx) => (
                        <tr key={rIdx}>
                          <td style={{ textAlign: "center" }}>{leftItem ? fmtNum(rIdx * 2 + 1, lang) : ""}</td>
                          <td>{leftItem ? tCostHead(leftItem.name, lang) : ""}</td>
                          <td style={{ textAlign: "right" }}>
                            <b>{leftItem ? fmtMoney(leftItem.amount, lang) : ""}</b>
                          </td>
                          <td style={{ textAlign: "center" }}>{rightItem ? fmtNum(rIdx * 2 + 2, lang) : ""}</td>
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
                  "আমি সজ্ঞানে ঘোষণা করছি যে, এই ভর্তি আবেদন ফরমে প্রদত্ত সকল তথ্য সম্পূর্ণ সত্য ও নির্ভুল। বিদ্যালয়ের সকল নিয়ম-শৃঙ্খলা ও আদর্শ মেনে চলতে বাধ্য থাকব।",
                  "I hereby declare that all information provided in this admission form is true and accurate, and I agree to abide by all rules and regulations of the institution."
                )}
              </div>

              {/* Office Use Strip */}
              <div className="adm-a4-office-box">
                <div className="adm-a4-office-title">
                  {L("অফিস কর্তৃপক্ষের ব্যবহারের জন্য (For Office Use Only)", "For Office Use Only")}
                </div>
                <div className="adm-a4-office-grid">
                  <span>{L("অবস্থা:", "Status:")} <b>{statusLabel()}</b></span>
                  <span>{L("ভর্তিকৃত রোল:", "Assigned Roll:")} <b>{!isBlank && a.assignedRoll ? fmtNum(a.assignedRoll, lang) : "__________"}</b></span>
                  <span>{L("ভর্তি রেজিস্টার নং:", "Reg. No.:")} <b>__________</b></span>
                  <span>{L("ভর্তির তারিখ:", "Admission Date:")} <b>___/___/২০___</b></span>
                </div>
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
                    {L("ভর্তি যাচাইকারী / অফিস সহকারী", "Verified By / Office Assistant")}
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

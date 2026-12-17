import React, { useState, useRef, useEffect } from "react";
import { useLang, fmtNum, normalizeYearId, DEFAULT_ACTIVE_YEAR } from "./i18n.js";
import { safeAssetUrl } from "./RecruitmentModule.jsx";
import { buildDocumentHeaderThemeVars } from "./themeUtils.js";
import { printIsolatedElement } from "./printUtils.js";

const VOUCHER_TYPES = [
  {
    id: "cash",
    bn: "ক্যাশ / অফিস ভাউচার",
    en: "CASH / OFFICE VOUCHER",
    partyBn: "প্রাপক / প্রদানের নাম ও ঠিকানা",
    partyEn: "Payee / Paid To",
  },
  {
    id: "debit",
    bn: "ডেবিট / ব্যয় ভাউচার",
    en: "DEBIT / PAYMENT VOUCHER",
    partyBn: "গ্রহীতার নাম ও পদবি / ঠিকানা",
    partyEn: "Paid To / Receiver Name",
  },
  {
    id: "credit",
    bn: "ক্রেডিট / প্রাপ্তি ভাউচার",
    en: "CREDIT / RECEIPT VOUCHER",
    partyBn: "প্রদানকারীর নাম ও ঠিকানা",
    partyEn: "Received From",
  },
  {
    id: "ta",
    bn: "যাতায়াত / টিএ-ডিএ ভাউচার",
    en: "CONVEYANCE / TA-DA VOUCHER",
    partyBn: "ভ্রমণকারীর নাম ও পদবি",
    partyEn: "Staff / Traveler Name & Designation",
  },
];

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
        // Fallback check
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

function VoucherSlip({
  schoolName,
  schoolMotto,
  schoolContact,
  logoSrc,
  principalSigSrc,
  showLogo,
  showWatermark,
  showPrincipalSig,
  voucherTitle,
  partyLabel,
  vLang,
  rowCount,
  copyTag,
}) {
  const txt = (bn, en) => (vLang === "bn" ? bn : vLang === "en" ? en : `${bn} (${en})`);
  const rows = Array.from({ length: rowCount }, (_, i) => i + 1);

  return (
    <div className="bv-slip">
      {showWatermark && (
        <div className="bv-watermark" aria-hidden="true">
          {logoSrc ? <img src={logoSrc} alt="" /> : <span>{schoolName}</span>}
        </div>
      )}

      {/* Header */}
      <div className="bv-slip-head">
        <div className="bv-slip-brand">
          {showLogo && (
            <div className="bv-slip-logo">
              {logoSrc ? <img src={logoSrc} alt={schoolName} /> : "🏫"}
            </div>
          )}
          <div className="bv-slip-brand-txt">
            <h3 className="bv-slip-school">{schoolName}</h3>
            {schoolMotto && <p className="bv-slip-motto">{schoolMotto}</p>}
            {schoolContact && <p className="bv-slip-contact">{schoolContact}</p>}
          </div>
        </div>
        <div className="bv-slip-title-col">
          <div className="bv-slip-badge">{voucherTitle}</div>
          {copyTag && <div className="bv-slip-copy-tag">{copyTag}</div>}
        </div>
      </div>
      <div className="bv-slip-prism" aria-hidden="true" />

      <div className="bv-slip-body">
        {/* Meta Strip */}
        <div className="bv-meta-row">
          <div className="bv-meta-field" style={{ flex: "1 1 32%" }}>
            <span>{txt("ভাউচার নং", "Voucher No.")}:</span>
            <i className="bv-line" />
          </div>
          <div className="bv-meta-field" style={{ flex: "1 1 34%" }}>
            <span>{txt("হিসাব খাত", "A/C Head")}:</span>
            <i className="bv-line" />
          </div>
          <div className="bv-meta-field" style={{ flex: "0 0 30%" }}>
            <span>{txt("তারিখ", "Date")}:</span>
            <i className="bv-line">{vLang === "en" ? "___/___/20___" : "___/___/২০___"}</i>
          </div>
        </div>

        {/* Payee Line */}
        <div className="bv-party-row">
          <span>{partyLabel}:</span>
          <i className="bv-line" />
        </div>

        {/* Particulars Table */}
        <table className="bv-table">
          <thead>
            <tr>
              <th style={{ width: "36px", textAlign: "center" }}>{vLang === "en" ? "SL" : vLang === "bn" ? "নং" : "নং/SL"}</th>
              <th>{txt("ব্যয় / বিবরণের বিস্তারিত", "Particulars / Description")}</th>
              <th style={{ width: "92px", textAlign: "right" }}>{txt("টাকা", "Taka")}</th>
              <th style={{ width: "44px", textAlign: "center" }}>{vLang === "en" ? "Ps." : vLang === "bn" ? "পয়সা" : "প./Ps"}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(n => (
              <tr key={n}>
                <td style={{ textAlign: "center", color: "#475569" }}>
                  {vLang === "en" ? n : fmtNum(n, "bn")}
                </td>
                <td></td>
                <td></td>
                <td></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2} style={{ textAlign: "right", fontWeight: 800 }}>
                {txt("সর্বমোট টাকা", "Total Amount")}
              </td>
              <td></td>
              <td></td>
            </tr>
          </tfoot>
        </table>

        {/* In Words */}
        <div className="bv-words-row">
          <span>{txt("কথায়", "In Words")}:</span>
          <i className="bv-line" />
        </div>

        {/* Signatures */}
        <div className="bv-sigs">
          <div className="bv-sig-col">
            <div className="bv-sig-space" />
            <div className="bv-sig-line">{txt("প্রাপকের স্বাক্ষর", "Receiver's Signature")}</div>
          </div>
          <div className="bv-sig-col">
            <div className="bv-sig-space" />
            <div className="bv-sig-line">{txt("হিসাবরক্ষক / ক্যাশিয়ার", "Accountant / Cashier")}</div>
          </div>
          <div className="bv-sig-col">
            <div className="bv-sig-space">
              {showPrincipalSig && principalSigSrc && (
                <img src={principalSigSrc} alt="Principal Signature" className="bv-sig-img" />
              )}
            </div>
            <div className="bv-sig-line">{txt("অধ্যক্ষ / প্রধান শিক্ষক", "Principal / Head Teacher")}</div>
          </div>
        </div>
      </div>

      {/* Footer Band */}
      <div className="bv-slip-prism" aria-hidden="true" />
      <div className="bv-slip-foot">
        <span>{schoolName}</span>
        <span>{txt("অফিস ভাউচার (৭″ × ৫″)", "Official Office Voucher (7″ × 5″)")}</span>
      </div>
    </div>
  );
}

export default function BlankVoucherModule({ settings = {}, activeYear, toast }) {
  const { lang, L } = useLang();
  const yr = normalizeYearId(activeYear || DEFAULT_ACTIVE_YEAR);

  const [presetId, setPresetId] = useState("cash");
  const [customTitle, setCustomTitle] = useState("");
  const [vLang, setVLang] = useState("bi");
  const [rowCount, setRowCount] = useState(5);
  const [showLogo, setShowLogo] = useState(true);
  const [showWatermark, setShowWatermark] = useState(true);
  const [showPrincipalSig, setShowPrincipalSig] = useState(false);
  const [showCopyTags, setShowCopyTags] = useState(false);

  const [downloading, setDownloading] = useState(false);
  const [dlFeedback, setDlFeedback] = useState({ type: "", text: "" });
  const [readyFile, setReadyFile] = useState(null);
  const a4SheetRef = useRef(null);

  useEffect(() => {
    return () => {
      if (readyFile && readyFile.url) {
        URL.revokeObjectURL(readyFile.url);
      }
    };
  }, [readyFile]);

  const schoolName = settings?.name || L("আদর্শ স্কুল", "Ideal School");
  const schoolMotto = settings?.motto || "";
  const schoolContact = [
    settings?.address,
    settings?.phone ? `${vLang === "en" ? "Phone" : "মোবাইল"}: ${settings.phone}` : "",
    settings?.email,
  ]
    .filter(Boolean)
    .join("  ·  ");
  const logoSrc = safeAssetUrl(settings?.headerLogo || settings?.idLogo || "");
  const principalSigSrc = safeAssetUrl(settings?.principalSignature || "");
  const docThemeVars = buildDocumentHeaderThemeVars(settings);

  const activePreset = VOUCHER_TYPES.find(v => v.id === presetId) || VOUCHER_TYPES[0];
  const resolvedTitle = customTitle.trim()
    ? customTitle.trim()
    : vLang === "bn"
    ? activePreset.bn
    : vLang === "en"
    ? activePreset.en
    : `${activePreset.bn} (${activePreset.en})`;

  const resolvedPartyLabel =
    vLang === "bn"
      ? activePreset.partyBn
      : vLang === "en"
      ? activePreset.partyEn
      : `${activePreset.partyBn} (${activePreset.partyEn})`;

  const handleDownloadPdf = async () => {
    if (typeof window !== "undefined" && window.__SCHOOL_SITE_LOCKED__) {
      window.__SCHOOL_SITE_LOCKED_NOTIFY__?.("download");
      return;
    }
    if (downloading || !a4SheetRef.current) return;
    setDownloading(true);
    setDlFeedback({
      type: "info",
      text: L(
        "A4 পেজে ২টি ৭×৫ ইঞ্চি ব্লাংক ভাউচার PDF তৈরি হচ্ছে…",
        "Generating A4 PDF with two 7×5 inch blank vouchers…"
      ),
    });

    let offscreenHost = null;
    try {
      if (document.fonts && document.fonts.ready) {
        await Promise.race([
          document.fonts.ready.catch(() => {}),
          new Promise(resolve => setTimeout(resolve, 1200)),
        ]);
      }

      const sourceEl = a4SheetRef.current;
      offscreenHost = document.createElement("div");
      offscreenHost.style.position = "fixed";
      offscreenHost.style.left = "-99999px";
      offscreenHost.style.top = "0";
      offscreenHost.style.width = "210mm";
      offscreenHost.style.height = "297mm";
      offscreenHost.style.background = "#ffffff";
      offscreenHost.style.zIndex = "-1";
      offscreenHost.style.pointerEvents = "none";

      const clone = sourceEl.cloneNode(true);
      clone.style.transform = "none";
      clone.style.margin = "0";
      clone.style.boxShadow = "none";
      clone.style.border = "none";
      clone.style.width = "210mm";
      clone.style.height = "297mm";
      offscreenHost.appendChild(clone);
      document.body.appendChild(offscreenHost);

      await inlineCloneImages(clone);
      await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 70)));

      const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
        import("jspdf"),
        import("html2canvas"),
      ]);

      const rect = clone.getBoundingClientRect();
      const canvas = await html2canvas(clone, {
        scale: 2.5,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#ffffff",
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        windowWidth: Math.round(rect.width),
        logging: false,
      });

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });

      const imgData = canvas.toDataURL("image/jpeg", 0.96);
      pdf.addImage(imgData, "JPEG", 0, 0, 210, 297, undefined, "FAST");

      const fileName = `blank-voucher-7x5in-2per-A4-${yr}.pdf`;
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
          `✅ ${fileName} ডাউনলোড শুরু হয়েছে (প্রতিটি ভাউচার ৭″ × ৫″, ১টি A4 পেজে ২টি)।`,
          `✅ ${fileName} download started (2 blank vouchers at 7″ × 5″ on 1 A4 page).`
        ),
      });
      if (toast) {
        toast(L("ব্লাংক ভাউচার A4 PDF ডাউনলোড হয়েছে", "Blank voucher A4 PDF downloaded"));
      }
    } catch (err) {
      console.error("Blank voucher PDF error:", err);
      setDlFeedback({
        type: "err",
        text: L(
          "PDF তৈরি করতে সমস্যা হয়েছে — 'প্রিন্ট' বাটন দিয়ে Save as PDF চেষ্টা করুন।",
          "Could not generate PDF directly — try Print / Save as PDF."
        ),
      });
    } finally {
      if (offscreenHost && offscreenHost.parentNode) {
        offscreenHost.parentNode.removeChild(offscreenHost);
      }
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    if (!a4SheetRef.current) return;
    printIsolatedElement(a4SheetRef.current, {
      pageSizeCss: "@page { size: A4 portrait; margin: 0; }",
      setupClone: clone => {
        clone.classList.add("is-bv-print");
      },
    });
  };

  const slipProps = {
    schoolName,
    schoolMotto,
    schoolContact,
    logoSrc,
    principalSigSrc,
    showLogo,
    showWatermark,
    showPrincipalSig,
    voucherTitle: resolvedTitle,
    partyLabel: resolvedPartyLabel,
    vLang,
    rowCount,
  };

  return (
    <div className="bv-module-wrap">
      <div className="no-print">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
          <div>
            <h1 style={{ marginBottom: 4 }}>📑 {L("ব্লাংক ভাউচার তৈরি (৭″ × ৫″ · A4 PDF)", "Blank Voucher Generator (7″ × 5″ · A4 PDF)")}</h1>
            <p className="sub" style={{ margin: 0 }}>
              {L(
                "প্রতিষ্ঠানের নামে দৈর্ঘ্য ৭ ইঞ্চি ও প্রস্থ ৫ ইঞ্চি আকারের ২টি খালি ভাউচার একসাথে ১টি A4 পেজে (কাটার দাগসহ) PDF ডাউনলোড বা প্রিন্ট করুন।",
                "Download or print two blank 7 × 5 inch institutional vouchers stacked cleanly with a cut guide on a single A4 PDF page."
              )}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-brand"
              disabled={downloading}
              onClick={handleDownloadPdf}
            >
              {downloading
                ? L("⏳ PDF তৈরি হচ্ছে…", "⏳ Generating PDF…")
                : L("⬇ ব্লাংক ভাউচার PDF ডাউনলোড (৭×৫)", "⬇ Download Blank Voucher PDF (7×5)")}
            </button>
            <button type="button" className="btn btn-ghost" onClick={handlePrint}>
              🖨 {L("প্রিন্ট করুন (A4)", "Print (A4)")}
            </button>
          </div>
        </div>

        <div className="card" style={{ marginBottom: 14 }}>
          <div className="form-grid">
            <div>
              <label>{L("ভাউচারের ধরন", "Voucher Type")}</label>
              <select
                value={presetId}
                onChange={e => {
                  setPresetId(e.target.value);
                  setReadyFile(null);
                }}
              >
                {VOUCHER_TYPES.map(v => (
                  <option key={v.id} value={v.id}>
                    {lang === "en" ? v.en : `${v.bn} (${v.en})`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label>{L("কাস্টম শিরোনাম (ঐচ্ছিক)", "Custom Voucher Title (Optional)")}</label>
              <input
                value={customTitle}
                onChange={e => {
                  setCustomTitle(e.target.value);
                  setReadyFile(null);
                }}
                placeholder={L("ফাঁকা রাখলে নির্বাচিত ধরন দেখাবে", "Leave blank to use selected preset")}
              />
            </div>

            <div>
              <label>{L("ভাউচারের ভাষা", "Voucher Language")}</label>
              <select
                value={vLang}
                onChange={e => {
                  setVLang(e.target.value);
                  setReadyFile(null);
                }}
              >
                <option value="bi">{L("দ্বিভাষিক (বাংলা ও English)", "Bilingual (Bangla & English)")}</option>
                <option value="bn">{L("শুধু বাংলা", "Bangla Only")}</option>
                <option value="en">{L("শুধু ইংরেজি (English Only)", "English Only")}</option>
              </select>
            </div>

            <div>
              <label>{L("ভাউচারে খালি সারির সংখ্যা", "Blank Rows per Voucher")}</label>
              <select
                value={rowCount}
                onChange={e => {
                  setRowCount(Number(e.target.value) || 5);
                  setReadyFile(null);
                }}
              >
                <option value={4}>{L("৪ সারি (বেশি লেখার জায়গা)", "4 Rows (Taller lines)")}</option>
                <option value={5}>{L("৫ সারি (স্ট্যান্ডার্ড)", "5 Rows (Standard)")}</option>
                <option value={6}>{L("৬ সারি (বেশি আইটেম)", "6 Rows (More items)")}</option>
              </select>
            </div>
          </div>

          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 12, paddingTop: 10, borderTop: "1px solid var(--line)" }}>
            <label className="adm-check-label">
              <input type="checkbox" checked={showLogo} onChange={e => setShowLogo(e.target.checked)} />
              <span>{L("প্রতিষ্ঠানের লোগো দেখান", "Show Institution Logo")}</span>
            </label>
            <label className="adm-check-label">
              <input type="checkbox" checked={showWatermark} onChange={e => setShowWatermark(e.target.checked)} />
              <span>{L("হালকা জলছাপ (Watermark)", "Subtle Watermark")}</span>
            </label>
            <label className="adm-check-label">
              <input type="checkbox" checked={showCopyTags} onChange={e => setShowCopyTags(e.target.checked)} />
              <span>{L("কপি নং (অফিস / হিসাব কপি)", "Copy Tags (Office / Accounts)")}</span>
            </label>
            {principalSigSrc && (
              <label className="adm-check-label">
                <input type="checkbox" checked={showPrincipalSig} onChange={e => setShowPrincipalSig(e.target.checked)} />
                <span>{L("অধ্যক্ষের ডিজিটাল স্বাক্ষর যুক্ত করুন", "Include Principal Signature Image")}</span>
              </label>
            )}
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 10 }}>
            <span className="pill pill-ok">
              📐 {L("প্রতি ভাউচার: দৈর্ঘ্য ৭″ × প্রস্থ ৫″ (১৭৭.৮ × ১২৭ মিমি)", "Each Slip: 7″ W × 5″ H (177.8 × 127 mm)")}
            </span>
            <span className="pill pill-info">
              📄 {L("১টি A4 পেজে ২টি ব্লাংক ভাউচার", "2 Blank Vouchers per A4 Page")}
            </span>
          </div>
        </div>

        {dlFeedback.text && (
          <div
            className={`adm-scan-msg ${dlFeedback.type === "err" ? "err" : dlFeedback.type === "ok" ? "ok" : "loading"}`}
            style={{ marginBottom: 12, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}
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
      </div>

      {/* A4 Page Preview & Print Area */}
      <div className="bv-preview-scroll bv-print-area">
        <div className="bv-a4-page" ref={a4SheetRef} style={docThemeVars}>
          <VoucherSlip
            {...slipProps}
            copyTag={showCopyTags ? (vLang === "en" ? "VOUCHER COPY — 01" : "ভাউচার কপি — ১") : ""}
          />

          <div className="bv-cut-guide" aria-hidden="true">
            <span className="bv-cut-dash" />
            <span className="bv-cut-label">
              ✂ {vLang === "en" ? "CUT HERE (7″ × 5″ EACH)" : "এখান থেকে কাটুন · প্রতিটি ভাউচার ৭″ × ৫″"}
            </span>
            <span className="bv-cut-dash" />
          </div>

          <VoucherSlip
            {...slipProps}
            copyTag={showCopyTags ? (vLang === "en" ? "VOUCHER COPY — 02" : "ভাউচার কপি — ২") : ""}
          />
        </div>
      </div>
    </div>
  );
}

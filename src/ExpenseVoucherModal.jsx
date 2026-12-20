import React, { useState, useRef, useEffect, useMemo } from "react";
import { useLang, fmtNum, fmtDate, normalizeYearId, DEFAULT_ACTIVE_YEAR } from "./i18n.js";
import { safeAssetUrl } from "./RecruitmentModule.jsx";
import { buildDocumentHeaderThemeVars } from "./themeUtils.js";
import { printIsolatedElement } from "./printUtils.js";

const VOUCHER_TYPES = [
  {
    id: "debit",
    bn: "ডেবিট / ব্যয় ভাউচার",
    en: "DEBIT / PAYMENT VOUCHER",
    partyBn: "গ্রহীতার নাম ও পদবি / ঠিকানা",
    partyEn: "Paid To / Receiver Name",
  },
  {
    id: "cash",
    bn: "ক্যাশ / অফিস ভাউচার",
    en: "CASH / OFFICE VOUCHER",
    partyBn: "প্রাপক / প্রদানের নাম ও ঠিকানা",
    partyEn: "Payee / Paid To",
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

const BN_ONES = [
  "", "এক", "দুই", "তিন", "চার", "পাঁচ", "ছয়", "সাত", "আট", "নয়",
  "দশ", "এগারো", "বারো", "তেরো", "চৌদ্দ", "পনেরো", "ষোলো", "সতেরো", "আঠারো", "উনিশ",
  "বিশ", "একুশ", "বাইশ", "তেইশ", "চব্বিশ", "পঁচিশ", "ছাব্বিশ", "সাতাশ", "আটাশ", "ঊনত্রিশ",
  "ত্রিশ", "একত্রিশ", "বত্রিশ", "তেত্রিশ", "চৌত্রিশ", "পঁয়ত্রিশ", "ছত্রিশ", "সাঁইত্রিশ", "আটত্রিশ", "ঊনচল্লিশ",
  "চল্লিশ", "একচল্লিশ", "বিয়াল্লিশ", "তেতাল্লিশ", "চুয়াল্লিশ", "পঁয়তাল্লিশ", "ছেচল্লিশ", "সাতচল্লিশ", "আটচল্লিশ", "ঊনপঞ্চাশ",
  "পঞ্চাশ", "একান্ন", "বায়ান্ন", "তিপ্পান্ন", "চুয়ান্ন", "পঞ্চান্ন", "ছাপ্পান্ন", "সাতান্ন", "আটান্ন", "ঊনষাট",
  "ষাট", "একষট্টি", "বাষট্টি", "তেষট্টি", "চৌষট্টি", "পঁয়ষট্টি", "ছেষট্টি", "সাতষট্টি", "আটষট্টি", "ঊনসত্তর",
  "সত্তর", "একাত্তর", "বাহাত্তর", "তিয়াত্তর", "চুয়াত্তর", "পঁচাত্তর", "ছিয়াত্তর", "সাতাত্তর", "আটাত্তর", "ঊনআশি",
  "আশি", "একাশি", "বিরাশি", "তিরাশি", "চুরাশি", "পঁচাশি", "ছিয়াশি", "সাতাশি", "আটাশি", "ঊননব্বই",
  "নব্বই", "একানব্বই", "বিরানব্বই", "তিরানব্বই", "চুরানব্বই", "পঁচানব্বই", "ছিয়ানব্বই", "সাতানব্বই", "আটানব্বই", "নিরানব্বই",
];

function numberToBanglaWords(num) {
  const n = Math.floor(Math.abs(Number(num) || 0));
  if (n === 0) return "শূন্য";
  const parts = [];
  const crore = Math.floor(n / 10000000);
  const remAfterCrore = n % 10000000;
  const lakh = Math.floor(remAfterCrore / 100000);
  const remAfterLakh = remAfterCrore % 100000;
  const thousand = Math.floor(remAfterLakh / 1000);
  const remAfterThousand = remAfterLakh % 1000;
  const hundred = Math.floor(remAfterThousand / 100);
  const rest = remAfterThousand % 100;

  if (crore > 0) parts.push(`${crore < 100 ? BN_ONES[crore] : numberToBanglaWords(crore)} কোটি`);
  if (lakh > 0) parts.push(`${BN_ONES[lakh]} লক্ষ`);
  if (thousand > 0) parts.push(`${BN_ONES[thousand]} হাজার`);
  if (hundred > 0) parts.push(`${BN_ONES[hundred]} শত`);
  if (rest > 0) parts.push(BN_ONES[rest]);
  return parts.join(" ");
}

const EN_ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
];
const EN_TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigitEn(n) {
  if (n < 20) return EN_ONES[n];
  return `${EN_TENS[Math.floor(n / 10)]}${n % 10 ? " " + EN_ONES[n % 10] : ""}`;
}

function numberToEnglishWords(num) {
  const n = Math.floor(Math.abs(Number(num) || 0));
  if (n === 0) return "Zero";
  const parts = [];
  const crore = Math.floor(n / 10000000);
  const rem1 = n % 10000000;
  const lakh = Math.floor(rem1 / 100000);
  const rem2 = rem1 % 100000;
  const thousand = Math.floor(rem2 / 1000);
  const rem3 = rem2 % 1000;
  const hundred = Math.floor(rem3 / 100);
  const rest = rem3 % 100;

  if (crore > 0) parts.push(`${crore < 100 ? twoDigitEn(crore) : numberToEnglishWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitEn(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitEn(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${EN_ONES[hundred]} Hundred`);
  if (rest > 0) parts.push(twoDigitEn(rest));
  return parts.join(" ");
}

function amountToWords(takaTotal, paisaTotal, vLang) {
  const tk = Math.floor(Math.max(0, Number(takaTotal) || 0));
  const ps = Math.floor(Math.max(0, Number(paisaTotal) || 0));
  if (tk === 0 && ps === 0) return "";
  if (vLang === "en") {
    const out = [];
    if (tk > 0) out.push(`${numberToEnglishWords(tk)} Taka`);
    if (ps > 0) out.push(`${numberToEnglishWords(ps)} Paisa`);
    return `${out.join(" and ")} Only`;
  }
  const out = [];
  if (tk > 0) out.push(`${numberToBanglaWords(tk)} টাকা`);
  if (ps > 0) out.push(`${numberToBanglaWords(ps)} পয়সা`);
  return `${out.join(" ও ")} মাত্র`;
}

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
        // Fallback below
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

const makeBlankRow = idx => ({ id: `vr-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`, desc: "", taka: "", paisa: "" });

function compressVoucherImage(file, maxSide = 1200, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      if (file.size <= 300 * 1024 || typeof Image === "undefined") {
        resolve({
          dataUrl,
          mimeType: file.type === "image/png" ? "image/png" : file.type === "image/webp" ? "image/webp" : "image/jpeg",
        });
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
          resolve({ dataUrl, mimeType: file.type || "image/jpeg" });
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const isPng = file.type === "image/png";
        const out = isPng ? cv.toDataURL("image/png") : cv.toDataURL("image/jpeg", quality);
        resolve({ dataUrl: out, mimeType: isPng ? "image/png" : "image/jpeg" });
      };
      img.onerror = () => resolve({ dataUrl, mimeType: file.type || "image/jpeg" });
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error("READ_FAILED"));
    reader.readAsDataURL(file);
  });
}

function readExpenseVoucherFile(file) {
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
      if (file.size > 5 * 1024 * 1024) {
        reject(new Error("TOO_LARGE_PDF"));
        return;
      }
      const reader = new FileReader();
      reader.onload = () =>
        resolve({
          url: String(reader.result || ""),
          name: file.name || "voucher.pdf",
          mimeType: "application/pdf",
        });
      reader.onerror = () => reject(new Error("READ_FAILED"));
      reader.readAsDataURL(file);
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error("TOO_LARGE_IMG"));
      return;
    }
    compressVoucherImage(file)
      .then(res =>
        resolve({
          url: res.dataUrl,
          name: file.name || "voucher.jpg",
          mimeType: res.mimeType,
        })
      )
      .catch(() => reject(new Error("READ_FAILED")));
  });
}

function FillableVoucherSlip({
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
  voucherNo,
  acHead,
  voucherDate,
  payee,
  rows,
  hasAnyAmount,
  totalTaka,
  totalPaisa,
  inWords,
  copyTag,
  singleFull,
}) {
  const txt = (bn, en) => (vLang === "bn" ? bn : vLang === "en" ? en : `${bn} (${en})`);
  const displayDate = voucherDate
    ? fmtDate(voucherDate, vLang === "en" ? "en" : "bn")
    : vLang === "en"
      ? "___/___/20___"
      : "___/___/২০___";

  return (
    <div className={`bv-slip${singleFull ? " ev-slip-single" : ""}`}>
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
          <div className="bv-meta-field" style={{ flex: "1 1 30%" }}>
            <span>{txt("ভাউচার নং", "Voucher No.")}:</span>
            <i className={`bv-line${voucherNo ? " ev-val" : ""}`}>{voucherNo || ""}</i>
          </div>
          <div className="bv-meta-field" style={{ flex: "1 1 36%" }}>
            <span>{txt("হিসাব খাত", "A/C Head")}:</span>
            <i className={`bv-line${acHead ? " ev-val" : ""}`}>{acHead || ""}</i>
          </div>
          <div className="bv-meta-field" style={{ flex: "0 0 30%" }}>
            <span>{txt("তারিখ", "Date")}:</span>
            <i className={`bv-line${voucherDate ? " ev-val" : ""}`}>{displayDate}</i>
          </div>
        </div>

        {/* Payee Line */}
        <div className="bv-party-row">
          <span>{partyLabel}:</span>
          <i className={`bv-line${payee ? " ev-val ev-left" : ""}`}>{payee || ""}</i>
        </div>

        {/* Particulars Table */}
        <table className="bv-table">
          <thead>
            <tr>
              <th style={{ width: "36px", textAlign: "center" }}>
                {vLang === "en" ? "SL" : vLang === "bn" ? "নং" : "নং/SL"}
              </th>
              <th>{txt("ব্যয় / বিবরণের বিস্তারিত", "Particulars / Description")}</th>
              <th style={{ width: "92px", textAlign: "right" }}>{txt("টাকা", "Taka")}</th>
              <th style={{ width: "44px", textAlign: "center" }}>
                {vLang === "en" ? "Ps." : vLang === "bn" ? "পয়সা" : "প./Ps"}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const hasTk = String(r.taka || "").trim() !== "";
              const hasPs = String(r.paisa || "").trim() !== "";
              return (
                <tr key={r.id || i}>
                  <td style={{ textAlign: "center", color: "#475569", fontWeight: 600 }}>
                    {vLang === "en" ? i + 1 : fmtNum(i + 1, "bn")}
                  </td>
                  <td style={{ color: "#0f172a", fontWeight: r.desc ? 600 : 400, wordBreak: "break-word" }}>
                    {r.desc || ""}
                  </td>
                  <td style={{ textAlign: "right", color: "#0f172a", fontWeight: 700 }}>
                    {hasTk ? (vLang === "en" ? Number(r.taka).toLocaleString("en-IN") : fmtNum(Number(r.taka).toLocaleString("en-IN"), "bn")) : ""}
                  </td>
                  <td style={{ textAlign: "center", color: "#0f172a", fontWeight: 600 }}>
                    {hasPs ? (vLang === "en" ? String(r.paisa).padStart(2, "0") : fmtNum(String(r.paisa).padStart(2, "0"), "bn")) : ""}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2} style={{ textAlign: "right", fontWeight: 800 }}>
                {txt("সর্বমোট টাকা", "Total Amount")}
              </td>
              <td style={{ textAlign: "right", fontWeight: 800 }}>
                {hasAnyAmount
                  ? vLang === "en"
                    ? totalTaka.toLocaleString("en-IN")
                    : fmtNum(totalTaka.toLocaleString("en-IN"), "bn")
                  : ""}
              </td>
              <td style={{ textAlign: "center", fontWeight: 800 }}>
                {hasAnyAmount
                  ? vLang === "en"
                    ? String(totalPaisa).padStart(2, "0")
                    : fmtNum(String(totalPaisa).padStart(2, "0"), "bn")
                  : ""}
              </td>
            </tr>
          </tfoot>
        </table>

        {/* In Words */}
        <div className="bv-words-row">
          <span>{txt("কথায়", "In Words")}:</span>
          <i className={`bv-line${inWords ? " ev-val ev-left" : ""}`}>{inWords || ""}</i>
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
        <span>
          {singleFull
            ? txt("অফিস ভাউচার (A4)", "Official Office Voucher (A4)")
            : txt("অফিস ভাউচার (৭″ × ৫″)", "Official Office Voucher (7″ × 5″)")}
        </span>
      </div>
    </div>
  );
}

export default function ExpenseVoucherModal({
  close,
  settings = {},
  activeYear,
  defaultDate = "",
  categories = [],
  onSaveExpense,
  toast,
}) {
  const { lang, L } = useLang();
  const yr = normalizeYearId(activeYear || DEFAULT_ACTIVE_YEAR);

  // Mobile tab state (desktop displays both side by side)
  const [mobileTab, setMobileTab] = useState("expense");

  // Left panel: Add Office Expense form state
  const [expTitle, setExpTitle] = useState("");
  const [expCategory, setExpCategory] = useState("অন্যান্য");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(defaultDate);
  const [expNote, setExpNote] = useState("");
  const [expVoucher, setExpVoucher] = useState({ url: "", name: "", mimeType: "" });
  const [voucherBusy, setVoucherBusy] = useState(false);
  const [voucherErr, setVoucherErr] = useState("");
  const voucherInputRef = useRef(null);

  // Right panel: Fillable Blank Voucher state
  const [presetId, setPresetId] = useState("debit");
  const [vLang, setVLang] = useState("bi");
  const [copyCount, setCopyCount] = useState(2); // 2 copies (7x5 on A4) or 1 full voucher on A4
  const [voucherNo, setVoucherNo] = useState("");
  const [acHead, setAcHead] = useState("");
  const [voucherDate, setVoucherDate] = useState(defaultDate);
  const [payee, setPayee] = useState("");
  const [rows, setRows] = useState(() => [0, 1, 2, 3].map(i => makeBlankRow(i)));
  const [inWords, setInWords] = useState("");
  const [showLogo, setShowLogo] = useState(true);
  const [showWatermark, setShowWatermark] = useState(true);
  const [showCopyTags, setShowCopyTags] = useState(true);
  const [showPrincipalSig, setShowPrincipalSig] = useState(false);

  const [downloading, setDownloading] = useState(false);
  const [dlError, setDlError] = useState("");
  const a4SheetRef = useRef(null);

  useEffect(() => {
    const onKey = e => {
      if (e.key === "Escape") close?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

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
  const docThemeVars = useMemo(() => buildDocumentHeaderThemeVars(settings), [settings]);

  const activePreset = VOUCHER_TYPES.find(v => v.id === presetId) || VOUCHER_TYPES[0];
  const voucherTitle =
    vLang === "bn"
      ? activePreset.bn
      : vLang === "en"
        ? activePreset.en
        : `${activePreset.bn} (${activePreset.en})`;
  const partyLabel =
    vLang === "bn"
      ? activePreset.partyBn
      : vLang === "en"
        ? activePreset.partyEn
        : `${activePreset.partyBn} (${activePreset.partyEn})`;

  const totals = useMemo(() => {
    let any = false;
    let sumTk = 0;
    let sumPs = 0;
    rows.forEach(r => {
      const tkRaw = String(r.taka || "").trim();
      const psRaw = String(r.paisa || "").trim();
      if (tkRaw !== "" || psRaw !== "") {
        any = true;
        sumTk += Math.max(0, Number(tkRaw) || 0);
        sumPs += Math.max(0, Number(psRaw) || 0);
      }
    });
    const carryTk = Math.floor(sumPs / 100);
    const totalTaka = Math.floor(sumTk) + carryTk;
    const totalPaisa = Math.floor(sumPs % 100);
    return { any, totalTaka, totalPaisa };
  }, [rows]);

  const handleRowChange = (idx, field, val) => {
    setRows(prev => prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r)));
  };

  const handleAddRow = () => {
    if (rows.length >= 8) return;
    setRows(prev => [...prev, makeBlankRow(prev.length)]);
  };

  const handleRemoveRow = idx => {
    if (rows.length <= 2) return;
    setRows(prev => prev.filter((_, i) => i !== idx));
  };

  const handleAutoWords = () => {
    const words = amountToWords(totals.totalTaka, totals.totalPaisa, vLang);
    if (words) setInWords(words);
  };

  const handleCopyExpenseToVoucher = () => {
    const title = expTitle.trim();
    const note = expNote.trim();
    const amtNum = Number(expAmount);
    const hasAmt = expAmount !== "" && Number.isFinite(amtNum) && amtNum >= 0;
    const tkPart = hasAmt ? String(Math.floor(amtNum)) : "";
    const psRaw = hasAmt ? Math.round((amtNum - Math.floor(amtNum)) * 100) : 0;
    const psPart = hasAmt && psRaw > 0 ? String(psRaw).padStart(2, "0") : "";

    const catObj = categories.find(c => c.v === expCategory);
    setAcHead(catObj ? (vLang === "en" ? catObj.v : catObj.l) : expCategory || "");
    if (expDate) setVoucherDate(expDate);
    setRows(prev => {
      const next = prev.map((r, idx) =>
        idx === 0
          ? { ...r, desc: [title, note].filter(Boolean).join(" — "), taka: tkPart, paisa: psPart }
          : r
      );
      return next;
    });
    if (hasAmt && amtNum > 0) {
      setInWords(amountToWords(Math.floor(amtNum), psRaw, vLang));
    }
    setMobileTab("voucher");
    if (toast) toast(L("খরচের তথ্য ভাউচারে নেওয়া হয়েছে", "Expense details copied to voucher"));
  };

  const handleResetVoucher = () => {
    setVoucherNo("");
    setAcHead("");
    setVoucherDate("");
    setPayee("");
    setRows([0, 1, 2, 3].map(i => makeBlankRow(i)));
    setInWords("");
    setDlError("");
  };

  const handleVoucherUpload = async e => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setVoucherErr("");
    setVoucherBusy(true);
    try {
      const res = await readExpenseVoucherFile(file);
      setExpVoucher(res);
      if (toast) toast(L("ভাউচার সংযুক্ত হয়েছে", "Voucher attached"));
    } catch (err) {
      const code = String(err?.message || "");
      if (code === "INVALID_TYPE") {
        setVoucherErr(L("শুধুমাত্র JPG, PNG, WebP অথবা PDF ফাইল আপলোড করুন।", "Upload JPG, PNG, WebP, or PDF files only."));
      } else if (code === "TOO_LARGE_PDF") {
        setVoucherErr(L("PDF ফাইলের সাইজ সর্বোচ্চ ৫ MB হতে পারে।", "PDF file must be 5 MB or smaller."));
      } else if (code === "TOO_LARGE_IMG") {
        setVoucherErr(L("ছবির সাইজ সর্বোচ্চ ৮ MB হতে পারে।", "Image file must be 8 MB or smaller."));
      } else {
        setVoucherErr(L("ফাইলটি পড়া যায়নি, আবার চেষ্টা করুন।", "Could not read file, please try again."));
      }
    } finally {
      setVoucherBusy(false);
    }
  };

  const handleRemoveVoucher = () => {
    setExpVoucher({ url: "", name: "", mimeType: "" });
    setVoucherErr("");
    if (voucherInputRef.current) voucherInputRef.current.value = "";
  };

  const handleSubmitExpense = e => {
    e.preventDefault();
    if (!expTitle.trim()) {
      if (toast) toast(L("খরচের খাত লিখুন", "Please enter an expense head"));
      return;
    }
    onSaveExpense?.({
      title: expTitle.trim(),
      category: expCategory || "অন্যান্য",
      amount: +expAmount || 0,
      date: expDate || defaultDate,
      note: expNote.trim(),
      ...(expVoucher.url
        ? {
            voucherUrl: expVoucher.url,
            voucherName: expVoucher.name || "voucher",
            voucherMimeType: expVoucher.mimeType || "",
          }
        : {}),
    });
  };

  const handleDownloadPdf = async () => {
    if (typeof window !== "undefined" && window.__SCHOOL_SITE_LOCKED__) {
      window.__SCHOOL_SITE_LOCKED_NOTIFY__?.("download");
      return;
    }
    if (downloading || !a4SheetRef.current) return;
    setDownloading(true);
    setDlError("");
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
        scale: 2.3,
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

      const safeNo = voucherNo.trim().replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
      const fileName = `blank-voucher-${safeNo || presetId}-${yr}.pdf`;
      const pdfBlob = pdf.output("blob");
      const blobUrl = URL.createObjectURL(pdfBlob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = fileName;
      link.rel = "noopener";
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);

      if (toast) {
        toast(L(`ভাউচার PDF ডাউনলোড হয়েছে (${fileName})`, `Voucher PDF downloaded (${fileName})`));
      }
    } catch (err) {
      console.error("Expense Blank Voucher PDF error:", err);
      setDlError(
        L(
          "PDF তৈরি করতে সমস্যা হয়েছে — প্রিন্ট বাটন দিয়ে Save as PDF চেষ্টা করুন।",
          "Failed to generate PDF — try Print / Save as PDF."
        )
      );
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
    voucherTitle,
    partyLabel,
    vLang,
    voucherNo: voucherNo.trim(),
    acHead: acHead.trim(),
    voucherDate: voucherDate.trim(),
    payee: payee.trim(),
    rows,
    hasAnyAmount: totals.any,
    totalTaka: totals.totalTaka,
    totalPaisa: totals.totalPaisa,
    inWords: inWords.trim(),
  };

  return (
    <div
      className="modal-bg"
      onClick={e => {
        if (e.target === e.currentTarget) close?.();
      }}
    >
      <div className="modal ev-modal-wide" role="dialog" aria-modal="true" aria-label={L("অফিস খরচ ও ব্লাংক ভাউচার", "Office Expense & Blank Voucher")}>
        {/* Header */}
        <div className="ev-modal-head">
          <div>
            <h2 style={{ margin: 0 }}>
              🧾 {L("অফিস খরচ যোগ ও", "Add Office Expense &")} 📑 {L("ব্লাংক ভাউচার (A4 PDF)", "Blank Voucher (A4 PDF)")}
            </h2>
            <p className="sub" style={{ margin: "3px 0 0", fontSize: "13.5px" }}>
              {L(
                "বাম পাশে খরচ সংরক্ষণ করুন অথবা ডান পাশের ব্লাংক ভাউচারে তথ্য লিখে সরাসরি A4 PDF ডাউনলোড করুন।",
                "Record an expense on the left or fill out the blank voucher on the right and download as an A4 PDF."
              )}
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={close} aria-label={L("বন্ধ করুন", "Close")}>
            ✕
          </button>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="ev-mobile-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "expense"}
            className={mobileTab === "expense" ? "active" : ""}
            onClick={() => setMobileTab("expense")}
          >
            🧾 {L("অফিস খরচ যোগ", "Add Expense")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "voucher"}
            className={mobileTab === "voucher" ? "active" : ""}
            onClick={() => setMobileTab("voucher")}
          >
            📑 {L("ব্লাংক ভাউচার (A4 PDF)", "Blank Voucher (A4 PDF)")}
          </button>
        </div>

        {/* Two-column Side-by-Side Body */}
        <div className="ev-modal-grid">
          {/* LEFT: Add Office Expense Form */}
          <form
            className={`ev-pane ev-pane-expense${mobileTab === "expense" ? " is-mobile-active" : ""}`}
            onSubmit={handleSubmitExpense}
          >
            <div className="ev-pane-title">
              <span>🧾 {L("অফিস খরচ যোগ", "Add Office Expense")}</span>
            </div>

            <div className="ev-form-stack">
              <div className="field">
                <label>{L("খরচের খাত (যেমন: বিদ্যুৎ বিল)", "Expense Head (e.g. Electricity Bill)")}</label>
                <input
                  value={expTitle}
                  onChange={e => setExpTitle(e.target.value)}
                  placeholder={L("যেমন: বিদ্যুৎ বিল / কাগজ ক্রয়", "e.g. Electricity Bill / Stationery")}
                />
              </div>

              <div className="field">
                <label>{L("ধরন", "Category")}</label>
                <select value={expCategory} onChange={e => setExpCategory(e.target.value)}>
                  <option value="">{L("— বাছুন —", "— Select —")}</option>
                  {categories.map(c => (
                    <option key={c.v} value={c.v}>
                      {c.l}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ev-two-col">
                <div className="field">
                  <label>{L("পরিমাণ (৳)", "Amount (৳)")}</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={expAmount}
                    onChange={e => setExpAmount(e.target.value)}
                    placeholder="0"
                  />
                </div>
                <div className="field">
                  <label>{L("তারিখ", "Date")}</label>
                  <input type="date" value={expDate} onChange={e => setExpDate(e.target.value)} />
                </div>
              </div>

              <div className="field">
                <label>{L("নোট", "Note")}</label>
                <textarea
                  rows={3}
                  value={expNote}
                  onChange={e => setExpNote(e.target.value)}
                  placeholder={L("বিস্তারিত নোট (ঐচ্ছিক)", "Optional note")}
                />
              </div>

              <div className="field">
                <label>{L("📎 ভাউচার আপলোড (ছবি / PDF — ঐচ্ছিক)", "📎 Upload Voucher (Image / PDF — Optional)")}</label>
                <div className={`ev-upload-box${expVoucher.url ? " has-file" : ""}`}>
                  <input
                    ref={voucherInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={handleVoucherUpload}
                    style={{ display: "none" }}
                    disabled={voucherBusy}
                  />
                  {!expVoucher.url ? (
                    <div className="ev-upload-empty">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => voucherInputRef.current?.click()}
                        disabled={voucherBusy}
                      >
                        {voucherBusy ? L("⏳ লোড হচ্ছে…", "⏳ Loading…") : L("📤 ভাউচার ফাইল নির্বাচন করুন", "📤 Choose Voucher File")}
                      </button>
                      <small>{L("JPG, PNG, WebP বা PDF (সর্বোচ্চ ৫ MB)", "JPG, PNG, WebP or PDF (max 5 MB)")}</small>
                    </div>
                  ) : (
                    <div className="ev-upload-preview">
                      {String(expVoucher.mimeType || "").includes("pdf") ? (
                        <div className="ev-upload-pdf-badge">PDF</div>
                      ) : (
                        <img
                          src={safeAssetUrl(expVoucher.url)}
                          alt={expVoucher.name || "Voucher"}
                          className="ev-upload-thumb"
                        />
                      )}
                      <div className="ev-upload-info">
                        <b>{expVoucher.name || L("ভাউচার ফাইল", "Voucher File")}</b>
                        <small>{L("সংযুক্ত — Save করলে লিস্টে জমা হবে", "Attached — saved with this expense")}</small>
                      </div>
                      <div className="ev-upload-actions">
                        <button
                          type="button"
                          className="mini-btn"
                          onClick={() => voucherInputRef.current?.click()}
                          disabled={voucherBusy}
                        >
                          {L("পরিবর্তন", "Change")}
                        </button>
                        <button
                          type="button"
                          className="mini-btn red"
                          onClick={handleRemoveVoucher}
                          disabled={voucherBusy}
                        >
                          {L("সরান", "Remove")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                {voucherErr && (
                  <div className="adm-scan-msg err" style={{ marginTop: 6 }}>
                    {voucherErr}
                  </div>
                )}
              </div>
            </div>

            <div className="ev-pane-actions">
              <button type="submit" className="btn btn-brand">
                {L("সংরক্ষণ করুন", "Save Expense")}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleCopyExpenseToVoucher}
                title={L("এই তথ্য ডান পাশের ভাউচারে বসান", "Copy this expense into the voucher")}
              >
                {L("→ ভাউচারে নিন", "→ Fill Voucher")}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={close}>
                {L("বাতিল", "Cancel")}
              </button>
            </div>
          </form>

          {/* RIGHT: Fillable Blank Voucher + A4 PDF */}
          <div className={`ev-pane ev-pane-voucher${mobileTab === "voucher" ? " is-mobile-active" : ""}`}>
            <div className="ev-pane-title">
              <span>📑 {L("ব্লাংক ভাউচার (ডাটা এন্ট্রি ও A4 PDF)", "Blank Voucher (Input & A4 PDF)")}</span>
              <button type="button" className="mini-btn" onClick={handleResetVoucher}>
                ↺ {L("খালি করুন", "Clear")}
              </button>
            </div>

            {/* Voucher Settings Row */}
            <div className="ev-v-settings">
              <div className="field">
                <label>{L("ভাউচারের ধরন", "Voucher Type")}</label>
                <select value={presetId} onChange={e => setPresetId(e.target.value)}>
                  {VOUCHER_TYPES.map(v => (
                    <option key={v.id} value={v.id}>
                      {lang === "en" ? v.en : v.bn}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>{L("ভাষা", "Language")}</label>
                <select value={vLang} onChange={e => setVLang(e.target.value)}>
                  <option value="bi">{L("দ্বিভাষিক", "Bilingual")}</option>
                  <option value="bn">{L("শুধু বাংলা", "Bangla")}</option>
                  <option value="en">{L("English", "English")}</option>
                </select>
              </div>
              <div className="field">
                <label>{L("A4 লেআউট", "A4 Layout")}</label>
                <select value={copyCount} onChange={e => setCopyCount(Number(e.target.value) === 1 ? 1 : 2)}>
                  <option value={2}>{L("২ কপি (৭×৫)", "2 Copies (7×5)")}</option>
                  <option value={1}>{L("১ কপি (সম্পূর্ণ A4)", "1 Copy (A4)")}</option>
                </select>
              </div>
            </div>

            {/* Voucher Meta Inputs */}
            <div className="ev-v-settings">
              <div className="field">
                <label>{L("ভাউচার নং", "Voucher No.")}</label>
                <input value={voucherNo} onChange={e => setVoucherNo(e.target.value)} placeholder={L("যেমন: V-001", "e.g. V-001")} />
              </div>
              <div className="field">
                <label>{L("হিসাব খাত", "A/C Head")}</label>
                <input value={acHead} onChange={e => setAcHead(e.target.value)} placeholder={L("যেমন: অফিস খরচ", "e.g. Office Expense")} />
              </div>
              <div className="field">
                <label>{L("তারিখ", "Date")}</label>
                <input type="date" value={voucherDate} onChange={e => setVoucherDate(e.target.value)} />
              </div>
            </div>

            <div className="field" style={{ marginBottom: 8 }}>
              <label>{L("প্রাপক / প্রদানের নাম ও ঠিকানা", "Payee / Paid To")}</label>
              <input value={payee} onChange={e => setPayee(e.target.value)} placeholder={L("ফাঁকা রাখলে প্রিন্টের পর হাতে লিখতে পারবেন", "Leave blank to hand-write after printing")} />
            </div>

            {/* Editable Particulars Table */}
            <div className="ev-items-box">
              <div className="ev-items-head">
                <span>{L("বিবরণের সারি", "Particulars Rows")}</span>
                <button
                  type="button"
                  className="mini-btn"
                  disabled={rows.length >= 8}
                  onClick={handleAddRow}
                >
                  + {L("সারি যোগ", "Add Row")}
                </button>
              </div>
              <div className="ev-items-list">
                {rows.map((r, idx) => (
                  <div className="ev-item-row" key={r.id}>
                    <span className="ev-item-sl">{fmtNum(idx + 1, lang)}</span>
                    <input
                      value={r.desc}
                      onChange={e => handleRowChange(idx, "desc", e.target.value)}
                      placeholder={L("ব্যয় / বিবরণ", "Particulars / Description")}
                    />
                    <input
                      type="number"
                      min="0"
                      value={r.taka}
                      onChange={e => handleRowChange(idx, "taka", e.target.value)}
                      placeholder={L("টাকা", "Taka")}
                    />
                    <input
                      type="number"
                      min="0"
                      max="99"
                      value={r.paisa}
                      onChange={e => handleRowChange(idx, "paisa", e.target.value)}
                      placeholder={L("পয়সা", "Ps")}
                    />
                    {rows.length > 2 ? (
                      <button
                        type="button"
                        className="mini-btn red"
                        onClick={() => handleRemoveRow(idx)}
                        title={L("সারি মুছুন", "Remove row")}
                      >
                        ✕
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>
                ))}
              </div>
              <div className="ev-items-total">
                <span>{L("সর্বমোট:", "Total:")}</span>
                <b>
                  {totals.any
                    ? `৳ ${fmtNum(totals.totalTaka.toLocaleString("en-IN"), lang)}${totals.totalPaisa > 0 ? `.${fmtNum(String(totals.totalPaisa).padStart(2, "0"), lang)}` : ""}`
                    : L("— (খালি ভাউচার)", "— (Blank)")}
                </b>
              </div>
            </div>

            {/* In Words + Auto Button */}
            <div className="field" style={{ marginBottom: 8 }}>
              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>{L("কথায়", "In Words")}</span>
                {totals.any && (totals.totalTaka > 0 || totals.totalPaisa > 0) && (
                  <button
                    type="button"
                    className="mini-btn"
                    style={{ fontSize: "11px", padding: "2px 8px" }}
                    onClick={handleAutoWords}
                  >
                    ✨ {L("অটো লিখুন", "Auto Fill")}
                  </button>
                )}
              </label>
              <input
                value={inWords}
                onChange={e => setInWords(e.target.value)}
                placeholder={L("যেমন: পাঁচ শত টাকা মাত্র", "e.g. Five Hundred Taka Only")}
              />
            </div>

            {/* Toggles */}
            <div className="ev-toggles">
              <label className="adm-check-label">
                <input type="checkbox" checked={showLogo} onChange={e => setShowLogo(e.target.checked)} />
                <span>{L("লোগো", "Logo")}</span>
              </label>
              <label className="adm-check-label">
                <input type="checkbox" checked={showWatermark} onChange={e => setShowWatermark(e.target.checked)} />
                <span>{L("জলছাপ", "Watermark")}</span>
              </label>
              {copyCount === 2 && (
                <label className="adm-check-label">
                  <input type="checkbox" checked={showCopyTags} onChange={e => setShowCopyTags(e.target.checked)} />
                  <span>{L("অফিস/প্রাপক কপি", "Copy Tags")}</span>
                </label>
              )}
              {principalSigSrc && (
                <label className="adm-check-label">
                  <input type="checkbox" checked={showPrincipalSig} onChange={e => setShowPrincipalSig(e.target.checked)} />
                  <span>{L("প্রধান শিক্ষকের স্বাক্ষর", "Principal Sig")}</span>
                </label>
              )}
            </div>

            {dlError && (
              <div className="adm-scan-msg err" style={{ marginBottom: 8 }}>
                {dlError}
              </div>
            )}

            {/* Action Buttons */}
            <div className="ev-pane-actions" style={{ marginBottom: 10 }}>
              <button
                type="button"
                className="btn btn-brand"
                disabled={downloading}
                onClick={handleDownloadPdf}
              >
                {downloading
                  ? L("⏳ PDF তৈরি হচ্ছে…", "⏳ Generating PDF…")
                  : L("⬇ A4 PDF ডাউনলোড", "⬇ Download A4 PDF")}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handlePrint}>
                🖨 {L("প্রিন্ট (A4)", "Print (A4)")}
              </button>
            </div>

            {/* Live Compact Preview (also the exact source cloned for A4 PDF export) */}
            <div className="ev-preview-label">{L("A4 প্রিভিউ", "A4 Live Preview")}</div>
            <div className="ev-preview-viewport">
              <div className="ev-preview-scale">
                <div
                  className={`bv-a4-page${copyCount === 1 ? " ev-a4-single" : ""}`}
                  ref={a4SheetRef}
                  style={docThemeVars}
                >
                  <FillableVoucherSlip
                    {...slipProps}
                    singleFull={copyCount === 1}
                    copyTag={
                      copyCount === 2 && showCopyTags
                        ? vLang === "en"
                          ? "OFFICE COPY — 01"
                          : "অফিস কপি — ১"
                        : ""
                    }
                  />

                  {copyCount === 2 && (
                    <>
                      <div className="bv-cut-guide" aria-hidden="true">
                        <span className="bv-cut-dash" />
                        <span className="bv-cut-label">
                          ✂ {vLang === "en" ? "CUT HERE (7″ × 5″ EACH)" : "এখান থেকে কাটুন · প্রতিটি ভাউচার ৭″ × ৫″"}
                        </span>
                        <span className="bv-cut-dash" />
                      </div>

                      <FillableVoucherSlip
                        {...slipProps}
                        singleFull={false}
                        copyTag={
                          showCopyTags
                            ? vLang === "en"
                              ? "PAYEE COPY — 02"
                              : "প্রাপক কপি — ২"
                            : ""
                        }
                      />
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

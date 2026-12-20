import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  useLang,
  fmtNum,
  fmtDate,
  fmtYear,
  fmtMoney,
  tClass,
  tSection,
  tStatus,
  tCostHead,
  tMonthName,
  normalizeYearId,
} from "./i18n.js";
import { useElasticIndicator } from "./motion";
import { EditHistoryBadge } from "./AuditLogModule.jsx";
import { CertificateViewerModal, safeAssetUrl } from "./RecruitmentModule.jsx";
import { isTransportPaymentRow, isTransportExpenseRow } from "./themeUtils.js";
import {
  BD_MONTH_NAMES,
  extractMonthIndicesFromPayment,
  normalizeSingleMonthBn,
  stripMonthSuffixFromHead,
  formatLedgerHeadWithMonth,
  isTuitionHeadText,
  isTuitionCostItem,
  isTuitionPaymentItem,
  applyPaymentToStudentCosts,
  reconcileStudentCostsForLedger,
  reversePaymentFromStudentCosts,
  computeMonthlyTuitionBreakdown,
} from "./feeHistoryUtils.js";
export { isTransportPaymentRow, isTransportExpenseRow };


export const FIN_CATEGORIES = [
  {
    id: "student_income",
    kind: "income",
    bn: "শিক্ষার্থী বাবদ আয়",
    en: "Student Income",
    shortBn: "শিক্ষার্থী আয়",
    shortEn: "Student Income",
    subBn: "শিক্ষার্থীর বার্ষিক খরচ শীট থেকে স্বয়ংক্রিয়ভাবে আসা ফি ও আদায়",
    subEn: "Auto-synced from Student Annual Costs sheet",
    accent: "#0d9488",
    subHeads: [],
  },
  {
    id: "student_expense",
    kind: "expense",
    bn: "শিক্ষার্থী ব্যয়",
    en: "Student Expense",
    shortBn: "শিক্ষার্থী ব্যয়",
    shortEn: "Student Expense",
    subBn: "বৃত্তি, প্রশ্নপত্র, পুরস্কার, শিক্ষা সফর ও শিক্ষার্থী কল্যাণ",
    subEn: "Scholarships, exam papers, prizes, tours & student welfare",
    accent: "#d97706",
    subHeads: [
      { bn: "বৃত্তি ও উপবৃত্তি", en: "Scholarship & Stipend" },
      { bn: "দরিদ্র তহবিল ও সহায়তা", en: "Poor Fund & Student Aid" },
      { bn: "প্রশ্নপত্র ও খাতা ছাপা", en: "Exam Papers & Answer Scripts" },
      { bn: "পুরস্কার ও ক্রীড়া সামগ্রী", en: "Prizes & Sports Equipment" },
      { bn: "শিক্ষা সফর ও সাংস্কৃতিক অনুষ্ঠান", en: "Study Tour & Cultural Event" },
      { bn: "বই, খাতা ও ইউনিফর্ম সহায়তা", en: "Books, Stationery & Uniform Aid" },
      { bn: "চিকিৎসা ও আপ্যায়ন", en: "Medical & Refreshment" },
      { bn: "অন্যান্য শিক্ষার্থী ব্যয়", en: "Other Student Expense" },
    ],
  },
  {
    id: "office_income",
    kind: "income",
    bn: "অফিস বাবদ আয়",
    en: "Office Income",
    shortBn: "অফিস আয়",
    shortEn: "Office Income",
    subBn: "অনুদান, সরকারি বরাদ্দ, ভাড়া, বিক্রয় ও অফিস বিবিধ আয়",
    subEn: "Grants, donations, rent, sales & institutional income",
    accent: "#2563eb",
    subHeads: [
      { bn: "সরকারি অনুদান / এমপিও বরাদ্দ", en: "Govt. Grant / MPO Allocation" },
      { bn: "দাতা ও কমিটি অনুদান", en: "Donor & Committee Donation" },
      { bn: "দোকান / হল / ক্যান্টিন ভাড়া", en: "Shop / Hall / Canteen Rent" },
      { bn: "ফরম ও প্রসপেক্টাস বিক্রয়", en: "Form & Prospectus Sale" },
      { bn: "পুরাতন সামগ্রী / কাগজ বিক্রয়", en: "Scrap / Used Asset Sale" },
      { bn: "ব্যাংক মুনাফা / সুদ", en: "Bank Profit / Interest" },
      { bn: "অন্যান্য অফিস আয়", en: "Other Office Income" },
    ],
  },
  {
    id: "office_expense",
    kind: "expense",
    bn: "অফিস বাবদ ব্যয়",
    en: "Office Expense",
    shortBn: "অফিস ব্যয়",
    shortEn: "Office Expense",
    subBn: "কর্মী বেতন/পেরোল, অফিস বিল, রক্ষণাবেক্ষণ ও প্রশাসনিক ব্যয়",
    subEn: "Staff payroll, utility bills, maintenance & admin expenses",
    accent: "#dc2626",
    subHeads: [
      { bn: "বেতন ও ভাতা", en: "Salary & Allowance" },
      { bn: "ইউটিলিটি (বিদ্যুৎ/পানি/ইন্টারনেট)", en: "Utilities (Power/Water/Internet)" },
      { bn: "স্টেশনারি ও প্রিন্টিং", en: "Stationery & Printing" },
      { bn: "মেরামত ও রক্ষণাবেক্ষণ", en: "Repair & Maintenance" },
      { bn: "আসবাবপত্র ও সরঞ্জাম ক্রয়", en: "Furniture & Equipment Purchase" },
      { bn: "আপ্যায়ন ও মিটিং খরচ", en: "Hospitality & Meeting Expense" },
      { bn: "অন্যান্য অফিস ব্যয়", en: "Other Office Expense" },
    ],
  },
  {
    id: "transport_income",
    kind: "income",
    bn: "পরিবহণ বাবদ আয়",
    en: "Transport Income",
    shortBn: "পরিবহণ আয়",
    shortEn: "Transport Income",
    subBn: "শিক্ষার্থী বাস ভাড়া, মাসিক পরিবহণ ফি, বিশেষ ট্রিপ ও যানবাহন আয়",
    subEn: "Student bus fares, monthly transport fees, trips & vehicle income",
    accent: "#0d9488",
    subHeads: [
      { bn: "শিক্ষার্থী পরিবহণ / বাস ভাড়া", en: "Student Transport / Bus Fare" },
      { bn: "মাসিক পরিবহণ পাস", en: "Monthly Transport Pass" },
      { bn: "স্টাফ / বিশেষ ট্রিপ ভাড়া", en: "Staff / Special Trip Fare" },
      { bn: "গাড়ি ভাড়া / চার্টার আয়", en: "Vehicle Charter / Rental Income" },
      { bn: "পরিবহণ নিবন্ধন ফি", en: "Transport Registration Fee" },
      { bn: "অন্যান্য পরিবহণ আয়", en: "Other Transport Income" },
    ],
  },
  {
    id: "transport_expense",
    kind: "expense",
    bn: "পরিবহণ বাবদ ব্যয়",
    en: "Transport Expense",
    shortBn: "পরিবহণ ব্যয়",
    shortEn: "Transport Expense",
    subBn: "জ্বালানি, চালক ও হেল্পার খরচ, মেরামত, টায়ার, টোল ও গ্যারেজ ব্যয়",
    subEn: "Fuel, driver & helper costs, repairs, tyres, tolls & garage expense",
    accent: "#ea580c",
    subHeads: [
      { bn: "জ্বালানি (ডিজেল / পেট্রোল / সিএনজি)", en: "Fuel (Diesel / Petrol / CNG)" },
      { bn: "চালক ও হেল্পার বেতন/ভাতা", en: "Driver & Helper Salary/Allowance" },
      { bn: "যানবাহন মেরামত ও সার্ভিসিং", en: "Vehicle Repair & Servicing" },
      { bn: "টায়ার, ব্যাটারি ও যন্ত্রাংশ", en: "Tyres, Battery & Spare Parts" },
      { bn: "টোল, পার্কিং ও রুট ফিটনেস", en: "Toll, Parking & Route Fitness" },
      { bn: "গাড়ি / গ্যারেজ ভাড়া", en: "Vehicle / Garage Rent" },
      { bn: "অন্যান্য পরিবহণ ব্যয়", en: "Other Transport Expense" },
    ],
  },
];

const CATEGORY_BY_ID = Object.fromEntries(FIN_CATEGORIES.map((c) => [c.id, c]));

export function isStudentFlowCategory(catId) {
  return catId === "student_income" || catId === "student_expense" || catId === "transport_income";
}

const VOUCHER_UPLOAD_CATEGORIES = new Set([
  "student_expense",
  "office_income",
  "office_expense",
  "transport_income",
  "transport_expense",
]);

function compressFinVoucherImage(file, maxSide = 1200, quality = 0.82) {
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

function readFinVoucherFile(file) {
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
    compressFinVoucherImage(file)
      .then((res) =>
        resolve({
          url: res.dataUrl,
          name: file.name || "voucher.jpg",
          mimeType: res.mimeType,
        })
      )
      .catch(() => reject(new Error("READ_FAILED")));
  });
}

const FIN_OPTION_CFG_ID = "__fin_option_config_v1__";

export function isOptionEditableCategory(catId) {
  return Boolean(catId && catId !== "student_income" && CATEGORY_BY_ID[catId]);
}

export function isProtectedTransportSyncOption(catId, opt) {
  if (catId !== "transport_income" || !opt) return false;
  if (opt.locked) return true;
  const bn = String(opt.bn || "").trim();
  const en = String(opt.en || "").trim().toLowerCase();
  return bn === "শিক্ষার্থী পরিবহণ / বাস ভাড়া" || en === "student transport / bus fare";
}

const FIN_DEFAULT_COST_TYPES = [
  { id: "ct-admission", name: "ভর্তি ফি", amount: 5000 },
  { id: "ct-uniform", name: "পোশাক / ইউনিফর্ম", amount: 2500 },
  { id: "ct-tuition", name: "টিউশন ফি (বার্ষিক)", amount: 12000 },
  { id: "ct-stationary", name: "স্টেশনারি (খাতা, কলম ও সহায়ক সামগ্রী)", amount: 1500 },
  { id: "ct-exam", name: "পরীক্ষা ফি", amount: 2000 },
  { id: "ct-sports", name: "ক্রীড়া ফি", amount: 800 },
  { id: "ct-festival", name: "উৎসব ফি", amount: 700 },
  { id: "ct-transport", name: "পরিবহন ফি", amount: 6000 },
  { id: "ct-library", name: "লাইব্রেরি ফি", amount: 500 },
  { id: "ct-lab", name: "ল্যাব / কম্পিউটার ফি", amount: 1500 },
  { id: "ct-development", name: "উন্নয়ন ফি", amount: 1000 },
];

function isTransportCostTypeRow(t) {
  if (!t) return false;
  if (String(t.id || "") === "ct-transport") return true;
  return /পরিবহ[নণ]|transport/i.test(String(t.name || ""));
}

function costAliasesForHead(t) {
  const bn = String((t && t.name) || "").trim();
  const en = tCostHead(bn, "en").trim();
  const set = new Set();
  if (bn) set.add(bn.toLowerCase());
  if (en) set.add(en.toLowerCase());
  if (String(t?.id || "") === "ct-admission" || bn === "ভর্তি ফি") {
    set.add("ভর্তি / সেশন ফি");
    set.add("admission / session fee");
    set.add("admission fee");
  }
  if (String(t?.id || "") === "ct-tuition" || bn.includes("টিউশন")) {
    set.add("টিউশন ফি");
    set.add("tuition fee");
    set.add("টিউশন ফি (বার্ষিক)");
    set.add("tuition fee (annual)");
    set.add("মাসিক বেতন");
    set.add("মাসিক টিউশন");
    set.add("monthly fee");
    set.add("monthly tuition fee");
    set.add("monthly tution fee");
  }
  if (isTransportCostTypeRow(t)) {
    set.add("শিক্ষার্থী পরিবহণ / বাস ভাড়া");
    set.add("student transport / bus fare");
    set.add("পরিবহন ফি");
    set.add("পরিবহণ ফি");
    set.add("মাসিক পরিবহণ ফি");
    set.add("transport fee");
    set.add("monthly transport fee");
  }
  return Array.from(set);
}

const FIN_CLASS_ORDER = [
  "প্লে",
  "নার্সারি",
  "কেজি",
  "প্রথম",
  "দ্বিতীয়",
  "তৃতীয়",
  "চতুর্থ",
  "পঞ্চম",
  "ষষ্ঠ",
  "সপ্তম",
  "অষ্টম",
  "নবম",
  "দশম",
  "একাদশ",
  "দ্বাদশ",
];
const FIN_SECTION_DEFAULTS = ["ক", "খ", "গ"];
const FIN_GROUP_CLASSES = ["নবম", "দশম", "একাদশ", "দ্বাদশ"];
const FIN_GROUP_SECTIONS = ["সাইন্স", "ইকমার্স", "মানবিক"];

function extractClassSections(clsObj, clsName) {
  const defSecs = FIN_GROUP_CLASSES.includes(String(clsName || "").trim())
    ? FIN_GROUP_SECTIONS
    : FIN_SECTION_DEFAULTS;
  if (clsObj && Array.isArray(clsObj.sectionDetails) && clsObj.sectionDetails.length > 0) {
    return clsObj.sectionDetails
      .map((s) => String((s && s.name) || "").trim())
      .filter(Boolean);
  }
  if (clsObj && clsObj.sections) {
    const split = String(clsObj.sections)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (split.length > 0) return split;
  }
  return defSecs;
}

function formatStudentPartyLabel(st, lang, L) {
  if (!st) return "";
  const clsTxt = st.cls ? tClass(st.cls, lang) : "";
  const secTxt = st.section ? tSection(st.section, lang) : "";
  const rollTxt = st.roll ? `${L("রোল", "Roll")} ${fmtNum(st.roll, lang)}` : "";
  const metaParts = [];
  if (clsTxt || secTxt) {
    metaParts.push([clsTxt, secTxt].filter(Boolean).join(" - "));
  }
  if (rollTxt) metaParts.push(rollTxt);
  return metaParts.length > 0 ? `${st.name} (${metaParts.join(", ")})` : String(st.name || "");
}

const PAYMENT_METHODS = [
  { id: "নগদ", bn: "নগদ", en: "Cash" },
  { id: "ব্যাংক", bn: "ব্যাংক", en: "Bank" },
  { id: "বিকাশ", bn: "বিকাশ", en: "bKash" },
  { id: "নগদ (মোবাইল)", bn: "নগদ (মোবাইল)", en: "Nagad" },
  { id: "রকেট", bn: "রকেট", en: "Rocket" },
  { id: "চেক", bn: "চেক", en: "Cheque" },
];

function makeFinId() {
  return `fin-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function makePhId() {
  return `ph-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function nowTimeLabel() {
  try {
    return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function calcCostTotals(list) {
  const arr = Array.isArray(list) ? list : [];
  const total = arr.reduce((sum, c) => sum + Math.max(0, Number(c?.amount) || 0), 0);
  const paid = arr.reduce((sum, c) => sum + Math.max(0, Number(c?.paid) || 0), 0);
  return { total, paid, due: Math.max(0, total - paid) };
}

function resolveCostTypeForSubHead(costTypes, categoryType, subLabel) {
  const list = Array.isArray(costTypes) ? costTypes : [];
  const cleanLower = stripMonthSuffixFromHead(subLabel || "").trim().toLowerCase();
  if (categoryType === "transport_income") {
    return list.find((ct) => isTransportCostTypeRow(ct)) || null;
  }
  if (cleanLower) {
    const exact = list.find((ct) => costAliasesForHead(ct).includes(cleanLower));
    if (exact) return exact;
    if (isTuitionHeadText(cleanLower)) {
      return list.find((ct) => String(ct?.id || "") === "ct-tuition" || isTuitionHeadText(ct?.name || "")) || null;
    }
  }
  return null;
}

function getTodayIsoForYear(yr) {
  const now = new Date();
  const y = normalizeYearId(yr || String(now.getFullYear()));
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function extractMonthKey(dateStr, fallbackYr) {
  const raw = String(dateStr || "").trim();
  const m = raw.match(/^(\d{4})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}`;
  return `${normalizeYearId(fallbackYr)}-01`;
}

function formatCsvCell(val) {
  const s = String(val == null ? "" : val);
  return `"${s.replace(/"/g, '""')}"`;
}

export default function FinancialAccountsModule({
  data,
  setData,
  activeYear,
  canEdit = true,
  canDelete = true,
  initialTab = "all",
  onNavigateModule,
  toast,
}) {
  const { lang, L } = useLang();
  const curYr = normalizeYearId(activeYear || data?.activeYear || "2026");

  const [activeTab, setActiveTab] = useState(initialTab || "all");
  const [flowMode, setFlowMode] = useState(() =>
    initialTab && CATEGORY_BY_ID[initialTab] ? CATEGORY_BY_ID[initialTab].kind : "income"
  );
  const [subHeadFilter, setSubHeadFilter] = useState("");
  useEffect(() => {
    if (initialTab && (initialTab === "all" || CATEGORY_BY_ID[initialTab])) {
      setActiveTab(initialTab);
      if (CATEGORY_BY_ID[initialTab]) {
        setFlowMode(CATEGORY_BY_ID[initialTab].kind);
      }
      setSubHeadFilter("");
      setLedgerClsFilter("সব");
      setLedgerSecFilter("সব");
    }
  }, [initialTab]);
  const [search, setSearch] = useState("");
  const [monthFilter, setMonthFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all"); // all | manual | fees | payroll | expenses
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [ledgerClsFilter, setLedgerClsFilter] = useState("সব");
  const [ledgerSecFilter, setLedgerSecFilter] = useState("সব");
  const [finPdfBusy, setFinPdfBusy] = useState(false);
  const [formModal, setFormModal] = useState(null); // null | { mode: 'add' | 'edit', item }
  const [voucherPreview, setVoucherPreview] = useState(null);
  const [confirmDelId, setConfirmDelId] = useState("");
  const [optionModal, setOptionModal] = useState(null); // null | { mode: 'add' | 'edit', catId, ... }
  const [confirmOptDel, setConfirmOptDel] = useState("");

  const tabsWrapRef = useElasticIndicator(`${activeTab}|${curYr}`);

  const students = Array.isArray(data?.students) ? data.students : [];
  const activeStudents = useMemo(
    () =>
      students.filter((st) => st && (!st.year || normalizeYearId(st.year) === curYr)),
    [students, curYr]
  );
  const activeStudentCount = activeStudents.length;
  const studentCosts = Array.isArray(data?.studentCosts) ? data.studentCosts : [];
  const studentCostsByStu = useMemo(() => {
    const map = new Map();
    studentCosts.forEach((c) => {
      if (!c || !c.studentId) return;
      const sid = String(c.studentId);
      let arr = map.get(sid);
      if (!arr) {
        arr = [];
        map.set(sid, arr);
      }
      arr.push(c);
    });
    return map;
  }, [studentCosts]);
  const costTypes =
    Array.isArray(data?.costTypes) && data.costTypes.length
      ? data.costTypes
      : FIN_DEFAULT_COST_TYPES;
  const classes = Array.isArray(data?.classes) ? data.classes : [];
  const employees = Array.isArray(data?.employees) ? data.employees : [];
  const routes = Array.isArray(data?.routes) ? data.routes : [];
  const paymentHistory = Array.isArray(data?.paymentHistory) ? data.paymentHistory : [];
  const expenses = Array.isArray(data?.expenses) ? data.expenses : [];
  const payroll = Array.isArray(data?.payroll) ? data.payroll : [];
  const rawFinancialRows = Array.isArray(data?.financialAccounts) ? data.financialAccounts : [];
  const optionConfigRecord = useMemo(
    () =>
      rawFinancialRows.find(
        (x) => x && (String(x.id || "") === FIN_OPTION_CFG_ID || x.recordType === "option_config")
      ) || null,
    [rawFinancialRows]
  );
  const customEntries = useMemo(
    () =>
      rawFinancialRows.filter(
        (x) => x && String(x.id || "") !== FIN_OPTION_CFG_ID && x.recordType !== "option_config"
      ),
    [rawFinancialRows]
  );

  const { resolvedOptionsByCat, hiddenValuesByCat } = useMemo(() => {
    const optsMap = {};
    const hiddenMap = {};
    const savedOpts = optionConfigRecord?.optionsByCategory || {};
    const savedHidden = optionConfigRecord?.hiddenValuesByCategory || {};

    FIN_CATEGORIES.forEach((cat) => {
      if (cat.id === "student_income") {
        optsMap[cat.id] = [];
        hiddenMap[cat.id] = new Set();
        return;
      }
      const listRaw = Array.isArray(savedOpts[cat.id])
        ? savedOpts[cat.id]
        : (cat.subHeads || []).map((sh, idx) => ({
            id: `def-${cat.id}-${idx}`,
            bn: sh.bn,
            en: sh.en,
            defaultPrice: 0,
            isCustom: false,
            locked: cat.id === "transport_income" && sh.bn === "শিক্ষার্থী পরিবহণ / বাস ভাড়া",
          }));

      const cleaned = listRaw
        .filter((o) => o && (String(o.bn || "").trim() || String(o.en || "").trim()))
        .map((o, idx) => {
          const bn = String(o.bn || o.en || "").trim();
          const en = String(o.en || o.bn || "").trim();
          const locked = isProtectedTransportSyncOption(cat.id, { bn, en, locked: o.locked });
          return {
            id: String(o.id || `opt-${cat.id}-${idx}`),
            bn,
            en,
            defaultPrice: Math.max(0, Number(o.defaultPrice) || 0),
            isCustom: Boolean(o.isCustom),
            locked,
          };
        });

      if (cat.id === "transport_income" && !cleaned.some((o) => isProtectedTransportSyncOption("transport_income", o))) {
        const defTrans = cat.subHeads[0];
        cleaned.unshift({
          id: "def-transport_income-0",
          bn: defTrans.bn,
          en: defTrans.en,
          defaultPrice: 0,
          isCustom: false,
          locked: true,
        });
      }

      optsMap[cat.id] = cleaned;
      hiddenMap[cat.id] = new Set(
        (Array.isArray(savedHidden[cat.id]) ? savedHidden[cat.id] : [])
          .map((v) => String(v || "").trim().toLowerCase())
          .filter(Boolean)
      );
    });

    return { resolvedOptionsByCat: optsMap, hiddenValuesByCat: hiddenMap };
  }, [optionConfigRecord]);

  const studentById = useMemo(() => {
    const m = new Map();
    students.forEach((s) => {
      if (s && s.id) m.set(String(s.id), s);
    });
    return m;
  }, [students]);

  const employeeById = useMemo(() => {
    const m = new Map();
    employees.forEach((e) => {
      if (e && e.id) m.set(String(e.id), e);
    });
    return m;
  }, [employees]);

  // Unified ledger combining live Fees, Expenses, Payroll, and Financial Accounts custom entries
  const allEntries = useMemo(() => {
    const list = [];

    // 1. Student Income from Fee Payment History + any unlogged opening paid balance
    const customEntryIdSet = new Set(
      customEntries.map((x) => String(x?.id || "")).filter(Boolean)
    );
    const explicitPaidByStu = new Map();
    paymentHistory.forEach((p, idx) => {
      if (!p) return;
      if (p.year && normalizeYearId(p.year) !== curYr) return;
      const amt = Math.max(0, Number(p.amount) || 0);
      if (amt <= 0) return;
      const sid = String(p.studentId || "");
      const st = studentById.get(sid);
      explicitPaidByStu.set(sid, (explicitPaidByStu.get(sid) || 0) + amt);
      // Avoid double counting mirrored Financial Accounts entries already rendered via customEntries
      if (p.finEntryId && customEntryIdSet.has(String(p.finEntryId))) return;
      const dateStr = String(p.date || st?.admissionDate || `${curYr}-01-01`).slice(0, 10);
      const isTransFee = isTransportPaymentRow(p);
      const baseHead = stripMonthSuffixFromHead(
        p.feeHead || p.head || (isTransFee ? "পরিবহন ফি" : "টিউশন ফি")
      );
      const monthFromPay = normalizeSingleMonthBn(p.month || "") ||
        (extractMonthIndicesFromPayment(p).length > 0
          ? BD_MONTH_NAMES[extractMonthIndicesFromPayment(p)[0]]
          : "");
      list.push({
        id: `ph-${p.id || idx}`,
        rawId: p.id || "",
        studentId: sid,
        studentCls: String((st && st.cls) || p.cls || "").trim(),
        studentSection: String((st && st.section) || p.section || "").trim(),
        studentRoll: st?.roll || "",
        categoryType: isTransFee ? "transport_income" : "student_income",
        kind: "income",
        source: "fees",
        sourceBn: isTransFee ? "পরিবহণ ফি আদায়" : "ফি ও বকেয়া",
        sourceEn: isTransFee ? "Transport Fee" : "Fees & Dues",
        title: tCostHead(p.head || "শিক্ষার্থী ফি", lang),
        subCategory: tCostHead(baseHead || (isTransFee ? "পরিবহন ফি" : "টিউশন ফি"), lang),
        feeHead: p.feeHead || baseHead,
        costTypeId: p.costTypeId || "",
        costItemId: p.costItemId || "",
        month: monthFromPay,
        months: Array.isArray(p.months) && p.months.length ? p.months : (monthFromPay ? [monthFromPay] : []),
        partyName: st
          ? `${st.name} (${tClass(st.cls, lang)}${st.section ? ` - ${tSection(st.section, lang)}` : ""}${st.roll ? `, ${L("রোল", "Roll")} ${fmtNum(st.roll, lang)}` : ""})`
          : sid || L("শিক্ষার্থী", "Student"),
        date: /^\d{4}-\d{2}-\d{2}/.test(dateStr) ? dateStr : `${curYr}-01-01`,
        displayDate: p.date || st?.admissionDate || "",
        amount: amt,
        method: p.paymentMethod || L("নগদ", "Cash"),
        voucherNo: p.paymentTxId || "",
        voucherUrl: p.receiptUrl || "",
        voucherName: p.receiptUrl ? (p.paymentTxId || "receipt") : "",
        voucherMimeType: "",
        note: p.note || "",
        editable: false,
        linkedModule: isTransFee ? "transport" : "fees",
      });
    });

    students.forEach((st) => {
      if (!st) return;
      const paidTotal = Math.max(0, Number(st.paid) || 0);
      const loggedTotal = explicitPaidByStu.get(String(st.id || "")) || 0;
      const unloggedDiff = paidTotal - loggedTotal;
      if (unloggedDiff > 0.5) {
        const dt = st.admissionDate && /^\d{4}-\d{2}-\d{2}/.test(st.admissionDate)
          ? st.admissionDate.slice(0, 10)
          : `${curYr}-01-01`;
        list.push({
          id: `stu-open-${st.id}`,
          rawId: st.id,
          studentId: String(st.id || ""),
          studentCls: String(st.cls || "").trim(),
          studentSection: String(st.section || "").trim(),
          studentRoll: st.roll || "",
          categoryType: "student_income",
          kind: "income",
          source: "fees",
          sourceBn: "ভর্তি / পূর্ববর্তী জমা",
          sourceEn: "Admission / Prior Paid",
          title: L("শিক্ষার্থী ফি (ভর্তি / পূর্ববর্তী জমা)", "Student Fee (Admission / Prior)"),
          subCategory: L("ভর্তি / সেশন ফি", "Admission / Session Fee"),
          partyName: `${st.name} (${tClass(st.cls, lang)}${st.section ? ` - ${tSection(st.section, lang)}` : ""}${st.roll ? `, ${L("রোল", "Roll")} ${fmtNum(st.roll, lang)}` : ""})`,
          date: dt,
          displayDate: st.admissionDate || dt,
          amount: Math.round(unloggedDiff),
          method: L("নগদ", "Cash"),
          voucherNo: "",
          note: L("শিক্ষার্থীর প্রোফাইল থেকে সমন্বিত জমা", "Reconciled from student fee ledger"),
          editable: false,
          linkedModule: "fees",
        });
      }
    });

    // 2. Office & Transport Expenses from `data.expenses`
    expenses.forEach((x, idx) => {
      if (!x) return;
      if (x.year && normalizeYearId(x.year) !== curYr) return;
      const amt = Math.max(0, Number(x.amount) || 0);
      const dt = x.date && /^\d{4}-\d{2}-\d{2}/.test(String(x.date))
        ? String(x.date).slice(0, 10)
        : `${curYr}-01-01`;
      const isTransExp = isTransportExpenseRow(x);
      list.push({
        id: `exp-${x.id || idx}`,
        rawId: x.id || "",
        categoryType: isTransExp ? "transport_expense" : "office_expense",
        kind: "expense",
        source: "expenses",
        sourceBn: isTransExp ? "পরিবহণ খরচ" : "অফিস খরচ",
        sourceEn: isTransExp ? "Transport Expense" : "Office Expenses",
        title: x.title || (isTransExp ? L("পরিবহণ খরচ", "Transport Expense") : L("অফিস খরচ", "Office Expense")),
        subCategory: tStatus(x.category || "অন্যান্য", lang),
        partyName: isTransExp ? L("বিদ্যালয় পরিবহণ", "School Transport") : L("বিদ্যালয় অফিস", "School Office"),
        date: dt,
        displayDate: x.date || dt,
        amount: amt,
        method: x.method || L("নগদ", "Cash"),
        voucherNo: "",
        voucherUrl: x.voucherUrl || "",
        voucherName: x.voucherName || "",
        voucherMimeType: x.voucherMimeType || "",
        note: x.note || "",
        editable: false,
        linkedModule: isTransExp ? "transport" : "expenses",
      });
    });

    // 3. Office Expenses from `data.payroll`
    payroll.forEach((pr, idx) => {
      if (!pr) return;
      if (pr.year && normalizeYearId(pr.year) !== curYr) return;
      const adv = Number(pr.advanceSalary) || 0;
      const net = Math.max(0, (Number(pr.basic) || 0) - (Number(pr.deduction) || 0) + (Number(pr.allowance) || 0) - adv);
      const emp = employeeById.get(String(pr.empId || ""));
      const mStr = /^\d{4}-\d{2}/.test(String(pr.month || "")) ? String(pr.month).slice(0, 7) : `${curYr}-01`;
      const mIdx = Math.max(0, Math.min(11, (parseInt(mStr.slice(5, 7), 10) || 1) - 1));
      const incPct = Number(pr.incrementPct) || 0;
      const incAmt = Number(pr.incrementAmt) || 0;
      const baseBasicVal = pr.baseBasic !== undefined && pr.baseBasic !== null ? Number(pr.baseBasic) || 0 : Number(pr.basic) || 0;
      const incNote = incPct > 0 || incAmt > 0
        ? ` · ${L("ইনক্রিমেন্ট:", "Inc:")} +${incPct}% (+${fmtMoney(incAmt, lang)})`
        : "";
      list.push({
        id: `pay-${pr.id || idx}`,
        rawId: pr.id || "",
        categoryType: "office_expense",
        kind: "expense",
        source: "payroll",
        sourceBn: "বেতন / পেরোল",
        sourceEn: "Payroll",
        title: `${emp ? emp.name : L("কর্মী", "Staff")} — ${tMonthName(mIdx, lang)} ${L("বেতন", "Salary")}`,
        subCategory: L("বেতন ও ভাতা", "Salary & Allowance"),
        partyName: emp ? `${emp.name}${emp.dept ? ` (${emp.dept})` : ""}` : L("অফিস কর্মী", "Office Staff"),
        date: `${mStr}-01`,
        displayDate: `${mStr}-01`,
        amount: net,
        method: L("ব্যাংক / নগদ", "Bank / Cash"),
        voucherNo: "",
        note: `${incAmt > 0 || incPct > 0 ? `${L("মূল:", "Base:")} ${fmtMoney(baseBasicVal, lang)}${incNote} · ${L("ইনক্রি. মূল:", "Inc. Basic:")}` : L("মূল:", "Basic:")} ${fmtMoney(pr.basic || 0, lang)} · ${L("কর্তন:", "Deduction:")} ${fmtMoney(pr.deduction || 0, lang)} · ${L("ভাতা:", "Allowance:")} ${fmtMoney(pr.allowance || 0, lang)}${adv > 0 ? ` · ${L("অগ্রিম:", "Advance:")} ${fmtMoney(adv, lang)}` : ""}`,
        editable: false,
        linkedModule: "payroll",
      });
    });

    // 4. Custom Financial Accounts Entries (`data.financialAccounts`) across ALL 4 categories
    customEntries.forEach((item, idx) => {
      if (!item) return;
      const itemYr = item.year ? normalizeYearId(item.year) : curYr;
      if (itemYr !== curYr) return;
      const catMeta = CATEGORY_BY_ID[item.categoryType] || CATEGORY_BY_ID.office_expense;
      const dt = item.date && /^\d{4}-\d{2}-\d{2}/.test(String(item.date))
        ? String(item.date).slice(0, 10)
        : `${curYr}-01-01`;
      const linkedStu = item.studentId ? studentById.get(String(item.studentId)) : null;
      list.push({
        id: String(item.id || `fin-row-${idx}`),
        rawId: String(item.id || ""),
        studentId: String(item.studentId || ""),
        studentCls: String(item.studentCls || (linkedStu && linkedStu.cls) || "").trim(),
        studentSection: String(item.studentSection || (linkedStu && linkedStu.section) || "").trim(),
        studentRoll: linkedStu?.roll || "",
        categoryType: catMeta.id,
        kind: catMeta.kind,
        source: "manual",
        sourceBn: "আর্থিক হিসাব এন্ট্রি",
        sourceEn: "Accounts Entry",
        title: item.title || (lang === "en" ? catMeta.en : catMeta.bn),
        subCategory: item.subCategory || (lang === "en" ? catMeta.en : catMeta.bn),
        costTypeId: item.costTypeId || "",
        costItemId: item.costItemId || "",
        month: item.month || "",
        months: Array.isArray(item.months) ? item.months : [],
        partyName: item.partyName || "",
        date: dt,
        displayDate: item.date || dt,
        amount: Math.max(0, Number(item.amount) || 0),
        method: item.method || L("নগদ", "Cash"),
        voucherNo: item.voucherNo || "",
        voucherUrl: item.voucherUrl || "",
        voucherName: item.voucherName || "",
        voucherMimeType: item.voucherMimeType || "",
        note: item.note || "",
        editable: true,
        linkedModule: "",
        rawRecord: item,
      });
    });

    list.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    return list;
  }, [paymentHistory, students, expenses, payroll, customEntries, studentById, employeeById, curYr, lang, L]);

  // Totals for the 6 categories (Student, Office, Transport) + overall metrics
  const summary = useMemo(() => {
    const totals = {
      student_income: 0,
      student_expense: 0,
      office_income: 0,
      office_expense: 0,
      transport_income: 0,
      transport_expense: 0,
    };
    const counts = {
      student_income: 0,
      student_expense: 0,
      office_income: 0,
      office_expense: 0,
      transport_income: 0,
      transport_expense: 0,
    };
    const subBreakdowns = {
      student_income: new Map(),
      student_expense: new Map(),
      office_income: new Map(),
      office_expense: new Map(),
      transport_income: new Map(),
      transport_expense: new Map(),
    };
    const byMonth = new Map();

    allEntries.forEach((e) => {
      const cat = e.categoryType;
      if (totals[cat] !== undefined) {
        totals[cat] += e.amount;
        counts[cat] += 1;
        const subMap = subBreakdowns[cat];
        const subKey = String(e.subCategory || e.title || L("অন্যান্য", "Other")).trim();
        const prevSub = subMap.get(subKey) || { amount: 0, count: 0 };
        subMap.set(subKey, {
          amount: prevSub.amount + e.amount,
          count: prevSub.count + 1,
        });
      }
      const mk = extractMonthKey(e.date, curYr);
      const curM = byMonth.get(mk) || {
        monthKey: mk,
        student_income: 0,
        student_expense: 0,
        office_income: 0,
        office_expense: 0,
        transport_income: 0,
        transport_expense: 0,
        income: 0,
        expense: 0,
      };
      curM[cat] = (curM[cat] || 0) + e.amount;
      if (e.kind === "income") curM.income += e.amount;
      else curM.expense += e.amount;
      byMonth.set(mk, curM);
    });

    const totalIncome = totals.student_income + totals.office_income + totals.transport_income;
    const totalExpense = totals.student_expense + totals.office_expense + totals.transport_expense;
    const netBalance = totalIncome - totalExpense;
    const studentNet = totals.student_income - totals.student_expense;
    const officeNet = totals.office_income - totals.office_expense;
    const transportNet = totals.transport_income - totals.transport_expense;
    const studentTotalDue = students.reduce(
      (sum, s) => sum + Math.max(0, (Number(s.payable) || 0) - (Number(s.paid) || 0)),
      0
    );

    const buildOptionRowsForCat = (catId) => {
      const catMeta = CATEGORY_BY_ID[catId];
      const subMap = subBreakdowns[catId];
      const consumedKeys = new Set();
      const rows = [];

      const calcHeadAllStudentsStat = (ct) => {
        const unitPrice = Math.max(0, Number(ct?.amount) || 0);
        const aliases = costAliasesForHead(ct);
        const ctId = String(ct?.id || "");
        let count = 0;
        activeStudents.forEach((st) => {
          const own = studentCostsByStu.get(String(st.id || ""));
          if ((!own || own.length === 0) && !st.costsCustomized) {
            count += 1;
            return;
          }
          const matched = (own || []).find(
            (c) =>
              (ctId && String(c.costTypeId || "") === ctId) ||
              aliases.includes(String(c.name || "").trim().toLowerCase())
          );
          if (matched) count += 1;
        });
        return { count, total: unitPrice * count };
      };

      if (catId === "student_income") {
        costTypes
          .filter((ct) => ct && !isTransportCostTypeRow(ct))
          .forEach((ct) => {
            const aliases = costAliasesForHead(ct);
            const displayLabel = tCostHead(ct.name, lang);
            const unitPrice = Math.max(0, Number(ct.amount) || 0);
            const stuStat = calcHeadAllStudentsStat(ct);
            let amt = 0;
            let cnt = 0;
            for (const [k, stat] of subMap.entries()) {
              if (aliases.includes(k.toLowerCase())) {
                amt += stat.amount;
                cnt += stat.count;
                consumedKeys.add(k);
              }
            }
            rows.push({
              key: `ct-${ct.id || ct.name}`,
              label: displayLabel,
              unitPrice,
              allStudentsTotal: stuStat.total,
              allStudentsCount: stuStat.count,
              matchValues: aliases,
              amount: amt,
              count: cnt,
              isPredefined: true,
              isAnnualCost: true,
            });
          });
      } else if (catMeta) {
        const transportCost = costTypes.find((ct) => isTransportCostTypeRow(ct));
        const transportUnitPrice = transportCost ? Math.max(0, Number(transportCost.amount) || 0) : 0;
        const transportStuStat = transportCost
          ? calcHeadAllStudentsStat(transportCost)
          : { count: activeStudentCount, total: 0 };
        const catOptions = resolvedOptionsByCat[catId] || [];
        catOptions.forEach((opt) => {
          const displayLabel = lang === "en" ? opt.en : opt.bn;
          const isTransportSub = isProtectedTransportSyncOption(catId, opt);
          const resolvedUnitPrice = isTransportSub
            ? transportUnitPrice
            : Math.max(0, Number(opt.defaultPrice) || 0);
          const matchVals = isTransportSub && transportCost
            ? Array.from(new Set([opt.bn.toLowerCase(), opt.en.toLowerCase(), ...costAliasesForHead(transportCost)]))
            : Array.from(new Set([opt.bn.toLowerCase(), opt.en.toLowerCase()]));
          let amt = 0;
          let cnt = 0;
          for (const [k, stat] of subMap.entries()) {
            const kl = k.toLowerCase();
            if (matchVals.includes(kl)) {
              amt += stat.amount;
              cnt += stat.count;
              consumedKeys.add(k);
            }
          }
          rows.push({
            key: opt.id || opt.bn,
            optionId: opt.id || opt.bn,
            bn: opt.bn,
            en: opt.en,
            label: displayLabel,
            unitPrice: resolvedUnitPrice,
            allStudentsTotal: isTransportSub ? transportStuStat.total : 0,
            allStudentsCount: isTransportSub ? transportStuStat.count : 0,
            matchValues: matchVals,
            amount: amt,
            count: cnt,
            isPredefined: !opt.isCustom,
            isCustom: Boolean(opt.isCustom),
            isProtectedSync: isTransportSub,
          });
        });
      }

      const hiddenSet = hiddenValuesByCat[catId] || new Set();
      const extras = [];
      for (const [k, stat] of subMap.entries()) {
        if (consumedKeys.has(k)) continue;
        if (hiddenSet.has(k.toLowerCase())) continue;
        extras.push({
          key: `extra-${k}`,
          label: k,
          bn: k,
          en: k,
          unitPrice: 0,
          matchValues: [k.toLowerCase()],
          amount: stat.amount,
          count: stat.count,
          isPredefined: false,
          isExtraRow: true,
        });
      }
      extras.sort((a, b) => b.amount - a.amount);
      return [...rows, ...extras];
    };

    const optionRows = {
      student_income: buildOptionRowsForCat("student_income"),
      student_expense: buildOptionRowsForCat("student_expense"),
      office_income: buildOptionRowsForCat("office_income"),
      office_expense: buildOptionRowsForCat("office_expense"),
      transport_income: buildOptionRowsForCat("transport_income"),
      transport_expense: buildOptionRowsForCat("transport_expense"),
    };

    const monthlySeries = Array.from(byMonth.values()).sort((a, b) =>
      a.monthKey.localeCompare(b.monthKey)
    );
    const maxMonthlyVal = Math.max(
      1,
      ...monthlySeries.map((m) => Math.max(m.income, m.expense))
    );

    return {
      totals,
      counts,
      totalIncome,
      totalExpense,
      netBalance,
      studentNet,
      officeNet,
      transportNet,
      studentTotalDue,
      optionRows,
      monthlySeries,
      maxMonthlyVal,
    };
  }, [allEntries, students, activeStudents, activeStudentCount, studentCostsByStu, costTypes, resolvedOptionsByCat, hiddenValuesByCat, curYr, lang, L]);

  const annualCostCatalog = useMemo(() => {
    const incomeEntries = allEntries.filter(
      (e) => e.categoryType === "student_income" || e.categoryType === "transport_income"
    );
    const rows = costTypes.map((ct, idx) => {
      const isTrans = isTransportCostTypeRow(ct);
      const aliases = costAliasesForHead(ct);
      const unitPrice = Math.max(0, Number(ct.amount) || 0);
      const ctId = String(ct.id || "");
      let stuCount = 0;
      activeStudents.forEach((st) => {
        const own = studentCostsByStu.get(String(st.id || ""));
        if ((!own || own.length === 0) && !st.costsCustomized) {
          stuCount += 1;
          return;
        }
        const matched = (own || []).find(
          (c) =>
            (ctId && String(c.costTypeId || "") === ctId) ||
            aliases.includes(String(c.name || "").trim().toLowerCase())
        );
        if (matched) stuCount += 1;
      });
      let collected = 0;
      let count = 0;
      incomeEntries.forEach((e) => {
        const sub = String(e.subCategory || e.title || "").trim().toLowerCase();
        if (aliases.includes(sub)) {
          collected += e.amount;
          count += 1;
        }
      });
      const targetOptLabel = isTrans
        ? L("শিক্ষার্থী পরিবহণ / বাস ভাড়া", "Student Transport / Bus Fare")
        : tCostHead(ct.name, lang);
      return {
        id: String(ct.id || `ct-${idx}`),
        rawName: ct.name,
        label: tCostHead(ct.name, lang),
        targetOptLabel,
        unitPrice,
        allStudentsCount: stuCount,
        allStudentsTotal: unitPrice * stuCount,
        isCustom: Boolean(ct.isCustom),
        isTransport: isTrans,
        targetCategory: isTrans ? "transport_income" : "student_income",
        matchValues: aliases,
        collected,
        count,
      };
    });
    const studentRows = rows.filter((r) => !r.isTransport);
    const transportRows = rows.filter((r) => r.isTransport);
    const perStudentTotal = studentRows.reduce((sum, r) => sum + r.unitPrice, 0);
    const perTransportTotal = transportRows.reduce((sum, r) => sum + r.unitPrice, 0);
    const allStudentsPackageTotal = studentRows.reduce((sum, r) => sum + r.allStudentsTotal, 0);
    const allTransportPackageTotal = transportRows.reduce((sum, r) => sum + r.allStudentsTotal, 0);
    return {
      rows,
      studentRows,
      transportRows,
      perStudentTotal,
      perTransportTotal,
      allStudentsPackageTotal,
      allTransportPackageTotal,
      activeStudentCount,
    };
  }, [costTypes, allEntries, activeStudents, activeStudentCount, studentCostsByStu, lang, L]);

  const monthOptions = useMemo(() => {
    const keys = new Set(allEntries.map((e) => extractMonthKey(e.date, curYr)));
    return Array.from(keys).sort().reverse();
  }, [allEntries, curYr]);

  const isStudentLedgerTab = activeTab === "student_income" || activeTab === "student_expense";

  const ledgerClassOptions = useMemo(() => {
    const seen = new Set();
    const out = [];
    const push = (name) => {
      const clean = String(name || "").trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      out.push(clean);
    };
    FIN_CLASS_ORDER.forEach((cn) => {
      if (classes.some((c) => c && String(c.name || "").trim() === cn)) push(cn);
    });
    classes.forEach((c) => push(c?.name));
    allEntries.forEach((e) => {
      if (e.categoryType === "student_income" || e.categoryType === "student_expense") {
        push(e.studentCls);
      }
    });
    students.forEach((st) => push(st?.cls));
    return out;
  }, [classes, allEntries, students]);

  const ledgerSectionOptions = useMemo(() => {
    const seen = new Set();
    const out = [];
    const push = (name) => {
      const clean = String(name || "").trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      out.push(clean);
    };
    if (ledgerClsFilter !== "সব") {
      const clsObj = classes.find((c) => c && String(c.name || "").trim() === ledgerClsFilter);
      extractClassSections(clsObj, ledgerClsFilter).forEach(push);
      allEntries.forEach((e) => {
        if (
          (e.categoryType === "student_income" || e.categoryType === "student_expense") &&
          e.studentCls === ledgerClsFilter
        ) {
          push(e.studentSection || "ক");
        }
      });
      students.forEach((st) => {
        if (st && String(st.cls || "").trim() === ledgerClsFilter) push(st.section || "ক");
      });
    } else {
      allEntries.forEach((e) => {
        if (e.categoryType === "student_income" || e.categoryType === "student_expense") {
          if (e.studentSection) push(e.studentSection);
        }
      });
      students.forEach((st) => {
        if (st?.section) push(st.section);
      });
      FIN_SECTION_DEFAULTS.forEach(push);
    }
    return out;
  }, [ledgerClsFilter, classes, allEntries, students]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const subLower = subHeadFilter.trim().toLowerCase();
    return allEntries.filter((e) => {
      if (activeTab !== "all" && e.categoryType !== activeTab) return false;
      if (isStudentLedgerTab) {
        if (ledgerClsFilter !== "সব" && String(e.studentCls || "").trim() !== ledgerClsFilter) return false;
        if (ledgerSecFilter !== "সব") {
          const entrySec = String(e.studentSection || "").trim();
          if (entrySec !== ledgerSecFilter) return false;
        }
      }
      if (subLower) {
        const entrySub = String(e.subCategory || e.title || "").trim().toLowerCase();
        const catOpts = summary.optionRows[e.categoryType] || [];
        const matchedOpt = catOpts.find(
          (opt) => opt.matchValues && opt.matchValues.includes(subLower)
        );
        if (matchedOpt) {
          if (!matchedOpt.matchValues.includes(entrySub)) return false;
        } else {
          const catMeta = CATEGORY_BY_ID[e.categoryType];
          const matchedSh = catMeta?.subHeads?.find(
            (sh) => sh.bn.toLowerCase() === subLower || sh.en.toLowerCase() === subLower
          );
          if (matchedSh) {
            if (entrySub !== matchedSh.bn.toLowerCase() && entrySub !== matchedSh.en.toLowerCase()) {
              return false;
            }
          } else if (entrySub !== subLower) {
            return false;
          }
        }
      }
      if (sourceFilter !== "all" && e.source !== sourceFilter) return false;
      if (monthFilter !== "all" && extractMonthKey(e.date, curYr) !== monthFilter) return false;
      if (dateFrom && e.date < dateFrom) return false;
      if (dateTo && e.date > dateTo) return false;
      if (q) {
        const hay = [
          e.title,
          e.subCategory,
          e.partyName,
          e.note,
          e.method,
          e.voucherNo,
          e.sourceBn,
          e.sourceEn,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allEntries, activeTab, isStudentLedgerTab, ledgerClsFilter, ledgerSecFilter, subHeadFilter, sourceFilter, monthFilter, dateFrom, dateTo, search, curYr, summary]);

  const filteredSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    filteredEntries.forEach((e) => {
      if (e.kind === "income") income += e.amount;
      else expense += e.amount;
    });
    return {
      income,
      expense,
      net: income - expense,
      count: filteredEntries.length,
    };
  }, [filteredEntries]);

  const hasActiveFilters = Boolean(
    search.trim() ||
    subHeadFilter ||
    monthFilter !== "all" ||
    sourceFilter !== "all" ||
    dateFrom ||
    dateTo ||
    (isStudentLedgerTab && (ledgerClsFilter !== "সব" || ledgerSecFilter !== "সব"))
  );

  const resetFilters = () => {
    setSearch("");
    setSubHeadFilter("");
    setMonthFilter("all");
    setSourceFilter("all");
    setDateFrom("");
    setDateTo("");
    setLedgerClsFilter("সব");
    setLedgerSecFilter("সব");
  };

  const persistCategoryOptions = (
    catId,
    nextCatList,
    {
      oldMatchValues = [],
      newDisplayLabel = "",
      addHiddenValues = [],
      clearHiddenValues = [],
    } = {}
  ) => {
    const oldSet = new Set(oldMatchValues.map((v) => String(v || "").trim().toLowerCase()).filter(Boolean));
    setData((prev) => {
      const existing = Array.isArray(prev?.financialAccounts) ? prev.financialAccounts : [];
      const prevCfg =
        existing.find(
          (x) => x && (String(x.id || "") === FIN_OPTION_CFG_ID || x.recordType === "option_config")
        ) || {};
      const nextOptsByCat = { ...(prevCfg.optionsByCategory || {}) };
      nextOptsByCat[catId] = nextCatList;

      const nextHiddenByCat = { ...(prevCfg.hiddenValuesByCategory || {}) };
      const curHidden = new Set(
        (Array.isArray(nextHiddenByCat[catId]) ? nextHiddenByCat[catId] : [])
          .map((v) => String(v || "").trim().toLowerCase())
          .filter(Boolean)
      );
      addHiddenValues.forEach((v) => {
        const s = String(v || "").trim().toLowerCase();
        if (s) curHidden.add(s);
      });
      clearHiddenValues.forEach((v) => {
        curHidden.delete(String(v || "").trim().toLowerCase());
      });
      nextHiddenByCat[catId] = Array.from(curHidden);

      const nextCfgRecord = {
        id: FIN_OPTION_CFG_ID,
        title: "__FIN_OPTION_CONFIG__",
        recordType: "option_config",
        optionsByCategory: nextOptsByCat,
        hiddenValuesByCategory: nextHiddenByCat,
        updatedAt: new Date().toISOString(),
      };

      const bodyRows = existing
        .filter((x) => x && String(x.id || "") !== FIN_OPTION_CFG_ID && x.recordType !== "option_config")
        .map((row) => {
          if (
            oldSet.size > 0 &&
            newDisplayLabel &&
            row.categoryType === catId &&
            oldSet.has(String(row.subCategory || "").trim().toLowerCase())
          ) {
            return { ...row, subCategory: newDisplayLabel };
          }
          return row;
        });

      return { ...prev, financialAccounts: [nextCfgRecord, ...bodyRows] };
    });
  };

  const openAddOptionModal = (catId) => {
    if (!isOptionEditableCategory(catId)) return;
    setOptionModal({
      mode: "add",
      catId,
      optionId: "",
      oldMatchValues: [],
      bn: "",
      en: "",
      defaultPrice: "",
    });
  };

  const openEditOptionModal = (catId, opt) => {
    if (!isOptionEditableCategory(catId) || isProtectedTransportSyncOption(catId, opt)) return;
    setOptionModal({
      mode: "edit",
      catId,
      optionId: opt.optionId || opt.key,
      oldMatchValues: opt.matchValues || [],
      bn: opt.bn || opt.label || "",
      en: opt.en || opt.label || "",
      defaultPrice: opt.unitPrice > 0 ? String(opt.unitPrice) : "",
    });
  };

  const handleSaveOption = (draft) => {
    const catId = draft.catId;
    if (!isOptionEditableCategory(catId)) return;
    const rawPrimary = lang === "en" ? draft.en || draft.bn : draft.bn || draft.en;
    if (!String(rawPrimary || "").trim()) {
      if (toast) toast(L("অনুগ্রহ করে অপশনের নাম লিখুন", "Please enter the option name"), true);
      return;
    }
    const cleanBn = String(draft.bn || draft.en || "").trim();
    const cleanEn = String(draft.en || draft.bn || "").trim();
    const defaultPrice = Math.max(0, parseFloat(draft.defaultPrice) || 0);

    const curList = resolvedOptionsByCat[catId] || [];
    const checkNames = [cleanBn.toLowerCase(), cleanEn.toLowerCase()];
    const dup = curList.find((o) => {
      if (draft.mode === "edit" && String(o.id) === String(draft.optionId)) return false;
      return (
        checkNames.includes(String(o.bn || "").trim().toLowerCase()) ||
        checkNames.includes(String(o.en || "").trim().toLowerCase())
      );
    });
    if (dup) {
      if (toast) toast(L("এই নামে একটি অপশন ইতিমধ্যেই রয়েছে", "An option with this name already exists"), true);
      return;
    }

    if (draft.mode === "edit") {
      const foundInList = curList.some((o) => String(o.id) === String(draft.optionId));
      const newOpt = {
        id: draft.optionId || `opt-${Date.now().toString(36)}`,
        bn: cleanBn,
        en: cleanEn,
        defaultPrice,
        isCustom: true,
        locked: false,
      };
      const nextList = foundInList
        ? curList.map((o) => (String(o.id) === String(draft.optionId) ? { ...o, bn: cleanBn, en: cleanEn, defaultPrice } : o))
        : [...curList, newOpt];
      const newDisplay = lang === "en" ? cleanEn : cleanBn;
      persistCategoryOptions(catId, nextList, {
        oldMatchValues: draft.oldMatchValues || [],
        newDisplayLabel: newDisplay,
        clearHiddenValues: [cleanBn, cleanEn],
      });
      if (
        subHeadFilter &&
        (draft.oldMatchValues || []).includes(subHeadFilter.trim().toLowerCase())
      ) {
        setSubHeadFilter(newDisplay);
      }
      if (toast) toast(L("অপশন আপডেট হয়েছে", "Option updated"));
    } else {
      const newOpt = {
        id: `opt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        bn: cleanBn,
        en: cleanEn,
        defaultPrice,
        isCustom: true,
        locked: false,
      };
      persistCategoryOptions(catId, [...curList, newOpt], {
        clearHiddenValues: [cleanBn, cleanEn],
      });
      if (toast) toast(L("নতুন অপশন যোগ হয়েছে", "Option added"));
    }
    setOptionModal(null);
  };

  const handleDeleteOption = (catId, opt) => {
    if (!isOptionEditableCategory(catId) || isProtectedTransportSyncOption(catId, opt)) return;
    const curList = resolvedOptionsByCat[catId] || [];
    const optId = String(opt.optionId || opt.key || "");
    const nextList = curList.filter(
      (o) =>
        String(o.id) !== optId &&
        !(opt.matchValues || []).includes(String(o.bn || "").trim().toLowerCase())
    );
    const hideVals = opt.matchValues || [opt.bn, opt.en, opt.label];
    persistCategoryOptions(catId, nextList, { addHiddenValues: hideVals });
    if (
      subHeadFilter &&
      (opt.matchValues || []).includes(subHeadFilter.trim().toLowerCase())
    ) {
      setSubHeadFilter("");
    }
    setConfirmOptDel("");
    if (toast) toast(L("অপশন মুছে ফেলা হয়েছে", "Option removed"));
  };

  const openAddModal = (presetCategory = "student_income", presetSubCategory = "", presetPrice = 0) => {
    const catMeta = CATEGORY_BY_ID[presetCategory] || FIN_CATEGORIES[0];
    const firstCostHead =
      catMeta.id === "student_income"
        ? costTypes.find((ct) => ct && !isTransportCostTypeRow(ct))
        : catMeta.id === "transport_income"
          ? costTypes.find((ct) => isTransportCostTypeRow(ct))
          : null;
    const catCustomOpts = resolvedOptionsByCat[catMeta.id] || [];
    const firstCustomOpt = catCustomOpts[0];
    const defaultSub =
      presetSubCategory ||
      (catMeta.id === "student_income" && firstCostHead
        ? tCostHead(firstCostHead.name, lang)
        : firstCustomOpt
          ? lang === "en"
            ? firstCustomOpt.en
            : firstCustomOpt.bn
          : catMeta.subHeads[0]
            ? lang === "en"
              ? catMeta.subHeads[0].en
              : catMeta.subHeads[0].bn
            : "");
    let matchedPresetPrice = 0;
    if (presetSubCategory) {
      const matchedOptRow = (summary.optionRows[catMeta.id] || []).find(
        (opt) =>
          opt.label === presetSubCategory ||
          (opt.matchValues && opt.matchValues.includes(presetSubCategory.trim().toLowerCase()))
      );
      if (matchedOptRow && Number(matchedOptRow.unitPrice) > 0) {
        matchedPresetPrice = Number(matchedOptRow.unitPrice);
      } else {
        const matchedCt = resolveCostTypeForSubHead(costTypes, catMeta.id, presetSubCategory);
        if (matchedCt && Number(matchedCt.amount) > 0) {
          matchedPresetPrice = Number(matchedCt.amount);
        }
      }
    }
    const resolvedPrice =
      Number(presetPrice) > 0
        ? Number(presetPrice)
        : matchedPresetPrice > 0
          ? matchedPresetPrice
          : !presetSubCategory && firstCostHead && Number(firstCostHead.amount) > 0
            ? Number(firstCostHead.amount)
            : !presetSubCategory && firstCustomOpt && Number(firstCustomOpt.defaultPrice) > 0
              ? Number(firstCustomOpt.defaultPrice)
              : 0;
    setFormModal({
      mode: "add",
      item: {
        id: "",
        categoryType: catMeta.id,
        title: presetSubCategory || "",
        subCategory: defaultSub,
        month: "",
        months: [],
        partyName: "",
        studentId: "",
        studentCls: "",
        studentSection: "",
        studentName: "",
        date: getTodayIsoForYear(curYr),
        amount: resolvedPrice > 0 ? String(resolvedPrice) : "",
        method: "নগদ",
        voucherNo: "",
        voucherUrl: "",
        voucherName: "",
        voucherMimeType: "",
        note: "",
        year: curYr,
      },
    });
  };

  const openEditModal = (entry) => {
    if (!entry || !entry.rawRecord) return;
    const raw = entry.rawRecord;
    let studentId = String(raw.studentId || "");
    let studentCls = String(raw.studentCls || "");
    let studentSection = String(raw.studentSection || "");
    let studentName = String(raw.studentName || "");
    if (isStudentFlowCategory(raw.categoryType)) {
      let matchedStu = studentId ? studentById.get(studentId) : null;
      if (!matchedStu && raw.partyName) {
        const rawParty = String(raw.partyName).trim();
        matchedStu = students.find((s) => {
          if (!s || !s.name) return false;
          const nm = String(s.name).trim();
          return rawParty === nm || rawParty.startsWith(`${nm} (`);
        }) || null;
      }
      if (matchedStu) {
        studentId = String(matchedStu.id || "");
        studentCls = studentCls || String(matchedStu.cls || "");
        studentSection = studentSection || String(matchedStu.section || "");
        studentName = studentName || String(matchedStu.name || "");
      }
    }
    const extractedIdxs = extractMonthIndicesFromPayment({
      month: raw.month || "",
      months: raw.months || [],
      head: raw.title || "",
      feeHead: raw.subCategory || "",
    });
    const resolvedMonth =
      normalizeSingleMonthBn(raw.month || "") ||
      (extractedIdxs.length > 0 ? BD_MONTH_NAMES[extractedIdxs[0]] : "");
    setFormModal({
      mode: "edit",
      item: {
        ...raw,
        month: resolvedMonth,
        months: Array.isArray(raw.months) && raw.months.length
          ? raw.months
          : (resolvedMonth ? [resolvedMonth] : []),
        studentId,
        studentCls,
        studentSection,
        studentName,
        amount: String(raw.amount ?? ""),
      },
    });
  };

  const handleSaveEntry = (draft) => {
    const title = String(draft.title || "").trim();
    const amount = Math.max(0, parseFloat(draft.amount) || 0);
    if (!title) {
      if (toast) toast(L("অনুগ্রহ করে খাত বা বিবরণ লিখুন", "Please enter an item title/head"), true);
      return;
    }
    if (amount <= 0) {
      if (toast) toast(L("সঠিক টাকার পরিমাণ লিখুন", "Please enter a valid positive amount"), true);
      return;
    }
    const categoryType = CATEGORY_BY_ID[draft.categoryType] ? draft.categoryType : "office_expense";
    const studentFlow = isStudentFlowCategory(categoryType);
    const matchedStu = studentFlow && draft.studentId ? studentById.get(String(draft.studentId)) : null;
    const studentCls = studentFlow
      ? String((matchedStu && matchedStu.cls) || draft.studentCls || "").trim()
      : "";
    const studentSection = studentFlow
      ? String((matchedStu && matchedStu.section) || draft.studentSection || "").trim()
      : "";
    const studentName = studentFlow
      ? String((matchedStu && matchedStu.name) || draft.studentName || "").trim()
      : "";

    let partyName = String(draft.partyName || "").trim();
    if (studentFlow) {
      if (matchedStu) {
        partyName = formatStudentPartyLabel(matchedStu, lang, L);
      } else if (studentCls) {
        const clsLabel = tClass(studentCls, lang);
        const secLabel = studentSection ? tSection(studentSection, lang) : "";
        partyName = secLabel ? `${clsLabel} - ${secLabel}` : clsLabel;
      } else if (studentSection) {
        partyName = `${L("শাখা", "Section")}: ${tSection(studentSection, lang)}`;
      }
    }

    const isStudentIncomeFlow = categoryType === "student_income" || categoryType === "transport_income";
    const cleanSubCategory = stripMonthSuffixFromHead(String(draft.subCategory || "").trim()) || L("অন্যান্য", "Other");
    const cleanMonth = isStudentIncomeFlow && draft.month
      ? (normalizeSingleMonthBn(draft.month) || String(draft.month).trim())
      : "";
    const matchedCostType = isStudentIncomeFlow
      ? resolveCostTypeForSubHead(costTypes, categoryType, cleanSubCategory)
      : null;
    const finId = formModal?.mode === "edit" && draft.id ? String(draft.id) : makeFinId();
    const entryDate = draft.date ? String(draft.date).slice(0, 10) : getTodayIsoForYear(curYr);
    const entryMethod = String(draft.method || "নগদ").trim();
    const entryVoucher = String(draft.voucherNo || "").trim();
    const allowVoucherUpload = VOUCHER_UPLOAD_CATEGORIES.has(categoryType);
    const entryVoucherUrl = allowVoucherUpload ? safeAssetUrl(draft.voucherUrl || "") : "";
    const entryVoucherName = entryVoucherUrl ? String(draft.voucherName || "voucher").trim().slice(0, 140) : "";
    const entryVoucherMimeType = entryVoucherUrl ? String(draft.voucherMimeType || "").trim().slice(0, 64) : "";
    const entryNote = String(draft.note || "").trim();

    setData((prev) => {
      const existingFin = Array.isArray(prev?.financialAccounts) ? prev.financialAccounts : [];
      const prevRecord = formModal?.mode === "edit"
        ? existingFin.find((x) => String(x?.id || "") === finId) || null
        : null;

      let nextStudentCosts = Array.isArray(prev?.studentCosts) ? prev.studentCosts : [];
      let nextStudents = Array.isArray(prev?.students) ? prev.students : [];
      let nextHistory = Array.isArray(prev?.paymentHistory) ? prev.paymentHistory : [];

      // 1. If editing an existing record linked to a student payment, reverse previous impact first
      if (prevRecord && (prevRecord.categoryType === "student_income" || prevRecord.categoryType === "transport_income") && prevRecord.studentId) {
        const oldSid = String(prevRecord.studentId);
        const oldPhRow = nextHistory.find(
          (h) => h && (String(h.finEntryId || "") === finId || (prevRecord.linkedPaymentId && String(h.id || "") === String(prevRecord.linkedPaymentId)))
        );
        const oldStuLedger = nextHistory.filter((h) => h && String(h.studentId || "") === oldSid);
        const oldOwnCosts = nextStudentCosts.filter((c) => c && String(c.studentId || "") === oldSid);
        const baseOldCosts = oldOwnCosts.length > 0
          ? oldOwnCosts
          : costTypes.map((t) => ({
              id: `${oldSid}-${t.id}`,
              studentId: oldSid,
              costTypeId: t.id,
              name: t.name,
              amount: Number(t.amount) || 0,
              paid: 0,
            }));
        const reverseTarget = oldPhRow || {
          id: prevRecord.linkedPaymentId || `rev-${finId}`,
          amount: Number(prevRecord.amount) || 0,
          costItemId: prevRecord.costItemId || "",
          costTypeId: prevRecord.costTypeId || "",
          feeHead: prevRecord.subCategory || prevRecord.title || "",
          head: prevRecord.title || prevRecord.subCategory || "",
          allocations: prevRecord.allocations || [],
        };
        const reversedCosts = reversePaymentFromStudentCosts(baseOldCosts, reverseTarget, oldStuLedger);
        const revTot = calcCostTotals(reversedCosts);
        nextStudentCosts = [
          ...nextStudentCosts.filter((c) => String(c?.studentId || "") !== oldSid),
          ...reversedCosts,
        ];
        nextStudents = nextStudents.map((s) =>
          String(s?.id || "") === oldSid
            ? { ...s, payable: revTot.total, paid: revTot.paid, costsCustomized: true }
            : s
        );
        nextHistory = nextHistory.filter(
          (h) => !(h && (String(h.finEntryId || "") === finId || (prevRecord.linkedPaymentId && String(h.id || "") === String(prevRecord.linkedPaymentId))))
        );
      }

      // 2. If saving a student_income / transport_income record for a selected student, apply to studentCosts + paymentHistory
      let linkedPaymentId = "";
      let matchedCostItemId = "";
      let matchedCostTypeId = matchedCostType?.id || (isTuitionHeadText(cleanSubCategory) ? "ct-tuition" : "");
      let allocations = [];

      if (isStudentIncomeFlow && matchedStu) {
        const sid = String(matchedStu.id);
        const stuLedgerPrev = nextHistory.filter((h) => h && String(h.studentId || "") === sid);
        const ownCosts = nextStudentCosts.filter((c) => c && String(c.studentId || "") === sid);
        const baseCosts = reconcileStudentCostsForLedger(
          ownCosts.length > 0
            ? ownCosts
            : costTypes.map((t) => ({
                id: `${sid}-${t.id}`,
                studentId: sid,
                costTypeId: t.id,
                name: t.name,
                amount: Number(t.amount) || 0,
                paid: 0,
              })),
          stuLedgerPrev
        );
        const baseFeeHead = matchedCostType?.name || cleanSubCategory;
        const allocRes = applyPaymentToStudentCosts(baseCosts, {
          costItemId: draft.costItemId || prevRecord?.costItemId || "",
          feeHead: baseFeeHead,
          costTypeId: matchedCostTypeId,
          amount,
          costTypes,
        });
        const curCosts = allocRes.nextCosts;
        const tot = calcCostTotals(curCosts);
        matchedCostItemId = allocRes.matchedCostItemId;
        matchedCostTypeId = allocRes.matchedCostTypeId || matchedCostTypeId;
        allocations = allocRes.allocations || [];
        linkedPaymentId = prevRecord?.linkedPaymentId || makePhId();

        nextStudentCosts = [
          ...nextStudentCosts.filter((c) => String(c?.studentId || "") !== sid),
          ...curCosts,
        ];
        nextStudents = nextStudents.map((s) =>
          String(s?.id || "") === sid
            ? { ...s, payable: tot.total, paid: tot.paid, costsCustomized: true }
            : s
        );

        const noteParts = [entryMethod];
        if (entryVoucher) noteParts.push(`Ref: ${entryVoucher}`);
        if (entryNote) noteParts.push(entryNote);

        const phRow = {
          id: linkedPaymentId,
          finEntryId: finId,
          studentId: sid,
          year: curYr,
          date: entryDate,
          time: nowTimeLabel(),
          head: formatLedgerHeadWithMonth(baseFeeHead, cleanMonth),
          feeHead: baseFeeHead,
          costItemId: matchedCostItemId,
          costTypeId: matchedCostTypeId,
          month: cleanMonth,
          months: cleanMonth ? [cleanMonth] : [],
          amount: Math.round(amount),
          paymentMethod: entryMethod,
          paymentAccount: "",
          paymentTxId: entryVoucher,
          rawNote: entryNote,
          note: noteParts.join(" · "),
          receiptUrl: entryVoucherUrl || "",
          allocations,
        };
        nextHistory = [phRow, ...nextHistory];
      }

      const cleanRecord = {
        id: finId,
        categoryType,
        title,
        subCategory: cleanSubCategory,
        month: cleanMonth,
        months: cleanMonth ? [cleanMonth] : [],
        costTypeId: matchedCostTypeId,
        costItemId: matchedCostItemId,
        linkedPaymentId,
        allocations,
        partyName,
        studentId: studentFlow && matchedStu ? String(matchedStu.id) : "",
        studentCls,
        studentSection,
        studentName,
        date: entryDate,
        amount,
        method: entryMethod,
        voucherNo: entryVoucher,
        voucherUrl: entryVoucherUrl,
        voucherName: entryVoucherName,
        voucherMimeType: entryVoucherMimeType,
        ...(entryVoucherUrl && prevRecord && prevRecord.voucherUrl === entryVoucherUrl && prevRecord.voucherStoragePath
          ? { voucherStoragePath: prevRecord.voucherStoragePath }
          : { voucherStoragePath: "" }),
        note: entryNote,
        year: curYr,
        updatedAt: new Date().toISOString(),
      };

      const nextFin =
        formModal?.mode === "edit"
          ? existingFin.map((x) => (String(x?.id) === cleanRecord.id ? { ...x, ...cleanRecord } : x))
          : [cleanRecord, ...existingFin];

      return {
        ...prev,
        financialAccounts: nextFin,
        studentCosts: nextStudentCosts,
        students: nextStudents,
        paymentHistory: nextHistory,
      };
    });
    setFormModal(null);
    if (toast) {
      toast(
        formModal?.mode === "edit"
          ? L("হিসাব এন্ট্রি আপডেট হয়েছে", "Financial entry updated")
          : L("নতুন আর্থিক এন্ট্রি সংরক্ষিত হয়েছে", "Financial entry saved")
      );
    }
  };

  const handleDeleteEntry = (entryId) => {
    setData((prev) => {
      const existing = Array.isArray(prev?.financialAccounts) ? prev.financialAccounts : [];
      const targetFin = existing.find((x) => String(x?.id) === String(entryId)) || null;
      let nextStudentCosts = Array.isArray(prev?.studentCosts) ? prev.studentCosts : [];
      let nextStudents = Array.isArray(prev?.students) ? prev.students : [];
      let nextHistory = Array.isArray(prev?.paymentHistory) ? prev.paymentHistory : [];

      if (
        targetFin &&
        (targetFin.categoryType === "student_income" || targetFin.categoryType === "transport_income") &&
        targetFin.studentId
      ) {
        const sid = String(targetFin.studentId);
        const oldPhRow = nextHistory.find(
          (h) =>
            h &&
            (String(h.finEntryId || "") === String(entryId) ||
              (targetFin.linkedPaymentId && String(h.id || "") === String(targetFin.linkedPaymentId)))
        );
        const stuLedger = nextHistory.filter((h) => h && String(h.studentId || "") === sid);
        const ownCosts = nextStudentCosts.filter((c) => c && String(c.studentId || "") === sid);
        const baseCosts = ownCosts.length > 0
          ? ownCosts
          : costTypes.map((t) => ({
              id: `${sid}-${t.id}`,
              studentId: sid,
              costTypeId: t.id,
              name: t.name,
              amount: Number(t.amount) || 0,
              paid: 0,
            }));
        const reverseTarget = oldPhRow || {
          id: targetFin.linkedPaymentId || `rev-${entryId}`,
          amount: Number(targetFin.amount) || 0,
          costItemId: targetFin.costItemId || "",
          costTypeId: targetFin.costTypeId || "",
          feeHead: targetFin.subCategory || targetFin.title || "",
          head: targetFin.title || targetFin.subCategory || "",
          allocations: targetFin.allocations || [],
        };
        const reversedCosts = reversePaymentFromStudentCosts(baseCosts, reverseTarget, stuLedger);
        const tot = calcCostTotals(reversedCosts);
        nextStudentCosts = [
          ...nextStudentCosts.filter((c) => String(c?.studentId || "") !== sid),
          ...reversedCosts,
        ];
        nextStudents = nextStudents.map((s) =>
          String(s?.id || "") === sid
            ? { ...s, payable: tot.total, paid: tot.paid, costsCustomized: true }
            : s
        );
        nextHistory = nextHistory.filter(
          (h) =>
            !(
              h &&
              (String(h.finEntryId || "") === String(entryId) ||
                (targetFin.linkedPaymentId && String(h.id || "") === String(targetFin.linkedPaymentId)))
            )
        );
      }

      return {
        ...prev,
        financialAccounts: existing.filter((x) => String(x?.id) !== String(entryId)),
        studentCosts: nextStudentCosts,
        students: nextStudents,
        paymentHistory: nextHistory,
      };
    });
    setConfirmDelId("");
    if (toast) toast(L("হিসাব এন্ট্রি মুছে ফেলা হয়েছে", "Financial entry deleted"));
  };

  const handleExportCsv = () => {
    const headers = [
      L("তারিখ", "Date"),
      L("বিভাগ", "Account Category"),
      L("ধরন", "Type"),
      L("খাত ও বিবরণ", "Head & Title"),
      L("উপ-খাত", "Sub-Category"),
      L("সংশ্লিষ্ট ব্যক্তি/পক্ষ", "Party"),
      L("উৎস", "Source"),
      L("মাধ্যম", "Method"),
      L("রসিদ/ভাউচার নং", "Voucher/TxID"),
      L("পরিমাণ (টাকা)", "Amount (BDT)"),
      L("নোট", "Note"),
    ];
    const rows = filteredEntries.map((e) => {
      const cat = CATEGORY_BY_ID[e.categoryType];
      return [
        e.date,
        lang === "en" ? cat.en : cat.bn,
        e.kind === "income" ? L("আয়", "Income") : L("ব্যয়", "Expense"),
        e.title,
        e.subCategory,
        e.partyName,
        lang === "en" ? e.sourceEn : e.sourceBn,
        e.method,
        e.voucherNo,
        e.amount,
        e.note,
      ]
        .map(formatCsvCell)
        .join(",");
    });
    const csv = "\uFEFF" + [headers.map(formatCsvCell).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `financial-accounts-${curYr}-${activeTab}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (toast) toast(L("আর্থিক হিসাবের CSV ডাউনলোড হচ্ছে", "Downloading Financial Accounts CSV"));
  };

  const handlePrintReport = () => {
    document.body.classList.add("printing-finance");
    setTimeout(() => {
      window.print();
      setTimeout(() => document.body.classList.remove("printing-finance"), 400);
    }, 60);
  };

  const handleDownloadLedgerPdf = async () => {
    if (finPdfBusy || filteredEntries.length === 0) return;
    setFinPdfBusy(true);
    let offscreenHost = null;
    try {
      if (document.fonts && document.fonts.ready) {
        await Promise.race([
          document.fonts.ready.catch(() => {}),
          new Promise((resolve) => setTimeout(resolve, 1000)),
        ]);
      }
      const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
        import("jspdf"),
        import("html2canvas"),
      ]);

      const safeAsset = (raw) => {
        if (typeof raw !== "string") return "";
        const t = raw.trim();
        if (!t) return "";
        if (t.startsWith("data:image/") || t.startsWith("/") || t.startsWith("blob:")) return t;
        try {
          const u = new URL(t);
          return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
        } catch {
          return "";
        }
      };

      const toInlineDataUrl = async (src) => {
        if (!src || String(src).startsWith("data:")) return src || "";
        try {
          const res = await fetch(src, { credentials: "same-origin" });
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
      };

      const stSettings = data?.settings || {};
      const [logoUrl, sigUrl] = await Promise.all([
        toInlineDataUrl(safeAsset(stSettings.headerLogo || stSettings.idLogo || "")),
        toInlineDataUrl(safeAsset(stSettings.principalSignature || "")),
      ]);

      const activeCat = CATEGORY_BY_ID[activeTab] || null;
      const sheetTitle = activeCat
        ? (lang === "en" ? activeCat.en : activeCat.bn)
        : L("সকল আয় ও ব্যয়ের খাতা", "All Income & Expense Ledger");
      const clsLabel = ledgerClsFilter === "সব" ? L("সকল শ্রেণি", "All Classes") : tClass(ledgerClsFilter, lang);
      const secLabel = ledgerSecFilter === "সব" ? L("সকল শাখা", "All Sections") : tSection(ledgerSecFilter, lang);
      const periodLabel = dateFrom || dateTo
        ? `${dateFrom ? fmtDate(dateFrom, lang) : "…"} → ${dateTo ? fmtDate(dateTo, lang) : "…"}`
        : monthFilter !== "all"
          ? monthLabel(monthFilter)
          : `${L("শিক্ষাবর্ষ", "Year")} ${fmtYear(curYr, lang)}`;
      const genDateStr = getTodayIsoForYear(curYr);

      const accentHex = activeCat
        ? (activeCat.kind === "income" ? "#047857" : "#b91c1c")
        : "#0b5ed7";
      const badgeBg = activeCat
        ? (activeCat.kind === "income" ? "#ecfdf5" : "#fef2f2")
        : "#eff6ff";
      const badgeBdr = activeCat
        ? (activeCat.kind === "income" ? "#a7f3d0" : "#fecaca")
        : "#bfdbfe";

      const pages = [];
      const firstCap = 18;
      const nextCap = 24;
      if (filteredEntries.length <= firstCap) {
        pages.push(filteredEntries);
      } else {
        pages.push(filteredEntries.slice(0, firstCap));
        for (let i = firstCap; i < filteredEntries.length; i += nextCap) {
          pages.push(filteredEntries.slice(i, i + nextCap));
        }
      }

      offscreenHost = document.createElement("div");
      offscreenHost.style.position = "fixed";
      offscreenHost.style.left = "-99999px";
      offscreenHost.style.top = "0";
      offscreenHost.style.width = "794px";
      offscreenHost.style.background = "#ffffff";
      offscreenHost.style.pointerEvents = "none";
      offscreenHost.style.zIndex = "-1";
      document.body.appendChild(offscreenHost);

      const makeEl = (tag, styles = {}, text = "") => {
        const node = document.createElement(tag);
        Object.assign(node.style, styles);
        if (text !== undefined && text !== null && text !== "") node.textContent = String(text);
        return node;
      };

      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
      let rowCounter = 0;

      for (let pIdx = 0; pIdx < pages.length; pIdx++) {
        const chunk = pages[pIdx];
        const isFirst = pIdx === 0;
        const isLast = pIdx === pages.length - 1;
        offscreenHost.replaceChildren();

        const pageEl = makeEl("div", {
          width: "794px",
          minHeight: "1120px",
          boxSizing: "border-box",
          padding: "24px 28px 22px",
          background: "#ffffff",
          color: "#0f172a",
          fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, -apple-system, sans-serif",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        });

        const topWrap = makeEl("div");
        if (isFirst) {
          const hdr = makeEl("div", {
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "14px",
            borderBottom: `2.5px solid ${accentHex}`,
            paddingBottom: "12px",
            marginBottom: "12px",
          });
          const brandLeft = makeEl("div", { display: "flex", alignItems: "center", gap: "12px" });
          if (logoUrl) {
            const img = document.createElement("img");
            img.src = logoUrl;
            img.alt = stSettings.name || "Logo";
            Object.assign(img.style, {
              width: "54px",
              height: "54px",
              objectFit: "contain",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
              padding: "3px",
            });
            brandLeft.appendChild(img);
          }
          const titleBox = makeEl("div");
          titleBox.appendChild(
            makeEl(
              "div",
              { fontSize: "20px", fontWeight: "800", color: "#0b3a82", lineHeight: "1.2" },
              stSettings.name || L("আদর্শ স্কুল", "Ideal School")
            )
          );
          if (stSettings.motto || stSettings.address) {
            titleBox.appendChild(
              makeEl(
                "div",
                { fontSize: "11.5px", color: "#475569", marginTop: "2px" },
                [stSettings.motto, stSettings.address].filter(Boolean).join(" · ")
              )
            );
          }
          brandLeft.appendChild(titleBox);
          hdr.appendChild(brandLeft);

          const badgeBox = makeEl("div", { textAlign: "right" });
          badgeBox.appendChild(
            makeEl(
              "div",
              {
                display: "inline-block",
                padding: "4px 10px",
                borderRadius: "8px",
                background: badgeBg,
                border: `1px solid ${badgeBdr}`,
                color: accentHex,
                fontSize: "12px",
                fontWeight: "800",
              },
              sheetTitle
            )
          );
          badgeBox.appendChild(
            makeEl(
              "div",
              { fontSize: "11.5px", color: "#334155", marginTop: "4px", fontWeight: "600" },
              periodLabel + (isStudentLedgerTab ? ` · ${clsLabel} (${secLabel})` : "")
            )
          );
          hdr.appendChild(badgeBox);
          topWrap.appendChild(hdr);

          const metaItems = activeTab === "all"
            ? [
                [L("মোট লেনদেন", "Entries"), fmtNum(filteredSummary.count, lang), "#f8fafc", "#0f172a", "#cbd5e1"],
                [L("মোট আয়", "Total Income"), fmtMoney(filteredSummary.income, lang), "#ecfdf5", "#047857", "#a7f3d0"],
                [L("মোট ব্যয়", "Total Expense"), fmtMoney(filteredSummary.expense, lang), "#fef2f2", "#b91c1c", "#fecaca"],
                [
                  L("নিট ব্যালেন্স", "Net Balance"),
                  `${filteredSummary.net < 0 ? "−" : "+"}${fmtMoney(Math.abs(filteredSummary.net), lang)}`,
                  filteredSummary.net >= 0 ? "#eff6ff" : "#fffbeb",
                  filteredSummary.net >= 0 ? "#1d4ed8" : "#b45309",
                  filteredSummary.net >= 0 ? "#bfdbfe" : "#fde68a",
                ],
              ]
            : isStudentLedgerTab
              ? [
                  [L("শ্রেণি ও শাখা", "Class & Sec"), `${clsLabel} · ${secLabel}`, "#f8fafc", "#0f172a", "#cbd5e1"],
                  [L("মোট লেনদেন", "Entries"), fmtNum(filteredSummary.count, lang), "#f1f5f9", "#0f172a", "#cbd5e1"],
                  [L("সময়কাল", "Period"), periodLabel, "#eff6ff", "#1d4ed8", "#bfdbfe"],
                  [
                    activeCat?.kind === "income" ? L("মোট আয়", "Total Income") : L("মোট ব্যয়", "Total Expense"),
                    fmtMoney(activeCat?.kind === "income" ? filteredSummary.income : filteredSummary.expense, lang),
                    activeCat?.kind === "income" ? "#ecfdf5" : "#fef2f2",
                    activeCat?.kind === "income" ? "#047857" : "#b91c1c",
                    activeCat?.kind === "income" ? "#a7f3d0" : "#fecaca",
                  ],
                ]
              : [
                  [L("বিভাগ", "Category"), sheetTitle, "#f8fafc", "#0f172a", "#cbd5e1"],
                  [L("মোট লেনদেন", "Entries"), fmtNum(filteredSummary.count, lang), "#f1f5f9", "#0f172a", "#cbd5e1"],
                  [L("সময়কাল", "Period"), periodLabel, "#eff6ff", "#1d4ed8", "#bfdbfe"],
                  [
                    activeCat?.kind === "income" ? L("মোট আয়", "Total Income") : L("মোট ব্যয়", "Total Expense"),
                    fmtMoney(activeCat?.kind === "income" ? filteredSummary.income : filteredSummary.expense, lang),
                    activeCat?.kind === "income" ? "#ecfdf5" : "#fef2f2",
                    activeCat?.kind === "income" ? "#047857" : "#b91c1c",
                    activeCat?.kind === "income" ? "#a7f3d0" : "#fecaca",
                  ],
                ];

          const metaRow = makeEl("div", {
            display: "grid",
            gridTemplateColumns: `repeat(${metaItems.length}, minmax(0, 1fr))`,
            gap: "8px",
            marginBottom: "12px",
          });
          metaItems.forEach(([lbl, val, bg, clr, bdr]) => {
            const card = makeEl("div", {
              background: bg,
              border: `1px solid ${bdr}`,
              borderRadius: "8px",
              padding: "6px 9px",
            });
            card.appendChild(makeEl("div", { fontSize: "10.5px", color: "#475569", fontWeight: "600" }, lbl));
            card.appendChild(makeEl("div", { fontSize: "12.5px", color: clr, fontWeight: "800", marginTop: "2px" }, val));
            metaRow.appendChild(card);
          });
          topWrap.appendChild(metaRow);
        } else {
          const contHdr = makeEl("div", {
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "1.5px solid #cbd5e1",
            paddingBottom: "8px",
            marginBottom: "10px",
            fontSize: "12px",
            color: "#334155",
            fontWeight: "700",
          });
          contHdr.appendChild(makeEl("span", {}, `${stSettings.name || ""} — ${sheetTitle}`));
          contHdr.appendChild(
            makeEl(
              "span",
              {},
              isStudentLedgerTab ? `${periodLabel} · ${clsLabel} (${secLabel})` : periodLabel
            )
          );
          topWrap.appendChild(contHdr);
        }

        const table = makeEl("table", {
          width: "100%",
          borderCollapse: "collapse",
          fontSize: "11px",
        });
        const thead = makeEl("thead");
        const trHead = makeEl("tr", { background: "#0b3a82", color: "#ffffff" });
        const cols = isStudentLedgerTab
          ? (lang === "en"
              ? ["SL", "Date", "Class & Sec", "Head & Details", "Source / Method", "Amount (৳)"]
              : ["ক্রমিক", "তারিখ", "শ্রেণি ও শাখা", "খাত ও বিবরণ", "উৎস ও মাধ্যম", "পরিমাণ (৳)"])
          : (lang === "en"
              ? ["SL", "Date", "Category / Sub-Head", "Head & Details", "Source / Method", "Amount (৳)"]
              : ["ক্রমিক", "তারিখ", "বিভাগ ও উপ-খাত", "খাত ও বিবরণ", "উৎস ও মাধ্যম", "পরিমাণ (৳)"]);
        const colWidths = ["34px", "74px", "126px", "238px", "146px", "114px"];
        cols.forEach((cTitle, ci) => {
          trHead.appendChild(
            makeEl(
              "th",
              {
                padding: "7px 6px",
                textAlign: ci === 0 ? "center" : ci === 5 ? "right" : "left",
                border: "1px solid #0b3a82",
                fontWeight: "700",
                width: colWidths[ci],
              },
              cTitle
            )
          );
        });
        thead.appendChild(trHead);
        table.appendChild(thead);

        const tbody = makeEl("tbody");
        chunk.forEach((entry, idxInPage) => {
          rowCounter += 1;
          const cat = CATEGORY_BY_ID[entry.categoryType] || FIN_CATEGORIES[0];
          const isInc = entry.kind === "income";
          const tr = makeEl("tr", {
            background: idxInPage % 2 === 1 ? "#f8fafc" : "#ffffff",
          });
          const cellBase = {
            padding: "5.5px 6px",
            border: "1px solid #cbd5e1",
            verticalAlign: "top",
            lineHeight: "1.32",
          };

          tr.appendChild(makeEl("td", { ...cellBase, textAlign: "center", fontWeight: "700" }, fmtNum(rowCounter, lang)));
          tr.appendChild(makeEl("td", { ...cellBase, whiteSpace: "nowrap" }, entry.displayDate ? fmtDate(entry.displayDate, lang) : fmtDate(entry.date, lang)));

          if (isStudentLedgerTab) {
            const clsTxt = entry.studentCls ? tClass(entry.studentCls, lang) : "—";
            const secTxt = entry.studentSection ? tSection(entry.studentSection, lang) : "";
            const csCell = makeEl("td", cellBase);
            csCell.appendChild(makeEl("div", { fontWeight: "700", color: "#0f172a" }, secTxt ? `${clsTxt} (${secTxt})` : clsTxt));
            if (entry.subCategory) {
              csCell.appendChild(makeEl("div", { fontSize: "9.5px", color: "#475569" }, entry.subCategory));
            }
            tr.appendChild(csCell);
          } else {
            const catCell = makeEl("td", cellBase);
            catCell.appendChild(makeEl("div", { fontWeight: "700", color: isInc ? "#047857" : "#b91c1c" }, lang === "en" ? cat.shortEn : cat.shortBn));
            if (entry.subCategory) {
              catCell.appendChild(makeEl("div", { fontSize: "9.5px", color: "#475569" }, entry.subCategory));
            }
            tr.appendChild(catCell);
          }

          const detailCell = makeEl("td", cellBase);
          detailCell.appendChild(makeEl("div", { fontWeight: "700", color: "#0f172a" }, entry.title || ""));
          const subLine = [entry.partyName, entry.note].filter(Boolean).join(" · ");
          if (subLine) {
            detailCell.appendChild(makeEl("div", { fontSize: "9.5px", color: "#64748b", marginTop: "1px" }, subLine));
          }
          tr.appendChild(detailCell);

          const srcCell = makeEl("td", cellBase);
          srcCell.appendChild(makeEl("div", { color: "#1e293b", fontWeight: "600" }, [lang === "en" ? entry.sourceEn : entry.sourceBn, entry.method ? tStatus(entry.method, lang) : ""].filter(Boolean).join(" · ")));
          if (entry.voucherNo) {
            srcCell.appendChild(makeEl("div", { fontSize: "9.5px", color: "#64748b", marginTop: "1px" }, `${L("ভাউচার:", "Ref:")} ${entry.voucherNo}`));
          }
          if (entry.voucherUrl) {
            srcCell.appendChild(makeEl("div", { fontSize: "9px", color: "#047857", fontWeight: "700", marginTop: "1px" }, L("📎 ভাউচার সংযুক্ত", "📎 Voucher Attached")));
          }
          tr.appendChild(srcCell);

          tr.appendChild(
            makeEl(
              "td",
              {
                ...cellBase,
                textAlign: "right",
                fontWeight: "800",
                whiteSpace: "nowrap",
                color: isInc ? "#047857" : "#b91c1c",
              },
              `${isInc ? "+" : "−"}${fmtMoney(entry.amount, lang)}`
            )
          );
          tbody.appendChild(tr);
        });

        if (isLast) {
          const totBase = {
            padding: "7px 6px",
            border: "1px solid #94a3b8",
            background: "#eff6ff",
            color: "#0b3a82",
            fontWeight: "800",
          };
          if (activeTab === "all") {
            const rInc = makeEl("tr");
            const lInc = makeEl("td", { ...totBase, textAlign: "right", color: "#047857" }, L("মোট আয়", "Total Income"));
            lInc.colSpan = 5;
            rInc.appendChild(lInc);
            rInc.appendChild(makeEl("td", { ...totBase, textAlign: "right", color: "#047857" }, `+${fmtMoney(filteredSummary.income, lang)}`));
            tbody.appendChild(rInc);

            const rExp = makeEl("tr");
            const lExp = makeEl("td", { ...totBase, textAlign: "right", color: "#b91c1c" }, L("মোট ব্যয়", "Total Expense"));
            lExp.colSpan = 5;
            rExp.appendChild(lExp);
            rExp.appendChild(makeEl("td", { ...totBase, textAlign: "right", color: "#b91c1c" }, `−${fmtMoney(filteredSummary.expense, lang)}`));
            tbody.appendChild(rExp);

            const rNet = makeEl("tr");
            const lNet = makeEl("td", { ...totBase, textAlign: "right" }, `${L("নিট ব্যালেন্স", "Net Balance")} (${fmtNum(filteredSummary.count, lang)} ${L("টি", "")})`);
            lNet.colSpan = 5;
            rNet.appendChild(lNet);
            rNet.appendChild(
              makeEl(
                "td",
                { ...totBase, textAlign: "right", color: filteredSummary.net >= 0 ? "#1d4ed8" : "#b45309" },
                `${filteredSummary.net < 0 ? "−" : "+"}${fmtMoney(Math.abs(filteredSummary.net), lang)}`
              )
            );
            tbody.appendChild(rNet);
          } else {
            const isIncCat = activeCat?.kind === "income";
            const totalRow = makeEl("tr");
            const lblCell = makeEl(
              "td",
              { ...totBase, textAlign: "right" },
              `${isIncCat ? L("সর্বমোট আয়", "Total Income") : L("সর্বমোট ব্যয়", "Total Expense")} (${fmtNum(filteredSummary.count, lang)} ${L("টি", "")})`
            );
            lblCell.colSpan = 5;
            totalRow.appendChild(lblCell);
            totalRow.appendChild(
              makeEl(
                "td",
                { ...totBase, textAlign: "right", color: isIncCat ? "#047857" : "#b91c1c" },
                `${isIncCat ? "+" : "−"}${fmtMoney(isIncCat ? filteredSummary.income : filteredSummary.expense, lang)}`
              )
            );
            tbody.appendChild(totalRow);
          }
        }

        table.appendChild(tbody);
        topWrap.appendChild(table);
        pageEl.appendChild(topWrap);

        const footer = makeEl("div", { marginTop: "16px" });
        if (isLast) {
          const sigRow = makeEl("div", {
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            paddingTop: "24px",
            marginBottom: "10px",
          });
          const accSig = makeEl("div", { textAlign: "center", width: "200px" });
          accSig.appendChild(
            makeEl(
              "div",
              { borderTop: "1px solid #475569", paddingTop: "4px", fontSize: "11.5px", fontWeight: "700", color: "#334155" },
              L("হিসাবরক্ষকের স্বাক্ষর", "Accountant Signature")
            )
          );
          sigRow.appendChild(accSig);

          const prinSig = makeEl("div", { textAlign: "center", width: "200px" });
          if (sigUrl) {
            const simg = document.createElement("img");
            simg.src = sigUrl;
            simg.alt = "Signature";
            Object.assign(simg.style, { maxHeight: "34px", objectFit: "contain", marginBottom: "2px" });
            prinSig.appendChild(simg);
          }
          prinSig.appendChild(
            makeEl(
              "div",
              { borderTop: "1px solid #475569", paddingTop: "4px", fontSize: "11.5px", fontWeight: "700", color: "#334155" },
              L("প্রধান শিক্ষকের স্বাক্ষর", "Principal Signature")
            )
          );
          sigRow.appendChild(prinSig);
          footer.appendChild(sigRow);
        }

        const pageMeta = makeEl("div", {
          display: "flex",
          justifyContent: "space-between",
          fontSize: "10.5px",
          color: "#64748b",
          borderTop: "1px solid #e2e8f0",
          paddingTop: "6px",
        });
        pageMeta.appendChild(makeEl("span", {}, `${L("প্রস্তুতকৃত:", "Generated:")} ${fmtDate(genDateStr, lang)}`));
        pageMeta.appendChild(makeEl("span", {}, `${L("পৃষ্ঠা", "Page")} ${fmtNum(pIdx + 1, lang)} / ${fmtNum(pages.length, lang)}`));
        footer.appendChild(pageMeta);
        pageEl.appendChild(footer);

        offscreenHost.appendChild(pageEl);
        await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 40)));

        const canvas = await html2canvas(pageEl, {
          scale: 2,
          useCORS: true,
          allowTaint: false,
          backgroundColor: "#ffffff",
          width: 794,
          height: pageEl.scrollHeight,
          windowWidth: 794,
          logging: false,
        });

        if (pIdx > 0) pdf.addPage("a4", "portrait");
        const marginX = 5;
        const marginY = 5;
        const maxW = 210 - marginX * 2;
        const maxH = 297 - marginY * 2;
        const scale = Math.min(maxW / canvas.width, maxH / canvas.height);
        const renderW = canvas.width * scale;
        const renderH = canvas.height * scale;
        const offsetX = (210 - renderW) / 2;
        pdf.addImage(canvas.toDataURL("image/jpeg", 0.96), "JPEG", offsetX, marginY, renderW, renderH, undefined, "FAST");
      }

      const safeSlug = (v) => String(v || "all").replace(/[^\w\u0980-\u09FF-]+/g, "-");
      const tabSlug = safeSlug(activeTab.replace(/_/g, "-"));
      const fileName = isStudentLedgerTab
        ? `ledger-${tabSlug}-${curYr}-${safeSlug(ledgerClsFilter)}-${safeSlug(ledgerSecFilter)}.pdf`
        : `ledger-${tabSlug}-${curYr}.pdf`;
      const pdfBlob = pdf.output("blob");
      const blobUrl = URL.createObjectURL(pdfBlob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
      if (toast) toast(L(`${sheetTitle} PDF ডাউনলোড হয়েছে`, `${sheetTitle} PDF downloaded`));
    } catch (err) {
      console.error("Financial Ledger PDF error:", err);
      if (toast) toast(L("PDF তৈরি করতে সমস্যা হয়েছে", "Failed to generate PDF"), true);
    } finally {
      if (offscreenHost && offscreenHost.parentNode) offscreenHost.parentNode.removeChild(offscreenHost);
      setFinPdfBusy(false);
    }
  };

  const monthLabel = (ym) => {
    const parts = String(ym || "").split("-");
    const idx = Math.max(0, Math.min(11, (parseInt(parts[1], 10) || 1) - 1));
    return `${tMonthName(idx, lang)} ${fmtYear(parts[0] || curYr, lang)}`;
  };

  const shortMonthLabel = (ym) => {
    const parts = String(ym || "").split("-");
    const idx = Math.max(0, Math.min(11, (parseInt(parts[1], 10) || 1) - 1));
    return tMonthName(idx, lang);
  };

  const pctShare = (part, whole) => {
    if (!whole || whole <= 0) return 0;
    return Math.round((part / whole) * 100);
  };

  const maxCatBar = Math.max(1, ...FIN_CATEGORIES.map((c) => summary.totals[c.id] || 0));

  return (
    <div className="fin-root finance-print-area">
      {/* Header & Top Action Bar */}
      <div className="fin-header no-print">
        <div>
          <h1 style={{ margin: "0 0 4px" }}>
            {L("আর্থিক হিসাব", "Financial Accounts")} ({fmtYear(curYr, lang)})
          </h1>
        </div>
        <div className="fin-top-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleExportCsv}>
            {L("CSV ডাউনলোড", "Export CSV")}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={handlePrintReport}>
            {L("প্রিন্ট রিপোর্ট", "Print Report")}
          </button>
          {canEdit && (
            <button
              type="button"
              className="btn btn-brand"
              onClick={() => openAddModal(activeTab === "all" ? "student_income" : activeTab)}
            >
              + {L("নতুন হিসাব এন্ট্রি", "Add Financial Entry")}
            </button>
          )}
        </div>
      </div>

      {/* Print-only header */}
      <div className="fin-print-only-head">
        <h2>{data?.settings?.name || L("আমার স্কুল", "My School")} — {L("আর্থিক হিসাব প্রতিবেদন", "Financial Accounts Report")} ({fmtYear(curYr, lang)})</h2>
        <p>
          {L("সর্বমোট আয়:", "Total Income:")} {fmtMoney(summary.totalIncome, lang)} ·{" "}
          {L("সর্বমোট ব্যয়:", "Total Expense:")} {fmtMoney(summary.totalExpense, lang)} ·{" "}
          {L("নিট ব্যালেন্স:", "Net Balance:")} {fmtMoney(summary.netBalance, lang)}
        </p>
      </div>

      {/* Overall Summary KPI Strip */}
      <div className="fin-kpis">
        <div className="fin-kpi fin-kpi-inc">
          <span className="fin-kpi-label">{L("সর্বমোট আয় (শিক্ষার্থী + অফিস + পরিবহণ)", "Total Income (Student + Office + Transport)")}</span>
          <b className="tabular-nums">{fmtMoney(summary.totalIncome, lang)}</b>
          <small className="fin-kpi-meta">
            {L("শিক্ষার্থী:", "Student:")} {fmtMoney(summary.totals.student_income, lang)} · {L("অফিস:", "Office:")} {fmtMoney(summary.totals.office_income, lang)} · {L("পরিবহণ:", "Transport:")} {fmtMoney(summary.totals.transport_income, lang)}
          </small>
        </div>
        <div className="fin-kpi fin-kpi-exp">
          <span className="fin-kpi-label">{L("সর্বমোট ব্যয় (শিক্ষার্থী + অফিস + পরিবহণ)", "Total Expense (Student + Office + Transport)")}</span>
          <b className="tabular-nums">{fmtMoney(summary.totalExpense, lang)}</b>
          <small className="fin-kpi-meta">
            {L("শিক্ষার্থী:", "Student:")} {fmtMoney(summary.totals.student_expense, lang)} · {L("অফিস:", "Office:")} {fmtMoney(summary.totals.office_expense, lang)} · {L("পরিবহণ:", "Transport:")} {fmtMoney(summary.totals.transport_expense, lang)}
          </small>
        </div>
        <div className={`fin-kpi ${summary.netBalance >= 0 ? "fin-kpi-net-pos" : "fin-kpi-net-neg"}`}>
          <span className="fin-kpi-label">
            {summary.netBalance >= 0
              ? L("নিট উদ্বৃত্ত (আয় - ব্যয়)", "Net Surplus (Income - Expense)")
              : L("নিট ঘাটতি (আয় - ব্যয়)", "Net Deficit (Income - Expense)")}
          </span>
          <b className="tabular-nums">
            {summary.netBalance < 0 ? "−" : ""}
            {fmtMoney(Math.abs(summary.netBalance), lang)}
          </b>
          <small className="fin-kpi-meta">
            {L("পরিবহণ নিট:", "Transport Net:")}{" "}
            {summary.transportNet < 0 ? "−" : "+"}
            {fmtMoney(Math.abs(summary.transportNet), lang)} ·{" "}
            {summary.netBalance >= 0 ? L("অবস্থা: উদ্বৃত্ত", "Status: Surplus") : L("অবস্থা: ঘাটতি", "Status: Deficit")}
          </small>
        </div>
        <div className="fin-kpi fin-kpi-due">
          <span className="fin-kpi-label">{L("শিক্ষার্থীদের মোট বকেয়া ও লেনদেন", "Receivable Dues & Entries")}</span>
          <b className="tabular-nums">{fmtMoney(summary.studentTotalDue, lang)}</b>
          <small className="fin-kpi-meta">
            {L("মোট লেনদেন:", "Total Entries:")} {fmtNum(allEntries.length, lang)} {L("টি", "")}
          </small>
        </div>
      </div>

      {/* Income (আয়) & Expense (ব্যয়) Two-Button Explorer */}
      <div className="fin-flow-section">
        <div className="fin-flow-bar no-print" role="tablist" aria-label={L("আয় ও ব্যয় খাত নির্বাচন", "Select Income or Expense")}>
          <button
            type="button"
            role="tab"
            aria-selected={flowMode === "income"}
            className={`fin-flow-btn fin-flow-inc${flowMode === "income" ? " on" : ""}`}
            onClick={() => {
              setFlowMode("income");
              if (activeTab !== "all" && CATEGORY_BY_ID[activeTab]?.kind !== "income") {
                setActiveTab("all");
                setSubHeadFilter("");
              }
            }}
          >
            <span className="fin-flow-btn-title">{L("আয়", "Income")}</span>
            <span className="fin-flow-btn-sep" aria-hidden="true">·</span>
            <span className="fin-flow-btn-amt tabular-nums">{fmtMoney(summary.totalIncome, lang)}</span>
            <span className="fin-flow-btn-meta">
              ({fmtNum(summary.counts.student_income + summary.counts.office_income + summary.counts.transport_income, lang)} {L("টি এন্ট্রি", "entries")})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={flowMode === "expense"}
            className={`fin-flow-btn fin-flow-exp${flowMode === "expense" ? " on" : ""}`}
            onClick={() => {
              setFlowMode("expense");
              if (activeTab !== "all" && CATEGORY_BY_ID[activeTab]?.kind !== "expense") {
                setActiveTab("all");
                setSubHeadFilter("");
              }
            }}
          >
            <span className="fin-flow-btn-title">{L("ব্যয়", "Expense")}</span>
            <span className="fin-flow-btn-sep" aria-hidden="true">·</span>
            <span className="fin-flow-btn-amt tabular-nums">{fmtMoney(summary.totalExpense, lang)}</span>
            <span className="fin-flow-btn-meta">
              ({fmtNum(summary.counts.student_expense + summary.counts.office_expense + summary.counts.transport_expense, lang)} {L("টি এন্ট্রি", "entries")})
            </span>
          </button>
        </div>

        {/* Category cards under selected Income (আয়) or Expense (ব্যয়) with EVERY option and amount */}
        <div className="fin-three-grid">
          {FIN_CATEGORIES.filter((cat) => cat.kind === flowMode).map((cat) => {
            const amount = summary.totals[cat.id] || 0;
            const count = summary.counts[cat.id] || 0;
            const optRows = summary.optionRows[cat.id] || [];
            const isIncome = cat.kind === "income";
            const sharePct = isIncome
              ? pctShare(amount, summary.totalIncome)
              : pctShare(amount, summary.totalExpense);
            const isSelected = activeTab === cat.id && !subHeadFilter;

            return (
              <section
                key={cat.id}
                className={`fin-cat-card${activeTab === cat.id ? " is-selected" : ""}`}
                style={{ "--cat-color": cat.accent }}
              >
                <div className="fin-cat-head">
                  <div>
                    <div className="fin-cat-kicker">
                      <span>{isIncome ? L("আয় খাত", "Income Ledger") : L("ব্যয় খাত", "Expense Ledger")}</span>
                      <span aria-hidden="true">·</span>
                      <span>{fmtNum(count, lang)} {L("টি এন্ট্রি", "entries")}</span>
                      <span aria-hidden="true">·</span>
                      <span>{fmtNum(sharePct, lang)}%</span>
                    </div>
                    <h3>{lang === "en" ? cat.en : cat.bn}</h3>
                  </div>
                  <div className={`fin-cat-amount tabular-nums ${isIncome ? "is-income" : "is-expense"}`}>
                    {fmtMoney(amount, lang)}
                  </div>
                </div>

                {/* Every option (sub-head) inside this category with its exact income/expense amount */}
                <div className="fin-opt-list">
                  <div className="fin-opt-list-head">
                    <span>
                      {cat.id === "student_income"
                        ? L("খাত ও নির্ধারিত মূল্য", "Fee List & Price")
                        : L("অপশনসমূহ", "Options")}{" "}
                      ({fmtNum(optRows.length, lang)})
                    </span>
                    <span>{isIncome ? L("আয়ের পরিমাণ", "Income") : L("ব্যয়ের পরিমাণ", "Expense")}</span>
                  </div>
                  {optRows.map((opt) => {
                    const isOptActive =
                      activeTab === cat.id &&
                      subHeadFilter &&
                      opt.matchValues.includes(subHeadFilter.toLowerCase());
                    const canManageThisOpt = isOptionEditableCategory(cat.id) && !opt.isProtectedSync;
                    const delToken = `${cat.id}::${opt.key}`;
                    const isConfirmingDel = confirmOptDel === delToken;
                    return (
                      <div
                        className={`fin-opt-row${isOptActive ? " is-active" : ""}`}
                        key={`${cat.id}-${opt.key}`}
                      >
                        <button
                          type="button"
                          className="fin-opt-pick"
                          onClick={() => {
                            if (canEdit && isIncome && isTuitionHeadText(opt.label)) {
                              setActiveTab(cat.id);
                              setSubHeadFilter(opt.label);
                              openAddModal(cat.id, opt.label, opt.unitPrice || 0);
                              return;
                            }
                            if (isOptActive) {
                              setSubHeadFilter("");
                            } else {
                              setActiveTab(cat.id);
                              setSubHeadFilter(opt.label);
                            }
                          }}
                          title={
                            canEdit && isIncome && isTuitionHeadText(opt.label)
                              ? L(`${opt.label}-এ মাসভিত্তিক জমা ফরম খুলুন`, `Open monthly fee form for ${opt.label}`)
                              : L("এই অপশনের লেনদেন দেখুন", "Filter ledger by this option")
                          }
                        >
                          <span className="fin-opt-name">{opt.label}</span>
                          {opt.unitPrice > 0 && (
                            <span className="fin-opt-price tabular-nums">
                              {fmtMoney(opt.unitPrice, lang)}
                            </span>
                          )}
                          {(opt.isAnnualCost || opt.isProtectedSync) && (
                            <span
                              className="fin-opt-all-total tabular-nums"
                              title={L(
                                `সকল শ্রেণির ${fmtNum(opt.allStudentsCount, lang)} জন শিক্ষার্থীর মোট (${fmtMoney(opt.unitPrice, lang)} × ${fmtNum(opt.allStudentsCount, lang)})`,
                                `Total across all ${fmtNum(opt.allStudentsCount, lang)} students (${fmtMoney(opt.unitPrice, lang)} × ${fmtNum(opt.allStudentsCount, lang)})`
                              )}
                            >
                              {L("মোট", "Total")} {fmtMoney(opt.allStudentsTotal, lang)} ({fmtNum(opt.allStudentsCount, lang)})
                            </span>
                          )}
                          {opt.count > 0 && (
                            <span className="fin-opt-cnt">· {fmtNum(opt.count, lang)} {L("টি", "")}</span>
                          )}
                        </button>
                        <div className="fin-opt-right">
                          <span
                            className={`fin-opt-val tabular-nums ${
                              opt.amount > 0 ? (isIncome ? "fin-pos" : "fin-neg") : "fin-opt-zero"
                            }`}
                          >
                            {fmtMoney(opt.amount, lang)}
                          </span>
                          {canManageThisOpt && (canEdit || canDelete) && (
                            isConfirmingDel ? (
                              <span className="fin-opt-confirm no-print">
                                <button
                                  type="button"
                                  className="fin-opt-ico ok"
                                  onClick={() => handleDeleteOption(cat.id, opt)}
                                  title={L("নিশ্চিত মুছুন", "Confirm Delete")}
                                  aria-label={L("নিশ্চিত মুছুন", "Confirm Delete")}
                                >
                                  ✓
                                </button>
                                <button
                                  type="button"
                                  className="fin-opt-ico"
                                  onClick={() => setConfirmOptDel("")}
                                  title={L("বাতিল", "Cancel")}
                                  aria-label={L("বাতিল", "Cancel")}
                                >
                                  ✕
                                </button>
                              </span>
                            ) : (
                              <span className="fin-opt-ops no-print">
                                {canEdit && (
                                  <button
                                    type="button"
                                    className="fin-opt-ico"
                                    onClick={() => openEditOptionModal(cat.id, opt)}
                                    title={L("অপশন এডিট করুন", "Edit option")}
                                    aria-label={L(`${opt.label} এডিট`, `Edit ${opt.label}`)}
                                  >
                                    ✎
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    type="button"
                                    className="fin-opt-ico del"
                                    onClick={() => setConfirmOptDel(delToken)}
                                    title={L("অপশন মুছুন", "Delete option")}
                                    aria-label={L(`${opt.label} মুছুন`, `Delete ${opt.label}`)}
                                  >
                                    ×
                                  </button>
                                )}
                              </span>
                            )
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              className="fin-opt-add no-print"
                              onClick={() => openAddModal(cat.id, opt.label, opt.unitPrice || 0)}
                              title={L(`${opt.label}-এ নতুন এন্ট্রি যোগ করুন`, `Add entry to ${opt.label}`)}
                              aria-label={L(`${opt.label}-এ যোগ করুন`, `Add ${opt.label}`)}
                            >
                              +
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="fin-cat-foot no-print">
                  <button
                    type="button"
                    className={`mini-btn${isSelected ? " active-chip" : ""}`}
                    onClick={() => {
                      if (activeTab === cat.id && !subHeadFilter) {
                        setActiveTab("all");
                      } else {
                        setActiveTab(cat.id);
                        setSubHeadFilter("");
                      }
                    }}
                  >
                    {isSelected ? L("সকল খাত দেখুন", "Show All") : L("তালিকা দেখুন", "View Entries")}
                  </button>
                  <div className="fin-cat-foot-actions">
                    {isOptionEditableCategory(cat.id) && canEdit && (
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={() => openAddOptionModal(cat.id)}
                      >
                        + {L("অপশন", "Option")}
                      </button>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        className="mini-btn fin-add-inline-btn"
                        onClick={() => openAddModal(cat.id)}
                      >
                        + {L("যোগ করুন", "Add")}
                      </button>
                    )}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {/* Analytics Comparison & Monthly Cashflow Panel */}
      <div className="fin-charts-grid">
        <div className="card fin-chart-card">
          <div className="fin-panel-head">
            <h3>{L("খাতভিত্তিক তুলনামূলক চিত্র", "Category-wise Comparison")}</h3>
            <span className="fin-muted-line">
              {L("শিক্ষার্থী নিট:", "Student Net:")}{" "}
              <strong className={summary.studentNet >= 0 ? "fin-pos" : "fin-neg"}>
                {summary.studentNet < 0 ? "−" : "+"}
                {fmtMoney(Math.abs(summary.studentNet), lang)}
              </strong>{" "}
              · {L("অফিস নিট:", "Office Net:")}{" "}
              <strong className={summary.officeNet >= 0 ? "fin-pos" : "fin-neg"}>
                {summary.officeNet < 0 ? "−" : "+"}
                {fmtMoney(Math.abs(summary.officeNet), lang)}
              </strong>{" "}
              · {L("পরিবহণ নিট:", "Transport Net:")}{" "}
              <strong className={summary.transportNet >= 0 ? "fin-pos" : "fin-neg"}>
                {summary.transportNet < 0 ? "−" : "+"}
                {fmtMoney(Math.abs(summary.transportNet), lang)}
              </strong>
            </span>
          </div>
          <div className="fin-bar-list">
            {FIN_CATEGORIES.map((cat) => {
              const val = summary.totals[cat.id] || 0;
              const widthPct = val > 0 ? Math.max(4, Math.round((val / maxCatBar) * 100)) : 0;
              return (
                <div className="fin-bar-row" key={cat.id}>
                  <div className="fin-bar-meta">
                    <span>{lang === "en" ? cat.en : cat.bn}</span>
                    <b className="tabular-nums">{fmtMoney(val, lang)}</b>
                  </div>
                  <div className="fin-bar-track">
                    <div
                      className="fin-bar-fill"
                      style={{ width: `${widthPct}%`, background: cat.accent }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card fin-chart-card">
          <div className="fin-panel-head">
            <h3>{L("মাসভিত্তিক আয় ও ব্যয় প্রবাহ", "Monthly Income vs Expense")}</h3>
            <span className="fin-muted-line">
              <span className="fin-leg-item"><i style={{ background: "#0d9488" }} /> {L("আয়", "Income")}</span>
              {" · "}
              <span className="fin-leg-item"><i style={{ background: "#dc2626" }} /> {L("ব্যয়", "Expense")}</span>
            </span>
          </div>
          {summary.monthlySeries.length === 0 ? (
            <div className="empty" style={{ padding: "24px 12px" }}>
              <b>{L("মাসিক তথ্য নেই", "No Monthly Data Yet")}</b>
              {L("আয় বা ব্যয়ের এন্ট্রি যোগ হলে এখানে মাসভিত্তিক তুলনা দেখা যাবে।", "Monthly cashflow bars will appear once entries exist.")}
            </div>
          ) : (
            <div className="fin-monthly-bars">
              {summary.monthlySeries.map((m) => {
                const incH = m.income > 0 ? Math.max(8, Math.round((m.income / summary.maxMonthlyVal) * 110)) : 2;
                const expH = m.expense > 0 ? Math.max(8, Math.round((m.expense / summary.maxMonthlyVal) * 110)) : 2;
                return (
                  <div className="fin-m-col" key={m.monthKey} title={`${monthLabel(m.monthKey)} | ${L("আয়:", "Income:")} ${fmtMoney(m.income, lang)} | ${L("ব্যয়:", "Expense:")} ${fmtMoney(m.expense, lang)}`}>
                    <div className="fin-m-sticks">
                      <div className="fin-m-stick inc" style={{ height: `${incH}px` }} />
                      <div className="fin-m-stick exp" style={{ height: `${expH}px` }} />
                    </div>
                    <div className="fin-m-lbl">{shortMonthLabel(m.monthKey)}</div>
                    <div className="fin-m-vals tabular-nums">
                      <span className="fin-pos">+{fmtMoney(m.income, lang)}</span>
                      <span className="fin-neg">−{fmtMoney(m.expense, lang)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Unified All-Income & Expense Ledger */}
      <div className="card fin-ledger-card">
        <div className="fin-ledger-head">
          <div>
            <h2 style={{ margin: "0 0 4px", fontSize: 18 }}>
              {L("সকল ধরনের আয় ও ব্যয়ের বিস্তারিত খাতা", "Complete Income & Expense Ledger")}
            </h2>
            <p className="fin-muted-line" style={{ margin: 0 }}>
              {L("বর্তমান তালিকা:", "Showing:")} <b>{fmtNum(filteredSummary.count, lang)}</b> {L("টি লেনদেন", "entries")} ·{" "}
              {L("আয়:", "Income:")} <b className="fin-pos tabular-nums">{fmtMoney(filteredSummary.income, lang)}</b> ·{" "}
              {L("ব্যয়:", "Expense:")} <b className="fin-neg tabular-nums">{fmtMoney(filteredSummary.expense, lang)}</b> ·{" "}
              {L("নিট:", "Net:")}{" "}
              <b className={`tabular-nums ${filteredSummary.net >= 0 ? "fin-pos" : "fin-neg"}`}>
                {filteredSummary.net < 0 ? "−" : "+"}
                {fmtMoney(Math.abs(filteredSummary.net), lang)}
              </b>
              {subHeadFilter ? (
                <>
                  {" · "}
                  <button
                    type="button"
                    className="fin-sub-clear no-print"
                    onClick={() => setSubHeadFilter("")}
                  >
                    {L("অপশন:", "Option:")} {subHeadFilter} ×
                  </button>
                </>
              ) : null}
            </p>
          </div>
          <div className="fin-quick-add-row no-print">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleDownloadLedgerPdf}
              disabled={filteredEntries.length === 0 || finPdfBusy}
              title={L("বর্তমান শিটের A4 PDF ডাউনলোড করুন", "Download current ledger sheet as A4 PDF")}
            >
              {finPdfBusy ? L("⏳ PDF তৈরি হচ্ছে…", "⏳ Generating PDF…") : L("📄 PDF ডাউনলোড (A4)", "📄 Download PDF (A4)")}
            </button>
            {canEdit && (
              <button
                type="button"
                className="btn btn-brand btn-sm"
                onClick={() =>
                  openAddModal(
                    activeTab === "all"
                      ? flowMode === "expense"
                        ? "student_expense"
                        : "student_income"
                      : activeTab,
                    subHeadFilter
                  )
                }
              >
                + {L("এন্ট্রি যোগ", "Add Entry")}
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Segmented Tabs */}
        <div className="stu-sheet-tabs no-print" ref={tabsWrapRef} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "all"}
            className={`stu-sheet-tab${activeTab === "all" ? " on" : ""}`}
            onClick={() => {
              setActiveTab("all");
              setSubHeadFilter("");
              setLedgerClsFilter("সব");
              setLedgerSecFilter("সব");
            }}
          >
            <span>{L("সকল আয় ও ব্যয়", "All Income & Expense")}</span>
            <span className="stu-tab-badge">{fmtNum(allEntries.length, lang)}</span>
          </button>
          {FIN_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={activeTab === cat.id}
              className={`stu-sheet-tab${activeTab === cat.id ? " on" : ""}`}
              onClick={() => {
                setActiveTab(cat.id);
                setFlowMode(cat.kind);
                setSubHeadFilter("");
                if (cat.id !== "student_income" && cat.id !== "student_expense") {
                  setLedgerClsFilter("সব");
                  setLedgerSecFilter("সব");
                }
              }}
            >
              <span>{lang === "en" ? cat.en : cat.bn}</span>
              <span className="stu-tab-badge">{fmtNum(summary.counts[cat.id] || 0, lang)}</span>
            </button>
          ))}
        </div>

        {/* Student Annual Costs List & Price Schedule inside Student Income Sheet */}
        {activeTab === "student_income" && (
          <div className="fin-annual-costs-box">
            <div className="fin-annual-costs-head">
              <div>
                <h3>
                  🧮 {L("শিক্ষার্থীর বার্ষিক খরচের তালিকা ও নির্ধারিত মূল্য", "Student Annual Costs — Fee List & Prices")}
                </h3>
                <p>
                  {L("শিক্ষার্থী আয় প্যাকেজ:", "Student Income Package:")}{" "}
                  <strong className="tabular-nums">{fmtMoney(annualCostCatalog.perStudentTotal, lang)}</strong> ·{" "}
                  {L(
                    `সকল শ্রেণি (${fmtNum(annualCostCatalog.activeStudentCount, lang)} জন):`,
                    `All Classes (${fmtNum(annualCostCatalog.activeStudentCount, lang)} students):`
                  )}{" "}
                  <strong className="tabular-nums fin-pos">
                    {fmtMoney(annualCostCatalog.allStudentsPackageTotal, lang)}
                  </strong>{" "}
                  · {fmtNum(annualCostCatalog.studentRows.length, lang)} {L("টি নির্ধারিত খাত", "configured fee heads")}
                </p>
              </div>
              {onNavigateModule && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm no-print"
                  onClick={() => onNavigateModule("student-costs")}
                >
                  🧮 {L("বার্ষিক খরচ শীট খুলুন", "Open Annual Costs Sheet")}
                </button>
              )}
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{L("খরচের খাত", "Cost Head")}</th>
                    <th className="num">{L("নির্ধারিত মূল্য (বার্ষিক)", "Unit Price (Annual)")}</th>
                    <th className="num">
                      {L(
                        `সকল শিক্ষার্থীর মোট (${fmtNum(annualCostCatalog.activeStudentCount, lang)} জন)`,
                        `All Students Total (${fmtNum(annualCostCatalog.activeStudentCount, lang)})`
                      )}
                    </th>
                    <th>{L("ধরন", "Type")}</th>
                    <th className="num">{L("আদায়কৃত আয়", "Collected Income")}</th>
                    {canEdit && <th className="no-print">{L("অ্যাকশন", "Action")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {annualCostCatalog.studentRows.map((row) => {
                    const isFiltered =
                      subHeadFilter &&
                      row.matchValues.includes(subHeadFilter.trim().toLowerCase());
                    return (
                      <tr key={row.id} className={isFiltered ? "fin-annual-row-active" : ""}>
                        <td>
                          <button
                            type="button"
                            className="fin-annual-pick"
                            onClick={() => {
                              if (isFiltered) {
                                setSubHeadFilter("");
                              } else {
                                setSubHeadFilter(row.targetOptLabel);
                              }
                            }}
                            title={L("এই খাতের লেনদেন ফিল্টার করুন", "Filter ledger by this fee head")}
                          >
                            <b>{row.label}</b>
                          </button>
                        </td>
                        <td className="num">
                          <b>{fmtMoney(row.unitPrice, lang)}</b>
                        </td>
                        <td className="num">
                          <b className="fin-pos tabular-nums">{fmtMoney(row.allStudentsTotal, lang)}</b>
                        </td>
                        <td>
                          {row.isCustom ? (
                            <span className="pill pill-info">{L("কাস্টম", "Custom")}</span>
                          ) : (
                            <span className="pill pill-ok">{L("নির্ধারিত", "Default")}</span>
                          )}
                        </td>
                        <td className="num">
                          <span className={row.collected > 0 ? "fin-pos" : "fin-opt-zero"}>
                            {fmtMoney(row.collected, lang)}
                          </span>
                          {row.count > 0 && (
                            <small style={{ color: "var(--muted)", marginLeft: 5 }}>
                              ({fmtNum(row.count, lang)} {L("টি", "")})
                            </small>
                          )}
                        </td>
                        {canEdit && (
                          <td className="no-print">
                            <button
                              type="button"
                              className="mini-btn"
                              onClick={() => openAddModal(row.targetCategory, row.targetOptLabel, row.unitPrice)}
                            >
                              + {L("জমা নিন", "Add Income")}
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  <tr className="fin-annual-total-row">
                    <td>
                      <b>{L("মোট (প্রতি শিক্ষার্থী ও সকল শিক্ষার্থী)", "Total (Per Student & All Students)")}</b>
                    </td>
                    <td className="num">
                      <b>{fmtMoney(annualCostCatalog.perStudentTotal, lang)}</b>
                    </td>
                    <td className="num">
                      <b className="fin-pos tabular-nums">
                        {fmtMoney(annualCostCatalog.allStudentsPackageTotal, lang)}
                      </b>
                    </td>
                    <td />
                    <td className="num">
                      <b className="fin-pos">
                        {fmtMoney(
                          annualCostCatalog.studentRows.reduce((sum, r) => sum + r.collected, 0),
                          lang
                        )}
                      </b>
                    </td>
                    {canEdit && <td className="no-print" />}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Transport Fee from Student Annual Costs -> Student Transport / Bus Fare */}
        {activeTab === "transport_income" && annualCostCatalog.transportRows.length > 0 && (
          <div className="fin-annual-costs-box">
            <div className="fin-annual-costs-head">
              <div>
                <h3>
                  🧮 {L("শিক্ষার্থীর বার্ষিক পরিবহণ ফি → শিক্ষার্থী পরিবহণ / বাস ভাড়া", "Student Annual Costs Transport Fee → Student Transport / Bus Fare")}
                </h3>
                <p>
                  {L("বার্ষিক নির্ধারিত পরিবহণ ফি:", "Annual Transport Fee Price:")}{" "}
                  <strong className="tabular-nums">{fmtMoney(annualCostCatalog.perTransportTotal, lang)}</strong> ·{" "}
                  {L(
                    `সকল শ্রেণি (${fmtNum(annualCostCatalog.activeStudentCount, lang)} জন):`,
                    `All Classes (${fmtNum(annualCostCatalog.activeStudentCount, lang)} students):`
                  )}{" "}
                  <strong className="tabular-nums fin-pos">
                    {fmtMoney(annualCostCatalog.allTransportPackageTotal, lang)}
                  </strong>{" "}
                  · {L("“শিক্ষার্থী পরিবহণ / বাস ভাড়া” অপশনে সংযুক্ত", "Linked to Student Transport / Bus Fare")}
                </p>
              </div>
              {onNavigateModule && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm no-print"
                  onClick={() => onNavigateModule("student-costs")}
                >
                  🧮 {L("বার্ষিক খরচ শীট খুলুন", "Open Annual Costs Sheet")}
                </button>
              )}
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{L("বার্ষিক খরচ খাত", "Annual Cost Head")}</th>
                    <th>{L("পরিবহণ আয় অপশন", "Transport Income Option")}</th>
                    <th className="num">{L("নির্ধারিত মূল্য (বার্ষিক)", "Unit Price (Annual)")}</th>
                    <th className="num">
                      {L(
                        `সকল শিক্ষার্থীর মোট (${fmtNum(annualCostCatalog.activeStudentCount, lang)} জন)`,
                        `All Students Total (${fmtNum(annualCostCatalog.activeStudentCount, lang)})`
                      )}
                    </th>
                    <th className="num">{L("আদায়কৃত আয়", "Collected Income")}</th>
                    {canEdit && <th className="no-print">{L("অ্যাকশন", "Action")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {annualCostCatalog.transportRows.map((row) => {
                    const isFiltered =
                      subHeadFilter &&
                      row.matchValues.includes(subHeadFilter.trim().toLowerCase());
                    return (
                      <tr key={row.id} className={isFiltered ? "fin-annual-row-active" : ""}>
                        <td>
                          <b>{row.label}</b>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="fin-annual-pick"
                            onClick={() => setSubHeadFilter(isFiltered ? "" : row.targetOptLabel)}
                            title={L("এই খাতের লেনদেন ফিল্টার করুন", "Filter ledger by Student Transport / Bus Fare")}
                          >
                            <b>{row.targetOptLabel}</b>
                          </button>
                        </td>
                        <td className="num">
                          <b>{fmtMoney(row.unitPrice, lang)}</b>
                        </td>
                        <td className="num">
                          <b className="fin-pos tabular-nums">{fmtMoney(row.allStudentsTotal, lang)}</b>
                        </td>
                        <td className="num">
                          <span className={row.collected > 0 ? "fin-pos" : "fin-opt-zero"}>
                            {fmtMoney(row.collected, lang)}
                          </span>
                          {row.count > 0 && (
                            <small style={{ color: "var(--muted)", marginLeft: 5 }}>
                              ({fmtNum(row.count, lang)} {L("টি", "")})
                            </small>
                          )}
                        </td>
                        {canEdit && (
                          <td className="no-print">
                            <button
                              type="button"
                              className="mini-btn"
                              onClick={() => openAddModal("transport_income", row.targetOptLabel, row.unitPrice)}
                            >
                              + {L("জমা নিন", "Add Income")}
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Manageable Options Bar inside Office Income, Transport Income & Expense Tabs */}
        {isOptionEditableCategory(activeTab) && (
          <div className="fin-tab-opts-box no-print">
            <div className="fin-tab-opts-head">
              <div>
                <strong>
                  {lang === "en" ? CATEGORY_BY_ID[activeTab]?.en : CATEGORY_BY_ID[activeTab]?.bn} ({fmtNum((summary.optionRows[activeTab] || []).length, lang)})
                </strong>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <EditHistoryBadge
                  collectionKey="financialAccounts"
                  recordId="__fin_option_config_v1__"
                  label={L("আর্থিক হিসাব সাব-ক্যাটাগরি অপশনসমূহ", "Financial Sub-Category Options")}
                  compact={false}
                />
                {canEdit && (
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => openAddOptionModal(activeTab)}
                  >
                    + {L("নতুন অপশন যোগ", "Add Option")}
                  </button>
                )}
              </div>
            </div>

            <div className="fin-tab-opts-chips">
              {(summary.optionRows[activeTab] || []).map((opt) => {
                const isOptActive =
                  subHeadFilter && opt.matchValues.includes(subHeadFilter.trim().toLowerCase());
                const canManageThisOpt = !opt.isProtectedSync && (canEdit || canDelete);
                const delToken = `tab-${activeTab}::${opt.key}`;
                const isConfirmingDel = confirmOptDel === delToken;

                return (
                  <div
                    key={`tab-opt-${activeTab}-${opt.key}`}
                    className={`fin-tab-opt-chip${isOptActive ? " on" : ""}`}
                  >
                    <button
                      type="button"
                      className="fin-tab-opt-lbl"
                      onClick={() => setSubHeadFilter(isOptActive ? "" : opt.label)}
                      title={L("এই অপশনের লেনদেন ফিল্টার করুন", "Filter ledger by this option")}
                    >
                      {opt.label}
                      {opt.unitPrice > 0 ? ` (${fmtMoney(opt.unitPrice, lang)})` : ""}
                      {opt.isProtectedSync
                        ? ` · ${L("মোট", "Total")} ${fmtMoney(opt.allStudentsTotal, lang)} (${fmtNum(opt.allStudentsCount, lang)})`
                        : ""}
                      {opt.amount > 0 ? ` · ${fmtMoney(opt.amount, lang)}` : ""}
                    </button>

                    {opt.isProtectedSync && (
                      <span
                        className="fin-opt-cnt"
                        title={L("🧮Student Annual Costs থেকে স্বয়ংক্রিয়ভাবে সংযুক্ত", "Auto-synced from Student Annual Costs")}
                      >
                        🔒
                      </span>
                    )}

                    {canManageThisOpt &&
                      (isConfirmingDel ? (
                        <span className="fin-opt-confirm">
                          <button
                            type="button"
                            className="fin-opt-ico ok"
                            onClick={() => handleDeleteOption(activeTab, opt)}
                            title={L("নিশ্চিত মুছুন", "Confirm Delete")}
                            aria-label={L("নিশ্চিত মুছুন", "Confirm Delete")}
                          >
                            ✓
                          </button>
                          <button
                            type="button"
                            className="fin-opt-ico"
                            onClick={() => setConfirmOptDel("")}
                            title={L("বাতিল", "Cancel")}
                            aria-label={L("বাতিল", "Cancel")}
                          >
                            ✕
                          </button>
                        </span>
                      ) : (
                        <span className="fin-opt-ops">
                          {canEdit && (
                            <button
                              type="button"
                              className="fin-opt-ico"
                              onClick={() => openEditOptionModal(activeTab, opt)}
                              title={L("অপশন এডিট করুন", "Edit option")}
                              aria-label={L(`${opt.label} এডিট`, `Edit ${opt.label}`)}
                            >
                              ✎
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              className="fin-opt-ico del"
                              onClick={() => setConfirmOptDel(delToken)}
                              title={L("অপশন মুছুন", "Delete option")}
                              aria-label={L(`${opt.label} মুছুন`, `Delete ${opt.label}`)}
                            >
                              ×
                            </button>
                          )}
                        </span>
                      ))}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Search & Filter Controls */}
        <div className="fin-filter-bar no-print">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={L("খাত, নাম, রসিদ নং বা নোট খুঁজুন…", "Search head, party, voucher, or note…")}
          />
          {isStudentLedgerTab && (
            <>
              <select
                value={ledgerClsFilter}
                onChange={(e) => {
                  setLedgerClsFilter(e.target.value);
                  setLedgerSecFilter("সব");
                }}
                aria-label={L("শ্রেণি নির্বাচন", "Select class")}
              >
                <option value="সব">{L("সকল শ্রেণি", "All Classes")}</option>
                {ledgerClassOptions.map((c) => (
                  <option key={c} value={c}>
                    {tClass(c, lang)}
                  </option>
                ))}
              </select>
              <select
                value={ledgerSecFilter}
                onChange={(e) => setLedgerSecFilter(e.target.value)}
                aria-label={L("শাখা নির্বাচন", "Select section")}
              >
                <option value="সব">{L("সকল শাখা", "All Sections")}</option>
                {ledgerSectionOptions.map((sec) => (
                  <option key={sec} value={sec}>
                    {tSection(sec, lang)}
                  </option>
                ))}
              </select>
            </>
          )}
          <select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)}>
            <option value="all">{L("সকল মাস", "All Months")}</option>
            {monthOptions.map((mk) => (
              <option key={mk} value={mk}>
                {monthLabel(mk)}
              </option>
            ))}
          </select>
          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
            <option value="all">{L("সকল উৎস", "All Sources")}</option>
            <option value="manual">{L("আর্থিক হিসাব এন্ট্রি", "Accounts Entry")}</option>
            <option value="fees">{L("শিক্ষার্থী ফি ও বকেয়া", "Fees & Dues")}</option>
            <option value="expenses">{L("অফিস খরচ মডিউল", "Office Expenses")}</option>
            <option value="payroll">{L("বেতন / পেরোল মডিউল", "Payroll Module")}</option>
          </select>
          <input
            type="date"
            aria-label={L("শুরুর তারিখ", "From date")}
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            title={L("শুরুর তারিখ", "From Date")}
          />
          <input
            type="date"
            aria-label={L("শেষ তারিখ", "To date")}
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            title={L("শেষ তারিখ", "To Date")}
          />
          {hasActiveFilters && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
              {L("রিসেট", "Reset")}
            </button>
          )}
        </div>

        {/* High-Density Ledger Table */}
        {filteredEntries.length === 0 ? (
          <div className="empty">
            <b>{L("কোনো লেনদেন পাওয়া যায়নি", "No Transactions Found")}</b>
            {canEdit && (
              <button
                type="button"
                className="btn btn-brand btn-sm"
                onClick={() => openAddModal(activeTab === "all" ? "student_income" : activeTab)}
              >
                + {L("প্রথম এন্ট্রি যোগ করুন", "Log First Entry")}
              </button>
            )}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{L("তারিখ", "Date")}</th>
                  <th>{L("আর্থিক বিভাগ", "Category")}</th>
                  <th>{L("খাত ও বিবরণ", "Head & Details")}</th>
                  <th>{L("উৎস ও মাধ্যম", "Source & Method")}</th>
                  <th style={{ textAlign: "right" }}>{L("পরিমাণ (৳)", "Amount (৳)")}</th>
                  <th className="no-print">{L("অ্যাকশন", "Action")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.map((entry) => {
                  const cat = CATEGORY_BY_ID[entry.categoryType] || FIN_CATEGORIES[0];
                  const isInc = entry.kind === "income";
                  return (
                    <tr key={entry.id}>
                      <td className="tabular-nums" style={{ whiteSpace: "nowrap" }}>
                        {entry.displayDate ? fmtDate(entry.displayDate, lang) : fmtDate(entry.date, lang)}
                      </td>
                      <td>
                        <div className="fin-cat-cell">
                          <span className="fin-cat-title" style={{ color: cat.accent }}>
                            {lang === "en" ? cat.en : cat.bn}
                          </span>
                          <span className="fin-cat-kind">
                            {isInc ? L("আয়", "Income") : L("ব্যয়", "Expense")}
                            {entry.subCategory ? ` · ${entry.subCategory}` : ""}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div>
                          <b>{entry.title}</b>
                        </div>
                        {(entry.partyName || entry.note) && (
                          <div className="fin-row-sub">
                            {entry.partyName ? <span>{entry.partyName}</span> : null}
                            {entry.partyName && entry.note ? <span aria-hidden="true"> · </span> : null}
                            {entry.note ? <span>{entry.note}</span> : null}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="fin-row-meta">
                          <span>{lang === "en" ? entry.sourceEn : entry.sourceBn}</span>
                          {entry.method ? (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{tStatus(entry.method, lang)}</span>
                            </>
                          ) : null}
                          {entry.voucherNo ? (
                            <div className="fin-row-sub tabular-nums">
                              {L("রসিদ/ভাউচার:", "Ref:")} {entry.voucherNo}
                            </div>
                          ) : null}
                          {safeAssetUrl(entry.voucherUrl) ? (
                            <button
                              type="button"
                              className="mini-btn"
                              style={{
                                marginTop: 4,
                                background: "#ecfdf5",
                                color: "#047857",
                                borderColor: "#6ee7b7",
                                fontSize: 11,
                                padding: "2px 8px",
                              }}
                              onClick={() =>
                                setVoucherPreview({
                                  title: `${entry.title || (lang === "en" ? cat.en : cat.bn)} — ${L("ভাউচার", "Voucher")}`,
                                  url: entry.voucherUrl,
                                  name: entry.voucherName || entry.voucherNo || "voucher",
                                  mimeType: entry.voucherMimeType || "",
                                })
                              }
                            >
                              📎 {L("ভাউচার দেখুন", "View Voucher")}
                            </button>
                          ) : null}
                        </div>
                      </td>
                      <td
                        className={`tabular-nums ${isInc ? "fin-pos" : "fin-neg"}`}
                        style={{ textAlign: "right", fontWeight: 700, whiteSpace: "nowrap" }}
                      >
                        {isInc ? "+" : "−"}
                        {fmtMoney(entry.amount, lang)}
                      </td>
                      <td className="no-print">
                        <div className="row-actions">
                          <EditHistoryBadge
                            collectionKeys={
                              entry.source === "fees"
                                ? ["paymentHistory", "studentFeePayments"]
                                : [
                                    entry.source === "expenses"
                                      ? "expenses"
                                      : entry.source === "payroll"
                                      ? "payroll"
                                      : "financialAccounts",
                                  ]
                            }
                            recordId={entry.rawId || entry.id}
                            label={entry.title || entry.subHead || entry.head}
                          />
                          {entry.editable ? (
                            <>
                              {canEdit && (
                                <button
                                  type="button"
                                  className="mini-btn"
                                  onClick={() => openEditModal(entry)}
                                >
                                  {L("এডিট", "Edit")}
                                </button>
                              )}
                              {canDelete &&
                                (confirmDelId === entry.id ? (
                                  <>
                                    <button
                                      type="button"
                                      className="mini-btn red"
                                      onClick={() => handleDeleteEntry(entry.rawId || entry.id)}
                                    >
                                      {L("নিশ্চিত মুছুন", "Confirm")}
                                    </button>
                                    <button
                                      type="button"
                                      className="mini-btn"
                                      onClick={() => setConfirmDelId("")}
                                    >
                                      {L("না", "No")}
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    className="mini-btn red"
                                    onClick={() => setConfirmDelId(entry.id)}
                                  >
                                    {L("মুছুন", "Delete")}
                                  </button>
                                ))}
                              {!canEdit && !canDelete && (
                                <span style={{ fontSize: 12, color: "var(--muted)" }}>—</span>
                              )}
                            </>
                          ) : entry.linkedModule && onNavigateModule ? (
                            <button
                              type="button"
                              className="mini-btn"
                              onClick={() => onNavigateModule(entry.linkedModule)}
                            >
                              {L("মূল শীটে দেখুন", "Open Sheet")}
                            </button>
                          ) : (
                            <span style={{ fontSize: 12, color: "var(--muted)" }}>—</span>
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

      {/* Add / Edit Entry Modal */}
      {formModal && (
        <FinancialEntryModal
          mode={formModal.mode}
          initial={formModal.item}
          classes={classes}
          students={students}
          studentCosts={studentCosts}
          paymentHistory={paymentHistory}
          costTypes={costTypes}
          resolvedOptionsByCat={resolvedOptionsByCat}
          allEntries={allEntries}
          employees={employees}
          routes={routes}
          close={() => setFormModal(null)}
          save={handleSaveEntry}
        />
      )}

      {/* Add / Edit Category Option Modal */}
      {optionModal && (
        <FinancialOptionModal
          draft={optionModal}
          close={() => setOptionModal(null)}
          save={handleSaveOption}
        />
      )}

      {/* Voucher Preview / Download Modal */}
      {voucherPreview && (
        <CertificateViewerModal
          cert={voucherPreview}
          onClose={() => setVoucherPreview(null)}
        />
      )}
    </div>
  );
}

function FinancialOptionModal({ draft, close, save }) {
  const { lang, L } = useLang();
  const [f, setF] = useState(draft);
  const catMeta = CATEGORY_BY_ID[f.catId] || FIN_CATEGORIES[1];

  return (
    <div
      className="modal-bg"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <form
        className="modal"
        onSubmit={(e) => {
          e.preventDefault();
          save(f);
        }}
      >
        <h2>
          {f.mode === "edit"
            ? L("অপশন সম্পাদনা করুন", "Edit Option")
            : L("নতুন অপশন যোগ করুন", "Add New Option")}
        </h2>
        <p className="sub">
          {lang === "en" ? catMeta.en : catMeta.bn}
        </p>

        <div className="form-grid">
          <div className="full">
            <label>
              {lang === "en" ? L("অপশনের নাম (ইংরেজি) *", "Option Name *") : L("অপশনের নাম (বাংলা) *", "Option Name (Bangla) *")}
            </label>
            <input
              required
              autoFocus
              value={lang === "en" ? f.en : f.bn}
              onChange={(e) => {
                const v = e.target.value;
                setF((prev) => (lang === "en" ? { ...prev, en: v } : { ...prev, bn: v }));
              }}
              placeholder={
                lang === "en"
                  ? "e.g. Canteen Lease / Generator Fuel"
                  : "যেমন: ক্যান্টিন ভাড়া / জেনারেটর তেল"
              }
            />
          </div>

          <div className="full">
            <label>
              {lang === "en"
                ? L("বাংলা নাম (ঐচ্ছিক)", "Bangla Label (Optional)")
                : L("ইংরেজি নাম (ঐচ্ছিক)", "English Label (Optional)")}
            </label>
            <input
              value={lang === "en" ? f.bn : f.en}
              onChange={(e) => {
                const v = e.target.value;
                setF((prev) => (lang === "en" ? { ...prev, bn: v } : { ...prev, en: v }));
              }}
              placeholder={
                lang === "en"
                  ? "যেমন: ক্যান্টিন ভাড়া (খালি রাখলে উপরের নাম ব্যবহার হবে)"
                  : "Optional English name (auto-uses main name if blank)"
              }
            />
          </div>

          <div className="full">
            <label>{L("নির্ধারিত টাকার পরিমাণ (ঐচ্ছিক, ৳)", "Default Amount (Optional, ৳)")}</label>
            <input
              type="number"
              min="0"
              step="any"
              value={f.defaultPrice}
              onChange={(e) => setF((prev) => ({ ...prev, defaultPrice: e.target.value }))}
              placeholder="0"
            />
          </div>
        </div>

        <div style={{ display: "flex", gap: 9, marginTop: 16, flexWrap: "wrap" }}>
          <button type="submit" className="btn btn-brand" style={{ flex: 1 }}>
            {f.mode === "edit" ? L("অপশন আপডেট করুন", "Save Option") : L("অপশন যোগ করুন", "Add Option")}
          </button>
          <button type="button" className="btn btn-ghost" onClick={close}>
            {L("বাতিল", "Cancel")}
          </button>
        </div>
      </form>
    </div>
  );
}

function FinancialEntryModal({
  mode,
  initial,
  classes,
  students,
  studentCosts,
  paymentHistory,
  costTypes,
  resolvedOptionsByCat,
  allEntries,
  employees,
  routes,
  close,
  save,
}) {
  const { lang, L } = useLang();
  const [f, setF] = useState(initial);
  const [voucherBusy, setVoucherBusy] = useState(false);
  const [voucherErr, setVoucherErr] = useState("");
  const voucherInputRef = useRef(null);

  const activeCat = CATEGORY_BY_ID[f.categoryType] || FIN_CATEGORIES[0];
  const isStudentFlow = isStudentFlowCategory(f.categoryType);
  const showVoucherUpload = VOUCHER_UPLOAD_CATEGORIES.has(f.categoryType);

  const handleVoucherUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setVoucherErr("");
    setVoucherBusy(true);
    try {
      const res = await readFinVoucherFile(file);
      setF((prev) => ({
        ...prev,
        voucherUrl: res.url,
        voucherName: res.name,
        voucherMimeType: res.mimeType,
      }));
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
    setF((prev) => ({
      ...prev,
      voucherUrl: "",
      voucherName: "",
      voucherMimeType: "",
      voucherStoragePath: "",
    }));
    setVoucherErr("");
    if (voucherInputRef.current) voucherInputRef.current.value = "";
  };

  const classOptions = useMemo(() => {
    const fromClasses = (classes || []).map((c) => String(c?.name || "").trim()).filter(Boolean);
    const fromStudents = (students || []).map((s) => String(s?.cls || "").trim()).filter(Boolean);
    return Array.from(new Set([...FIN_CLASS_ORDER, ...fromClasses, ...fromStudents]));
  }, [classes, students]);

  const sectionsForClass = (clsVal) => {
    if (!clsVal) {
      const fromClasses = (classes || []).flatMap((c) => extractClassSections(c, c?.name));
      const fromStudents = (students || []).map((s) => String(s?.section || "").trim()).filter(Boolean);
      return Array.from(new Set([...FIN_SECTION_DEFAULTS, ...FIN_GROUP_SECTIONS, ...fromClasses, ...fromStudents]));
    }
    const matchedCls = (classes || []).find((c) => String(c?.name || "").trim() === clsVal);
    const fromCls = extractClassSections(matchedCls, clsVal);
    const fromStu = (students || [])
      .filter((s) => String(s?.cls || "").trim() === clsVal)
      .map((s) => String(s?.section || "").trim())
      .filter(Boolean);
    return Array.from(new Set([...fromCls, ...fromStu]));
  };

  const sectionOptions = useMemo(
    () => sectionsForClass(f.studentCls),
    [f.studentCls, classes, students]
  );

  const filteredStudents = useMemo(() => {
    return (students || [])
      .filter((s) => {
        if (!s || !s.name) return false;
        if (f.studentCls && String(s.cls || "").trim() !== f.studentCls) return false;
        if (f.studentSection) {
          const secVal = String(s.section || "ক").trim();
          if (secVal !== f.studentSection) return false;
        }
        return true;
      })
      .slice()
      .sort((a, b) => {
        const ca = FIN_CLASS_ORDER.indexOf(String(a.cls || ""));
        const cb = FIN_CLASS_ORDER.indexOf(String(b.cls || ""));
        if (ca !== cb) return (ca === -1 ? 999 : ca) - (cb === -1 ? 999 : cb);
        const sa = String(a.section || "").localeCompare(String(b.section || ""));
        if (sa !== 0) return sa;
        const ra = Number(a.roll);
        const rb = Number(b.roll);
        if (!Number.isNaN(ra) && !Number.isNaN(rb) && ra !== rb) return ra - rb;
        return String(a.name || "").localeCompare(String(b.name || ""));
      });
  }, [students, f.studentCls, f.studentSection]);

  const selectedStudent = useMemo(() => {
    if (!isStudentFlow || !f.studentId) return null;
    return (students || []).find((s) => String(s?.id || "") === String(f.studentId)) || null;
  }, [isStudentFlow, f.studentId, students]);

  const selectedStudentHistory = useMemo(() => {
    if (!selectedStudent) return null;
    const sid = String(selectedStudent.id || "");
    const stName = String(selectedStudent.name || "").trim();
    const entries = (allEntries || []).filter((e) => {
      if (!e) return false;
      if (e.studentId && String(e.studentId) === sid) return true;
      if (e.rawId && String(e.rawId) === sid && String(e.id || "").startsWith("stu-open-")) return true;
      if (!e.studentId && isStudentFlowCategory(e.categoryType) && stName && e.partyName) {
        const pn = String(e.partyName).trim();
        return pn === stName || pn.startsWith(`${stName} (`);
      }
      return false;
    });

    let stuIncome = 0;
    let stuExpense = 0;
    let transIncome = 0;
    entries.forEach((e) => {
      const amt = Math.max(0, Number(e.amount) || 0);
      if (e.categoryType === "student_income") stuIncome += amt;
      else if (e.categoryType === "student_expense") stuExpense += amt;
      else if (e.categoryType === "transport_income") transIncome += amt;
    });

    const stuCostRows = (studentCosts || []).filter((c) => c && String(c.studentId || "") === sid);
    const costsTotal = stuCostRows.reduce((sum, c) => sum + Math.max(0, Number(c.amount) || 0), 0);
    const costsPaid = stuCostRows.reduce((sum, c) => sum + Math.max(0, Number(c.paid) || 0), 0);
    const feeTotal = costsTotal > 0 ? costsTotal : Math.max(0, Number(selectedStudent.totalFee) || 0);
    const feePaid = Math.max(0, Number(selectedStudent.paid) || costsPaid || 0);
    const feeDue = Math.max(0, feeTotal - feePaid);

    return {
      entries,
      stuIncome,
      stuExpense,
      transIncome,
      feeTotal,
      feePaid,
      feeDue,
    };
  }, [selectedStudent, allEntries, studentCosts]);

  const modalSubOptions = useMemo(() => {
    if (f.categoryType === "student_income") {
      const opts = [];
      (costTypes || [])
        .filter((ct) => ct && !isTransportCostTypeRow(ct))
        .forEach((ct) => {
          const label = tCostHead(ct.name, lang);
          opts.push({
            key: `ct-${ct.id || ct.name}`,
            label,
            unitPrice: Math.max(0, Number(ct.amount) || 0),
          });
        });
      if (f.subCategory && !opts.some((o) => o.label === f.subCategory)) {
        opts.unshift({ key: `cur-${f.subCategory}`, label: f.subCategory, unitPrice: 0 });
      }
      return opts;
    }
    const transCost =
      f.categoryType === "transport_income"
        ? (costTypes || []).find((ct) => isTransportCostTypeRow(ct))
        : null;
    const catList =
      resolvedOptionsByCat && Array.isArray(resolvedOptionsByCat[f.categoryType])
        ? resolvedOptionsByCat[f.categoryType]
        : activeCat.subHeads || [];
    const opts = catList.map((sh) => {
      const label = lang === "en" ? sh.en : sh.bn;
      const isTransFee = isProtectedTransportSyncOption(f.categoryType, sh);
      return {
        key: sh.id || sh.bn,
        label,
        unitPrice:
          isTransFee && transCost
            ? Math.max(0, Number(transCost.amount) || 0)
            : Math.max(0, Number(sh.defaultPrice) || 0),
      };
    });
    if (f.subCategory && !opts.some((o) => o.label === f.subCategory)) {
      opts.unshift({ key: `cur-${f.subCategory}`, label: f.subCategory, unitPrice: 0 });
    }
    return opts;
  }, [f.categoryType, f.subCategory, activeCat, costTypes, resolvedOptionsByCat, lang]);

  const selectedSubOpt = useMemo(
    () => modalSubOptions.find((o) => o.label === f.subCategory) || null,
    [modalSubOptions, f.subCategory]
  );

  const isTuitionSub =
    f.categoryType === "student_income" && isTuitionHeadText(f.subCategory || "");

  const tuitionBreakdown = useMemo(() => {
    const fallbackTuitionCt = (costTypes || []).find(
      (ct) => String(ct?.id || "") === "ct-tuition" || isTuitionHeadText(ct?.name || "")
    );
    const subUnitTotal =
      Number(selectedSubOpt?.unitPrice) > 0
        ? Number(selectedSubOpt.unitPrice)
        : Math.max(0, Number(fallbackTuitionCt?.amount) || 0);

    if (!selectedStudent) {
      const res = computeMonthlyTuitionBreakdown({
        tuitionTotal: subUnitTotal,
        tuitionPaid: 0,
        tuitionLedgerItems: [],
        formatMonthName: (idx) => tMonthName(idx, lang),
      });
      return { ...res, annualTotal: subUnitTotal };
    }

    const sid = String(selectedStudent.id || "");
    const editFinId = mode === "edit" && initial?.id ? String(initial.id) : "";
    const stuCostsRaw = (studentCosts || []).filter((c) => c && String(c.studentId || "") === sid);
    const stuPhRaw = (paymentHistory || []).filter(
      (p) => p && String(p.studentId || "") === sid && (!editFinId || String(p.finEntryId || "") !== editFinId)
    );
    const phFinIds = new Set(
      (paymentHistory || [])
        .filter((p) => p && p.finEntryId)
        .map((p) => String(p.finEntryId))
    );
    const legacyFinTuitionItems = (allEntries || []).filter((e) => {
      if (!e || e.source !== "manual") return false;
      if (editFinId && String(e.rawId || e.id) === editFinId) return false;
      if (phFinIds.has(String(e.rawId || e.id))) return false;
      if (String(e.studentId || "") !== sid) return false;
      return e.categoryType === "student_income" && isTuitionHeadText(e.subCategory || e.title || "");
    });

    const reconciledCosts = reconcileStudentCostsForLedger(stuCostsRaw, stuPhRaw);
    const tuitionCostRow = reconciledCosts.find((c) => isTuitionCostItem(c));
    const annualTotal =
      tuitionCostRow && Number(tuitionCostRow.amount) > 0
        ? Number(tuitionCostRow.amount)
        : subUnitTotal;

    let baseTuitionPaid = tuitionCostRow ? Math.max(0, Number(tuitionCostRow.paid) || 0) : 0;
    if (
      mode === "edit" &&
      editFinId &&
      String(initial?.studentId || "") === sid &&
      isTuitionHeadText(initial?.subCategory || initial?.title || "")
    ) {
      baseTuitionPaid = Math.max(0, baseTuitionPaid - (Number(initial?.amount) || 0));
    }

    const phTuitionItems = stuPhRaw.filter((p) => isTuitionPaymentItem(p, reconciledCosts));
    const legacySum = legacyFinTuitionItems.reduce((s, e) => s + Math.max(0, Number(e.amount) || 0), 0);
    const combinedLedgerItems = [
      ...phTuitionItems,
      ...legacyFinTuitionItems.map((e) => ({
        id: e.id,
        date: e.date,
        month: e.month || "",
        months: e.months || [],
        head: e.title || e.subCategory || "",
        feeHead: e.subCategory || "",
        amount: e.amount,
        costTypeId: e.costTypeId || "ct-tuition",
      })),
    ];

    const res = computeMonthlyTuitionBreakdown({
      tuitionTotal: annualTotal,
      tuitionPaid: baseTuitionPaid + legacySum,
      tuitionLedgerItems: combinedLedgerItems,
      formatMonthName: (idx) => tMonthName(idx, lang),
    });
    return { ...res, annualTotal };
  }, [
    selectedStudent,
    selectedSubOpt,
    costTypes,
    studentCosts,
    paymentHistory,
    allEntries,
    mode,
    initial,
    lang,
  ]);

  const handleMonthSelect = (rawMonth, { toggle = false } = {}) => {
    const cleanBn = rawMonth ? (normalizeSingleMonthBn(rawMonth) || rawMonth) : "";
    const curSelectedBn = normalizeSingleMonthBn(f.month || "");
    const nextMonthBn = toggle && cleanBn && curSelectedBn === cleanBn ? "" : cleanBn;
    const mIdx = nextMonthBn ? BD_MONTH_NAMES.indexOf(nextMonthBn) : -1;
    const monthShare = mIdx >= 0 ? tuitionBreakdown.months[mIdx]?.target || 0 : 0;

    setF((prev) => {
      const next = {
        ...prev,
        month: nextMonthBn,
        months: nextMonthBn ? [nextMonthBn] : [],
      };
      const prevAmtStr = String(prev.amount || "").trim();
      const autoAmountSet = new Set(
        [
          "",
          tuitionBreakdown.annualTotal > 0 ? String(tuitionBreakdown.annualTotal) : "",
          selectedSubOpt && selectedSubOpt.unitPrice > 0 ? String(selectedSubOpt.unitPrice) : "",
          ...tuitionBreakdown.months.map((m) => String(m.target)),
        ].filter((v) => v !== undefined)
      );
      if (mode === "add" && autoAmountSet.has(prevAmtStr)) {
        if (nextMonthBn && monthShare > 0) {
          next.amount = String(monthShare);
        } else if (!nextMonthBn && tuitionBreakdown.annualTotal > 0) {
          next.amount = String(tuitionBreakdown.annualTotal);
        }
      }
      const baseSubLabel = stripMonthSuffixFromHead(prev.subCategory || "");
      const curTitleBase = stripMonthSuffixFromHead(prev.title || "");
      if (!String(prev.title || "").trim() || curTitleBase === baseSubLabel) {
        const dispMonth = mIdx >= 0 ? tMonthName(mIdx, lang) : nextMonthBn;
        next.title = nextMonthBn
          ? formatLedgerHeadWithMonth(baseSubLabel, dispMonth)
          : baseSubLabel;
      }
      return next;
    });
  };

  const handleCategoryChange = (nextCatId) => {
    const nextMeta = CATEGORY_BY_ID[nextCatId] || FIN_CATEGORIES[0];
    const firstCostHead =
      nextCatId === "student_income"
        ? (costTypes || []).find((ct) => ct && !isTransportCostTypeRow(ct))
        : nextCatId === "transport_income"
          ? (costTypes || []).find((ct) => isTransportCostTypeRow(ct))
          : null;
    const catList =
      resolvedOptionsByCat && Array.isArray(resolvedOptionsByCat[nextCatId])
        ? resolvedOptionsByCat[nextCatId]
        : nextMeta.subHeads || [];
    const firstOpt = catList[0];
    const nextSub =
      nextCatId === "student_income" && firstCostHead
        ? tCostHead(firstCostHead.name, lang)
        : firstOpt
          ? lang === "en"
            ? firstOpt.en
            : firstOpt.bn
          : "";
    const nextDefaultPrice =
      nextCatId === "student_income" && firstCostHead
        ? Math.max(0, Number(firstCostHead.amount) || 0)
        : firstOpt && isProtectedTransportSyncOption(nextCatId, firstOpt) && firstCostHead
          ? Math.max(0, Number(firstCostHead.amount) || 0)
          : Math.max(0, Number(firstOpt?.defaultPrice) || 0);
    const prevOpt = modalSubOptions.find((o) => o.label === f.subCategory);
    const wasStudent = isStudentFlowCategory(f.categoryType);
    const willBeStudent = isStudentFlowCategory(nextCatId);
    const willBeTuition = nextCatId === "student_income" && isTuitionHeadText(nextSub || "");
    setF((prev) => {
      const next = {
        ...prev,
        categoryType: nextCatId,
        subCategory: nextSub,
        month: willBeTuition ? prev.month : "",
        months: willBeTuition ? prev.months : [],
        partyName: wasStudent !== willBeStudent ? "" : prev.partyName,
      };
      if (mode === "add") {
        const prevAmtStr = String(prev.amount || "").trim();
        const wasAutoAmt =
          !prevAmtStr ||
          (prevOpt && prevOpt.unitPrice > 0 && prevAmtStr === String(prevOpt.unitPrice)) ||
          tuitionBreakdown.months.some((m) => String(m.target) === prevAmtStr);
        if (wasAutoAmt) {
          next.amount = nextDefaultPrice > 0 ? String(nextDefaultPrice) : "";
        }
      }
      return next;
    });
  };

  const handleSubCategoryChange = (nextSubLabel) => {
    const prevOpt = modalSubOptions.find((o) => o.label === f.subCategory);
    const nextOpt = modalSubOptions.find((o) => o.label === nextSubLabel);
    const nextIsTuition = f.categoryType === "student_income" && isTuitionHeadText(nextSubLabel || "");
    setF((prev) => {
      const next = {
        ...prev,
        subCategory: nextSubLabel,
        month: nextIsTuition ? prev.month : "",
        months: nextIsTuition ? prev.months : [],
      };
      if (mode === "add") {
        const prevAmtStr = String(prev.amount || "").trim();
        const wasAutoAmt =
          !prevAmtStr ||
          (prevOpt && prevOpt.unitPrice > 0 && prevAmtStr === String(prevOpt.unitPrice)) ||
          tuitionBreakdown.months.some((m) => String(m.target) === prevAmtStr);
        if (nextOpt && nextOpt.unitPrice > 0 && wasAutoAmt) {
          next.amount = String(nextOpt.unitPrice);
        }
        const prevTitleBase = stripMonthSuffixFromHead(String(prev.title || "").trim());
        const wasAutoTitle = !prevTitleBase || (prevOpt && prevTitleBase === prevOpt.label);
        if (nextOpt && nextOpt.unitPrice > 0 && wasAutoTitle) {
          next.title = nextOpt.label;
        }
      }
      return next;
    });
  };

  const handleClassChange = (nextCls) => {
    const validSecs = sectionsForClass(nextCls);
    const keepSec = f.studentSection && validSecs.includes(f.studentSection) ? f.studentSection : "";
    const curStu = f.studentId
      ? (students || []).find((s) => String(s?.id || "") === String(f.studentId))
      : null;
    const stuMatches =
      curStu &&
      (!nextCls || String(curStu.cls || "").trim() === nextCls) &&
      (!keepSec || String(curStu.section || "ক").trim() === keepSec);
    setF((prev) => ({
      ...prev,
      studentCls: nextCls,
      studentSection: keepSec,
      studentId: stuMatches ? prev.studentId : "",
      studentName: stuMatches ? prev.studentName : "",
    }));
  };

  const handleSectionChange = (nextSec) => {
    const curStu = f.studentId
      ? (students || []).find((s) => String(s?.id || "") === String(f.studentId))
      : null;
    const stuMatches =
      curStu &&
      (!f.studentCls || String(curStu.cls || "").trim() === f.studentCls) &&
      (!nextSec || String(curStu.section || "ক").trim() === nextSec);
    setF((prev) => ({
      ...prev,
      studentSection: nextSec,
      studentId: stuMatches ? prev.studentId : "",
      studentName: stuMatches ? prev.studentName : "",
    }));
  };

  const handleStudentChange = (nextStuId) => {
    if (!nextStuId) {
      setF((prev) => ({
        ...prev,
        studentId: "",
        studentName: "",
      }));
      return;
    }
    const st = (students || []).find((s) => String(s?.id || "") === String(nextStuId));
    if (!st) return;
    setF((prev) => {
      const next = {
        ...prev,
        studentId: String(st.id || ""),
        studentName: String(st.name || ""),
        studentCls: String(st.cls || prev.studentCls || ""),
        studentSection: String(st.section || prev.studentSection || ""),
      };
      if (mode === "add" && isTuitionSub && prev.month) {
        const stuTuitionCost = (studentCosts || []).find(
          (c) => c && String(c.studentId || "") === String(st.id) && isTuitionCostItem(c)
        );
        const stuTotal = stuTuitionCost && Number(stuTuitionCost.amount) > 0
          ? Number(stuTuitionCost.amount)
          : tuitionBreakdown.annualTotal;
        const mIdx = BD_MONTH_NAMES.indexOf(normalizeSingleMonthBn(prev.month));
        if (mIdx >= 0 && stuTotal > 0) {
          const mFee = Math.round(stuTotal / 12);
          const mShare = mIdx === 11 ? Math.max(0, stuTotal - mFee * 11) : mFee;
          const prevAmtStr = String(prev.amount || "").trim();
          const wasAuto =
            !prevAmtStr ||
            tuitionBreakdown.months.some((m) => String(m.target) === prevAmtStr) ||
            prevAmtStr === String(tuitionBreakdown.annualTotal);
          if (wasAuto && mShare > 0) {
            next.amount = String(mShare);
          }
        }
      }
      return next;
    });
  };

  return (
    <div
      className="modal-bg"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <form
        className="modal wide"
        onSubmit={(e) => {
          e.preventDefault();
          save(f);
        }}
      >
        <h2>
          {mode === "edit"
            ? L("আর্থিক হিসাব সম্পাদনা", "Edit Financial Entry")
            : L("নতুন আর্থিক হিসাব যোগ করুন", "Add Financial Entry")}
        </h2>
        <p className="sub">
          {L(
            "শিক্ষার্থী, অফিস বা পরিবহণ বাবদ আয় ও ব্যয়ের যেকোনো খাতে এন্ট্রি সংরক্ষণ করুন।",
            "Record income or expense under Student, Office, or Transport categories."
          )}
        </p>

        {/* 6 Category Picker */}
        <div className="fin-modal-cat-grid">
          {FIN_CATEGORIES.map((cat) => {
            const on = f.categoryType === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                className={`fin-modal-cat-btn${on ? " on" : ""}`}
                style={{ "--cat-color": cat.accent }}
                onClick={() => handleCategoryChange(cat.id)}
              >
                <b>{lang === "en" ? cat.en : cat.bn}</b>
                <small>{cat.kind === "income" ? L("আয় (+)", "Income (+)") : L("ব্যয় (−)", "Expense (−)")}</small>
              </button>
            );
          })}
        </div>

        <div className="form-grid" style={{ marginTop: 14 }}>
          <div>
            <label>{L("খাতের শিরোনাম / বিবরণ *", "Title / Head *")}</label>
            <input
              required
              value={f.title}
              onChange={(e) => setF({ ...f, title: e.target.value })}
              placeholder={
                f.categoryType === "student_income"
                  ? L("যেমন: ভর্তি ফি / টিউশন ফি / পরীক্ষা ফি", "e.g. Admission Fee / Tuition Fee / Exam Fee")
                  : f.categoryType === "student_expense"
                    ? L("যেমন: মেধা বৃত্তি / প্রশ্নপত্র ছাপা", "e.g. Merit Scholarship / Exam Paper Print")
                    : f.categoryType === "office_income"
                      ? L("যেমন: সরকারি অনুদান / ক্যান্টিন ভাড়া", "e.g. Govt. Grant / Canteen Rent")
                      : f.categoryType === "office_expense"
                        ? L("যেমন: অফিস আসবাব ক্রয় / ইন্টারনেট বিল", "e.g. Office Furniture / Internet Bill")
                        : f.categoryType === "transport_income"
                          ? L("যেমন: বাস ভাড়া আদায় / রুট ১ মাসিক ফি", "e.g. Bus Fare Collection / Route 1 Fee")
                          : L("যেমন: বাসের ডিজেল ক্রয় / গাড়ি মেরামত", "e.g. Bus Diesel Fuel / Vehicle Repair")
              }
            />
          </div>

          <div>
            <label>{L("উপ-খাত (Category)", "Sub-Category")}</label>
            <select
              value={f.subCategory}
              onChange={(e) => handleSubCategoryChange(e.target.value)}
            >
              {modalSubOptions.map((opt) => (
                <option key={opt.key} value={opt.label}>
                  {opt.label}
                  {opt.unitPrice > 0 ? ` — ${fmtMoney(opt.unitPrice, lang)}` : ""}
                </option>
              ))}
            </select>
          </div>

          {isTuitionSub && (
            <div className="full fin-tuition-month-box">
              <div className="fin-tuition-month-head">
                <div>
                  <strong>
                    {L(
                      "উপ-খাত অনুযায়ী নির্বাচিত মাস ও ১২ মাসের সমান বিভাজন",
                      "Selected Month & Equal 12-Month Breakdown (Sub-Category)"
                    )}
                  </strong>
                  <span>
                    {L("মোট", "Total")}{" "}
                    <b className="tabular-nums">{fmtMoney(tuitionBreakdown.annualTotal, lang)}</b> ÷{" "}
                    {fmtNum(12, lang)} {L("মাস", "mos")} ={" "}
                    <b className="fin-pos tabular-nums">
                      {fmtMoney(tuitionBreakdown.monthlyFee, lang)}
                    </b>{" "}
                    / {L("মাস", "mo")}
                    {selectedStudent ? (
                      <>
                        {" · "}
                        <span className="fin-pos">
                          {L("পরিশোধিত:", "Paid:")} {fmtNum(tuitionBreakdown.paidFullMonths, lang)}{" "}
                          {L("মাস", "mos")}
                        </span>
                        {" · "}
                        <span className="fin-neg">
                          {L("বকেয়া:", "Due:")} {fmtNum(tuitionBreakdown.dueMonthsCount, lang)}{" "}
                          {L("মাস", "mos")}
                        </span>
                      </>
                    ) : null}
                  </span>
                </div>
                <div className="fin-tuition-month-select-wrap">
                  <label htmlFor="fin-tuition-month-select">
                    {L("নির্বাচিত মাস (Selected Month)", "Selected Month")}
                  </label>
                  <select
                    id="fin-tuition-month-select"
                    value={normalizeSingleMonthBn(f.month || "")}
                    onChange={(e) => handleMonthSelect(e.target.value, { toggle: false })}
                  >
                    <option value="">{L("মাস নির্বাচন করুন…", "Select Month…")}</option>
                    {tuitionBreakdown.months.map((m) => (
                      <option key={m.index} value={m.rawName}>
                        {m.name} — {fmtMoney(m.target, lang)}
                        {selectedStudent && m.status === "paid"
                          ? ` (${L("পরিশোধিত ✓", "Paid ✓")})`
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="fin-tuition-months-grid">
                {tuitionBreakdown.months.map((m) => {
                  const isPaid = Boolean(selectedStudent && m.status === "paid");
                  const isPartial = Boolean(selectedStudent && m.status === "partial");
                  const isChosen = normalizeSingleMonthBn(f.month || "") === m.rawName;
                  return (
                    <button
                      key={m.index}
                      type="button"
                      onClick={() => handleMonthSelect(m.rawName, { toggle: true })}
                      className={`fin-month-card${isPaid ? " is-paid" : isPartial ? " is-partial" : ""}${isChosen ? " is-selected" : ""}`}
                      title={
                        isPaid
                          ? `${m.name}: ${L("পরিশোধিত", "Paid")} (${fmtMoney(m.paid, lang)})`
                          : `${m.name}: ${fmtMoney(m.target, lang)} — ${L("নির্বাচন করতে ক্লিক করুন", "Click to select month")}`
                      }
                    >
                      <span className="fin-month-name">{m.name}</span>
                      <b className="fin-month-amt tabular-nums">{fmtMoney(m.target, lang)}</b>
                      <small className="fin-month-status">
                        {isPaid
                          ? `✓ ${L("পরিশোধিত", "Paid")}`
                          : isPartial
                            ? `${L("আংশিক", "Partial")} · ${fmtMoney(m.due, lang)}`
                            : isChosen
                              ? `● ${L("নির্বাচিত", "Selected")}`
                              : L("বকেয়া", "Due")}
                      </small>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label>{L("টাকার পরিমাণ (৳) *", "Amount (৳) *")}</label>
            <input
              type="number"
              min="1"
              step="any"
              required
              value={f.amount}
              onChange={(e) => setF({ ...f, amount: e.target.value })}
              placeholder="0"
            />
          </div>

          <div>
            <label>{L("তারিখ *", "Date *")}</label>
            <input
              type="date"
              required
              value={f.date}
              onChange={(e) => setF({ ...f, date: e.target.value })}
            />
          </div>

          {isStudentFlow ? (
            <div className="full fin-student-cascade">
              <div>
                <label>{L("শ্রেণি (ঐচ্ছিক)", "Class (Optional)")}</label>
                <select
                  value={f.studentCls || ""}
                  onChange={(e) => handleClassChange(e.target.value)}
                >
                  <option value="">{L("সকল শ্রেণি / শ্রেণি বাছুন", "All Classes / Select Class")}</option>
                  {classOptions.map((clsName) => (
                    <option key={clsName} value={clsName}>
                      {tClass(clsName, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label>{L("শাখা (ঐচ্ছিক)", "Section (Optional)")}</label>
                <select
                  value={f.studentSection || ""}
                  onChange={(e) => handleSectionChange(e.target.value)}
                >
                  <option value="">{L("সকল শাখা / শাখা বাছুন", "All Sections / Select Section")}</option>
                  {sectionOptions.map((secName) => (
                    <option key={secName} value={secName}>
                      {tSection(secName, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label>
                  {L("শিক্ষার্থী (ঐচ্ছিক)", "Student (Optional)")}
                  {filteredStudents.length > 0 ? ` (${fmtNum(filteredStudents.length, lang)})` : ""}
                </label>
                <select
                  value={f.studentId || ""}
                  onChange={(e) => handleStudentChange(e.target.value)}
                >
                  <option value="">
                    {filteredStudents.length === 0
                      ? L("এই শ্রেণি/শাখায় কোনো শিক্ষার্থী নেই", "No students in this class/section")
                      : L("শিক্ষার্থী বাছুন (ঐচ্ছিক)", "Select Student (Optional)")}
                  </option>
                  {filteredStudents.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {formatStudentPartyLabel(s, lang, L)}
                    </option>
                  ))}
                </select>
              </div>

              {selectedStudent && selectedStudentHistory && (
                <div className="fin-stu-history-panel">
                  <div className="fin-stu-history-head">
                    <div>
                      <strong>{L("শিক্ষার্থীর আর্থিক হিস্টোরি", "Selected Student History")}</strong>
                      <span>
                        {selectedStudent.name} · {tClass(selectedStudent.cls, lang)}
                        {selectedStudent.section ? ` - ${tSection(selectedStudent.section, lang)}` : ""}
                        {selectedStudent.roll ? ` · ${L("রোল", "Roll")} ${fmtNum(selectedStudent.roll, lang)}` : ""}
                      </span>
                    </div>
                    <span className="fin-stu-history-count">
                      {fmtNum(selectedStudentHistory.entries.length, lang)} {L("টি লেনদেন", "entries")}
                    </span>
                  </div>

                  <div className="fin-stu-history-stats">
                    {(selectedStudentHistory.feeTotal > 0 || selectedStudentHistory.feePaid > 0) && (
                      <>
                        <div className="fin-stu-hstat">
                          <small>{L("নির্ধারিত মোট ফি", "Total Fee")}</small>
                          <b>{fmtMoney(selectedStudentHistory.feeTotal, lang)}</b>
                        </div>
                        <div className="fin-stu-hstat">
                          <small>{L("বকেয়া", "Due Balance")}</small>
                          <b className={selectedStudentHistory.feeDue > 0 ? "fin-neg" : "fin-pos"}>
                            {fmtMoney(selectedStudentHistory.feeDue, lang)}
                          </b>
                        </div>
                      </>
                    )}
                    <div className="fin-stu-hstat">
                      <small>{L("শিক্ষার্থী আয়", "Student Income")}</small>
                      <b className="fin-pos">{fmtMoney(selectedStudentHistory.stuIncome, lang)}</b>
                    </div>
                    <div className="fin-stu-hstat">
                      <small>{L("শিক্ষার্থী ব্যয়", "Student Expense")}</small>
                      <b className="fin-neg">{fmtMoney(selectedStudentHistory.stuExpense, lang)}</b>
                    </div>
                    <div className="fin-stu-hstat">
                      <small>{L("পরিবহণ আয়", "Transport Income")}</small>
                      <b className="fin-pos">{fmtMoney(selectedStudentHistory.transIncome, lang)}</b>
                    </div>
                  </div>

                  {selectedStudentHistory.entries.length === 0 ? (
                    <div className="fin-stu-history-empty">
                      {L(
                        "এই শিক্ষার্থীর এখনো কোনো আর্থিক লেনদেনের হিস্টোরি নেই।",
                        "No financial transaction history recorded for this student yet."
                      )}
                    </div>
                  ) : (
                    <div className="fin-stu-history-list">
                      {selectedStudentHistory.entries.map((item) => {
                        const itemCat = CATEGORY_BY_ID[item.categoryType] || FIN_CATEGORIES[0];
                        const isCurrentEdit = mode === "edit" && f.id && String(item.rawId || item.id) === String(f.id);
                        return (
                          <div
                            key={item.id}
                            className={`fin-stu-history-row${isCurrentEdit ? " current" : ""}`}
                          >
                            <div className="fin-stu-history-date">
                              <span>{fmtDate(item.displayDate || item.date, lang)}</span>
                              <span
                                className="fin-cat-pill"
                                style={{ "--pill-accent": itemCat.accent }}
                              >
                                {lang === "en" ? itemCat.shortEn : itemCat.shortBn}
                              </span>
                            </div>
                            <div className="fin-stu-history-main">
                              <b>
                                {item.title}
                                {isCurrentEdit ? ` (${L("বর্তমান এন্ট্রি", "Current")})` : ""}
                              </b>
                              <small>
                                {item.subCategory}
                                {item.method ? ` · ${tStatus(item.method, lang)}` : ""}
                                {item.voucherNo ? ` · #${item.voucherNo}` : ""}
                              </small>
                            </div>
                            <div className={`fin-stu-history-amt ${item.kind === "income" ? "fin-pos" : "fin-neg"}`}>
                              {item.kind === "income" ? "+" : "−"}
                              {fmtMoney(item.amount, lang)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div>
              <label>
                {f.categoryType === "transport_expense"
                  ? L("রুট / যানবাহন / চালক (ঐচ্ছিক)", "Route / Vehicle / Driver (Optional)")
                  : L("সংশ্লিষ্ট ব্যক্তি / প্রতিষ্ঠান (ঐচ্ছিক)", "Party / Payee / Payer (Optional)")}
              </label>
              <input
                list="fin-party-suggestions"
                value={f.partyName}
                onChange={(e) => setF({ ...f, partyName: e.target.value })}
                placeholder={
                  f.categoryType === "transport_expense"
                    ? L("রুট, বাস নং বা চালকের নাম…", "Route, vehicle, or driver name…")
                    : L("দাতা, প্রাপক বা প্রতিষ্ঠানের নাম…", "Donor, vendor, or staff name…")
                }
              />
              <datalist id="fin-party-suggestions">
                {f.categoryType === "transport_expense"
                  ? routes.map((r) => (
                      <option
                        key={r.id}
                        value={`${r.name}${r.vehicle ? ` — ${r.vehicle}` : ""}${r.driver ? ` (${r.driver})` : ""}`}
                      />
                    ))
                  : employees.slice(0, 40).map((emp) => (
                      <option key={emp.id} value={emp.name} />
                    ))}
              </datalist>
            </div>
          )}

          <div>
            <label>{L("লেনদেনের মাধ্যম", "Payment Method")}</label>
            <select
              value={f.method}
              onChange={(e) => setF({ ...f, method: e.target.value })}
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm.id} value={pm.id}>
                  {lang === "en" ? pm.en : pm.bn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label>{L("ভাউচার / রসিদ নং (ঐচ্ছিক)", "Voucher / Receipt No (Optional)")}</label>
            <input
              value={f.voucherNo}
              onChange={(e) => setF({ ...f, voucherNo: e.target.value })}
              placeholder={L("যেমন: VCH-2026-014", "e.g. VCH-2026-014")}
            />
          </div>

          {showVoucherUpload && (
            <div className="full">
              <label>{L("📎 ভাউচার আপলোড (ছবি / PDF — ঐচ্ছিক)", "📎 Upload Voucher (Image / PDF — Optional)")}</label>
              <div className={`ev-upload-box${safeAssetUrl(f.voucherUrl) ? " has-file" : ""}`}>
                <input
                  ref={voucherInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleVoucherUpload}
                  style={{ display: "none" }}
                  disabled={voucherBusy}
                />
                {!safeAssetUrl(f.voucherUrl) ? (
                  <div className="ev-upload-empty">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => voucherInputRef.current?.click()}
                      disabled={voucherBusy}
                    >
                      {voucherBusy
                        ? L("⏳ লোড হচ্ছে…", "⏳ Loading…")
                        : L("📤 ভাউচার ফাইল নির্বাচন করুন", "📤 Choose Voucher File")}
                    </button>
                    <small>{L("JPG, PNG, WebP বা PDF (সর্বোচ্চ ৫ MB)", "JPG, PNG, WebP or PDF (max 5 MB)")}</small>
                  </div>
                ) : (
                  <div className="ev-upload-preview">
                    {String(f.voucherMimeType || "").includes("pdf") ||
                    String(f.voucherUrl || "").startsWith("data:application/pdf") ||
                    String(f.voucherUrl || "").toLowerCase().includes(".pdf") ? (
                      <div className="ev-upload-pdf-badge">PDF</div>
                    ) : (
                      <img
                        src={safeAssetUrl(f.voucherUrl)}
                        alt={f.voucherName || "Voucher"}
                        className="ev-upload-thumb"
                      />
                    )}
                    <div className="ev-upload-info">
                      <b>{f.voucherName || L("ভাউচার ফাইল", "Voucher File")}</b>
                      <small>{L("সংযুক্ত — Save করলে লেজারে জমা হবে", "Attached — saved with this ledger entry")}</small>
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
          )}

          <div className="full">
            <label>{L("বিস্তারিত নোট (ঐচ্ছিক)", "Note (Optional)")}</label>
            <textarea
              rows={2}
              value={f.note}
              onChange={(e) => setF({ ...f, note: e.target.value })}
              placeholder={L("প্রয়োজনীয় মন্তব্য বা বিবরণ লিখুন…", "Add additional details…")}
            />
          </div>
        </div>

        <div style={{ display: "flex", gap: 9, marginTop: 16, flexWrap: "wrap" }}>
          <button type="submit" className="btn btn-brand" style={{ flex: 1 }}>
            {mode === "edit" ? L("আপডেট সংরক্ষণ করুন", "Save Changes") : L("হিসাব সংরক্ষণ করুন", "Save Entry")}
          </button>
          <button type="button" className="btn btn-ghost" onClick={close}>
            {L("বাতিল", "Cancel")}
          </button>
        </div>
      </form>
    </div>
  );
}

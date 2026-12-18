import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

export const LANG_STORAGE_KEY = "school_lang";
export const BUILTIN_YEARS = ["2024", "2025", "2026", "2027", "2028"];
export const DEFAULT_ACTIVE_YEAR = "2026";

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
const BN_TO_EN_DIGIT = {
  "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4",
  "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9"
};

let currentLang = (() => {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "en" || saved === "bn") return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return "bn";
})();

const listeners = new Set();

export function getAppLang() {
  return currentLang;
}

export function applyDocumentLang(lang) {
  const clean = lang === "en" ? "en" : "bn";
  try {
    if (typeof document !== "undefined") {
      document.documentElement.lang = clean;
      if (clean === "en") {
        if (!document.title || document.title.includes("স্কুল")) {
          document.title = "School Management System — Academic & Office Portal";
        }
      } else {
        if (!document.title || document.title.includes("School Management System")) {
          document.title = "স্কুল ম্যানেজমেন্ট — ডিজিটাল একাডেমিক ও অফিস পোর্টাল";
        }
      }
    }
  } catch {
    // Ignore DOM errors during SSR/tests
  }
}

export function setAppLang(nextLang) {
  const clean = nextLang === "en" ? "en" : "bn";
  currentLang = clean;
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(LANG_STORAGE_KEY, clean);
    }
  } catch {
    // Ignore storage errors
  }
  applyDocumentLang(clean);
  listeners.forEach(fn => {
    try {
      fn(clean);
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function subscribeAppLang(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const LangContext = createContext({
  lang: "bn",
  isEn: false,
  setLang: () => {},
  toggleLang: () => {},
  L: (bn, en) => bn
});

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(getAppLang);

  useEffect(() => {
    applyDocumentLang(lang);
    return subscribeAppLang(next => setLangState(next));
  }, [lang]);

  const value = useMemo(() => ({
    lang,
    isEn: lang === "en",
    setLang: next => setAppLang(next),
    toggleLang: () => setAppLang(lang === "en" ? "bn" : "en"),
    L: (bn, en) => (lang === "en" ? en : bn)
  }), [lang]);

  return React.createElement(LangContext.Provider, { value }, children);
}

export function useLang() {
  return useContext(LangContext);
}

export function L(bn, en, lang = getAppLang()) {
  return lang === "en" ? en : bn;
}

export function toEnDigits(val) {
  return String(val == null ? "" : val).replace(/[০-৯]/g, d => BN_TO_EN_DIGIT[d] ?? d);
}

export function toBnDigits(val) {
  return String(val == null ? "" : val).replace(/\d/g, d => BN_DIGITS[+d] ?? d);
}

export function fmtNum(val, lang = getAppLang()) {
  const str = String(val == null ? "" : val);
  return lang === "en" ? toEnDigits(str) : toBnDigits(str);
}

export function normalizeYearId(y) {
  const en = toEnDigits(String(y == null ? "" : y)).trim();
  const m = en.match(/\d{4}/);
  return m ? m[0] : (en || DEFAULT_ACTIVE_YEAR);
}

export function fmtYear(y, lang = getAppLang()) {
  const clean = normalizeYearId(y);
  return lang === "en" ? clean : toBnDigits(clean);
}

export function fmtMoney(n, lang = getAppLang()) {
  const numStr = Number(n || 0).toLocaleString("en-IN");
  return "৳" + (lang === "en" ? numStr : toBnDigits(numStr));
}

export function fmtDate(dateStr, lang = getAppLang()) {
  if (!dateStr) return "—";
  try {
    const dt = new Date(String(dateStr).slice(0, 10) + "T00:00:00");
    if (Number.isNaN(dt.getTime())) return fmtNum(dateStr, lang);
    return dt.toLocaleDateString(lang === "en" ? "en-GB" : "bn-BD", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  } catch {
    return fmtNum(dateStr, lang);
  }
}

export function fmtShortDate(dateStr, lang = getAppLang()) {
  if (!dateStr) return "—";
  try {
    const dt = new Date(String(dateStr).slice(0, 10) + "T00:00:00");
    if (Number.isNaN(dt.getTime())) return fmtNum(dateStr, lang);
    return {
      day: fmtNum(dt.getDate(), lang),
      month: dt.toLocaleDateString(lang === "en" ? "en-US" : "bn-BD", { month: "short" })
    };
  } catch {
    return { day: fmtNum(dateStr, lang), month: "" };
  }
}

export function fmtTime(dateObj = new Date(), lang = getAppLang()) {
  try {
    return dateObj.toLocaleTimeString(lang === "en" ? "en-US" : "bn-BD", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
  } catch {
    return dateObj.toTimeString().slice(0, 8);
  }
}

const ORDINAL_BN = [
  "", "১ম", "২য়", "৩য়", "৪র্থ", "৫ম", "৬ষ্ঠ", "৭ম", "৮ম", "৯ম", "১০ম", "১১শ", "১২শ"
];

export function fmtOrdinal(n, lang = getAppLang()) {
  const num = Math.max(1, Math.round(Number(n) || 1));
  if (lang === "en") {
    const mod100 = num % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${num}th`;
    const mod10 = num % 10;
    if (mod10 === 1) return `${num}st`;
    if (mod10 === 2) return `${num}nd`;
    if (mod10 === 3) return `${num}rd`;
    return `${num}th`;
  }
  return ORDINAL_BN[num] || (toBnDigits(num) + "তম");
}

const CLASS_MAP_EN = {
  "প্লে": "Play",
  "নার্সারি": "Nursery",
  "কেজি": "KG",
  "প্রথম": "Class 1",
  "দ্বিতীয়": "Class 2",
  "তৃতীয়": "Class 3",
  "চতুর্থ": "Class 4",
  "পঞ্চম": "Class 5",
  "ষষ্ঠ": "Class 6",
  "সপ্তম": "Class 7",
  "অষ্টম": "Class 8",
  "নবম": "Class 9",
  "দশম": "Class 10",
  "একাদশ": "Class 11",
  "দ্বাদশ": "Class 12",
  "সব": "All",
  "সব শ্রেণি": "All Classes",
  "__AUTO__": "Auto (From File)"
};

export function tClass(cls, lang = getAppLang()) {
  const s = String(cls == null ? "" : cls).trim();
  if (!s) return "";
  if (lang !== "en") {
    if (s === "__AUTO__") return "ফাইলের শ্রেণি অনুযায়ী (স্বয়ংক্রিয়)";
    return s;
  }
  return CLASS_MAP_EN[s] || toEnDigits(s);
}

const SECTION_MAP_EN = {
  "ক": "A",
  "খ": "B",
  "গ": "C",
  "ঘ": "D",
  "ঙ": "E",
  "চ": "F",
  "সাইন্স": "Science",
  "বিজ্ঞান": "Science",
  "ইকমার্স": "Commerce",
  "বাণিজ্য": "Commerce",
  "মানবিক": "Humanities",
  "সব": "All",
  "সব শাখা": "All Sections",
  "সাধারণ": "General",
  "__AUTO__": "Auto (From File)"
};

export function tSection(sec, lang = getAppLang()) {
  const s = String(sec == null ? "" : sec).trim();
  if (!s) return "";
  if (lang !== "en") {
    if (s === "__AUTO__") return "ফাইলের শাখা অনুযায়ী";
    return s;
  }
  return SECTION_MAP_EN[s] || toEnDigits(s);
}

const DAY_MAP_EN = {
  "রবিবার": "Sunday",
  "সোমবার": "Monday",
  "মঙ্গলবার": "Tuesday",
  "বুধবার": "Wednesday",
  "বৃহস্পতিবার": "Thursday",
  "শুক্রবার": "Friday",
  "শনিবার": "Saturday",
  "রবি": "Sun",
  "সোম": "Mon",
  "মঙ্গল": "Tue",
  "বুধ": "Wed",
  "বৃহঃ": "Thu",
  "শুক্র": "Fri",
  "শনি": "Sat"
};

export function tDay(day, lang = getAppLang()) {
  const s = String(day == null ? "" : day).trim();
  if (!s) return "";
  if (lang !== "en") return s;
  return DAY_MAP_EN[s] || s;
}

const MONTHS_BN = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function tMonthName(idxOrName, lang = getAppLang()) {
  if (typeof idxOrName === "number") {
    const idx = ((idxOrName % 12) + 12) % 12;
    return lang === "en" ? MONTHS_EN[idx] : MONTHS_BN[idx];
  }
  const s = String(idxOrName == null ? "" : idxOrName).trim();
  const idx = MONTHS_BN.indexOf(s);
  if (idx >= 0) return lang === "en" ? MONTHS_EN[idx] : MONTHS_BN[idx];
  const enIdx = MONTHS_EN.findIndex(m => m.toLowerCase() === s.toLowerCase());
  if (enIdx >= 0) return lang === "en" ? MONTHS_EN[enIdx] : MONTHS_BN[enIdx];
  return fmtNum(s, lang);
}

const GROUP_MAP_EN = {
  "সাধারণ": "General",
  "আবশ্যিক": "Compulsory",
  "সাইন্স": "Science",
  "বিজ্ঞান": "Science",
  "ইকমার্স": "Commerce",
  "বাণিজ্য": "Commerce",
  "মানবিক": "Humanities",
  "ঐচ্ছিক": "Optional",
  "এক্সট্রা অ্যাকটিভিটিস": "Extra Activities",
  "নৈর্ব্যক্তিক": "MCQ",
  "প্র্যাকটিক্যাল": "Practical",
  "লিখিত": "Written"
};

export function tGroup(grp, lang = getAppLang()) {
  const s = String(grp == null ? "" : grp).trim();
  if (!s) return "";
  if (lang !== "en") return s;
  return GROUP_MAP_EN[s] || s;
}

const STATUS_MAP = {
  "সক্রিয়": { bn: "সক্রিয়", en: "Active" },
  "Active": { bn: "সক্রিয়", en: "Active" },
  "ছুটিতে": { bn: "ছুটিতে", en: "On Leave" },
  "On Leave": { bn: "ছুটিতে", en: "On Leave" },
  "নিষ্ক্রিয়": { bn: "নিষ্ক্রিয়", en: "Inactive" },
  "Inactive": { bn: "নিষ্ক্রিয়", en: "Inactive" },
  "pending": { bn: "অপেক্ষমাণ", en: "Pending" },
  "approved": { bn: "অনুমোদিত", en: "Approved" },
  "rejected": { bn: "বাতিল", en: "Rejected" },
  "চলমান": { bn: "চলমান", en: "In Progress" },
  "সম্পন্ন": { bn: "সম্পন্ন", en: "Completed" },
  "মুলতুবি": { bn: "মুলতুবি", en: "On Hold" },
  "উচ্চ": { bn: "উচ্চ", en: "High" },
  "মাঝারি": { bn: "মাঝারি", en: "Medium" },
  "কম": { bn: "কম", en: "Low" },
  "নৈমিত্তিক": { bn: "নৈমিত্তিক", en: "Casual" },
  "অসুস্থতা": { bn: "অসুস্থতা", en: "Sick" },
  "বার্ষিক": { bn: "বার্ষিক", en: "Annual" },
  "অন্যান্য": { bn: "অন্যান্য", en: "Other" },
  "ইউটিলিটি": { bn: "ইউটিলিটি", en: "Utilities" },
  "স্টেশনারি": { bn: "স্টেশনারি", en: "Stationery" },
  "মেরামত": { bn: "মেরামত", en: "Maintenance" },
  "ইভেন্ট": { bn: "ইভেন্ট", en: "Events" },
  "নোটিশ": { bn: "নোটিশ", en: "Notice" },
  "চুক্তি": { bn: "চুক্তি", en: "Contract" },
  "নীতিমালা": { bn: "নীতিমালা", en: "Policy" },
  "সার্কুলার": { bn: "সার্কুলার", en: "Circular" },
  "গ্যালারি": { bn: "গ্যালারি", en: "Gallery" },
  "স্লাইডার": { bn: "স্লাইডার", en: "Slider" }
};

export function tStatus(st, lang = getAppLang()) {
  const s = String(st == null ? "" : st).trim();
  if (!s) return "";
  const hit = STATUS_MAP[s];
  if (hit) return lang === "en" ? hit.en : hit.bn;
  return lang === "en" ? toEnDigits(s) : s;
}

const DESIGNATION_MAP_EN = {
  "সহকারী শিক্ষক": "Assistant Teacher",
  "সিনিয়র শিক্ষক": "Senior Teacher",
  "প্রভাষক": "Lecturer",
  "প্রধান শিক্ষক": "Head Teacher",
  "অধ্যক্ষ": "Principal",
  "সহকারী প্রধান শিক্ষক": "Asst. Head Teacher",
  "অফিস সহকারী": "Office Assistant",
  "হিসাবরক্ষক": "Accountant",
  "আইটি অফিসার": "IT Officer",
  "দারোয়ান": "Security Guard",
  "লাইব্রেরিয়ান": "Librarian"
};

export function tDesignation(d, lang = getAppLang()) {
  const s = String(d == null ? "" : d).trim();
  if (!s) return "";
  if (lang !== "en") return s;
  return DESIGNATION_MAP_EN[s] || s;
}

const COST_HEAD_MAP_EN = {
  "ভর্তি ফি": "Admission Fee",
  "পোশাক / ইউনিফর্ম": "Uniform",
  "টিউশন ফি (বার্ষিক)": "Tuition Fee (Annual)",
  "মাসিক বেতন": "Monthly Tuition Fee",
  "অন্যান্য বকেয়া": "Other Dues",
  "স্টেশনারি (খাতা, কলম ও সহায়ক সামগ্রী)": "Stationery (Notebooks, Pens & Supplies)",
  "পরীক্ষা ফি": "Exam Fee",
  "ক্রীড়া ফি": "Sports Fee",
  "উৎসব ফি": "Festival Fee",
  "পরিবহন ফি": "Transport Fee",
  "লাইব্রেরি ফি": "Library Fee",
  "ল্যাব / কম্পিউটার ফি": "Lab / Computer Fee",
  "উন্নয়ন ফি": "Development Fee"
};

export function tCostHead(name, lang = getAppLang()) {
  const s = String(name == null ? "" : name).trim();
  if (!s) return "";
  if (lang !== "en") return s;
  if (COST_HEAD_MAP_EN[s]) return COST_HEAD_MAP_EN[s];
  const m = s.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (m) {
    const base = COST_HEAD_MAP_EN[m[1].trim()] || m[1].trim();
    const inner = tMonthName(m[2].trim(), lang);
    return `${base} (${inner})`;
  }
  return s;
}

const SUBJECT_MAP_EN = {
  "বাংলা": "Bangla",
  "আমার বাংলা বই": "Amar Bangla Boi",
  "বাংলা (ছড়া ও বর্ণপরিচয়)": "Bangla (Rhymes & Alphabet)",
  "বাংলা ১ম পত্র": "Bangla 1st Paper",
  "বাংলা ২য় পত্র": "Bangla 2nd Paper",
  "ইংরেজি": "English",
  "ইংরেজি (Alphabet ও Rhymes)": "English (Alphabet & Rhymes)",
  "English for Today": "English for Today",
  "ইংরেজি ১ম পত্র": "English 1st Paper",
  "ইংরেজি ২য় পত্র": "English 2nd Paper",
  "গণিত": "Mathematics",
  "প্রাথমিক গণিত": "Elementary Mathematics",
  "সংখ্যা ও গণিত": "Numbers & Mathematics",
  "উচ্চতর গণিত": "Higher Mathematics",
  "উচ্চতর গণিত (ঐচ্ছিক)": "Higher Mathematics (Optional)",
  "বিজ্ঞান": "Science",
  "প্রাথমিক বিজ্ঞান": "Elementary Science",
  "সাধারণ বিজ্ঞান": "General Science",
  "সমাজবিজ্ঞান": "Social Science",
  "বাংলাদেশ ও বিশ্বপরিচয়": "Bangladesh & Global Studies",
  "ধর্ম ও নৈতিক শিক্ষা": "Religion & Moral Education",
  "ইসলাম ও নৈতিক শিক্ষা": "Islam & Moral Education",
  "তথ্য ও যোগাযোগ প্রযুক্তি": "ICT",
  "তথ্য ও যোগাযোগ প্রযুক্তি (ICT)": "ICT",
  "পদার্থবিজ্ঞান": "Physics",
  "পদার্থবিজ্ঞান ১ম ও ২য় পত্র": "Physics 1st & 2nd Paper",
  "রসায়ন": "Chemistry",
  "রসায়ন ১ম ও ২য় পত্র": "Chemistry 1st & 2nd Paper",
  "জীববিজ্ঞান": "Biology",
  "জীববিজ্ঞান ১ম ও ২য় পত্র": "Biology 1st & 2nd Paper",
  "হিসাববিজ্ঞান": "Accounting",
  "ফিন্যান্স ও ব্যাংকিং": "Finance & Banking",
  "ফিন্যান্স, ব্যাংকিং ও বিমা": "Finance, Banking & Insurance",
  "ব্যবসায় উদ্যোগ": "Business Entrepreneurship",
  "ব্যবসায় সংগঠন ও ব্যবস্থাপনা": "Business Org. & Management",
  "উৎপাদন ব্যবস্থাপনা ও বিপণন": "Production Mgmt. & Marketing",
  "ইতিহাস ও বিশ্বসভ্যতা": "History & World Civilization",
  "ইতিহাস": "History",
  "ভূগোল ও পরিবেশ": "Geography & Environment",
  "ভূগোল": "Geography",
  "পৌরনীতি ও নাগরিকতা": "Civics & Citizenship",
  "পৌরনীতি ও সুশাসন": "Civics & Good Governance",
  "অর্থনীতি": "Economics",
  "সমাজকর্ম / সমাজবিজ্ঞান": "Social Work / Sociology",
  "কৃষিশিক্ষা": "Agriculture",
  "গার্হস্থ্য বিজ্ঞান": "Home Science",
  "শারীরিক শিক্ষা ও স্বাস্থ্য": "Physical Ed. & Health",
  "চারু ও কারুকলা": "Arts & Crafts",
  "কর্ম ও জীবনমুখী শিক্ষা": "Work & Life Oriented Ed.",
  "চিত্রাঙ্কন": "Drawing",
  "ছবি আঁকা ও রং": "Drawing & Coloring",
  "হাতের লেখা": "Handwriting",
  "ছড়া ও গল্প": "Rhymes & Stories",
  "সাধারণ জ্ঞান": "General Knowledge",
  "সংগীত": "Music",
  "নৃত্য": "Dance",
  "ক্রীড়া": "Sports",
  "স্কাউটিং": "Scouting",
  "ডিবেটিং": "Debating",
  "সব": "All"
};

export function tSubject(sub, lang = getAppLang()) {
  const s = String(sub == null ? "" : sub).trim();
  if (!s) return "";
  if (lang !== "en") return s;
  if (SUBJECT_MAP_EN[s]) return SUBJECT_MAP_EN[s];
  let out = s;
  for (const [bn, en] of Object.entries(SUBJECT_MAP_EN)) {
    if (bn.length >= 3 && out.includes(bn)) {
      out = out.split(bn).join(en);
    }
  }
  return toEnDigits(out);
}

export function tBreakLabel(label, lang = getAppLang()) {
  const s = String(label || "").trim();
  if (lang !== "en") return s || "বিরতি";
  if (!s || s === "বিরতি") return "Break";
  if (s === "সংক্ষিপ্ত বিরতি") return "Short Break";
  if (s === "টিফিন বিরতি") return "Tiffin Break";
  return s;
}

export function tDuration(bnStr, lang = getAppLang()) {
  const s = String(bnStr || "").trim();
  if (!s) return lang === "en" ? "New" : "নতুন";
  if (lang !== "en") return s;
  return toEnDigits(s)
    .replace(/নতুন/g, "New")
    .replace(/১ মাসের কম/g, "< 1 month")
    .replace(/বছর/g, "yr")
    .replace(/মাস/g, "mo");
}

export function translateHtmlFragment(html, lang = getAppLang()) {
  if (lang !== "en" || !html) return html;
  let out = String(html);
  const replacements = [
    ["<html lang='bn'>", "<html lang='en'>"],
    ['<html lang="bn">', '<html lang="en">'],
    ["মাস্টার ক্লাস রুটিন", "Master Class Routine"],
    ["একনজরে পূর্ণাঙ্গ মাস্টার ক্লাস রুটিন", "Complete Master Class Routine at a Glance"],
    ["শিক্ষক ভিত্তিক রুটিন", "Teacher-wise Class Routine"],
    ["শ্রেণি ও শাখা ভিত্তিক রুটিন", "Class & Section Routine"],
    ["শ্রেণি ও শাখা", "Class & Section"],
    ["শিক্ষক পরিচিতি ও কোড:", "Teachers & Short Codes:"],
    ["কমন", "Common"],
    ["যৌথ", "Merged"],
    ["টানা", "Streak"],
    ["স্বয়ংক্রিয় রুটিন প্রস্তুতকারক", "Smart Routine Generator"],
    ["তারিখ:", "Date:"],
    ["মোট ক্লাস:", "Total Classes:"],
    ["শিক্ষার্থী পরিচয়পত্র · STUDENT ID CARD", "STUDENT IDENTITY CARD"],
    ["শিক্ষক পরিচয়পত্র · TEACHER ID CARD", "TEACHER IDENTITY CARD"],
    ["শিক্ষক প্রোফাইল ও সম্পূর্ণ তথ্য শিট", "Teacher Profile & Complete Details Sheet"],
    ["শিক্ষার্থীর সম্পূর্ণ ইতিহাস ও হিসাব", "Student Complete History & Ledger"],
    ["শিক্ষার্থীর মার্কশিট ও ফলাফল", "Student Marksheet & Result"],
    ["দৈনিক হাজিরা ও প্রতিষ্ঠান তথ্য", "Daily Attendance & School Info"],
    ["হাজিরার জন্য QR স্ক্যান করুন", "Scan QR for Attendance"],
    ["অধ্যক্ষ / প্রধান শিক্ষক", "Principal / Head Teacher"],
    ["কার্ড আইডি:", "Card ID:"],
    ["প্রতিষ্ঠানের ঠিকানা:", "School Address:"],
    ["ঠিকানা নির্ধারিত নয়", "Address not specified"],
    ["প্রধানের মোবাইল নাম্বার:", "Principal Mobile:"],
    ["জরুরি যোগাযোগ:", "Emergency Contact:"],
    ["কার্ডটি হারিয়ে গেলে অনুগ্রহ করে বিদ্যালয়ের অফিসে জমা দিন।", "If found, please return this card to the school office."],
    ["শ্রেণি:", "Class:"],
    ["শাখা:", "Section:"],
    ["রোল নং:", "Roll No:"],
    ["অভিভাবক:", "Guardian:"],
    ["অভিভাবকের মোবাইল:", "Guardian Phone:"],
    ["বিষয়:", "Subject:"],
    ["পদবি:", "Designation:"],
    ["শিক্ষক কোড:", "Teacher Code:"],
    ["মোবাইল:", "Phone:"],
    ["যোগদান:", "Joined:"],
    ["রক্তের গ্রুপ:", "Blood Group:"],
    ["মোট আসন:", "Total Seats:"]
  ];
  for (const [bn, en] of replacements) {
    out = out.split(bn).join(en);
  }
  for (const [bn, en] of Object.entries(CLASS_MAP_EN)) {
    if (bn !== "সব") out = out.split(bn).join(en);
  }
  for (const [bn, en] of Object.entries(DAY_MAP_EN)) {
    out = out.split(bn).join(en);
  }
  return toEnDigits(out);
}

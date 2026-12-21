import React, { useState, useEffect, useMemo } from "react";
import { useLang, fmtNum, fmtDate, fmtYear, tClass, tSection, tDesignation } from "./i18n.js";
import { EditHistoryBadge } from "./AuditLogModule.jsx";
import {
  DASHBOARD_WIDGET_OPTIONS,
  ALL_DASHBOARD_WIDGET_IDS,
  normalizeDashboardWidgetsList,
} from "./dashboardWidgets.js";

const DEFAULT_FAVICON_SVG_URL =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%230b5ed7'/%3E%3Cstop offset='1' stop-color='%230ea5e9'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='16' fill='url(%23g)'/%3E%3Cpath d='M32 14L10 25l22 11 22-11-22-11zm-14 16v12c0 4 6.3 8 14 8s14-4 14-8V30l-14 7-14-7z' fill='%23fff'/%3E%3C/svg%3E";

function safePhoto(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\r\n]+$/i.test(s)) return s;
  if (s.startsWith("/api/media/") || s.startsWith("/assets/")) return s;
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
    } catch {
      return "";
    }
  }
  return "";
}

function safeFaviconHref(raw) {
  if (typeof raw !== "string") return "";
  const v = raw.trim();
  if (!v || v.length > 650000) return "";
  if (
    /^https?:\/\/[^\s<>"'`]+$/i.test(v) ||
    v.startsWith("/assets/") ||
    v.startsWith("/api/media/") ||
    /^data:image\/(png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/i.test(v)
  ) {
    return v;
  }
  return "";
}

const ASSIGNABLE_MODULES = [
  { id: "dashboard", icon: "▦", bn: "ড্যাশবোর্ড", en: "Dashboard" },
  { id: "students", icon: "🎓", bn: "শিক্ষার্থী", en: "Students" },
  { id: "teachers", icon: "👩‍🏫", bn: "শিক্ষক", en: "Teachers" },
  { id: "classes", icon: "🏫", bn: "শ্রেণি ও বিষয়", en: "Classes & Subjects" },
  { id: "attendance", icon: "✓", bn: "হাজিরা", en: "Attendance" },
  { id: "results", icon: "📊", bn: "পরীক্ষা ও ফলাফল", en: "Exams & Results" },
  { id: "exam-seat-plan", icon: "🪑", bn: "পরীক্ষার সীট প্লান", en: "Exam Seat Plan" },
  { id: "question-bank", icon: "📂", bn: "প্রশ্ন ব্যাংক", en: "Question Bank" },
  { id: "fees", icon: "💰", bn: "ফি ও বকেয়া", en: "Fees & Dues" },
  { id: "notices", icon: "📢", bn: "নোটিশ", en: "Notices" },
  { id: "circulars", icon: "📜", bn: "সার্কুলার", en: "Circulars" },
  { id: "homework", icon: "📖", bn: "বাড়ির কাজ", en: "Homework" },
  { id: "achievements", icon: "🏆", bn: "আমাদের অর্জনসমূহ", en: "Achievements" },
  { id: "routine", icon: "🕐", bn: "ক্লাস রুটিন", en: "Class Routine" },
  { id: "library", icon: "📚", bn: "লাইব্রেরি", en: "Library" },
  { id: "transport", icon: "🚌", bn: "পরিবহন", en: "Transport" },
  { id: "admissions", icon: "📝", bn: "ভর্তি আবেদন", en: "Admissions" },
  { id: "recruitment", icon: "🧑‍🏫", bn: "রিকুইটমেন্ট", en: "Recruitment" },
  { id: "media", icon: "🎬", bn: "ফটো ও ভিডিও", en: "Photos & Videos" },
  { id: "employees", icon: "🧑‍💼", bn: "অফিস কর্মী", en: "Office Staff" },
  { id: "departments", icon: "🏢", bn: "বিভাগসমূহ", en: "Departments" },
  { id: "office-attendance", icon: "🗓", bn: "অফিস হাজিরা", en: "Office Attendance" },
  { id: "leaves", icon: "🌴", bn: "ছুটি ব্যবস্থাপনা", en: "Leave Management" },
  { id: "payroll", icon: "💵", bn: "বেতন / পেরোল", en: "Payroll" },
  { id: "tasks", icon: "✅", bn: "অফিসের কাজ", en: "Office Tasks" },
  { id: "expenses", icon: "🧾", bn: "অফিস খরচ", en: "Office Expenses" },
  { id: "blank-voucher", icon: "📑", bn: "ব্লাংক ভাউচার", en: "Blank Voucher" },
  { id: "student-costs", icon: "🧮", bn: "শিক্ষার্থীর বার্ষিক খরচ", en: "Student Annual Costs" },
  { id: "financial-accounts", icon: "💹", bn: "আর্থিক হিসাব", en: "Financial Accounts" },
  { id: "office-docs", icon: "🗂", bn: "নথি ও অফিস নোটিশ", en: "Docs & Office Notices" },
  { id: "settings", icon: "⚙", bn: "সেটিংস", en: "Settings" },
];

const PERM_OPTIONS = [
  { id: "", bn: "নেই", en: "None" },
  { id: "view", bn: "শুধু ভিউ", en: "View" },
  { id: "view_edit", bn: "ভিউ + এডিট", en: "View+Edit" },
  { id: "view_edit_delete", bn: "পূর্ণ (ভিউ+এডিট+ডিলিট)", en: "Full" },
];

const DEV_PROFILE_DEFAULTS = {
  devPhoto: "",
  devName: "মোঃ সিজু আহমেদ",
  devNameEn: "Md. Sizu Ahmed",
  devTitleBn: "ফুল-স্ট্যাক ওয়েব ডেভেলপার",
  devTitleEn: "Full-Stack Web Developer",
  devAddress: "মিরপুর-১০, ঢাকা-১২১৬, বাংলাদেশ",
  devAddressEn: "Mirpur-10, Dhaka-1216, Bangladesh",
  devMobile: "01711-000100",
  devEmail: "sizu111@gmail.com",
  devFb: "https://www.facebook.com/",
  devWa: "https://wa.me/8801711000100",
  devYt: "https://www.youtube.com/",
  devIg: "https://www.instagram.com/",
  devTg: "https://t.me/",
  devWeb: "https://github.com/",
};

function pickDevProfileForm(src) {
  const s = src && typeof src === "object" ? src : {};
  const out = {};
  for (const k of Object.keys(DEV_PROFILE_DEFAULTS)) {
    out[k] = typeof s[k] === "string" ? s[k] : DEV_PROFILE_DEFAULTS[k];
  }
  return out;
}

function readFaviconFile(file) {
  return new Promise((resolve, reject) => {
    const isIco = /\.ico$/i.test(file.name || "") || /icon/i.test(file.type || "");
    const r = new FileReader();
    r.onerror = () => reject(new Error("Could not read file"));
    r.onload = () => {
      let raw = typeof r.result === "string" ? r.result : "";
      if (!raw) {
        reject(new Error("Empty file"));
        return;
      }
      if (isIco) {
        if (!/^data:image\/(?:x-icon|vnd\.microsoft\.icon);base64,/i.test(raw)) {
          raw = raw.replace(/^data:[^;]*;base64,/i, "data:image/x-icon;base64,");
        }
        resolve(raw);
        return;
      }
      if (typeof Image === "undefined") {
        resolve(raw);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxSide = 256;
        const w0 = img.naturalWidth || img.width || 64;
        const h0 = img.naturalHeight || img.height || 64;
        if (Math.max(w0, h0) <= maxSide && file.size <= 180 * 1024) {
          resolve(raw);
          return;
        }
        const scale = Math.min(1, maxSide / Math.max(w0, h0));
        const w = Math.max(1, Math.round(w0 * scale));
        const h = Math.max(1, Math.round(h0 * scale));
        const cv = document.createElement("canvas");
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const keepPng = file.type === "image/png" || file.type === "image/webp";
        resolve(keepPng ? cv.toDataURL("image/png") : cv.toDataURL("image/jpeg", 0.88));
      };
      img.onerror = () => resolve(raw);
      img.src = raw;
    };
    r.readAsDataURL(file);
  });
}

export default function DeveloperAccountsHub({
  authToken,
  user,
  data,
  setData,
  onSaveSettings,
  staffAccounts = [],
  onStaffAccountsChange,
  onUpdateSession,
  onOpenModule,
  onEditStudentRecord,
  onPhoto,
  photoErr,
  toast,
}) {
  const { lang, L } = useLang();
  const canManageDevProfile = Boolean(
    user && (user.role === "developer" || user.isMasterAdmin || user.role === "master")
  );
  const [tab, setTab] = useState("system");
  const [loading, setLoading] = useState(false);

  // Master & Developer account info (including revealed passwordPlain for Developer only)
  const [masterInfo, setMasterInfo] = useState({
    email: "sizu111@gmail.com",
    passwordPlain: "",
    configured: false,
    envManaged: false,
    updatedAt: "",
  });
  const [devInfo, setDevInfo] = useState({
    email: user?.id || "",
    passwordPlain: "",
    configured: true,
    envManaged: false,
    emailEnvPinned: false,
    updatedAt: "",
  });
  const [studentAccounts, setStudentAccounts] = useState([]);

  // Reveal toggles for system passwords
  const [revealMasterStoredPw, setRevealMasterStoredPw] = useState(true);
  const [revealDevStoredPw, setRevealDevStoredPw] = useState(true);
  const [showAllHubStaffPw, setShowAllHubStaffPw] = useState(true);

  // Website Favicon & Header Logo upload state
  const [faviconBusy, setFaviconBusy] = useState(false);
  const [headerLogoBusy, setHeaderLogoBusy] = useState(false);

  // Footer Developer Profile & Photo edit/delete state
  const [devProfileForm, setDevProfileForm] = useState(() => pickDevProfileForm(data?.settings));
  const [devProfileBusy, setDevProfileBusy] = useState(false);
  const [confirmClearDevProfile, setConfirmClearDevProfile] = useState(false);

  // Master Admin Add / Edit / Delete state
  const [masterEmailInput, setMasterEmailInput] = useState("sizu111@gmail.com");
  const [masterNewPass, setMasterNewPass] = useState("");
  const [showMasterPass, setShowMasterPass] = useState(false);
  const [masterBusy, setMasterBusy] = useState(false);
  const [confirmClearMaster, setConfirmClearMaster] = useState(false);

  // Developer Add / Edit / Delete state
  const [devEmailInput, setDevEmailInput] = useState(user?.id || "");
  const [devNewPass, setDevNewPass] = useState("");
  const [showDevPass, setShowDevPass] = useState(false);
  const [devBusy, setDevBusy] = useState(false);
  const [confirmClearDevAcc, setConfirmClearDevAcc] = useState(false);

  // Staff accounts view/add/edit/delete state
  const [staffSearch, setStaffSearch] = useState("");
  const [revealedStaffPw, setRevealedStaffPw] = useState({});
  const [staffModalMode, setStaffModalMode] = useState(""); // "" | "add" | "edit"
  const [editStaff, setEditStaff] = useState(null);
  const [staffModalForm, setStaffModalForm] = useState({
    name: "",
    designation: "",
    email: "",
    phone: "",
    password: "",
    active: true,
    modulePermissions: {},
    dashboardWidgets: [],
  });
  const [showStaffModalPw, setShowStaffModalPw] = useState(false);
  const [staffBusy, setStaffBusy] = useState(false);
  const [confirmDelStaffId, setConfirmDelStaffId] = useState("");

  // Student accounts view/add/edit/delete state
  const [stuSearch, setStuSearch] = useState("");
  const [revealedStuPw, setRevealedStuPw] = useState({});
  const [stuModalMode, setStuModalMode] = useState(""); // "" | "add" | "edit"
  const [editStuCred, setEditStuCred] = useState(null);
  const [stuModalForm, setStuModalForm] = useState({
    userId: "",
    name: "",
    cls: "",
    section: "ক",
    year: "2026",
    password: "",
  });
  const [showStuModalPw, setShowStuModalPw] = useState(false);
  const [stuBusy, setStuBusy] = useState(false);
  const [confirmDelStuId, setConfirmDelStuId] = useState("");

  const copyText = (val, labelBn, labelEn) => {
    const s = String(val || "").trim();
    if (!s) return;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(s).then(() => {
        toast && toast(L(`${labelBn} কপি হয়েছে`, `${labelEn} copied`));
      }).catch(() => {});
    }
  };

  const loadAllAccounts = async (showNotice = false) => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch("/api/developer/accounts", {
        headers: { Authorization: "Bearer " + authToken },
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        if (json.masterAccount) {
          setMasterInfo(json.masterAccount);
          setMasterEmailInput(json.masterAccount.email || "sizu111@gmail.com");
        }
        if (json.developerAccount) {
          setDevInfo(json.developerAccount);
          setDevEmailInput(json.developerAccount.email || user?.id || "");
        }
        if (Array.isArray(json.staffAccounts) && onStaffAccountsChange) {
          onStaffAccountsChange(json.staffAccounts);
        }
        if (Array.isArray(json.studentAccounts)) {
          setStudentAccounts(json.studentAccounts);
        }
        if (showNotice && toast) {
          toast(L("সব অ্যাকাউন্টস তালিকা আপডেট হয়েছে", "All accounts refreshed"));
        }
      } else if (showNotice && toast) {
        toast(json.message || L("অ্যাকাউন্ট তথ্য লোড করা যায়নি", "Failed to load accounts"), true);
      }
    } catch {
      if (showNotice && toast) toast(L("সার্ভারের সাথে সংযোগ করা যায়নি", "Server connection failed"), true);
    } finally {
      setLoading(false);
    }
  };

  const loadDevProfile = async () => {
    if (!authToken || !canManageDevProfile) return;
    try {
      const res = await fetch("/api/developer/profile", {
        headers: { Authorization: "Bearer " + authToken },
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok && json.profile) {
        const clean = pickDevProfileForm(json.profile);
        setDevProfileForm(clean);
        if (setData) {
          setData(prev => ({ ...prev, settings: { ...(prev.settings || {}), ...clean } }));
        }
      }
    } catch {
      // Fallback to data.settings
    }
  };

  useEffect(() => {
    loadAllAccounts(false);
    loadDevProfile();
  }, [authToken]);

  // --- Website Favicon Handlers ---
  const handleFaviconUpload = async e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast && toast(L("আইকনের আকার ৫MB-এর বেশি হতে পারবে না", "Favicon file must be under 5MB"), true);
      return;
    }
    setFaviconBusy(true);
    try {
      const dataUrl = await readFaviconFile(file);
      const res = await fetch("/api/school/favicon", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + authToken,
        },
        body: JSON.stringify({ faviconUrl: dataUrl }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("ফ্যাভিকন আপলোড করা যায়নি", "Failed to save favicon"), true);
        return;
      }
      const nextUrl = json.faviconUrl || dataUrl;
      if (onSaveSettings) {
        await onSaveSettings({ faviconUrl: nextUrl }, { brandingPatch: true, skipServerSync: true });
      } else if (setData) {
        setData(prev => ({ ...prev, settings: { ...(prev.settings || {}), faviconUrl: nextUrl } }));
      }
      toast && toast(L("ওয়েবসাইটের Favicon সফলভাবে আপডেট হয়েছে", "Website favicon updated"));
    } catch {
      toast && toast(L("ফাইলটি পড়া বা সংরক্ষণ করা যায়নি", "Could not read or save favicon file"), true);
    } finally {
      setFaviconBusy(false);
    }
  };

  const handleFaviconRemove = async () => {
    setFaviconBusy(true);
    try {
      const res = await fetch("/api/school/favicon", {
        method: "DELETE",
        headers: { Authorization: "Bearer " + authToken },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("ফ্যাভিকন মুছে ফেলা যায়নি", "Could not remove favicon"), true);
        return;
      }
      if (onSaveSettings) {
        await onSaveSettings({ faviconUrl: "" }, { brandingPatch: true, skipServerSync: true });
      } else if (setData) {
        setData(prev => ({ ...prev, settings: { ...(prev.settings || {}), faviconUrl: "" } }));
      }
      toast && toast(L("ওয়েবসাইটের কাস্টম Favicon সরানো হয়েছে", "Website custom favicon removed"));
    } catch {
      toast && toast(L("সার্ভার ত্রুটি", "Server error"), true);
    } finally {
      setFaviconBusy(false);
    }
  };

  // --- Website Header Logo Handlers ---
  const handleHeaderLogoUpload = e => {
    const saveLogoUrl = async url => {
      setHeaderLogoBusy(true);
      try {
        const res = await fetch("/api/school/header-logo", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + authToken,
          },
          body: JSON.stringify({ headerLogo: url }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
          toast && toast(json.message || L("হেডার লোগো আপলোড করা যায়নি", "Failed to save header logo"), true);
          return;
        }
        const nextUrl = json.headerLogo || url;
        if (onSaveSettings) {
          await onSaveSettings({ headerLogo: nextUrl }, { brandingPatch: true, skipServerSync: true });
        } else if (setData) {
          setData(prev => ({ ...prev, settings: { ...(prev.settings || {}), headerLogo: nextUrl } }));
        }
        toast && toast(L("প্রতিষ্ঠানের হেডার লোগো সফলভাবে আপলোড হয়েছে", "Institution header logo updated"));
      } catch {
        toast && toast(L("সার্ভার ত্রুটি", "Server error"), true);
      } finally {
        setHeaderLogoBusy(false);
      }
    };
    if (onPhoto) {
      onPhoto(e, saveLogoUrl, { maxSide: 512 });
      return;
    }
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file || file.size > 5 * 1024 * 1024) return;
    readFaviconFile(file).then(saveLogoUrl).catch(() => {});
  };

  const handleHeaderLogoRemove = async () => {
    setHeaderLogoBusy(true);
    try {
      const res = await fetch("/api/school/header-logo", {
        method: "DELETE",
        headers: { Authorization: "Bearer " + authToken },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("হেডার লোগো মুছে ফেলা যায়নি", "Could not remove header logo"), true);
        return;
      }
      if (onSaveSettings) {
        await onSaveSettings({ headerLogo: "" }, { brandingPatch: true, skipServerSync: true });
      } else if (setData) {
        setData(prev => ({ ...prev, settings: { ...(prev.settings || {}), headerLogo: "" } }));
      }
      toast && toast(L("প্রতিষ্ঠানের হেডার লোগো সরানো হয়েছে", "Institution header logo removed"));
    } catch {
      toast && toast(L("সার্ভার ত্রুটি", "Server error"), true);
    } finally {
      setHeaderLogoBusy(false);
    }
  };

  // --- Footer Developer Profile Handlers ---
  const applySavedDevProfile = profileObj => {
    const clean = pickDevProfileForm(profileObj);
    setDevProfileForm(clean);
    if (setData) {
      setData(prev => ({
        ...prev,
        settings: {
          ...(prev.settings || {}),
          ...clean,
        },
      }));
    }
  };

  const saveDevFooterProfile = async e => {
    if (e && e.preventDefault) e.preventDefault();
    if (!canManageDevProfile) {
      toast && toast(L("শুধুমাত্র ডেভেলপার বা মাস্টার অ্যাডমিন এই তথ্য পরিবর্তন করতে পারবেন।", "Only Master Admin or Developer can edit this info."), true);
      return;
    }
    setDevProfileBusy(true);
    try {
      const res = await fetch("/api/developer/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + authToken,
        },
        body: JSON.stringify({ profile: devProfileForm }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("ডেভেলপার তথ্য সংরক্ষণ করা যায়নি", "Could not save developer profile"), true);
        return;
      }
      applySavedDevProfile(json.profile);
      toast && toast(L("ডেভেলপারের তথ্য ও ছবি ফুটারে আপডেট হয়েছে", "Developer profile & photo updated in footer"));
    } catch {
      toast && toast(L("সার্ভারের সাথে সংযোগ করা যায়নি", "Server connection failed"), true);
    } finally {
      setDevProfileBusy(false);
    }
  };

  const deleteDevFooterProfile = async mode => {
    if (!canManageDevProfile) {
      toast && toast(L("শুধুমাত্র ডেভেলপার বা মাস্টার অ্যাডমিন মুছতে পারবেন।", "Only Master Admin or Developer can delete this info."), true);
      return;
    }
    setDevProfileBusy(true);
    try {
      const res = await fetch("/api/developer/profile", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + authToken,
        },
        body: JSON.stringify({ mode }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("মুছে ফেলা যায়নি", "Failed to update"), true);
        return;
      }
      applySavedDevProfile(json.profile);
      setConfirmClearDevProfile(false);
      if (mode === "photo") {
        toast && toast(L("ডেভেলপারের ছবি মুছে ফেলা হয়েছে", "Developer photo deleted"));
      } else if (mode === "reset") {
        toast && toast(L("ডেভেলপারের ডিফল্ট তথ্য রিস্টোর হয়েছে", "Developer defaults restored"));
      } else {
        toast && toast(L("ডেভেলপারের সব তথ্য মুছে ফেলা হয়েছে", "All developer info cleared"));
      }
    } catch {
      toast && toast(L("সার্ভার ত্রুটি", "Server error"), true);
    } finally {
      setDevProfileBusy(false);
    }
  };

  const handleDevPhotoPick = e => {
    if (!canManageDevProfile) return;
    if (onPhoto) {
      onPhoto(e, url => {
        setDevProfileForm(prev => ({ ...prev, devPhoto: url }));
        toast && toast(L("ছবি নির্বাচন হয়েছে — সংরক্ষণ করতে 'তথ্য সংরক্ষণ করুন' চাপুন", "Photo selected — click Save to update footer"));
      });
      return;
    }
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file || file.size > 5 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setDevProfileForm(prev => ({ ...prev, devPhoto: reader.result }));
      }
    };
    reader.readAsDataURL(file);
  };

  const studentByUserId = useMemo(() => {
    const map = new Map();
    (data?.students || []).forEach(s => {
      if (s?.studentUserId) map.set(String(s.studentUserId).toUpperCase(), s);
    });
    return map;
  }, [data?.students]);

  const admByUserId = useMemo(() => {
    const map = new Map();
    (data?.admissions || []).forEach(a => {
      if (a?.studentUserId) map.set(String(a.studentUserId).toUpperCase(), a);
    });
    return map;
  }, [data?.admissions]);

  const mergedStudents = useMemo(() => {
    return studentAccounts.map(acc => {
      const uid = String(acc.userId || "").toUpperCase();
      const stu = studentByUserId.get(uid) || (data?.students || []).find(s => s.id === acc.linkedStudentId) || null;
      const adm = admByUserId.get(uid) || (data?.admissions || []).find(a => a.id === acc.admissionId) || null;
      return {
        ...acc,
        name: stu?.name || adm?.name || acc.name || "—",
        cls: stu?.cls || adm?.cls || acc.cls || "—",
        section: stu?.section || adm?.section || acc.section || "ক",
        roll: stu?.roll || adm?.assignedRoll || "",
        phone: stu?.phone || adm?.phone || "",
        photo: safePhoto(stu?.photo || adm?.studentPhotoUrl || ""),
        linkedStudent: stu,
      };
    });
  }, [studentAccounts, studentByUserId, admByUserId, data?.students, data?.admissions]);

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return staffAccounts;
    return staffAccounts.filter(a =>
      [a.name, a.designation, a.email, a.phone].some(v => String(v || "").toLowerCase().includes(q))
    );
  }, [staffAccounts, staffSearch]);

  const filteredStudents = useMemo(() => {
    const q = stuSearch.trim().toLowerCase();
    if (!q) return mergedStudents;
    return mergedStudents.filter(s =>
      [s.userId, s.name, s.cls, s.section, s.phone, s.roll].some(v => String(v || "").toLowerCase().includes(q))
    );
  }, [mergedStudents, stuSearch]);

  // --- Master Admin Account CRUD ---
  const saveMasterAccount = async e => {
    e.preventDefault();
    const cleanEmail = masterEmailInput.trim().toLowerCase();
    if (!cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      toast && toast(L("সঠিক মাস্টার অ্যাডমিন ইমেইল (User ID) দিন", "Please enter a valid Master Admin email"), true);
      return;
    }
    if (!masterInfo.configured && (!masterNewPass || masterNewPass.length < 6)) {
      toast && toast(L("নতুন মাস্টার অ্যাডমিন তৈরি করতে কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন", "Enter a 6+ char password to create Master Admin"), true);
      return;
    }
    if (masterNewPass && masterNewPass.length < 6) {
      toast && toast(L("নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে", "Password must be at least 6 characters"), true);
      return;
    }
    setMasterBusy(true);
    try {
      const res = await fetch("/api/developer/master-account", {
        method: masterInfo.configured ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
        body: JSON.stringify({
          email: cleanEmail,
          ...(masterNewPass ? { newPassword: masterNewPass } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("মাস্টার অ্যাডমিন তথ্য আপডেট করা যায়নি", "Could not update Master Admin account"), true);
        return;
      }
      setMasterNewPass("");
      setMasterInfo(prev => ({
        ...prev,
        email: json.email || cleanEmail,
        passwordPlain: json.passwordPlain !== undefined ? json.passwordPlain : prev.passwordPlain,
        configured: true,
        updatedAt: json.updatedAt || new Date().toISOString(),
      }));
      toast && toast(L("মাস্টার অ্যাডমিন ইউজার আইডি ও পাসওয়ার্ড সংরক্ষণ হয়েছে", "Master Admin User ID & Password saved"));
    } catch {
      toast && toast(L("সার্ভার ত্রুটি", "Server error"), true);
    } finally {
      setMasterBusy(false);
    }
  };

  const clearMasterAccount = async () => {
    setMasterBusy(true);
    try {
      const res = await fetch("/api/developer/master-account", {
        method: "DELETE",
        headers: { Authorization: "Bearer " + authToken },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("মুছে ফেলা যায়নি", "Could not clear Master Admin account"), true);
        return;
      }
      setConfirmClearMaster(false);
      setMasterInfo(prev => ({
        ...prev,
        passwordPlain: "",
        configured: false,
        updatedAt: new Date().toISOString(),
      }));
      toast && toast(L("মাস্টার অ্যাডমিন লগইন মুছে ফেলা হয়েছে — নতুন করে সেট করতে পারবেন", "Master Admin credentials deleted"));
    } catch {
      toast && toast(L("সার্ভার ত্রুটি", "Server error"), true);
    } finally {
      setMasterBusy(false);
    }
  };

  // --- Developer Account CRUD ---
  const saveDevAccount = async e => {
    e.preventDefault();
    if (!devEmailInput.trim() || !/^\S+@\S+\.\S+$/.test(devEmailInput.trim())) {
      toast && toast(L("সঠিক ইমেইল দিন", "Please enter a valid email"), true);
      return;
    }
    if (!devInfo.configured && (!devNewPass || devNewPass.length < 6)) {
      toast && toast(L("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে", "Password must be at least 6 characters"), true);
      return;
    }
    if (devNewPass && devNewPass.length < 6) {
      toast && toast(L("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে", "Password must be at least 6 characters"), true);
      return;
    }
    setDevBusy(true);
    try {
      const res = await fetch("/api/developer/developer-account", {
        method: devInfo.configured ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
        body: JSON.stringify({
          email: devEmailInput.trim(),
          ...(devNewPass ? { newPassword: devNewPass } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("আপডেট করা যায়নি", "Could not update Developer account"), true);
        return;
      }
      setDevNewPass("");
      setDevInfo(prev => ({
        ...prev,
        email: json.email || devEmailInput.trim(),
        passwordPlain: json.passwordPlain !== undefined ? json.passwordPlain : prev.passwordPlain,
        configured: true,
        updatedAt: json.updatedAt || new Date().toISOString(),
      }));
      if (json.token && json.user && onUpdateSession) {
        onUpdateSession(json.token, json.user);
      }
      toast && toast(L("ডেভেলপার অ্যাকাউন্ট তথ্য আপডেট হয়েছে", "Developer account updated"));
    } catch {
      toast && toast(L("সার্ভার ত্রুটি", "Server error"), true);
    } finally {
      setDevBusy(false);
    }
  };

  const clearDeveloperAccount = async () => {
    setDevBusy(true);
    try {
      const res = await fetch("/api/developer/developer-account", {
        method: "DELETE",
        headers: { Authorization: "Bearer " + authToken },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("মুছে ফেলা যায়নি", "Could not clear Developer account"), true);
        return;
      }
      setConfirmClearDevAcc(false);
      setDevInfo(prev => ({
        ...prev,
        passwordPlain: "",
        configured: false,
        updatedAt: new Date().toISOString(),
      }));
      toast && toast(L("ডেভেলপার পাসওয়ার্ড ডাটাবেস থেকে রিসেট হয়েছে — উপরের ফর্ম থেকে নতুন পাসওয়ার্ড সেট করতে পারবেন", "Developer DB credentials reset — you can set a new one above"));
    } catch {
      toast && toast(L("সার্ভার ত্রুটি", "Server error"), true);
    } finally {
      setDevBusy(false);
    }
  };

  // --- Staff / Admin Accounts CRUD ---
  const openAddStaff = () => {
    setEditStaff(null);
    setStaffModalMode("add");
    setShowStaffModalPw(true);
    setStaffModalForm({
      name: "",
      designation: "",
      email: "",
      phone: "",
      password: "",
      active: true,
      modulePermissions: { dashboard: "view", students: "view_edit", attendance: "view_edit", results: "view_edit" },
      dashboardWidgets: [...ALL_DASHBOARD_WIDGET_IDS],
    });
  };

  const openEditStaff = acc => {
    setEditStaff(acc);
    setStaffModalMode("edit");
    setShowStaffModalPw(Boolean(acc.passwordPlain));
    setStaffModalForm({
      name: acc.name || "",
      designation: acc.designation || "",
      email: acc.email || "",
      phone: acc.phone || "",
      password: acc.passwordPlain || "",
      active: acc.active !== false,
      modulePermissions: acc.modulePermissions && typeof acc.modulePermissions === "object" ? { ...acc.modulePermissions } : {},
      dashboardWidgets: Array.isArray(acc.dashboardWidgets)
        ? normalizeDashboardWidgetsList(acc.dashboardWidgets)
        : [],
    });
  };

  const applyStaffPermPreset = level => {
    if (!level) {
      setStaffModalForm(f => ({ ...f, modulePermissions: {}, dashboardWidgets: [] }));
      return;
    }
    const next = {};
    ASSIGNABLE_MODULES.forEach(m => {
      next[m.id] = level;
    });
    setStaffModalForm(f => ({
      ...f,
      modulePermissions: next,
      dashboardWidgets:
        Array.isArray(f.dashboardWidgets) && f.dashboardWidgets.length > 0
          ? f.dashboardWidgets
          : [...ALL_DASHBOARD_WIDGET_IDS],
    }));
  };

  const saveStaffModal = async e => {
    e.preventDefault();
    const isAdd = staffModalMode === "add";
    if (!staffModalForm.name.trim() || !staffModalForm.designation.trim() || !staffModalForm.email.trim()) {
      toast && toast(L("নাম, পদবী ও ইমেইল দিন", "Name, designation, and email are required"), true);
      return;
    }
    if (isAdd && (!staffModalForm.password || staffModalForm.password.length < 6)) {
      toast && toast(L("নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে", "Password must be at least 6 characters"), true);
      return;
    }
    if (!isAdd && staffModalForm.password && staffModalForm.password.length < 6) {
      toast && toast(L("নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে", "Password must be at least 6 characters"), true);
      return;
    }
    setStaffBusy(true);
    try {
      const url = isAdd
        ? "/api/school/staff-accounts"
        : "/api/school/staff-accounts/" + encodeURIComponent(editStaff.id);
      const method = isAdd ? "POST" : "PATCH";
      const pwChanged = isAdd
        ? Boolean(staffModalForm.password)
        : Boolean(staffModalForm.password) && staffModalForm.password !== (editStaff?.passwordPlain || "");
      const body = {
        name: staffModalForm.name.trim(),
        designation: staffModalForm.designation.trim(),
        email: staffModalForm.email.trim(),
        phone: staffModalForm.phone.trim(),
        active: staffModalForm.active,
        modulePermissions: staffModalForm.modulePermissions,
        dashboardWidgets:
          staffModalForm.modulePermissions && staffModalForm.modulePermissions.dashboard
            ? normalizeDashboardWidgetsList(staffModalForm.dashboardWidgets) || []
            : [],
        ...(pwChanged
          ? isAdd
            ? { password: staffModalForm.password }
            : { newPassword: staffModalForm.password }
          : {}),
      };
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("স্টাফ তথ্য সংরক্ষণ করা যায়নি", "Could not save staff account"), true);
        return;
      }
      setStaffModalMode("");
      setEditStaff(null);
      await loadAllAccounts(false);
      toast && toast(isAdd ? L("নতুন স্টাফ/অ্যাডমিন লগইন তৈরি হয়েছে", "Staff/Admin account created") : L("স্টাফ অ্যাকাউন্ট আপডেট হয়েছে", "Staff account updated"));
    } catch {
      toast && toast(L("সার্ভার ত্রুটি", "Server error"), true);
    } finally {
      setStaffBusy(false);
    }
  };

  const toggleStaffActive = async acc => {
    try {
      const res = await fetch("/api/school/staff-accounts/" + encodeURIComponent(acc.id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
        body: JSON.stringify({ active: acc.active === false }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        await loadAllAccounts(false);
        toast && toast(json.account?.active ? L("অ্যাকাউন্ট সক্রিয় করা হয়েছে", "Account activated") : L("অ্যাকাউন্ট স্থগিত করা হয়েছে", "Account suspended"));
      }
    } catch {
      toast && toast(L("সার্ভার ত্রুটি", "Server error"), true);
    }
  };

  const deleteStaffAccount = async id => {
    try {
      const res = await fetch("/api/school/staff-accounts/" + encodeURIComponent(id), {
        method: "DELETE",
        headers: { Authorization: "Bearer " + authToken },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("মুছে ফেলা যায়নি", "Could not delete account"), true);
        return;
      }
      if (onStaffAccountsChange) {
        onStaffAccountsChange(staffAccounts.filter(x => x.id !== id));
      }
      setConfirmDelStaffId("");
      toast && toast(L("স্টাফ অ্যাকাউন্ট মুছে ফেলা হয়েছে", "Staff account deleted"));
    } catch {
      toast && toast(L("সার্ভার ত্রুটি", "Server error"), true);
    }
  };

  // --- Student Portal Accounts CRUD ---
  const openAddStudentCred = () => {
    setEditStuCred(null);
    setStuModalMode("add");
    setShowStuModalPw(true);
    setStuModalForm({
      userId: "",
      name: "",
      cls: "",
      section: "ক",
      year: "2026",
      password: "",
    });
  };

  const openEditStudentCred = stu => {
    setEditStuCred(stu);
    setStuModalMode("edit");
    setShowStuModalPw(false);
    setStuModalForm({
      userId: stu.userId || "",
      name: stu.name === "—" ? "" : stu.name || "",
      cls: stu.cls === "—" ? "" : stu.cls || "",
      section: stu.section || "ক",
      year: stu.year || "",
      password: "",
    });
  };

  const saveStudentModal = async e => {
    e.preventDefault();
    const isAdd = stuModalMode === "add";
    const cleanUid = stuModalForm.userId.trim().toUpperCase();
    if (!cleanUid || !/^[A-Z0-9_-]{3,40}$/.test(cleanUid)) {
      toast && toast(L("সঠিক ইউজার আইডি দিন (৩-৪০ অক্ষর: A-Z, 0-9, _, -)", "Enter valid User ID (3-40 chars: A-Z, 0-9, _, -)"), true);
      return;
    }
    if (isAdd && (!stuModalForm.password || stuModalForm.password.length < 4)) {
      toast && toast(L("পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে", "Password must be at least 4 characters"), true);
      return;
    }
    if (!isAdd && stuModalForm.password && stuModalForm.password.length < 4) {
      toast && toast(L("নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে", "Password must be at least 4 characters"), true);
      return;
    }
    setStuBusy(true);
    try {
      if (isAdd) {
        const res = await fetch("/api/school/student-credentials", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
          body: JSON.stringify({
            studentUserId: cleanUid,
            newPassword: stuModalForm.password,
            name: stuModalForm.name.trim(),
            cls: stuModalForm.cls.trim(),
            section: stuModalForm.section.trim(),
            year: stuModalForm.year.trim() || "2026",
            directActive: true,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
          toast && toast(json.message || L("শিক্ষার্থী অ্যাকাউন্ট তৈরি করা যায়নি", "Could not create student account"), true);
          return;
        }
        setStuModalMode("");
        await loadAllAccounts(false);
        toast && toast(L("নতুন শিক্ষার্থী লগইন তৈরি হয়েছে", "Student login created"));
      } else if (editStuCred) {
        const oldUid = editStuCred.userId;
        const res = await fetch("/api/school/student-credentials/" + encodeURIComponent(oldUid), {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
          body: JSON.stringify({
            newUserId: cleanUid,
            name: stuModalForm.name.trim(),
            cls: stuModalForm.cls.trim(),
            section: stuModalForm.section.trim(),
            year: stuModalForm.year.trim(),
            ...(stuModalForm.password ? { newPassword: stuModalForm.password } : {}),
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
          toast && toast(json.message || L("শিক্ষার্থী অ্যাকাউন্ট আপডেট করা যায়নি", "Failed to update student account"), true);
          return;
        }
        if (editStuCred.linkedStudent && setData) {
          const lid = editStuCred.linkedStudent.id;
          setData(prev => ({
            ...prev,
            students: (prev.students || []).map(x => x.id === lid ? {
              ...x,
              ...(cleanUid ? { studentUserId: cleanUid } : {}),
              ...(stuModalForm.name.trim() ? { name: stuModalForm.name.trim() } : {}),
              ...(stuModalForm.cls.trim() ? { cls: stuModalForm.cls.trim() } : {}),
              ...(stuModalForm.section.trim() ? { section: stuModalForm.section.trim() } : {}),
            } : x),
          }));
        }
        setStuModalMode("");
        setEditStuCred(null);
        await loadAllAccounts(false);
        toast && toast(L("শিক্ষার্থী অ্যাকাউন্ট ও পাসওয়ার্ড আপডেট হয়েছে", "Student account updated"));
      }
    } catch {
      toast && toast(L("সার্ভার ত্রুটি", "Server error"), true);
    } finally {
      setStuBusy(false);
    }
  };

  const deleteStudentCred = async userId => {
    try {
      const res = await fetch("/api/school/student-credentials/" + encodeURIComponent(userId), {
        method: "DELETE",
        headers: { Authorization: "Bearer " + authToken },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("মুছে ফেলা যায়নি", "Could not delete student login"), true);
        return;
      }
      setStudentAccounts(prev => prev.filter(x => x.userId !== userId));
      setConfirmDelStuId("");
      toast && toast(L("শিক্ষার্থী লগইন অ্যাকাউন্ট মুছে ফেলা হয়েছে", "Student login account deleted"));
    } catch {
      toast && toast(L("সার্ভার ত্রুটি", "Server error"), true);
    }
  };

  const currentFaviconSrc =
    safeFaviconHref(data?.settings?.faviconUrl) ||
    safeFaviconHref(data?.settings?.idLogo) ||
    DEFAULT_FAVICON_SVG_URL;
  const hasCustomFavicon = Boolean(safeFaviconHref(data?.settings?.faviconUrl));
  const currentHeaderLogoSrc = safeFaviconHref(data?.settings?.headerLogo);

  return (
    <div className="dev-section-card">
      <div className="dev-section-head">
        <h3>👑 {L("ডেভেলপার কন্ট্রোল — সকল লগইন অ্যাকাউন্ট ও ওয়েবসাইট ফ্যাভিকন", "Developer Control — All Login Accounts & Website Favicon")}</h3>
        <button type="button" className="mini-btn" onClick={() => loadAllAccounts(true)} disabled={loading}>
          {loading ? L("লোড হচ্ছে…", "Refreshing…") : `↻ ${L("তালিকা রিফ্রেশ", "Refresh Accounts")}`}
        </button>
      </div>

      <div className="role-tabs four" style={{ marginBottom: 14 }}>
        <button type="button" className={tab === "system" ? "on" : ""} onClick={() => setTab("system")}>
          👑 {L("মাস্টার অ্যাডমিন ও ফ্যাভিকন", "Master Admin & Favicon")}
        </button>
        <button type="button" className={tab === "devprofile" ? "on" : ""} onClick={() => setTab("devprofile")}>
          💻 {L("ডেভেলপার প্রোফাইল ও ছবি", "Developer Profile & Photo")}
        </button>
        <button type="button" className={tab === "staff" ? "on" : ""} onClick={() => setTab("staff")}>
          🪪 {L(`শিক্ষক, স্টাফ ও অ্যাডমিন (${fmtNum(staffAccounts.length, lang)})`, `Staff & Admin (${staffAccounts.length})`)}
        </button>
        <button type="button" className={tab === "students" ? "on" : ""} onClick={() => setTab("students")}>
          🎓 {L(`শিক্ষার্থী পোর্টাল (${fmtNum(studentAccounts.length, lang)})`, `Student Portal (${studentAccounts.length})`)}
        </button>
      </div>

      {tab === "system" && (
        <div style={{ display: "grid", gap: 14 }}>
          {/* Website Header Logo & Favicon Card */}
          <div className="card" style={{ borderTop: "4px solid #0ea5e9", display: "grid", gap: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", paddingBottom: 12, borderBottom: "1px dashed var(--line)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                {currentHeaderLogoSrc ? (
                  <img
                    src={currentHeaderLogoSrc}
                    alt={L("প্রতিষ্ঠানের হেডার লোগো", "Institution Header Logo")}
                    style={{ width: 46, height: 46, objectFit: "contain", borderRadius: 12, border: "1px solid var(--line)", background: "#fff", padding: 4 }}
                  />
                ) : (
                  <div style={{ width: 46, height: 46, borderRadius: 12, border: "1px dashed var(--line)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, background: "rgba(37,99,235,0.06)" }}>🎓</div>
                )}
                <div>
                  <h4 style={{ margin: 0 }}>🏫 {L("হেডার লোগো", "Header Logo")}</h4>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <label className="btn btn-brand btn-sm" style={{ cursor: headerLogoBusy ? "not-allowed" : "pointer", margin: 0 }}>
                  {headerLogoBusy ? L("আপলোড হচ্ছে…", "Uploading…") : `🏫 ${L("হেডার লোগো আপলোড", "Upload Header Logo")}`}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/*"
                    disabled={headerLogoBusy}
                    onChange={handleHeaderLogoUpload}
                    style={{ display: "none" }}
                  />
                </label>
                {currentHeaderLogoSrc && (
                  <button type="button" className="mini-btn red" disabled={headerLogoBusy} onClick={handleHeaderLogoRemove}>
                    🗑 {L("রিমুভ", "Remove")}
                  </button>
                )}
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <img
                  src={currentFaviconSrc}
                  alt={L("ওয়েবসাইট ফ্যাভিকন", "Website Favicon")}
                  style={{ width: 42, height: 42, objectFit: "contain", borderRadius: 10, border: "1px solid var(--line)", background: "#fff", padding: 4 }}
                />
                <div>
                  <h4 style={{ margin: 0 }}>🌐 {L("ফ্যাভিকন", "Favicon")}</h4>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <label className="btn btn-brand btn-sm" style={{ cursor: faviconBusy ? "not-allowed" : "pointer", margin: 0 }}>
                  {faviconBusy ? L("আপলোড হচ্ছে…", "Uploading…") : `🖼 ${L("ফ্যাভিকন আপলোড", "Upload Favicon")}`}
                  <input
                    type="file"
                    accept=".ico,.png,.jpg,.jpeg,.webp,image/x-icon,image/vnd.microsoft.icon,image/png,image/jpeg,image/webp"
                    disabled={faviconBusy}
                    onChange={handleFaviconUpload}
                    style={{ display: "none" }}
                  />
                </label>
                {hasCustomFavicon && (
                  <button type="button" className="mini-btn red" disabled={faviconBusy} onClick={handleFaviconRemove}>
                    🗑 {L("রিমুভ", "Remove")}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: 14 }}>
            {/* Master Admin Card */}
            <div className="card" style={{ borderTop: "4px solid #d97706" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <h4 style={{ margin: 0 }}>★ {L("মাস্টার অ্যাডমিন লগইন প্যানেল", "Master Admin Account")}</h4>
                <span className={`pill ${masterInfo.configured ? "pill-ok" : "pill-warn"}`}>
                  {masterInfo.configured ? L("সক্রিয়", "Configured") : L("সেট করা নেই", "Not Set")}
                </span>
              </div>

              <div style={{ fontSize: 13.5, display: "grid", gap: 8, marginBottom: 12, padding: 10, borderRadius: 10, background: "rgba(217,119,6,0.06)", border: "1px solid rgba(217,119,6,0.18)" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <div>
                    <span style={{ color: "var(--muted)" }}>{L("ইউজার আইডি:", "User ID:")} </span>
                    <b style={{ fontFamily: "var(--latin)" }}>{masterInfo.email || "—"}</b>
                  </div>
                  {masterInfo.email && (
                    <button type="button" className="mini-btn" onClick={() => copyText(masterInfo.email, "ইউজার আইডি", "User ID")}>📋 Copy</button>
                  )}
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <div>
                    <span style={{ color: "var(--muted)" }}>{L("পাসওয়ার্ড:", "Password:")} </span>
                    <b style={{ fontFamily: "var(--latin)" }}>
                      {masterInfo.passwordPlain
                        ? (revealMasterStoredPw ? masterInfo.passwordPlain : "••••••••")
                        : masterInfo.configured
                        ? L("সেট করা (নিচে নতুন সেভ করলে দেখা যাবে)", "Set (update below to store)")
                        : L("সেট করা নেই", "Not Set")}
                    </b>
                  </div>
                  {masterInfo.passwordPlain && (
                    <div style={{ display: "flex", gap: 6 }}>
                      <button type="button" className="mini-btn" onClick={() => setRevealMasterStoredPw(p => !p)}>
                        {revealMasterStoredPw ? "🙈" : "👁"}
                      </button>
                      <button type="button" className="mini-btn" onClick={() => copyText(masterInfo.passwordPlain, "পাসওয়ার্ড", "Password")}>📋 Copy</button>
                    </div>
                  )}
                </div>
                {masterInfo.updatedAt && (
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>
                    {L("সর্বশেষ আপডেট:", "Last Updated:")} {fmtDate(String(masterInfo.updatedAt).slice(0, 10), lang)}
                  </div>
                )}
              </div>

              {masterInfo.envManaged ? (
                <p style={{ fontSize: 12.5, color: "var(--muted)", margin: 0 }}>
                  {L("MASTER_ADMIN_PASSWORD এনভায়রনমেন্ট ভেরিয়েবল থেকে নিয়ন্ত্রিত হচ্ছে।", "Password is managed via MASTER_ADMIN_PASSWORD environment variable.")}
                </p>
              ) : (
                <>
                  <form onSubmit={saveMasterAccount} style={{ display: "grid", gap: 8 }}>
                    <label style={{ fontSize: 12.5, fontWeight: 700 }}>{L("মাস্টার অ্যাডমিন ইউজার আইডি / ইমেইল", "Master Admin User ID / Email")}</label>
                    <input
                      type="email"
                      value={masterEmailInput}
                      onChange={e => setMasterEmailInput(e.target.value)}
                      placeholder="sizu111@gmail.com"
                    />
                    <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                      {masterInfo.configured
                        ? L("নতুন পাসওয়ার্ড (পরিবর্তন করতে চাইলে দিন)", "New Password (optional to change)")
                        : L("পাসওয়ার্ড সেট করুন (কমপক্ষে ৬ অক্ষর)", "Set Password (6+ chars)")}
                    </label>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input
                        type={showMasterPass ? "text" : "password"}
                        value={masterNewPass}
                        onChange={e => setMasterNewPass(e.target.value)}
                        placeholder={L("পাসওয়ার্ড লিখুন (৬+ অক্ষর)", "Password (6+ chars)")}
                        style={{ flex: 1 }}
                      />
                      <button type="button" className="mini-btn" onClick={() => setShowMasterPass(p => !p)}>{showMasterPass ? "🙈" : "👁"}</button>
                    </div>
                    <button type="submit" className="btn btn-brand btn-sm" disabled={masterBusy}>
                      {masterBusy
                        ? L("সেভ হচ্ছে…", "Saving…")
                        : masterInfo.configured
                        ? L("মাস্টার অ্যাডমিন আপডেট / সংরক্ষণ", "Update Master Admin")
                        : `+ ${L("মাস্টার অ্যাডমিন তৈরি করুন", "Create Master Admin")}`}
                    </button>
                  </form>
                  <div style={{ marginTop: 10 }}>
                    {confirmClearMaster ? (
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <span style={{ fontSize: 12.5, color: "var(--danger)", fontWeight: 700 }}>{L("মাস্টার অ্যাডমিন লগইন মুছে ফেলবেন?", "Delete Master Admin login?")}</span>
                        <button type="button" className="mini-btn red" onClick={clearMasterAccount} disabled={masterBusy}>{L("হ্যাঁ, মুছুন", "Yes, Delete")}</button>
                        <button type="button" className="mini-btn" onClick={() => setConfirmClearMaster(false)}>{L("বাতিল", "Cancel")}</button>
                      </div>
                    ) : (
                      <button type="button" className="mini-btn red" onClick={() => setConfirmClearMaster(true)} disabled={!masterInfo.configured || masterBusy}>
                        🗑 {L("মাস্টার অ্যাডমিন ডিলিট / রিসেট", "Delete / Reset Master Login")}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Developer Account Card */}
            <div className="card" style={{ borderTop: "4px solid #4f46e5" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <h4 style={{ margin: 0 }}>⚡ {L("ডেভেলপার লগইন অ্যাকাউন্ট", "Developer Account")}</h4>
                <span className={`pill ${devInfo.configured ? "pill-ok" : "pill-warn"}`}>
                  {devInfo.configured ? L("পূর্ণ কন্ট্রোল", "Active Control") : L("সেট করা নেই", "Not Set")}
                </span>
              </div>

              <div style={{ fontSize: 13.5, display: "grid", gap: 8, marginBottom: 12, padding: 10, borderRadius: 10, background: "rgba(79,70,229,0.06)", border: "1px solid rgba(79,70,229,0.18)" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <div>
                    <span style={{ color: "var(--muted)" }}>{L("ইউজার আইডি:", "User ID:")} </span>
                    <b style={{ fontFamily: "var(--latin)" }}>{devInfo.email || "—"}</b>
                  </div>
                  {devInfo.email && (
                    <button type="button" className="mini-btn" onClick={() => copyText(devInfo.email, "ডেভেলপার আইডি", "Developer ID")}>📋 Copy</button>
                  )}
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <div>
                    <span style={{ color: "var(--muted)" }}>{L("পাসওয়ার্ড:", "Password:")} </span>
                    <b style={{ fontFamily: "var(--latin)" }}>
                      {devInfo.passwordPlain
                        ? (revealDevStoredPw ? devInfo.passwordPlain : "••••••••")
                        : devInfo.configured
                        ? L("সেট করা (নিচে আপডেট করলে দেখা যাবে)", "Set (update below to store)")
                        : L("সেট করা নেই", "Not Set")}
                    </b>
                  </div>
                  {devInfo.passwordPlain && (
                    <div style={{ display: "flex", gap: 6 }}>
                      <button type="button" className="mini-btn" onClick={() => setRevealDevStoredPw(p => !p)}>
                        {revealDevStoredPw ? "🙈" : "👁"}
                      </button>
                      <button type="button" className="mini-btn" onClick={() => copyText(devInfo.passwordPlain, "পাসওয়ার্ড", "Password")}>📋 Copy</button>
                    </div>
                  )}
                </div>
                {devInfo.updatedAt && (
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>
                    {L("সর্বশেষ আপডেট:", "Last Updated:")} {fmtDate(String(devInfo.updatedAt).slice(0, 10), lang)}
                  </div>
                )}
              </div>

              {devInfo.envManaged ? (
                <p style={{ fontSize: 12.5, color: "var(--muted)", margin: 0 }}>
                  {L("DEVELOPER_PASSWORD এনভায়রনমেন্ট ভেরিয়েবল থেকে নিয়ন্ত্রিত হচ্ছে।", "Managed via DEVELOPER_PASSWORD environment variable.")}
                </p>
              ) : (
                <>
                  <form onSubmit={saveDevAccount} style={{ display: "grid", gap: 8 }}>
                    <label style={{ fontSize: 12.5, fontWeight: 700 }}>{L("ডেভেলপার ইমেইল (ইউজার আইডি)", "Developer Email (User ID)")}</label>
                    <input
                      type="email"
                      value={devEmailInput}
                      disabled={devInfo.emailEnvPinned}
                      onChange={e => setDevEmailInput(e.target.value)}
                      placeholder={L("ডেভেলপার ইমেইল", "Developer email")}
                    />
                    <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                      {devInfo.configured
                        ? L("নতুন পাসওয়ার্ড (ঐচ্ছিক, ৬+ অক্ষর)", "New Password (optional, 6+ chars)")
                        : L("পাসওয়ার্ড সেট করুন (কমপক্ষে ৬ অক্ষর)", "Set Password (6+ chars)")}
                    </label>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input
                        type={showDevPass ? "text" : "password"}
                        value={devNewPass}
                        onChange={e => setDevNewPass(e.target.value)}
                        placeholder={L("পাসওয়ার্ড (৬+ অক্ষর)", "Password (6+ chars)")}
                        style={{ flex: 1 }}
                      />
                      <button type="button" className="mini-btn" onClick={() => setShowDevPass(p => !p)}>{showDevPass ? "🙈" : "👁"}</button>
                    </div>
                    <button type="submit" className="btn btn-brand btn-sm" disabled={devBusy}>
                      {devBusy ? L("আপডেট হচ্ছে…", "Updating…") : L("ডেভেলপার তথ্য সংরক্ষণ", "Save Developer Account")}
                    </button>
                  </form>
                  <div style={{ marginTop: 10 }}>
                    {confirmClearDevAcc ? (
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <span style={{ fontSize: 12.5, color: "var(--danger)", fontWeight: 700 }}>{L("ডেভেলপার পাসওয়ার্ড ডাটাবেস থেকে মুছবেন?", "Reset Developer DB credentials?")}</span>
                        <button type="button" className="mini-btn red" onClick={clearDeveloperAccount} disabled={devBusy}>{L("হ্যাঁ, রিসেট", "Yes, Reset")}</button>
                        <button type="button" className="mini-btn" onClick={() => setConfirmClearDevAcc(false)}>{L("বাতিল", "Cancel")}</button>
                      </div>
                    ) : (
                      <button type="button" className="mini-btn red" onClick={() => setConfirmClearDevAcc(true)} disabled={!devInfo.configured || devBusy}>
                        🗑 {L("ডেভেলপার লগইন ডিলিট / রিসেট", "Delete / Reset Developer Login")}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "devprofile" && canManageDevProfile && (() => {
        const previewPhoto = safePhoto(devProfileForm.devPhoto);
        const setField = k => e => setDevProfileForm(prev => ({ ...prev, [k]: e.target.value }));
        const initials = (devProfileForm.devNameEn || devProfileForm.devName || "DEV")
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map(w => w[0])
          .join("")
          .toUpperCase() || "DEV";
        return (
          <form onSubmit={saveDevFooterProfile} className="card" style={{ borderTop: "4px solid #2563eb" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
              <h4 style={{ margin: 0 }}>💻 {L("ফুটার ডেভেলপার প্রোফাইল", "Footer Developer Profile")}</h4>
              <span className="pill pill-ok">🔒 {L("ডেভেলপার প্যানেল", "Developer Panel")}</span>
            </div>

            <div className="dev-photo-editor-box">
              <div className="dev-photo-editor-preview">
                {previewPhoto ? (
                  <img src={previewPhoto} alt={devProfileForm.devName || "Developer"} className="dev-photo-editor-img" />
                ) : (
                  <div className="dev-photo-editor-placeholder">{initials}</div>
                )}
              </div>
              <div style={{ flex: 1, minWidth: 220, display: "grid", gap: 8 }}>
                <div style={{ fontWeight: 700, fontSize: 14, color: "var(--ink)" }}>
                  📷 {L("ডেভেলপারের ছবি আপলোড (JPG / PNG / WebP)", "Upload Developer Photo (JPG / PNG / WebP)")}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/*"
                    onChange={handleDevPhotoPick}
                    style={{ maxWidth: 280 }}
                  />
                  {previewPhoto && (
                    <button
                      type="button"
                      className="mini-btn red"
                      disabled={devProfileBusy}
                      onClick={() => deleteDevFooterProfile("photo")}
                    >
                      🗑 {L("ছবি মুছুন", "Remove Photo")}
                    </button>
                  )}
                </div>
                {photoErr && <div style={{ color: "var(--danger)", fontSize: 12.5 }}>{photoErr}</div>}
              </div>
            </div>

            <div className="form-grid" style={{ marginTop: 14 }}>
              <div>
                <label>{L("ডেভেলপারের নাম (বাংলা)", "Developer Name (Bn)")}</label>
                <input value={devProfileForm.devName} onChange={setField("devName")} placeholder="মোঃ সিজু আহমেদ" />
              </div>
              <div>
                <label>{L("ডেভেলপারের নাম (ইংরেজি)", "Developer Name (En)")}</label>
                <input value={devProfileForm.devNameEn} onChange={setField("devNameEn")} placeholder="Md. Sizu Ahmed" />
              </div>
              <div>
                <label>{L("পদবী / টাইটেল (বাংলা)", "Title / Role (Bn)")}</label>
                <input value={devProfileForm.devTitleBn} onChange={setField("devTitleBn")} placeholder="ফুল-স্ট্যাক ওয়েব ডেভেলপার" />
              </div>
              <div>
                <label>{L("পদবী / টাইটেল (ইংরেজি)", "Title / Role (En)")}</label>
                <input value={devProfileForm.devTitleEn} onChange={setField("devTitleEn")} placeholder="Full-Stack Web Developer" />
              </div>
              <div>
                <label>{L("ডেভেলপারের মোবাইল", "Developer Mobile")}</label>
                <input value={devProfileForm.devMobile} onChange={setField("devMobile")} placeholder="01711-000100" />
              </div>
              <div>
                <label>{L("ডেভেলপারের ইমেইল", "Developer Email")}</label>
                <input type="email" value={devProfileForm.devEmail} onChange={setField("devEmail")} placeholder="example@gmail.com" />
              </div>
              <div>
                <label>{L("ডেভেলপারের ঠিকানা (বাংলা)", "Developer Address (Bn)")}</label>
                <input value={devProfileForm.devAddress} onChange={setField("devAddress")} />
              </div>
              <div>
                <label>{L("ডেভেলপারের ঠিকানা (ইংরেজি)", "Developer Address (En)")}</label>
                <input value={devProfileForm.devAddressEn} onChange={setField("devAddressEn")} />
              </div>
              <div>
                <label>{L("Facebook লিংক", "Facebook URL")}</label>
                <input value={devProfileForm.devFb} onChange={setField("devFb")} placeholder="https://facebook.com/..." />
              </div>
              <div>
                <label>{L("WhatsApp লিংক", "WhatsApp URL")}</label>
                <input value={devProfileForm.devWa} onChange={setField("devWa")} placeholder="https://wa.me/8801..." />
              </div>
              <div>
                <label>{L("YouTube লিংক", "YouTube URL")}</label>
                <input value={devProfileForm.devYt} onChange={setField("devYt")} placeholder="https://youtube.com/..." />
              </div>
              <div>
                <label>{L("Instagram লিংক", "Instagram URL")}</label>
                <input value={devProfileForm.devIg} onChange={setField("devIg")} placeholder="https://instagram.com/..." />
              </div>
              <div>
                <label>{L("Telegram লিংক", "Telegram URL")}</label>
                <input value={devProfileForm.devTg} onChange={setField("devTg")} placeholder="https://t.me/..." />
              </div>
              <div>
                <label>{L("ওয়েবসাইট / GitHub লিংক", "Website / GitHub URL")}</label>
                <input value={devProfileForm.devWeb} onChange={setField("devWeb")} placeholder="https://..." />
              </div>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginTop: 16 }}>
              <button type="submit" className="btn btn-brand" disabled={devProfileBusy}>
                {devProfileBusy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : `💾 ${L("ডেভেলপার তথ্য ও ছবি সংরক্ষণ করুন", "Save Developer Info & Photo")}`}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={devProfileBusy}
                onClick={() => deleteDevFooterProfile("reset")}
              >
                ↺ {L("ডিফল্ট তথ্য রিস্টোর", "Restore Defaults")}
              </button>
              {confirmClearDevProfile ? (
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12.5, color: "var(--danger)", fontWeight: 700 }}>
                    {L("সব ডেভেলপার তথ্য ও ছবি মুছে ফেলবেন?", "Delete all developer info & photo?")}
                  </span>
                  <button
                    type="button"
                    className="mini-btn red"
                    disabled={devProfileBusy}
                    onClick={() => deleteDevFooterProfile("clear")}
                  >
                    {L("হ্যাঁ, মুছুন", "Yes, Delete All")}
                  </button>
                  <button type="button" className="mini-btn" onClick={() => setConfirmClearDevProfile(false)}>
                    {L("বাতিল", "Cancel")}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="mini-btn red"
                  disabled={devProfileBusy}
                  onClick={() => setConfirmClearDevProfile(true)}
                >
                  🗑 {L("সব তথ্য মুছুন", "Delete All Info")}
                </button>
              )}
            </div>
          </form>
        );
      })()}

      {tab === "staff" && (
        <div>
          <div style={{ display: "flex", gap: 10, justifyContent: "space-between", flexWrap: "wrap", marginBottom: 12 }}>
            <input
              value={staffSearch}
              onChange={e => setStaffSearch(e.target.value)}
              placeholder={L("নাম, পদবী, ইমেইল বা ফোন দিয়ে খুঁজুন…", "Search by name, designation, email, or phone…")}
              style={{ flex: 1, minWidth: 220, maxWidth: 380 }}
            />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  const next = !showAllHubStaffPw;
                  setShowAllHubStaffPw(next);
                  setRevealedStaffPw({});
                }}
              >
                {showAllHubStaffPw ? `🙈 ${L("সব লুকান", "Hide Passwords")}` : `👁 ${L("সব দেখুন", "Show Passwords")}`}
              </button>
              <button type="button" className="btn btn-brand btn-sm" onClick={openAddStaff}>
                + {L("নতুন স্টাফ / অ্যাডমিন লগইন যোগ", "Add Staff / Admin Login")}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenModule && onOpenModule("staff-ids")}>
                🪪 {L("পূর্ণ স্টাফ প্যানেল", "Full Staff Sheet")}
              </button>
            </div>
          </div>
          {filteredStaff.length === 0 ? (
            <p style={{ color: "var(--muted)", margin: 0 }}>{L("কোনো শিক্ষক বা স্টাফ অ্যাকাউন্ট পাওয়া যায়নি।", "No teacher or staff accounts found.")}</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{L("নাম ও পদবী", "Name & Designation")}</th>
                    <th>{L("ইমেইল (ইউজার আইডি)", "Email (User ID)")}</th>
                    <th>{L("পাসওয়ার্ড", "Password")}</th>
                    <th>{L("মোবাইল", "Phone")}</th>
                    <th>{L("অবস্থা", "Status")}</th>
                    <th>{L("মডিউল অ্যাক্সেস", "Permissions")}</th>
                    <th>{L("অ্যাকশন", "Actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStaff.map(acc => {
                    const permCount = acc.modulePermissions ? Object.keys(acc.modulePermissions).length : 0;
                    const photo = safePhoto(acc.photoUrl);
                    return (
                      <tr key={acc.id}>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            {photo && <img src={photo} alt={acc.name} style={{ width: 32, height: 32, borderRadius: 8, objectFit: "cover" }} />}
                            <div>
                              <b>{acc.name}</b>
                              <div style={{ fontSize: 12, color: "var(--muted)" }}>{tDesignation(acc.designation, lang) || acc.designation}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <b style={{ fontFamily: "var(--latin)" }}>{acc.email}</b>
                            <button type="button" className="mini-btn" onClick={() => copyText(acc.email, "ইউজার আইডি", "User ID")}>📋</button>
                          </div>
                        </td>
                        <td>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            {(() => {
                              const pwVisible =
                                revealedStaffPw[acc.id] !== undefined
                                  ? Boolean(revealedStaffPw[acc.id])
                                  : showAllHubStaffPw;
                              return (
                                <>
                                  <span style={{ fontFamily: "var(--latin)", fontSize: 12.5, fontWeight: 600 }}>
                                    {acc.passwordPlain ? (pwVisible ? acc.passwordPlain : "••••••") : L("এডিট করে সেট করুন", "Edit to set")}
                                  </span>
                                  {acc.passwordPlain && (
                                    <>
                                      <button
                                        type="button"
                                        className="mini-btn"
                                        onClick={() => setRevealedStaffPw(prev => ({ ...prev, [acc.id]: !pwVisible }))}
                                      >
                                        {pwVisible ? "🙈" : "👁"}
                                      </button>
                                      <button
                                        type="button"
                                        className="mini-btn"
                                        onClick={() => copyText(acc.passwordPlain, "পাসওয়ার্ড", "Password")}
                                      >
                                        📋
                                      </button>
                                    </>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        </td>
                        <td>{fmtNum(acc.phone || "—", lang)}</td>
                        <td>
                          <span className={`pill ${acc.active !== false ? "pill-ok" : "pill-bad"}`}>
                            {acc.active !== false ? L("সক্রিয়", "Active") : L("স্থগিত", "Suspended")}
                          </span>
                        </td>
                        <td>
                          <span className="pill pill-info">{fmtNum(permCount, lang)} {L("টি মডিউল", "modules")}</span>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                            <EditHistoryBadge
                              collectionKey="staffAccounts"
                              recordId={acc.id}
                              label={acc.name || acc.id}
                            />
                            <button type="button" className="mini-btn" onClick={() => openEditStaff(acc)}>✏ {L("এডিট", "Edit")}</button>
                            <button type="button" className="mini-btn" onClick={() => toggleStaffActive(acc)}>
                              {acc.active !== false ? L("⏸ স্থগিত", "Suspend") : L("▶ সক্রিয়", "Activate")}
                            </button>
                            {confirmDelStaffId === acc.id ? (
                              <>
                                <button type="button" className="mini-btn red" onClick={() => deleteStaffAccount(acc.id)}>{L("নিশ্চিত মুছুন", "Confirm")}</button>
                                <button type="button" className="mini-btn" onClick={() => setConfirmDelStaffId("")}>{L("বাতিল", "Cancel")}</button>
                              </>
                            ) : (
                              <button type="button" className="mini-btn red" onClick={() => setConfirmDelStaffId(acc.id)}>🗑 {L("ডিলিট", "Delete")}</button>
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
      )}

      {tab === "students" && (
        <div>
          <div style={{ display: "flex", gap: 10, justifyContent: "space-between", flexWrap: "wrap", marginBottom: 12 }}>
            <input
              value={stuSearch}
              onChange={e => setStuSearch(e.target.value)}
              placeholder={L("আইডি, নাম, শ্রেণি বা মোবাইল নম্বর দিয়ে খুঁজুন…", "Search by ID, name, class, or phone…")}
              style={{ flex: 1, minWidth: 220, maxWidth: 380 }}
            />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-brand btn-sm" onClick={openAddStudentCred}>
                + {L("নতুন শিক্ষার্থী লগইন যোগ", "Add Student Login")}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenModule && onOpenModule("students")}>
                🎓 {L("শিক্ষার্থী তালিকা শীট", "Students Sheet")}
              </button>
            </div>
          </div>
          {filteredStudents.length === 0 ? (
            <p style={{ color: "var(--muted)", margin: 0 }}>{L("কোনো শিক্ষার্থী লগইন অ্যাকাউন্ট পাওয়া যায়নি।", "No student portal accounts found.")}</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{L("ইউজার আইডি", "User ID")}</th>
                    <th>{L("নাম ও শ্রেণি", "Name & Class")}</th>
                    <th>{L("মোবাইল", "Phone")}</th>
                    <th>{L("পাসওয়ার্ড", "Password")}</th>
                    <th>{L("সাল", "Year")}</th>
                    <th>{L("অ্যাকশন", "Actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map(stu => {
                    const isShown = Boolean(revealedStuPw[stu.userId]);
                    return (
                      <tr key={stu.userId}>
                        <td>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                            <b style={{ fontFamily: "var(--latin)" }}>{stu.userId}</b>
                            <button type="button" className="mini-btn" onClick={() => copyText(stu.userId, "ইউজার আইডি", "User ID")}>📋</button>
                          </div>
                        </td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            {stu.photo && <img src={stu.photo} alt={stu.name} style={{ width: 30, height: 30, borderRadius: 8, objectFit: "cover" }} />}
                            <div>
                              <b>{stu.name}</b>
                              <div style={{ fontSize: 12, color: "var(--muted)" }}>
                                {tClass(stu.cls, lang)} ({tSection(stu.section, lang)}){stu.roll ? ` · ${L("রোল", "Roll")}: ${fmtNum(stu.roll, lang)}` : ""}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>{fmtNum(stu.phone || "—", lang)}</td>
                        <td>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <span style={{ fontFamily: "var(--latin)", fontSize: 12.5 }}>
                              {stu.passwordPlain ? (isShown ? stu.passwordPlain : "••••••") : L("সেট করা", "Set")}
                            </span>
                            {stu.passwordPlain && (
                              <>
                                <button
                                  type="button"
                                  className="mini-btn"
                                  onClick={() => setRevealedStuPw(prev => ({ ...prev, [stu.userId]: !prev[stu.userId] }))}
                                >
                                  {isShown ? "🙈" : "👁"}
                                </button>
                                <button
                                  type="button"
                                  className="mini-btn"
                                  onClick={() => copyText(stu.passwordPlain, "পাসওয়ার্ড", "Password")}
                                >
                                  📋
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                        <td>{stu.year ? fmtYear(stu.year, lang) : "—"}</td>
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button type="button" className="mini-btn" onClick={() => openEditStudentCred(stu)}>✏ {L("এডিট / আইডি / পাসওয়ার্ড", "Edit ID / Password")}</button>
                            {stu.linkedStudent && onEditStudentRecord && (
                              <button type="button" className="mini-btn" onClick={() => onEditStudentRecord(stu.linkedStudent)}>📋 {L("সম্পূর্ণ তথ্য", "Full Profile")}</button>
                            )}
                            {confirmDelStuId === stu.userId ? (
                              <>
                                <button type="button" className="mini-btn red" onClick={() => deleteStudentCred(stu.userId)}>{L("নিশ্চিত মুছুন", "Confirm")}</button>
                                <button type="button" className="mini-btn" onClick={() => setConfirmDelStuId("")}>{L("বাতিল", "Cancel")}</button>
                              </>
                            ) : (
                              <button type="button" className="mini-btn red" onClick={() => setConfirmDelStuId(stu.userId)}>🗑 {L("ডিলিট", "Delete")}</button>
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
      )}

      {staffModalMode && (
        <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setStaffModalMode(""); }}>
          <form className="modal" style={{ maxWidth: 680 }} onSubmit={saveStaffModal}>
            <h2>
              {staffModalMode === "add"
                ? `➕ ${L("নতুন স্টাফ / অ্যাডমিন লগইন তৈরি করুন", "Add New Staff / Admin Login")}`
                : `✏ ${L("স্টাফ / অ্যাডমিন অ্যাকাউন্ট এডিট করুন", "Edit Staff / Admin Account")}`}
            </h2>
            {editStaff && <p className="sub">{editStaff.email}</p>}
            <div className="form-grid">
              <div className="full"><label>{L("নাম *", "Name *")}</label><input value={staffModalForm.name} onChange={e => setStaffModalForm(f => ({ ...f, name: e.target.value }))} placeholder={L("পূর্ণ নাম", "Full name")} /></div>
              <div><label>{L("পদবী *", "Designation *")}</label><input value={staffModalForm.designation} onChange={e => setStaffModalForm(f => ({ ...f, designation: e.target.value }))} placeholder={L("যেমন: সহকারী শিক্ষক / অ্যাডমিন", "e.g. Assistant Teacher / Admin")} /></div>
              <div><label>{L("মোবাইল", "Phone")}</label><input value={staffModalForm.phone} onChange={e => setStaffModalForm(f => ({ ...f, phone: e.target.value }))} placeholder="017..." /></div>
              <div className="full"><label>{L("ইমেইল (ইউজার আইডি) *", "Email (User ID) *")}</label><input type="email" value={staffModalForm.email} onChange={e => setStaffModalForm(f => ({ ...f, email: e.target.value }))} placeholder="teacher@school.edu" /></div>
              <div className="full">
                <label>
                  {staffModalMode === "add"
                    ? L("পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *", "Password (6+ chars) *")
                    : L("পাসওয়ার্ড দেখুন / পরিবর্তন করুন (৬+ অক্ষর)", "View / Edit Password (6+ chars)")}
                </label>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    type={showStaffModalPw ? "text" : "password"}
                    value={staffModalForm.password}
                    onChange={e => setStaffModalForm(f => ({ ...f, password: e.target.value }))}
                    placeholder={staffModalMode === "add" ? L("কমপক্ষে ৬ অক্ষর", "At least 6 characters") : L("পরিবর্তন না করলে আগেরটিই থাকবে", "Leave blank to keep existing")}
                    style={{ flex: 1 }}
                  />
                  <button type="button" className="mini-btn" onClick={() => setShowStaffModalPw(p => !p)}>{showStaffModalPw ? "🙈" : "👁"}</button>
                </div>
              </div>
              <div className="full" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input id="dev-staff-active" type="checkbox" checked={staffModalForm.active} onChange={e => setStaffModalForm(f => ({ ...f, active: e.target.checked }))} style={{ width: "auto" }} />
                <label htmlFor="dev-staff-active" style={{ margin: 0 }}>{L("অ্যাকাউন্ট সক্রিয় (Active)", "Account Active")}</label>
              </div>
              <div className="full" style={{ borderTop: "1px solid var(--line)", paddingTop: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                  <b style={{ fontSize: 13.5 }}>🔐 {L("মডিউল অ্যাক্সেস ও পারমিশন", "Module Access & Permissions")}</b>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button type="button" className="mini-btn" onClick={() => applyStaffPermPreset("view_edit_delete")}>{L("সব পূর্ণ (Admin)", "Full Admin")}</button>
                    <button type="button" className="mini-btn" onClick={() => applyStaffPermPreset("view_edit")}>{L("সব ভিউ+এডিট", "Editor")}</button>
                    <button type="button" className="mini-btn" onClick={() => applyStaffPermPreset("view")}>{L("সব শুধু ভিউ", "Viewer")}</button>
                    <button type="button" className="mini-btn red" onClick={() => applyStaffPermPreset("")}>{L("সব সরান", "Clear")}</button>
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(215px, 1fr))", gap: 6, maxHeight: 220, overflowY: "auto", padding: 6, border: "1px solid var(--line)", borderRadius: 10 }}>
                  {ASSIGNABLE_MODULES.map(m => {
                    const curLvl = staffModalForm.modulePermissions?.[m.id] || "";
                    return (
                      <div key={m.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, padding: "4px 6px", borderRadius: 6, background: curLvl ? "rgba(14,165,233,0.08)" : "transparent", fontSize: 12.5 }}>
                        <span>{m.icon} {L(m.bn, m.en)}</span>
                        <select
                          value={curLvl}
                          onChange={e => {
                            const val = e.target.value;
                            setStaffModalForm(f => {
                              const next = { ...(f.modulePermissions || {}) };
                              if (val) next[m.id] = val;
                              else delete next[m.id];
                              return { ...f, modulePermissions: next };
                            });
                          }}
                          style={{ width: "auto", padding: "3px 6px", fontSize: 11.5 }}
                        >
                          {PERM_OPTIONS.map(opt => (
                            <option key={opt.id || "none"} value={opt.id}>{L(opt.bn, opt.en)}</option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
                {Boolean(staffModalForm.modulePermissions?.dashboard) && (
                  <div style={{ marginTop: 10, padding: 8, border: "1px dashed var(--brand)", borderRadius: 10, background: "var(--surface)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6, marginBottom: 6 }}>
                      <b style={{ fontSize: 12.5 }}>
                        📊 {L("ড্যাশবোর্ড ভিউ অপশন", "Dashboard View Options")} ({fmtNum((staffModalForm.dashboardWidgets || []).length, lang)}/{fmtNum(ALL_DASHBOARD_WIDGET_IDS.length, lang)})
                      </b>
                      <div style={{ display: "flex", gap: 5 }}>
                        <button type="button" className="mini-btn" onClick={() => setStaffModalForm(f => ({ ...f, dashboardWidgets: [...ALL_DASHBOARD_WIDGET_IDS] }))}>
                          {L("সব", "All")}
                        </button>
                        <button type="button" className="mini-btn red" onClick={() => setStaffModalForm(f => ({ ...f, dashboardWidgets: [] }))}>
                          {L("বাতিল", "Clear")}
                        </button>
                      </div>
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                      {DASHBOARD_WIDGET_OPTIONS.map(w => {
                        const checked = (staffModalForm.dashboardWidgets || []).includes(w.id);
                        return (
                          <label
                            key={w.id}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              padding: "3px 8px",
                              borderRadius: 6,
                              cursor: "pointer",
                              fontSize: 11.5,
                              fontWeight: checked ? 700 : 500,
                              border: checked ? "1px solid var(--brand)" : "1px solid var(--line)",
                              background: checked ? "#dcfce7" : "var(--surface2)",
                              color: checked ? "#166534" : "var(--ink2)",
                              margin: 0,
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setStaffModalForm(f => {
                                  const cur = Array.isArray(f.dashboardWidgets) ? f.dashboardWidgets : [];
                                  const next = cur.includes(w.id) ? cur.filter(x => x !== w.id) : [...cur, w.id];
                                  return { ...f, dashboardWidgets: next };
                                });
                              }}
                              style={{ width: 13, height: 13, accentColor: "var(--brand)" }}
                            />
                            <span>{w.icon} {L(w.bn, w.en)}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
              <button type="submit" className="btn btn-brand" disabled={staffBusy}>
                {staffBusy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : (staffModalMode === "add" ? L("তৈরি করুন", "Create Account") : L("সংরক্ষণ করুন", "Save Changes"))}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setStaffModalMode("")}>{L("বাতিল", "Cancel")}</button>
            </div>
          </form>
        </div>
      )}

      {stuModalMode && (
        <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setStuModalMode(""); }}>
          <form className="modal" onSubmit={saveStudentModal}>
            <h2>
              {stuModalMode === "add"
                ? `➕ ${L("নতুন শিক্ষার্থী লগইন তৈরি করুন", "Add New Student Login")}`
                : `✏ ${L("শিক্ষার্থী আইডি ও পাসওয়ার্ড এডিট", "Edit Student ID & Password")}`}
            </h2>
            {editStuCred && <p className="sub">{editStuCred.userId}</p>}
            <div className="form-grid">
              <div className="full">
                <label>{L("শিক্ষার্থী ইউজার আইডি (User ID) *", "Student User ID *")}</label>
                <input
                  value={stuModalForm.userId}
                  onChange={e => setStuModalForm(f => ({ ...f, userId: e.target.value.toUpperCase() }))}
                  placeholder="STU2026001"
                  style={{ fontFamily: "var(--latin)", textTransform: "uppercase" }}
                />
              </div>
              <div className="full"><label>{L("শিক্ষার্থীর নাম", "Student Name")}</label><input value={stuModalForm.name} onChange={e => setStuModalForm(f => ({ ...f, name: e.target.value }))} /></div>
              <div><label>{L("শ্রেণি", "Class")}</label><input value={stuModalForm.cls} onChange={e => setStuModalForm(f => ({ ...f, cls: e.target.value }))} placeholder="ষষ্ঠ" /></div>
              <div><label>{L("শাখা", "Section")}</label><input value={stuModalForm.section} onChange={e => setStuModalForm(f => ({ ...f, section: e.target.value }))} placeholder="ক" /></div>
              <div><label>{L("শিক্ষাবর্ষ", "Academic Year")}</label><input value={stuModalForm.year} onChange={e => setStuModalForm(f => ({ ...f, year: e.target.value }))} placeholder="2026" /></div>
              <div>
                <label>
                  {stuModalMode === "add"
                    ? L("পাসওয়ার্ড (৪+ অক্ষর) *", "Password (4+ chars) *")
                    : L("নতুন পাসওয়ার্ড (ঐচ্ছিক, ৪+ অক্ষর)", "New Password (Optional, 4+ chars)")}
                </label>
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    type={showStuModalPw ? "text" : "password"}
                    value={stuModalForm.password}
                    onChange={e => setStuModalForm(f => ({ ...f, password: e.target.value }))}
                    placeholder={stuModalMode === "add" ? L("৪+ অক্ষরের পাসওয়ার্ড", "4+ chars") : L("ফাঁকা রাখলে আগেরটিই থাকবে", "Leave blank to keep current")}
                    style={{ flex: 1 }}
                  />
                  <button type="button" className="mini-btn" onClick={() => setShowStuModalPw(p => !p)}>{showStuModalPw ? "🙈" : "👁"}</button>
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
              <button type="submit" className="btn btn-brand" disabled={stuBusy}>
                {stuBusy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : (stuModalMode === "add" ? L("তৈরি করুন", "Create Login") : L("সংরক্ষণ করুন", "Save Changes"))}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setStuModalMode("")}>{L("বাতিল", "Cancel")}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

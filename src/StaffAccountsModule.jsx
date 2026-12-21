import React, { useState, useMemo, useEffect } from "react";
import { useLang, fmtNum, fmtDate, tDesignation } from "./i18n.js";
import { EditHistoryBadge } from "./AuditLogModule.jsx";
import {
  DASHBOARD_WIDGET_OPTIONS,
  DASHBOARD_WIDGET_GROUPS,
  ALL_DASHBOARD_WIDGET_IDS,
  PRIMARY_DASHBOARD_WIDGET_IDS,
  normalizeDashboardWidgetsList,
} from "./dashboardWidgets.js";

function safePhotoSrc(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\r\n]+$/i.test(s)) {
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

function readAndCompressStaffPhoto(file, maxSide = 540, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error("Could not read file"));
    r.onload = () => {
      const rawUrl = typeof r.result === "string" ? r.result : "";
      if (!rawUrl) {
        reject(new Error("Empty file"));
        return;
      }
      if (typeof Image === "undefined") {
        resolve(rawUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const w0 = img.naturalWidth || img.width || 1;
        const h0 = img.naturalHeight || img.height || 1;
        const scale = Math.min(1, maxSide / Math.max(w0, h0));
        if (scale >= 1 && file.size <= 320 * 1024) {
          resolve(rawUrl);
          return;
        }
        const w = Math.max(1, Math.round(w0 * scale));
        const h = Math.max(1, Math.round(h0 * scale));
        const cv = document.createElement("canvas");
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(cv.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    };
    r.readAsDataURL(file);
  });
}

const ASSIGNABLE_MODULES = [
  { id: "dashboard", icon: "▦", bn: "ড্যাশবোর্ড", en: "Dashboard", group: "school" },
  { id: "students", icon: "🎓", bn: "শিক্ষার্থী", en: "Students", group: "school" },
  { id: "teachers", icon: "👩‍🏫", bn: "শিক্ষক", en: "Teachers", group: "school" },
  { id: "classes", icon: "🏫", bn: "শ্রেণি ও বিষয়", en: "Classes & Subjects", group: "school" },
  { id: "attendance", icon: "✓", bn: "হাজিরা", en: "Attendance", group: "school" },
  { id: "results", icon: "📊", bn: "পরীক্ষা ও ফলাফল", en: "Exams & Results", group: "school" },
  { id: "exam-seat-plan", icon: "🪑", bn: "পরীক্ষার সীট প্লান", en: "Exam Seat Plan", group: "school" },
  { id: "question-bank", icon: "📂", bn: "প্রশ্ন ব্যাংক", en: "Question Bank", group: "school" },
  { id: "fees", icon: "💰", bn: "ফি ও বকেয়া", en: "Fees & Dues", group: "school" },
  { id: "notices", icon: "📢", bn: "নোটিশ", en: "Notices", group: "school" },
  { id: "circulars", icon: "📜", bn: "সার্কুলার", en: "Circulars", group: "school" },
  { id: "homework", icon: "📖", bn: "বাড়ির কাজ", en: "Homework", group: "school" },
  { id: "achievements", icon: "🏆", bn: "আমাদের অর্জনসমূহ", en: "Achievements", group: "school" },
  { id: "routine", icon: "🕐", bn: "ক্লাস রুটিন", en: "Class Routine", group: "school" },
  { id: "library", icon: "📚", bn: "লাইব্রেরি", en: "Library", group: "school" },
  { id: "transport", icon: "🚌", bn: "পরিবহন", en: "Transport", group: "school" },
  { id: "admissions", icon: "📝", bn: "ভর্তি আবেদন", en: "Admissions", group: "school" },
  { id: "recruitment", icon: "🧑‍🏫", bn: "রিকুইটমেন্ট", en: "Recruitment", group: "school" },
  { id: "media", icon: "🎬", bn: "ফটো ও ভিডিও", en: "Photos & Videos", group: "school" },
  { id: "employees", icon: "🧑‍💼", bn: "অফিস কর্মী", en: "Office Staff", group: "office" },
  { id: "departments", icon: "🏢", bn: "বিভাগসমূহ", en: "Departments", group: "office" },
  { id: "office-attendance", icon: "🗓", bn: "অফিস হাজিরা", en: "Office Attendance", group: "office" },
  { id: "leaves", icon: "🌴", bn: "ছুটি ব্যবস্থাপনা", en: "Leave Management", group: "office" },
  { id: "payroll", icon: "💵", bn: "বেতন / পেরোল", en: "Payroll", group: "office" },
  { id: "tasks", icon: "✅", bn: "অফিসের কাজ", en: "Office Tasks", group: "office" },
  { id: "expenses", icon: "🧾", bn: "অফিস খরচ", en: "Office Expenses", group: "office" },
  { id: "blank-voucher", icon: "📑", bn: "ব্লাংক ভাউচার", en: "Blank Voucher", group: "office" },
  { id: "student-costs", icon: "🧮", bn: "শিক্ষার্থীর বার্ষিক খরচ", en: "Student Annual Costs", group: "office" },
  { id: "financial-accounts", icon: "💹", bn: "আর্থিক হিসাব", en: "Financial Accounts", group: "office" },
  { id: "office-docs", icon: "🗂", bn: "নথি ও অফিস নোটিশ", en: "Docs & Office Notices", group: "office" },
  { id: "settings", icon: "⚙", bn: "সেটিংস", en: "Settings", group: "office" },
];

const PERM_OPTIONS = [
  { id: "view", bn: "শুধু ভিউ", en: "View Only", shortBn: "ভিউ", shortEn: "View" },
  { id: "view_edit", bn: "ভিউ ও এডিট", en: "View & Edit", shortBn: "ভিউ+এডিট", shortEn: "View+Edit" },
  { id: "view_edit_delete", bn: "ভিউ, এডিট ও ডিলিট", en: "View, Edit & Delete", shortBn: "ভিউ+এডিট+ডিলিট", shortEn: "Full" },
];

const EMPTY_FORM = {
  name: "",
  designation: "",
  email: "",
  password: "",
  phone: "",
  photoDataUrl: "",
  photoUrl: "",
  removePhoto: false,
  active: true,
  modulePermissions: {},
  dashboardWidgets: [],
};

export default function StaffAccountsModule({
  accounts = [],
  teachers = [],
  employees = [],
  authToken = "",
  isDeveloper = false,
  canViewPasswords = true,
  onBackToDeveloper,
  onAccountsChange,
  onUpdateSession,
  toast,
}) {
  const { lang, L } = useLang();
  const safeAccounts = Array.isArray(accounts) ? accounts : [];
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState("");
  const [editingInitialPw, setEditingInitialPw] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [formErr, setFormErr] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [confirmDelId, setConfirmDelId] = useState("");
  const [togglingId, setTogglingId] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [showAllPw, setShowAllPw] = useState(true);
  const [revealedPwMap, setRevealedPwMap] = useState({});

  // Master Admin ID & Password control (Developer only)
  const [masterAcc, setMasterAcc] = useState({
    email: "",
    passwordPlain: "",
    configured: false,
    envManaged: false,
    updatedAt: "",
  });
  const [revealMasterPw, setRevealMasterPw] = useState(true);
  const [masterEditing, setMasterEditing] = useState(false);
  const [masterEmailDraft, setMasterEmailDraft] = useState("");
  const [masterPwDraft, setMasterPwDraft] = useState("");
  const [showMasterPwDraft, setShowMasterPwDraft] = useState(false);
  const [masterBusy, setMasterBusy] = useState(false);
  const [confirmDelMaster, setConfirmDelMaster] = useState(false);

  const canManageMaster = isDeveloper || canViewPasswords;

  const loadMasterForDev = async (tokenOverride = "") => {
    const activeToken = tokenOverride || authToken;
    if (!activeToken || !canManageMaster) return false;
    try {
      const url = isDeveloper ? "/api/developer/accounts" : "/api/developer/master-account";
      const res = await fetch(url, {
        headers: { Authorization: "Bearer " + activeToken },
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        if (json.masterAccount) {
          setMasterAcc(json.masterAccount);
          setMasterEmailDraft(json.masterAccount.email || "");
          setMasterPwDraft(json.masterAccount.passwordPlain || "");
        }
        if (isDeveloper && Array.isArray(json.staffAccounts) && onAccountsChange) {
          onAccountsChange(json.staffAccounts);
          return true;
        }
        return false;
      }
    } catch {
      // ignore fallback to staff endpoint
    }
    return false;
  };

  const refreshAccounts = async (showNotice = false) => {
    if (!authToken) return;
    setLoadingList(true);
    try {
      const [staffRes, devOk] = await Promise.all([
        fetch("/api/school/staff-accounts", {
          headers: { Authorization: "Bearer " + authToken },
          cache: "no-store",
        }).then(async (r) => ({ ok: r.ok, json: await r.json().catch(() => ({})) })).catch(() => ({ ok: false, json: {} })),
        canManageMaster ? loadMasterForDev() : Promise.resolve(false),
      ]);
      if (staffRes.ok && staffRes.json?.ok && Array.isArray(staffRes.json.accounts)) {
        if (onAccountsChange && !devOk) onAccountsChange(staffRes.json.accounts);
        if (showNotice) {
          toast && toast(L("অ্যাডমিন ও স্টাফ আইডি তালিকা আপডেট হয়েছে", "Admin & Staff ID list refreshed"));
        }
      } else if (devOk && showNotice) {
        toast && toast(L("অ্যাডমিন ও স্টাফ আইডি তালিকা আপডেট হয়েছে", "Admin & Staff ID list refreshed"));
      }
    } catch {
      if (showNotice) {
        toast && toast(L("তালিকা লোড করা যায়নি", "Failed to load Teacher & Staff IDs"), true);
      }
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    refreshAccounts(false);
  }, [authToken, isDeveloper, canViewPasswords]);

  const copyTextVal = (val, labelBn, labelEn) => {
    const s = String(val || "").trim();
    if (!s) return;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(s).then(() => {
        toast && toast(L(`${labelBn} কপি হয়েছে`, `${labelEn} copied`));
      }).catch(() => {});
    }
  };

  const saveMasterCreds = async (e) => {
    e.preventDefault();
    if (!authToken || !canManageMaster) return;
    const cleanEmail = masterEmailDraft.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      toast && toast(L("সঠিক মাস্টার অ্যাডমিন ইমেইল (ইউজার আইডি) দিন", "Enter a valid Master Admin email (User ID)"), true);
      return;
    }
    const pwChanged = masterPwDraft && masterPwDraft !== (masterAcc.passwordPlain || "");
    if (!masterAcc.configured && (!masterPwDraft || masterPwDraft.length < 6)) {
      toast && toast(L("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে", "Password must be at least 6 characters"), true);
      return;
    }
    if (pwChanged && masterPwDraft.length < 6) {
      toast && toast(L("নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে", "New password must be at least 6 characters"), true);
      return;
    }
    setMasterBusy(true);
    try {
      const res = await fetch("/api/developer/master-account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
        body: JSON.stringify({
          email: cleanEmail,
          ...(pwChanged || (!masterAcc.configured && masterPwDraft) ? { newPassword: masterPwDraft } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("মাস্টার অ্যাডমিন তথ্য সংরক্ষণ করা যায়নি", "Failed to save Master Admin credentials"), true);
        return;
      }
      if (onUpdateSession && (json.token || json.user)) {
        onUpdateSession(json.token, json.user);
      }
      setMasterEditing(false);
      await loadMasterForDev(json.token || "");
      toast && toast(L("মাস্টার অ্যাডমিন ইউজার আইডি ও পাসওয়ার্ড সংরক্ষিত হয়েছে", "Master Admin User ID & Password updated"));
    } catch {
      toast && toast(L("সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে", "Server connection failed"), true);
    } finally {
      setMasterBusy(false);
    }
  };

  const deleteMasterCreds = async () => {
    if (!authToken || !isDeveloper) return;
    setMasterBusy(true);
    try {
      const res = await fetch("/api/developer/master-account", {
        method: "DELETE",
        headers: { Authorization: "Bearer " + authToken },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("মাস্টার অ্যাডমিন লগইন মুছে ফেলা যায়নি", "Failed to delete Master Admin login"), true);
        return;
      }
      setConfirmDelMaster(false);
      setMasterEditing(false);
      await loadMasterForDev();
      toast && toast(L("মাস্টার অ্যাডমিন ইউজার আইডি ও পাসওয়ার্ড মুছে ফেলা হয়েছে", "Master Admin User ID & Password deleted"));
    } catch {
      toast && toast(L("সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে", "Server connection failed"), true);
    } finally {
      setMasterBusy(false);
    }
  };

  const directoryOptions = useMemo(() => {
    const out = [];
    (Array.isArray(teachers) ? teachers : []).forEach((t) => {
      if (!t || !t.name) return;
      out.push({
        key: "tch-" + t.id,
        group: L("শিক্ষক", "Teacher"),
        name: String(t.nameBn || t.name || ""),
        designation: String(t.designation || "সহকারী শিক্ষক"),
        email: String(t.email || ""),
        phone: t.phone && t.phone !== "—" ? String(t.phone) : "",
        photo: safePhotoSrc(t.photo || ""),
      });
    });
    (Array.isArray(employees) ? employees : []).forEach((e) => {
      if (!e || !e.name) return;
      out.push({
        key: "emp-" + e.id,
        group: L("অফিস কর্মী", "Office Staff"),
        name: String(e.nameBn || e.name || ""),
        designation: String(e.designation || "অফিস সহকারী"),
        email: String(e.email || ""),
        phone: e.phone && e.phone !== "—" ? String(e.phone) : "",
        photo: safePhotoSrc(e.photo || ""),
      });
    });
    return out;
  }, [teachers, employees, lang]);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId("");
    setEditingInitialPw("");
    setShowPass(false);
    setFormErr("");
  };

  const startEdit = (acc) => {
    if (!acc) return;
    const initPw = canViewPasswords && acc.passwordPlain ? acc.passwordPlain : "";
    setEditingId(acc.id);
    setEditingInitialPw(initPw);
    setForm({
      name: acc.name || "",
      designation: acc.designation || "",
      email: acc.email || "",
      password: initPw,
      phone: acc.phone || "",
      photoDataUrl: "",
      photoUrl: safePhotoSrc(acc.photoUrl || ""),
      removePhoto: false,
      active: acc.active !== false,
      modulePermissions:
        acc.modulePermissions && typeof acc.modulePermissions === "object" && !Array.isArray(acc.modulePermissions)
          ? { ...acc.modulePermissions }
          : {},
      dashboardWidgets: Array.isArray(acc.dashboardWidgets)
        ? normalizeDashboardWidgetsList(acc.dashboardWidgets)
        : [],
    });
    setShowPass(Boolean(initPw));
    setFormErr("");
    if (typeof window !== "undefined" && typeof window.scrollTo === "function") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const toggleModuleAccess = (modId) => {
    setForm((prev) => {
      const cur = prev.modulePermissions || {};
      const next = { ...cur };
      if (next[modId]) {
        delete next[modId];
      } else {
        next[modId] = "view";
      }
      return { ...prev, modulePermissions: next };
    });
  };

  const setModulePermLevel = (modId, level) => {
    setForm((prev) => {
      const cur = prev.modulePermissions || {};
      const next = { ...cur, [modId]: level };
      return { ...prev, modulePermissions: next };
    });
  };

  const toggleDashboardWidget = (widgetId) => {
    setForm((prev) => {
      const cur = Array.isArray(prev.dashboardWidgets) ? prev.dashboardWidgets : [];
      const next = cur.includes(widgetId)
        ? cur.filter((id) => id !== widgetId)
        : [...cur, widgetId];
      return { ...prev, dashboardWidgets: next };
    });
  };

  const applyDashboardPreset = (ids) => {
    setForm((prev) => ({
      ...prev,
      dashboardWidgets: Array.isArray(ids) ? [...ids] : [],
    }));
  };

  const applyAllModulesPreset = (level) => {
    if (!level) {
      setForm((prev) => ({ ...prev, modulePermissions: {}, dashboardWidgets: [] }));
      return;
    }
    const next = {};
    ASSIGNABLE_MODULES.forEach((m) => {
      next[m.id] = level;
    });
    setForm((prev) => ({
      ...prev,
      modulePermissions: next,
      dashboardWidgets:
        Array.isArray(prev.dashboardWidgets) && prev.dashboardWidgets.length > 0
          ? prev.dashboardWidgets
          : [...ALL_DASHBOARD_WIDGET_IDS],
    }));
  };

  const applyDirectoryPick = (key) => {
    if (!key) return;
    const item = directoryOptions.find((x) => x.key === key);
    if (!item) return;
    setForm((prev) => ({
      ...prev,
      name: item.name || prev.name,
      designation: item.designation || prev.designation,
      email: item.email || prev.email,
      phone: item.phone || prev.phone,
      photoDataUrl: item.photo && item.photo.startsWith("data:") ? item.photo : prev.photoDataUrl,
      photoUrl: item.photo && !item.photo.startsWith("data:") ? item.photo : (item.photo || prev.photoUrl),
      removePhoto: false,
    }));
    setFormErr("");
  };

  const handlePhotoChange = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type || "")) {
      const m = L("শুধু JPG, PNG অথবা WebP ছবি আপলোড করুন।", "Please upload JPG, PNG, or WebP image.");
      setFormErr(m);
      toast && toast(m, true);
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      const m = L("ছবির আকার ৮MB-এর বেশি হতে পারবে না।", "Image must be under 8MB.");
      setFormErr(m);
      toast && toast(m, true);
      return;
    }
    try {
      const compressed = await readAndCompressStaffPhoto(file, 540, 0.82);
      setForm((prev) => ({
        ...prev,
        photoDataUrl: compressed,
        photoUrl: compressed,
        removePhoto: false,
      }));
      setFormErr("");
    } catch {
      const m = L("ছবি পড়া যায়নি — অন্য ছবি দিন।", "Could not process selected photo.");
      setFormErr(m);
      toast && toast(m, true);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormErr("");
    const name = form.name.trim();
    const designation = form.designation.trim();
    const email = form.email.trim().toLowerCase();
    const phone = form.phone.trim();
    const password = form.password;

    if (!name || !designation || !email) {
      setFormErr(L("নাম, পদবী এবং ইমেইল (ইউজার আইডি) অবশ্যই পূরণ করুন।", "Name, designation, and email (User ID) are required."));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      setFormErr(L("সঠিক ইমেইল ঠিকানা লিখুন (যেমন: teacher@school.com)।", "Enter a valid email address (e.g. teacher@school.com)."));
      return;
    }
    if (!editingId && password.length < 6) {
      setFormErr(L("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।", "Password must be at least 6 characters long."));
      return;
    }
    if (editingId && password && password.length < 6) {
      setFormErr(L("নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।", "New password must be at least 6 characters long."));
      return;
    }

    setBusy(true);
    try {
      const url = editingId
        ? "/api/school/staff-accounts/" + encodeURIComponent(editingId)
        : "/api/school/staff-accounts";
      const method = editingId ? "PATCH" : "POST";
      const pwChanged = editingId
        ? Boolean(password) && password !== editingInitialPw
        : Boolean(password);
      const payload = {
        name,
        designation,
        email,
        phone,
        active: form.active,
        modulePermissions: form.modulePermissions || {},
        dashboardWidgets:
          form.modulePermissions && form.modulePermissions.dashboard
            ? normalizeDashboardWidgetsList(form.dashboardWidgets) || []
            : [],
        ...(pwChanged ? { password } : {}),
        ...(form.removePhoto
          ? { removePhoto: true }
          : form.photoDataUrl
          ? { photoDataUrl: form.photoDataUrl }
          : form.photoUrl
          ? { photoUrl: form.photoUrl }
          : {}),
      };

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + authToken,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok || !json.account) {
        const msg = json.message || L("সংরক্ষণ করা যায়নি — আবার চেষ্টা করুন।", "Failed to save account.");
        setFormErr(msg);
        toast && toast(msg, true);
        return;
      }

      const saved = json.account;
      const nextList = editingId
        ? safeAccounts.map((x) => (x.id === editingId ? saved : x))
        : [saved, ...safeAccounts];
      if (onAccountsChange) onAccountsChange(nextList);

      toast &&
        toast(
          editingId
            ? L(`${saved.name}-এর শিক্ষক/কর্মচারী আইডি আপডেট হয়েছে`, `Updated ID for ${saved.name}`)
            : L(`${saved.name}-এর ইউজার আইডি (${saved.email}) তৈরি হয়েছে!`, `Created User ID (${saved.email}) for ${saved.name}!`)
        );
      resetForm();
    } catch {
      const msg = L("সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।", "Server connection failed.");
      setFormErr(msg);
      toast && toast(msg, true);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (acc) => {
    if (!acc || !authToken || togglingId) return;
    setTogglingId(acc.id);
    try {
      const nextActive = acc.active === false;
      const res = await fetch("/api/school/staff-accounts/" + encodeURIComponent(acc.id), {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + authToken,
        },
        body: JSON.stringify({ active: nextActive }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok && json.account) {
        const nextList = safeAccounts.map((x) => (x.id === acc.id ? json.account : x));
        if (onAccountsChange) onAccountsChange(nextList);
        toast &&
          toast(
            nextActive
              ? L(`${acc.name}-এর আইডি সক্রিয় করা হয়েছে`, `Activated ${acc.name}`)
              : L(`${acc.name}-এর আইডি নিষ্ক্রিয় করা হয়েছে`, `Deactivated ${acc.name}`)
          );
      } else {
        toast && toast(json.message || L("অবস্থা পরিবর্তন করা যায়নি", "Failed to update status"), true);
      }
    } catch {
      toast && toast(L("সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে", "Server connection failed"), true);
    } finally {
      setTogglingId("");
    }
  };

  const handleDelete = async (acc) => {
    if (!acc || !authToken || deletingId) return;
    setDeletingId(acc.id);
    try {
      const res = await fetch("/api/school/staff-accounts/" + encodeURIComponent(acc.id), {
        method: "DELETE",
        headers: { Authorization: "Bearer " + authToken },
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        const nextList = safeAccounts.filter((x) => x.id !== acc.id);
        if (onAccountsChange) onAccountsChange(nextList);
        if (editingId === acc.id) resetForm();
        setConfirmDelId("");
        toast && toast(L(`${acc.name}-এর ইউজার আইডি মুছে ফেলা হয়েছে`, `Deleted User ID for ${acc.name}`));
      } else {
        toast && toast(json.message || L("মুছে ফেলা যায়নি", "Failed to delete account"), true);
      }
    } catch {
      toast && toast(L("সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে", "Server connection failed"), true);
    } finally {
      setDeletingId("");
    }
  };

  const activeCount = safeAccounts.filter((a) => a && a.active !== false).length;
  const inactiveCount = safeAccounts.length - activeCount;

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return safeAccounts.filter((acc) => {
      if (!acc) return false;
      if (statusFilter === "active" && acc.active === false) return false;
      if (statusFilter === "inactive" && acc.active !== false) return false;
      if (!q) return true;
      return (
        String(acc.name || "").toLowerCase().includes(q) ||
        String(acc.designation || "").toLowerCase().includes(q) ||
        String(acc.email || "").toLowerCase().includes(q) ||
        String(acc.phone || "").toLowerCase().includes(q)
      );
    });
  }, [safeAccounts, search, statusFilter]);

  const previewPhoto = !form.removePhoto ? safePhotoSrc(form.photoDataUrl || form.photoUrl || "") : "";

  return (
    <div>
      <div className="toolbar" style={{ marginBottom: 14 }}>
        <h1 style={{ margin: 0 }}>
          🪪 {isDeveloper ? L("অ্যাডমিন ও স্টাফ আইডি কন্ট্রোল", "Manage Admin & Staff IDs") : L("শিক্ষক ও কর্মচারী আইডি", "Teacher & Staff IDs")}
        </h1>
        <span className="sp"></span>
        {isDeveloper && onBackToDeveloper && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBackToDeveloper}>
            ← {L("ডেভেলপার প্যানেল", "Developer Panel")}
          </button>
        )}
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={loadingList}
          onClick={() => refreshAccounts(true)}
        >
          {loadingList ? L("লোড হচ্ছে…", "Refreshing…") : L("↻ তালিকা রিফ্রেশ", "↻ Refresh List")}
        </button>
      </div>

      {canManageMaster && (
        <div className="card" style={{ marginBottom: 18, borderTop: "4px solid #d97706" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
            <div>
              <h3 style={{ margin: 0 }}>👑 {L("মাস্টার অ্যাডমিন", "Master Admin")}</h3>
            </div>
            <span className={`pill ${masterAcc.configured ? "pill-ok" : "pill-warn"}`}>
              {masterAcc.configured ? L("সক্রিয়", "Active") : L("সেট করা নেই", "Not Set")}
            </span>
          </div>

          <div style={{ display: "grid", gap: 8, padding: 12, borderRadius: 10, background: "rgba(217,119,6,0.06)", border: "1px solid rgba(217,119,6,0.22)", marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <div>
                <span style={{ color: "var(--muted)", fontSize: 13 }}>{L("অ্যাডমিন ইউজার আইডি:", "Admin User ID:")} </span>
                <b style={{ fontFamily: "var(--latin)", fontSize: 14 }}>{masterAcc.email || "—"}</b>
              </div>
              {masterAcc.email && (
                <button type="button" className="mini-btn" onClick={() => copyTextVal(masterAcc.email, "ইউজার আইডি", "User ID")}>
                  📋 {L("কপি", "Copy")}
                </button>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <div>
                <span style={{ color: "var(--muted)", fontSize: 13 }}>{L("পাসওয়ার্ড:", "Password:")} </span>
                <b style={{ fontFamily: "var(--latin)", fontSize: 14 }}>
                  {masterAcc.passwordPlain
                    ? (revealMasterPw ? masterAcc.passwordPlain : "••••••••")
                    : masterAcc.configured
                    ? L("আগের হ্যাশকৃত পাসওয়ার্ড — দেখতে এডিট করে সেভ করুন বা মাস্টার অ্যাডমিন লগইন করুন", "Legacy hashed password — click Edit to save a viewable password or log in once as Master Admin")
                    : L("সেট করা নেই", "Not Set")}
                </b>
              </div>
              {masterAcc.passwordPlain && (
                <div style={{ display: "flex", gap: 6 }}>
                  <button type="button" className="mini-btn" onClick={() => setRevealMasterPw((p) => !p)}>
                    {revealMasterPw ? `🙈 ${L("লুকান", "Hide")}` : `👁 ${L("দেখুন", "Show")}`}
                  </button>
                  <button type="button" className="mini-btn" onClick={() => copyTextVal(masterAcc.passwordPlain, "পাসওয়ার্ড", "Password")}>
                    📋 {L("কপি", "Copy")}
                  </button>
                </div>
              )}
            </div>
          </div>

          {masterAcc.envManaged ? (
            <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)" }}>
              {L("MASTER_ADMIN_PASSWORD এনভায়রনমেন্ট ভেরিয়েবল থেকে নিয়ন্ত্রিত হচ্ছে।", "Password is managed via MASTER_ADMIN_PASSWORD environment variable.")}
            </p>
          ) : masterEditing ? (
            <form onSubmit={saveMasterCreds} style={{ display: "grid", gap: 10, padding: 12, borderRadius: 10, border: "1px solid var(--line)", background: "var(--surface2)" }}>
              <div className="form-grid" style={{ gap: 10 }}>
                <div>
                  <label>{L("মাস্টার অ্যাডমিন ইউজার আইডি (ইমেইল) *", "Master Admin User ID (Email) *")}</label>
                  <input
                    type="email"
                    required
                    value={masterEmailDraft}
                    onChange={(e) => setMasterEmailDraft(e.target.value)}
                    placeholder="sizu111@gmail.com"
                  />
                </div>
                <div>
                  <label>{masterAcc.configured ? L("পাসওয়ার্ড (৬+ অক্ষর)", "Password (6+ chars)") : L("নতুন পাসওয়ার্ড (৬+ অক্ষর) *", "Set Password (6+ chars) *")}</label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      type={showMasterPwDraft ? "text" : "password"}
                      value={masterPwDraft}
                      onChange={(e) => setMasterPwDraft(e.target.value)}
                      placeholder={L("পাসওয়ার্ড লিখুন", "Enter password")}
                      style={{ flex: 1 }}
                    />
                    <button type="button" className="mini-btn" onClick={() => setShowMasterPwDraft((p) => !p)}>
                      {showMasterPwDraft ? "🙈" : "👁"}
                    </button>
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="submit" className="btn btn-brand btn-sm" disabled={masterBusy}>
                  {masterBusy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : L("সংরক্ষণ করুন", "Save Changes")}
                </button>
                <button type="button" className="btn btn-ghost btn-sm" disabled={masterBusy} onClick={() => setMasterEditing(false)}>
                  {L("বাতিল", "Cancel")}
                </button>
              </div>
            </form>
          ) : (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <button
                type="button"
                className="btn btn-brand btn-sm"
                onClick={() => {
                  setMasterEmailDraft(masterAcc.email || "");
                  setMasterPwDraft(masterAcc.passwordPlain || "");
                  setShowMasterPwDraft(Boolean(masterAcc.passwordPlain));
                  setMasterEditing(true);
                }}
              >
                ✏ {masterAcc.configured ? L("ইউজার আইডি ও পাসওয়ার্ড এডিট করুন", "Edit User ID & Password") : L("+ অ্যাডমিন আইডি সেট করুন", "+ Set Admin ID")}
              </button>
              {isDeveloper && (confirmDelMaster ? (
                <>
                  <span style={{ fontSize: 12.5, color: "var(--danger)", fontWeight: 700 }}>
                    {L("অ্যাডমিন লগইন মুছে ফেলবেন?", "Delete Admin login?")}
                  </span>
                  <button type="button" className="mini-btn red" disabled={masterBusy} onClick={deleteMasterCreds}>
                    {L("হ্যাঁ, মুছুন", "Yes, Delete")}
                  </button>
                  <button type="button" className="mini-btn" disabled={masterBusy} onClick={() => setConfirmDelMaster(false)}>
                    {L("বাতিল", "Cancel")}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="mini-btn red"
                  disabled={!masterAcc.configured || masterBusy}
                  onClick={() => setConfirmDelMaster(true)}
                >
                  🗑 {L("অ্যাডমিন আইডি ডিলিট / রিসেট", "Delete / Reset Admin ID")}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="kpis" style={{ marginBottom: 16 }}>
        <div className="kpi">
          <b>{fmtNum(safeAccounts.length, lang)}</b>
          <span>{L("মোট তৈরি আইডি", "Total Staff IDs")}</span>
        </div>
        <div className="kpi">
          <b style={{ color: "var(--brand)" }}>{fmtNum(activeCount, lang)}</b>
          <span>{L("সক্রিয় আইডি", "Active IDs")}</span>
        </div>
        <div className="kpi">
          <b style={{ color: inactiveCount > 0 ? "var(--danger)" : "var(--muted)" }}>
            {fmtNum(inactiveCount, lang)}
          </b>
          <span>{L("নিষ্ক্রিয় আইডি", "Inactive IDs")}</span>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0 }}>
              {editingId
                ? L("✏ শিক্ষক ও কর্মচারী আইডি সম্পাদনা", "✏ Edit Staff ID")
                : L("➕ নতুন শিক্ষক ও কর্মচারী আইডি", "➕ New Teacher / Staff ID")}
            </h3>
          </div>
          {!editingId && directoryOptions.length > 0 && (
            <div style={{ minWidth: 240, maxWidth: 320 }}>
              <select
                aria-label={L("তালিকা থেকে তথ্য নিন (ঐচ্ছিক)", "Auto-fill from directory (optional)")}
                defaultValue=""
                onChange={(e) => {
                  applyDirectoryPick(e.target.value);
                  e.target.value = "";
                }}
              >
                <option value="">{L("ঐচ্ছিক: শিক্ষক/কর্মী তালিকা থেকে তথ্য নিন…", "Optional: Fill from Teacher/Staff list…")}</option>
                {directoryOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.group}: {opt.name} ({opt.designation})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-grid" style={{ gap: 12 }}>
            <div>
              <label>{L("নাম *", "Name *")}</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder={L("যেমন: মোঃ রফিকুল ইসলাম", "e.g. Md. Rafiqul Islam")}
              />
            </div>

            <div>
              <label>{L("পদবী *", "Designation *")}</label>
              <input
                type="text"
                required
                value={form.designation}
                onChange={(e) => setForm((p) => ({ ...p, designation: e.target.value }))}
                placeholder={L("যেমন: সহকারী শিক্ষক / অফিস সহকারী", "e.g. Assistant Teacher / Office Assistant")}
              />
            </div>

            <div>
              <label>{L("ইমেইল (ইউজার আইডি হবে) *", "Email (User ID) *")}</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="teacher@school.com"
                autoComplete="off"
              />
            </div>

            <div>
              <label>
                {editingId
                  ? L("নতুন পাসওয়ার্ড (পরিবর্তন করতে চাইলে)", "New Password (leave blank to keep existing)")
                  : L("পাসওয়ার্ড * (কমপক্ষে ৬ অক্ষর)", "Password * (min 6 characters)")}
              </label>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <input
                  type={showPass ? "text" : "password"}
                  required={!editingId}
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder={editingId ? L("নতুন পাসওয়ার্ড লিখুন", "Enter new password") : L("পাসওয়ার্ড লিখুন", "Enter password")}
                  autoComplete="new-password"
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowPass((v) => !v)}
                  title={showPass ? L("লুকান", "Hide") : L("দেখুন", "Show")}
                >
                  {showPass ? L("লুকান", "Hide") : L("দেখুন", "Show")}
                </button>
              </div>
            </div>

            <div>
              <label>{L("মোবাইল নাম্বার", "Mobile Number")}</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="01XXXXXXXXX"
              />
            </div>

            <div>
              <label>{L("ছবি আপলোড (JPG / PNG / WebP)", "Upload Photo (JPG / PNG / WebP)")}</label>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  style={{ flex: 1 }}
                />
                {previewPhoto && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <img
                      src={previewPhoto}
                      alt={form.name || L("ছবি", "Photo")}
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 10,
                        objectFit: "cover",
                        border: "1px solid var(--line)",
                      }}
                    />
                    <button
                      type="button"
                      className="mini-btn red"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          photoDataUrl: "",
                          photoUrl: "",
                          removePhoto: true,
                        }))
                      }
                    >
                      {L("ছবি সরান", "Remove")}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: 16,
              padding: 14,
              borderRadius: 12,
              border: "1px solid var(--line)",
              background: "var(--surface2)",
            }}
          >
            <div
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
                <div style={{ fontWeight: 700, fontSize: 15, color: "var(--ink)" }}>
                  🔐 {L("ওয়েবসাইট ও প্যানেল অ্যাক্সেস অনুমতি নির্বাচন করুন", "Select Website & Panel Module Access")}
                </div>
                <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>
                  {L(
                    "অ্যাডমিন যে অংশে ও যে অপশনে টিক দেবেন, শিক্ষক/কর্মচারী কেবলমাত্র সেই অংশ ও ক্ষমতাই অ্যাক্সেস করতে পারবেন।",
                    "Teacher/Staff will ONLY see and operate on the modules and permission level ticked below."
                  )}
                </div>
              </div>
              <span
                style={{
                  padding: "4px 10px",
                  borderRadius: 8,
                  background: "var(--brand-soft)",
                  color: "var(--brand-dark)",
                  fontWeight: 700,
                  fontSize: 12.5,
                }}
              >
                {L(
                  `নির্বাচিত: ${fmtNum(Object.keys(form.modulePermissions || {}).length, lang)}টি`,
                  `Selected: ${Object.keys(form.modulePermissions || {}).length}`
                )}
              </span>
            </div>

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
              <button
                type="button"
                className="mini-btn"
                onClick={() => applyAllModulesPreset("view")}
              >
                {L("সবগুলোতে শুধু ভিউ", "All: View Only")}
              </button>
              <button
                type="button"
                className="mini-btn"
                onClick={() => applyAllModulesPreset("view_edit")}
              >
                {L("সবগুলোতে ভিউ ও এডিট", "All: View & Edit")}
              </button>
              <button
                type="button"
                className="mini-btn"
                onClick={() => applyAllModulesPreset("view_edit_delete")}
              >
                {L("সবগুলোতে ভিউ, এডিট ও ডিলিট", "All: View, Edit & Delete")}
              </button>
              <button
                type="button"
                className="mini-btn red"
                onClick={() => applyAllModulesPreset("")}
              >
                {L("সব বাতিল করুন", "Clear All")}
              </button>
            </div>

            {[
              {
                key: "school",
                titleBn: "বিদ্যালয় ও একাডেমিক অংশ",
                titleEn: "School & Academic Modules",
              },
              {
                key: "office",
                titleBn: "অফিস ম্যানেজমেন্ট ও সেটিংস",
                titleEn: "Office Management & Settings",
              },
            ].map((grp) => {
              const items = ASSIGNABLE_MODULES.filter((m) => m.group === grp.key);
              return (
                <div key={grp.key} style={{ marginTop: grp.key === "office" ? 12 : 0 }}>
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                      color: "var(--muted)",
                      marginBottom: 6,
                    }}
                  >
                    {lang === "en" ? grp.titleEn : grp.titleBn}
                  </div>
                  <div style={{ display: "grid", gap: 6 }}>
                    {items.map((m) => {
                      const assigned = (form.modulePermissions || {})[m.id] || "";
                      const isEnabled = Boolean(assigned);
                      return (
                        <React.Fragment key={m.id}>
                          <div
                            style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 10,
                            flexWrap: "wrap",
                            padding: "8px 10px",
                            borderRadius: 9,
                            border: isEnabled
                              ? "1.5px solid var(--brand)"
                              : "1px solid var(--line)",
                            background: isEnabled ? "#f0fdf4" : "var(--surface)",
                          }}
                        >
                          <label
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 8,
                              cursor: "pointer",
                              fontWeight: isEnabled ? 700 : 500,
                              fontSize: 13.5,
                              margin: 0,
                              minWidth: 190,
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={isEnabled}
                              onChange={() => toggleModuleAccess(m.id)}
                              style={{ width: 16, height: 16, accentColor: "var(--brand)" }}
                            />
                            <span>{m.icon}</span>
                            <span>{lang === "en" ? m.en : m.bn}</span>
                          </label>

                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              flexWrap: "wrap",
                            }}
                          >
                            {PERM_OPTIONS.map((opt) => {
                              const picked = assigned === opt.id;
                              return (
                                <label
                                  key={opt.id}
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 5,
                                    padding: "4px 9px",
                                    borderRadius: 7,
                                    cursor: "pointer",
                                    fontSize: 12.5,
                                    fontWeight: picked ? 700 : 500,
                                    border: picked
                                      ? "1px solid var(--brand)"
                                      : "1px solid var(--line)",
                                    background: picked ? "var(--brand)" : "var(--surface)",
                                    color: picked ? "#fff" : "var(--ink2)",
                                    margin: 0,
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={picked}
                                    onChange={() => {
                                      if (picked) {
                                        toggleModuleAccess(m.id);
                                      } else {
                                        setModulePermLevel(m.id, opt.id);
                                      }
                                    }}
                                    style={{
                                      width: 14,
                                      height: 14,
                                      accentColor: picked ? "#fff" : "var(--brand)",
                                    }}
                                  />
                                  <span>{lang === "en" ? opt.en : opt.bn}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                        {m.id === "dashboard" && isEnabled && (
                          <div
                            style={{
                              marginTop: 4,
                              marginLeft: 12,
                              padding: 12,
                              borderRadius: 10,
                              border: "1px dashed var(--brand)",
                              background: "var(--surface)",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 8,
                                flexWrap: "wrap",
                                marginBottom: 8,
                              }}
                            >
                              <div>
                                <div style={{ fontWeight: 700, fontSize: 13, color: "var(--ink)" }}>
                                  📊 {L("ড্যাশবোর্ডে কোন কোন অপশন দেখতে পারবে (View Access)", "Select Dashboard View Options")}
                                </div>
                                <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                                  {L(
                                    "যে অপশনগুলোতে টিক দেবেন, লগইনের পর ড্যাশবোর্ডে শুধু সেগুলোই দেখা যাবে।",
                                    "Only the ticked widgets will appear on this user's Dashboard."
                                  )}
                                </div>
                              </div>
                              <div style={{ display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" }}>
                                <span
                                  style={{
                                    padding: "2px 8px",
                                    borderRadius: 6,
                                    background: "var(--brand-soft)",
                                    color: "var(--brand-dark)",
                                    fontWeight: 700,
                                    fontSize: 11.5,
                                  }}
                                >
                                  {fmtNum((form.dashboardWidgets || []).length, lang)}/{fmtNum(ALL_DASHBOARD_WIDGET_IDS.length, lang)}
                                </span>
                                <button type="button" className="mini-btn" onClick={() => applyDashboardPreset(ALL_DASHBOARD_WIDGET_IDS)}>
                                  {L("সব নির্বাচন", "All")}
                                </button>
                                <button type="button" className="mini-btn" onClick={() => applyDashboardPreset(PRIMARY_DASHBOARD_WIDGET_IDS)}>
                                  {L("মূল ৪টি", "Primary 4")}
                                </button>
                                <button type="button" className="mini-btn red" onClick={() => applyDashboardPreset([])}>
                                  {L("সব বাতিল", "Clear")}
                                </button>
                              </div>
                            </div>
                            <div style={{ display: "grid", gap: 8 }}>
                              {DASHBOARD_WIDGET_GROUPS.map((wg) => {
                                const wItems = DASHBOARD_WIDGET_OPTIONS.filter((w) => w.group === wg.key);
                                return (
                                  <div key={wg.key}>
                                    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>
                                      {lang === "en" ? wg.en : wg.bn}
                                    </div>
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                      {wItems.map((w) => {
                                        const checked = (form.dashboardWidgets || []).includes(w.id);
                                        return (
                                          <label
                                            key={w.id}
                                            style={{
                                              display: "inline-flex",
                                              alignItems: "center",
                                              gap: 5,
                                              padding: "4px 9px",
                                              borderRadius: 7,
                                              cursor: "pointer",
                                              fontSize: 12,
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
                                              onChange={() => toggleDashboardWidget(w.id)}
                                              style={{ width: 14, height: 14, accentColor: "var(--brand)" }}
                                            />
                                            <span>{w.icon}</span>
                                            <span>{lang === "en" ? w.en : w.bn}</span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {Object.keys(form.modulePermissions || {}).length === 0 && (
              <div style={{ marginTop: 10, fontSize: 12.5, color: "var(--warn)", fontWeight: 600 }}>
                ⚠ {L(
                  "এখনো কোনো মডিউলে টিক দেওয়া হয়নি — টিক না দিলে লগইনের পর কোনো মডিউল অ্যাক্সেস থাকবে না।",
                  "No module selected yet — this account will have no module access until ticked."
                )}
              </div>
            )}
          </div>

          {formErr && (
            <div
              role="alert"
              style={{
                marginTop: 12,
                padding: "10px 12px",
                borderRadius: 8,
                background: "var(--danger-soft)",
                color: "var(--danger)",
                fontSize: "13.5px",
                fontWeight: 600,
              }}
            >
              {formErr}
            </div>
          )}

          <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
            <button type="submit" className="btn btn-brand" disabled={busy}>
              {busy
                ? L("সংরক্ষণ হচ্ছে…", "Saving…")
                : editingId
                ? L("পরিবর্তন সংরক্ষণ করুন", "Save Changes")
                : L("+ ইউজার আইডি ও পাসওয়ার্ড তৈরি করুন", "+ Create User ID & Password")}
            </button>
            {(editingId ||
              form.name ||
              form.designation ||
              form.email ||
              form.phone ||
              form.password ||
              previewPhoto ||
              Object.keys(form.modulePermissions || {}).length > 0) && (
              <button type="button" className="btn btn-ghost" onClick={resetForm} disabled={busy}>
                {L("রিসেট / বাতিল", "Reset / Cancel")}
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <div className="toolbar" style={{ marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>{L("তৈরিকৃত শিক্ষক ও কর্মচারী আইডি তালিকা", "Created Teacher & Staff IDs")}</h3>
          <span className="sp"></span>
          {canViewPasswords && (
            <button
              type="button"
              className="mini-btn"
              onClick={() => {
                const next = !showAllPw;
                setShowAllPw(next);
                setRevealedPwMap({});
              }}
            >
              {showAllPw ? `🙈 ${L("সব পাসওয়ার্ড লুকান", "Hide Passwords")}` : `👁 ${L("সব পাসওয়ার্ড দেখুন", "Show Passwords")}`}
            </button>
          )}
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={L("নাম, পদবী, ইমেইল বা মোবাইল খুঁজুন…", "Search name, designation, email or phone…")}
            style={{ maxWidth: 280 }}
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ width: "auto", minWidth: 130 }}
          >
            <option value="all">{L("সকল অবস্থা", "All Status")}</option>
            <option value="active">{L("সক্রিয়", "Active")}</option>
            <option value="inactive">{L("নিষ্ক্রিয়", "Inactive")}</option>
          </select>
        </div>

        {filteredAccounts.length === 0 ? (
          <div className="empty">
            <b>{L("কোনো শিক্ষক বা কর্মচারী আইডি পাওয়া যায়নি", "No Teacher or Staff IDs Found")}</b>
            {L(
              "উপরের ফর্মে নাম, পদবী, ইমেইল, পাসওয়ার্ড, মোবাইল ও ছবি দিয়ে নতুন ইউজার আইডি তৈরি করুন।",
              "Use the form above to create a Teacher or Staff User ID and password."
            )}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{L("নাম ও ছবি", "Name & Photo")}</th>
                  <th>{L("পদবী", "Designation")}</th>
                  <th>{L("ইমেইল (ইউজার আইডি)", "Email (User ID)")}</th>
                  {canViewPasswords && <th>{L("পাসওয়ার্ড", "Password")}</th>}
                  <th>{L("মোবাইল নাম্বার", "Mobile Number")}</th>
                  <th>{L("অ্যাক্সেস অনুমতি", "Access Permissions")}</th>
                  <th>{L("অবস্থা", "Status")}</th>
                  <th>{L("তৈরির তারিখ", "Created")}</th>
                  <th>{L("অ্যাকশন", "Actions")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredAccounts.map((acc) => {
                  const photo = safePhotoSrc(acc.photoUrl || "");
                  const isActive = acc.active !== false;
                  const initials = String(acc.name || "?")
                    .trim()
                    .slice(0, 2);
                  const permMap =
                    acc.modulePermissions && typeof acc.modulePermissions === "object" && !Array.isArray(acc.modulePermissions)
                      ? acc.modulePermissions
                      : {};
                  const permEntries = Object.entries(permMap).filter(([mid, lvl]) => Boolean(mid) && typeof lvl === "string" && Boolean(lvl));
                  return (
                    <tr key={acc.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          {photo ? (
                            <img
                              src={photo}
                              alt={acc.name}
                              style={{
                                width: 38,
                                height: 38,
                                borderRadius: 8,
                                objectFit: "cover",
                                border: "1px solid var(--line)",
                                flex: "none",
                              }}
                            />
                          ) : (
                            <span
                              style={{
                                width: 38,
                                height: 38,
                                borderRadius: 8,
                                background: "var(--brand-soft)",
                                color: "var(--brand-dark)",
                                fontWeight: 700,
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                border: "1px solid var(--line)",
                                flex: "none",
                              }}
                            >
                              {initials}
                            </span>
                          )}
                          <b>{acc.name}</b>
                        </div>
                      </td>
                      <td>{tDesignation(acc.designation, lang) || acc.designation || "—"}</td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <code style={{ fontSize: "13px", fontWeight: 600 }}>{acc.email}</code>
                          <button
                            type="button"
                            className="mini-btn"
                            onClick={() => copyTextVal(acc.email, "ইমেইল (ইউজার আইডি)", "Email (User ID)")}
                          >
                            {L("কপি", "Copy")}
                          </button>
                        </div>
                      </td>
                      {canViewPasswords && (() => {
                        const isRowPwShown =
                          revealedPwMap[acc.id] !== undefined
                            ? Boolean(revealedPwMap[acc.id])
                            : showAllPw;
                        return (
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              <code style={{ fontSize: "13px", fontWeight: 600 }}>
                                {acc.passwordPlain && typeof acc.passwordPlain === "string"
                                  ? (isRowPwShown ? acc.passwordPlain : "••••••")
                                  : L("এডিট করে দেখুন/সেট করুন", "Edit to set")}
                              </code>
                              {acc.passwordPlain && (
                                <>
                                  <button
                                    type="button"
                                    className="mini-btn"
                                    onClick={() =>
                                      setRevealedPwMap((prev) => ({ ...prev, [acc.id]: !isRowPwShown }))
                                    }
                                    title={isRowPwShown ? L("লুকান", "Hide") : L("দেখুন", "Show")}
                                  >
                                    {isRowPwShown ? "🙈" : "👁"}
                                  </button>
                                  <button
                                    type="button"
                                    className="mini-btn"
                                    onClick={() => copyTextVal(acc.passwordPlain, "পাসওয়ার্ড", "Password")}
                                  >
                                    {L("কপি", "Copy")}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        );
                      })()}
                      <td>{acc.phone ? fmtNum(acc.phone, lang) : "—"}</td>
                      <td style={{ maxWidth: 260 }}>
                        {permEntries.length === 0 ? (
                          <span style={{ fontSize: 12, color: "var(--danger)", fontWeight: 600 }}>
                            {L("কোনো অ্যাক্সেস নেই", "No access")}
                          </span>
                        ) : (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                            {permEntries.slice(0, 3).map(([mid, lvl]) => {
                              const modInfo = ASSIGNABLE_MODULES.find((x) => x.id === mid);
                              const optInfo = PERM_OPTIONS.find((x) => x.id === lvl);
                              const mLabel = modInfo ? (lang === "en" ? modInfo.en : modInfo.bn) : mid;
                              const pLabel = optInfo ? (lang === "en" ? optInfo.shortEn : optInfo.shortBn) : lvl;
                              return (
                                <span
                                  key={mid}
                                  title={`${mLabel}: ${optInfo ? (lang === "en" ? optInfo.en : optInfo.bn) : lvl}`}
                                  style={{
                                    display: "inline-block",
                                    padding: "2px 7px",
                                    borderRadius: 6,
                                    fontSize: 11.5,
                                    fontWeight: 600,
                                    background:
                                      lvl === "view_edit_delete"
                                        ? "#dcfce7"
                                        : lvl === "view_edit"
                                        ? "#dbeafe"
                                        : "#f1f5f9",
                                    color:
                                      lvl === "view_edit_delete"
                                        ? "#166534"
                                        : lvl === "view_edit"
                                        ? "#1e40af"
                                        : "#334155",
                                  }}
                                >
                                  {mLabel} ({pLabel})
                                </span>
                              );
                            })}
                            {permEntries.length > 3 && (
                              <span
                                title={permEntries
                                  .map(([mid, lvl]) => {
                                    const modInfo = ASSIGNABLE_MODULES.find((x) => x.id === mid);
                                    const optInfo = PERM_OPTIONS.find((x) => x.id === lvl);
                                    return `${modInfo ? (lang === "en" ? modInfo.en : modInfo.bn) : mid}: ${
                                      optInfo ? (lang === "en" ? optInfo.en : optInfo.bn) : lvl
                                    }`;
                                  })
                                  .join(", ")}
                                style={{
                                  display: "inline-block",
                                  padding: "2px 7px",
                                  borderRadius: 6,
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                  background: "var(--surface2)",
                                  color: "var(--ink2)",
                                  border: "1px solid var(--line)",
                                }}
                              >
                                +{fmtNum(permEntries.length - 3, lang)} {L("আরও", "more")}
                              </span>
                            )}
                            {permMap.dashboard && Array.isArray(acc.dashboardWidgets) && (
                              <span
                                title={
                                  acc.dashboardWidgets.length > 0
                                    ? acc.dashboardWidgets
                                        .map((id) => {
                                          const w = DASHBOARD_WIDGET_OPTIONS.find((o) => o.id === id);
                                          return w ? (lang === "en" ? w.en : w.bn) : id;
                                        })
                                        .join(", ")
                                    : L("কোনো ড্যাশবোর্ড অপশন নির্বাচিত নয়", "No dashboard widgets selected")
                                }
                                style={{
                                  display: "inline-block",
                                  padding: "2px 7px",
                                  borderRadius: 6,
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                  background: "#e0f2fe",
                                  color: "#075985",
                                }}
                              >
                                📊 {fmtNum(acc.dashboardWidgets.length, lang)}/{fmtNum(ALL_DASHBOARD_WIDGET_IDS.length, lang)}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td>
                        {isActive ? (
                          <span className="pill pill-ok">{L("সক্রিয়", "Active")}</span>
                        ) : (
                          <span className="pill pill-bad">{L("নিষ্ক্রিয়", "Inactive")}</span>
                        )}
                      </td>
                      <td>{acc.createdAt ? fmtDate(String(acc.createdAt).slice(0, 10), lang) : "—"}</td>
                      <td>
                        <div className="row-actions">
                          <EditHistoryBadge
                            collectionKey="staffAccounts"
                            recordId={acc.id}
                            label={acc.name || acc.id}
                          />
                          <button
                            type="button"
                            className="mini-btn"
                            onClick={() => startEdit(acc)}
                          >
                            {L("সম্পাদনা", "Edit")}
                          </button>
                          <button
                            type="button"
                            className="mini-btn"
                            disabled={togglingId === acc.id}
                            onClick={() => handleToggleActive(acc)}
                          >
                            {isActive ? L("নিষ্ক্রিয় করুন", "Deactivate") : L("সক্রিয় করুন", "Activate")}
                          </button>
                          {confirmDelId === acc.id ? (
                            <>
                              <button
                                type="button"
                                className="mini-btn red"
                                disabled={deletingId === acc.id}
                                onClick={() => handleDelete(acc)}
                              >
                                {deletingId === acc.id ? L("মুছছে…", "Deleting…") : L("নিশ্চিত মুছুন", "Confirm")}
                              </button>
                              <button
                                type="button"
                                className="mini-btn"
                                onClick={() => setConfirmDelId("")}
                              >
                                {L("বাতিল", "Cancel")}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="mini-btn red"
                              onClick={() => setConfirmDelId(acc.id)}
                            >
                              {L("মুছুন", "Delete")}
                            </button>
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
    </div>
  );
}

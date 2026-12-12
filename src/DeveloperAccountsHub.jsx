import React, { useState, useEffect, useMemo } from "react";
import { useLang, fmtNum, fmtDate, fmtYear, tClass, tSection, tDesignation } from "./i18n.js";

function safePhoto(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\r\n]+$/i.test(s)) return s;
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

export default function DeveloperAccountsHub({
  authToken,
  user,
  data,
  setData,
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
  const [masterInfo, setMasterInfo] = useState({ email: "sizu111@gmail.com", configured: false, envManaged: false, updatedAt: "" });
  const [devInfo, setDevInfo] = useState({ email: user?.id || "", configured: true, envManaged: false, emailEnvPinned: false, updatedAt: "" });
  const [studentAccounts, setStudentAccounts] = useState([]);

  // Footer Developer Profile & Photo edit/delete state (Developer / Master Admin only)
  const [devProfileForm, setDevProfileForm] = useState(() => pickDevProfileForm(data?.settings));
  const [devProfileBusy, setDevProfileBusy] = useState(false);
  const [confirmClearDevProfile, setConfirmClearDevProfile] = useState(false);

  // Master Admin edit/delete state
  const [masterNewPass, setMasterNewPass] = useState("");
  const [showMasterPass, setShowMasterPass] = useState(false);
  const [masterBusy, setMasterBusy] = useState(false);
  const [confirmClearMaster, setConfirmClearMaster] = useState(false);

  // Developer self edit state
  const [devEmailInput, setDevEmailInput] = useState(user?.id || "");
  const [devNewPass, setDevNewPass] = useState("");
  const [showDevPass, setShowDevPass] = useState(false);
  const [devBusy, setDevBusy] = useState(false);

  // Staff accounts view/edit/delete state
  const [staffSearch, setStaffSearch] = useState("");
  const [editStaff, setEditStaff] = useState(null);
  const [staffEditForm, setStaffEditForm] = useState({ name: "", designation: "", email: "", phone: "", newPassword: "", active: true });
  const [staffBusy, setStaffBusy] = useState(false);
  const [confirmDelStaffId, setConfirmDelStaffId] = useState("");

  // Student accounts view/edit/delete state
  const [stuSearch, setStuSearch] = useState("");
  const [revealedStuPw, setRevealedStuPw] = useState({});
  const [editStuCred, setEditStuCred] = useState(null);
  const [stuEditForm, setStuEditForm] = useState({ name: "", cls: "", section: "", year: "", newPassword: "" });
  const [stuBusy, setStuBusy] = useState(false);
  const [confirmDelStuId, setConfirmDelStuId] = useState("");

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
        if (json.masterAccount) setMasterInfo(json.masterAccount);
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

  const saveMasterPassword = async e => {
    e.preventDefault();
    if (!masterNewPass || masterNewPass.length < 6) {
      toast && toast(L("নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে", "Password must be at least 6 characters"), true);
      return;
    }
    setMasterBusy(true);
    try {
      const res = await fetch("/api/developer/master-account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
        body: JSON.stringify({ newPassword: masterNewPass }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("পাসওয়ার্ড পরিবর্তন করা যায়নি", "Could not update Master Admin password"), true);
        return;
      }
      setMasterNewPass("");
      setMasterInfo(prev => ({ ...prev, configured: true, updatedAt: json.updatedAt || new Date().toISOString() }));
      toast && toast(L("মাস্টার অ্যাডমিন পাসওয়ার্ড আপডেট হয়েছে", "Master Admin password updated"));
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
      setMasterInfo(prev => ({ ...prev, configured: false, updatedAt: new Date().toISOString() }));
      toast && toast(L("মাস্টার অ্যাডমিন পাসওয়ার্ড রিসেট/মুছে ফেলা হয়েছে", "Master Admin credentials cleared"));
    } catch {
      toast && toast(L("সার্ভার ত্রুটি", "Server error"), true);
    } finally {
      setMasterBusy(false);
    }
  };

  const saveDevAccount = async e => {
    e.preventDefault();
    if (!devEmailInput.trim() || !/^\S+@\S+\.\S+$/.test(devEmailInput.trim())) {
      toast && toast(L("সঠিক ইমেইল দিন", "Please enter a valid email"), true);
      return;
    }
    if (devNewPass && devNewPass.length < 6) {
      toast && toast(L("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে", "Password must be at least 6 characters"), true);
      return;
    }
    setDevBusy(true);
    try {
      const res = await fetch("/api/developer/developer-account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
        body: JSON.stringify({ email: devEmailInput.trim(), newPassword: devNewPass }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("আপডেট করা যায়নি", "Could not update Developer account"), true);
        return;
      }
      setDevNewPass("");
      setDevInfo(prev => ({ ...prev, email: json.email || devEmailInput.trim(), configured: true, updatedAt: json.updatedAt || new Date().toISOString() }));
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

  const openEditStaff = acc => {
    setEditStaff(acc);
    setStaffEditForm({
      name: acc.name || "",
      designation: acc.designation || "",
      email: acc.email || "",
      phone: acc.phone || "",
      newPassword: "",
      active: acc.active !== false,
    });
  };

  const saveEditStaff = async e => {
    e.preventDefault();
    if (!editStaff) return;
    if (!staffEditForm.name.trim() || !staffEditForm.designation.trim() || !staffEditForm.email.trim()) {
      toast && toast(L("নাম, পদবী ও ইমেইল দিন", "Name, designation, and email are required"), true);
      return;
    }
    if (staffEditForm.newPassword && staffEditForm.newPassword.length < 6) {
      toast && toast(L("নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে", "Password must be at least 6 characters"), true);
      return;
    }
    setStaffBusy(true);
    try {
      const res = await fetch("/api/school/staff-accounts/" + encodeURIComponent(editStaff.id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
        body: JSON.stringify({
          name: staffEditForm.name.trim(),
          designation: staffEditForm.designation.trim(),
          email: staffEditForm.email.trim(),
          phone: staffEditForm.phone.trim(),
          active: staffEditForm.active,
          ...(staffEditForm.newPassword ? { newPassword: staffEditForm.newPassword } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast && toast(json.message || L("স্টাফ তথ্য আপডেট করা যায়নি", "Could not update staff account"), true);
        return;
      }
      if (json.account && onStaffAccountsChange) {
        onStaffAccountsChange(staffAccounts.map(x => (x.id === editStaff.id ? json.account : x)));
      }
      setEditStaff(null);
      toast && toast(L("স্টাফ অ্যাকাউন্ট আপডেট হয়েছে", "Staff account updated"));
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
      if (res.ok && json.ok && json.account && onStaffAccountsChange) {
        onStaffAccountsChange(staffAccounts.map(x => (x.id === acc.id ? json.account : x)));
        toast && toast(json.account.active ? L("অ্যাকাউন্ট সক্রিয় করা হয়েছে", "Account activated") : L("অ্যাকাউন্ট স্থগিত করা হয়েছে", "Account suspended"));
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

  const openEditStudentCred = stu => {
    setEditStuCred(stu);
    setStuEditForm({
      name: stu.name === "—" ? "" : stu.name || "",
      cls: stu.cls === "—" ? "" : stu.cls || "",
      section: stu.section || "ক",
      year: stu.year || "",
      newPassword: "",
    });
  };

  const saveEditStudentCred = async e => {
    e.preventDefault();
    if (!editStuCred) return;
    if (stuEditForm.newPassword && stuEditForm.newPassword.length < 4) {
      toast && toast(L("নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে", "Password must be at least 4 characters"), true);
      return;
    }
    setStuBusy(true);
    try {
      const res = await fetch("/api/school/student-credentials/" + encodeURIComponent(editStuCred.userId), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
        body: JSON.stringify({
          name: stuEditForm.name.trim(),
          cls: stuEditForm.cls.trim(),
          section: stuEditForm.section.trim(),
          year: stuEditForm.year.trim(),
          ...(stuEditForm.newPassword ? { newPassword: stuEditForm.newPassword } : {}),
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
            ...(stuEditForm.name.trim() ? { name: stuEditForm.name.trim() } : {}),
            ...(stuEditForm.cls.trim() ? { cls: stuEditForm.cls.trim() } : {}),
            ...(stuEditForm.section.trim() ? { section: stuEditForm.section.trim() } : {}),
          } : x),
        }));
      }
      setEditStuCred(null);
      await loadAllAccounts(false);
      toast && toast(L("শিক্ষার্থী অ্যাকাউন্ট আপডেট হয়েছে", "Student account updated"));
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

  return (
    <div className="dev-section-card">
      <div className="dev-section-head">
        <h3>👑 {L("সকল অ্যাকাউন্টের সম্পূর্ণ তথ্য ও নিয়ন্ত্রণ (Master Admin, Staff & Students)", "All Accounts Control (Master Admin, Staff & Students)")}</h3>
        <button type="button" className="mini-btn" onClick={() => loadAllAccounts(true)} disabled={loading}>
          {loading ? L("লোড হচ্ছে…", "Refreshing…") : `↻ ${L("তালিকা রিফ্রেশ", "Refresh Accounts")}`}
        </button>
      </div>

      <div className="role-tabs four" style={{ marginBottom: 14 }}>
        <button type="button" className={tab === "system" ? "on" : ""} onClick={() => setTab("system")}>
          👑 {L("মাস্টার অ্যাডমিন ও সিস্টেম", "Master Admin & System")}
        </button>
        <button type="button" className={tab === "devprofile" ? "on" : ""} onClick={() => setTab("devprofile")}>
          💻 {L("ডেভেলপার তথ্য ও ছবি", "Developer Profile & Photo")}
        </button>
        <button type="button" className={tab === "staff" ? "on" : ""} onClick={() => setTab("staff")}>
          🪪 {L(`শিক্ষক ও স্টাফ (${fmtNum(staffAccounts.length, lang)})`, `Teacher & Staff (${staffAccounts.length})`)}
        </button>
        <button type="button" className={tab === "students" ? "on" : ""} onClick={() => setTab("students")}>
          🎓 {L(`শিক্ষার্থী অ্যাকাউন্ট (${fmtNum(studentAccounts.length, lang)})`, `Student Accounts (${studentAccounts.length})`)}
        </button>
      </div>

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
              <div>
                <h4 style={{ margin: 0 }}>💻 {L("ফুটার ডেভেলপার প্রোফাইল ও ছবি সেটিংস", "Footer Developer Profile & Photo Settings")}</h4>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--muted)" }}>
                  {L("এই তথ্য ও ছবি ওয়েবসাইটের ফুটারের একদম নিচে প্রদর্শিত হবে। শুধুমাত্র ডেভেলপার ও মাস্টার অ্যাডমিন এটি পরিবর্তন বা মুছতে পারবেন।", "Displayed at the very bottom of the website footer. Only Developer or Master Admin can edit or delete this.")}
                </p>
              </div>
              <span className="pill pill-ok">🔒 {L("ডেভেলপার প্যানেল সংরক্ষিত", "Developer Panel Exclusive")}</span>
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

      {tab === "system" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 14 }}>
          <div className="card" style={{ borderTop: "4px solid #d97706" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <h4 style={{ margin: 0 }}>★ {L("মাস্টার অ্যাডমিন অ্যাকাউন্ট", "Master Admin Account")}</h4>
              <span className={`pill ${masterInfo.configured ? "pill-ok" : "pill-warn"}`}>
                {masterInfo.configured ? L("সক্রিয়", "Configured") : L("সেট করা নেই", "Not Set")}
              </span>
            </div>
            <div style={{ fontSize: 13.5, display: "grid", gap: 4, marginBottom: 12 }}>
              <div><span style={{ color: "var(--muted)" }}>{L("ইউজার আইডি / ইমেইল:", "User ID / Email:")}</span> <b>{masterInfo.email}</b></div>
              {masterInfo.updatedAt && (
                <div><span style={{ color: "var(--muted)" }}>{L("সর্বশেষ আপডেট:", "Last Updated:")}</span> {fmtDate(String(masterInfo.updatedAt).slice(0, 10), lang)}</div>
              )}
              <div><span style={{ color: "var(--muted)" }}>{L("অ্যাক্সেস:", "Access:")}</span> {L("সকল মডিউল (পূর্ণ অ্যাক্সেস)", "All Modules (Full Access)")}</div>
            </div>
            {masterInfo.envManaged ? (
              <p style={{ fontSize: 12.5, color: "var(--muted)", margin: 0 }}>
                {L("MASTER_ADMIN_PASSWORD এনভায়রনমেন্ট ভেরিয়েবল থেকে নিয়ন্ত্রিত হচ্ছে।", "Password is managed via MASTER_ADMIN_PASSWORD environment variable.")}
              </p>
            ) : (
              <>
                <form onSubmit={saveMasterPassword} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    type={showMasterPass ? "text" : "password"}
                    value={masterNewPass}
                    onChange={e => setMasterNewPass(e.target.value)}
                    placeholder={L("নতুন পাসওয়ার্ড (৬+ অক্ষর)", "New password (6+ chars)")}
                    style={{ flex: 1, minWidth: 160 }}
                  />
                  <button type="button" className="mini-btn" onClick={() => setShowMasterPass(p => !p)}>{showMasterPass ? "🙈" : "👁"}</button>
                  <button type="submit" className="btn btn-brand btn-sm" disabled={masterBusy}>
                    {masterBusy ? L("সেভ হচ্ছে…", "Saving…") : L("পাসওয়ার্ড পরিবর্তন", "Update Password")}
                  </button>
                </form>
                <div style={{ marginTop: 10 }}>
                  {confirmClearMaster ? (
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <span style={{ fontSize: 12.5, color: "var(--danger)", fontWeight: 700 }}>{L("মাস্টার পাসওয়ার্ড মুছে ফেলবেন?", "Clear Master Admin password?")}</span>
                      <button type="button" className="mini-btn red" onClick={clearMasterAccount} disabled={masterBusy}>{L("হ্যাঁ, মুছুন", "Yes, Clear")}</button>
                      <button type="button" className="mini-btn" onClick={() => setConfirmClearMaster(false)}>{L("বাতিল", "Cancel")}</button>
                    </div>
                  ) : (
                    <button type="button" className="mini-btn red" onClick={() => setConfirmClearMaster(true)} disabled={!masterInfo.configured || masterBusy}>
                      🗑 {L("মাস্টার অ্যাডমিন পাসওয়ার্ড রিসেট / মুছুন", "Reset / Clear Master Admin Login")}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="card" style={{ borderTop: "4px solid #4f46e5" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <h4 style={{ margin: 0 }}>⚡ {L("ডেভেলপার অ্যাকাউন্ট", "Developer Account")}</h4>
              <span className="pill pill-ok">{L("পূর্ণ কন্ট্রোল", "Full Control")}</span>
            </div>
            <div style={{ fontSize: 13.5, display: "grid", gap: 4, marginBottom: 12 }}>
              <div><span style={{ color: "var(--muted)" }}>{L("বর্তমান ইমেইল:", "Current Email:")}</span> <b>{devInfo.email}</b></div>
              {devInfo.updatedAt && (
                <div><span style={{ color: "var(--muted)" }}>{L("সর্বশেষ আপডেট:", "Last Updated:")}</span> {fmtDate(String(devInfo.updatedAt).slice(0, 10), lang)}</div>
              )}
            </div>
            {devInfo.envManaged ? (
              <p style={{ fontSize: 12.5, color: "var(--muted)", margin: 0 }}>
                {L("DEVELOPER_PASSWORD এনভায়রনমেন্ট ভেরিয়েবল থেকে নিয়ন্ত্রিত হচ্ছে।", "Managed via DEVELOPER_PASSWORD environment variable.")}
              </p>
            ) : (
              <form onSubmit={saveDevAccount} style={{ display: "grid", gap: 8 }}>
                <input
                  type="email"
                  value={devEmailInput}
                  disabled={devInfo.emailEnvPinned}
                  onChange={e => setDevEmailInput(e.target.value)}
                  placeholder={L("ডেভেলপার ইমেইল", "Developer email")}
                />
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input
                    type={showDevPass ? "text" : "password"}
                    value={devNewPass}
                    onChange={e => setDevNewPass(e.target.value)}
                    placeholder={L("নতুন পাসওয়ার্ড (ঐচ্ছিক, ৬+ অক্ষর)", "New password (optional, 6+ chars)")}
                    style={{ flex: 1 }}
                  />
                  <button type="button" className="mini-btn" onClick={() => setShowDevPass(p => !p)}>{showDevPass ? "🙈" : "👁"}</button>
                </div>
                <button type="submit" className="btn btn-brand btn-sm" disabled={devBusy}>
                  {devBusy ? L("আপডেট হচ্ছে…", "Updating…") : L("ডেভেলপার তথ্য সংরক্ষণ", "Save Developer Account")}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {tab === "staff" && (
        <div>
          <div style={{ display: "flex", gap: 10, justifyContent: "space-between", flexWrap: "wrap", marginBottom: 12 }}>
            <input
              value={staffSearch}
              onChange={e => setStaffSearch(e.target.value)}
              placeholder={L("নাম, পদবী, ইমেইল বা ফোন দিয়ে খুঁজুন…", "Search by name, designation, email, or phone…")}
              style={{ flex: 1, minWidth: 220, maxWidth: 380 }}
            />
            <button type="button" className="btn btn-brand btn-sm" onClick={() => onOpenModule && onOpenModule("staff-ids")}>
              + {L("নতুন স্টাফ আইডি ও পারমিশন", "Add Staff ID / Permissions")}
            </button>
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
                        <td><b>{acc.email}</b></td>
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
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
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
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenModule && onOpenModule("students")}>
              🎓 {L("শিক্ষার্থী তালিকা শীট খুলুন", "Open Students Sheet")}
            </button>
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
                        <td><b style={{ fontFamily: "var(--latin)" }}>{stu.userId}</b></td>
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
                          <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                            <span style={{ fontFamily: "var(--latin)", fontSize: 12.5 }}>
                              {stu.passwordPlain ? (isShown ? stu.passwordPlain : "••••••") : L("সেট করা", "Set")}
                            </span>
                            {stu.passwordPlain && (
                              <button
                                type="button"
                                className="mini-btn"
                                onClick={() => setRevealedStuPw(prev => ({ ...prev, [stu.userId]: !prev[stu.userId] }))}
                              >
                                {isShown ? "🙈" : "👁"}
                              </button>
                            )}
                          </div>
                        </td>
                        <td>{stu.year ? fmtYear(stu.year, lang) : "—"}</td>
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button type="button" className="mini-btn" onClick={() => openEditStudentCred(stu)}>✏ {L("এডিট / পাসওয়ার্ড", "Edit / Password")}</button>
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

      {editStaff && (
        <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setEditStaff(null); }}>
          <form className="modal" onSubmit={saveEditStaff}>
            <h2>✏ {L("স্টাফ অ্যাকাউন্ট এডিট করুন", "Edit Staff Account")}</h2>
            <p className="sub">{editStaff.email}</p>
            <div className="form-grid">
              <div className="full"><label>{L("নাম *", "Name *")}</label><input value={staffEditForm.name} onChange={e => setStaffEditForm(f => ({ ...f, name: e.target.value }))} /></div>
              <div><label>{L("পদবী *", "Designation *")}</label><input value={staffEditForm.designation} onChange={e => setStaffEditForm(f => ({ ...f, designation: e.target.value }))} /></div>
              <div><label>{L("মোবাইল", "Phone")}</label><input value={staffEditForm.phone} onChange={e => setStaffEditForm(f => ({ ...f, phone: e.target.value }))} /></div>
              <div className="full"><label>{L("ইমেইল (ইউজার আইডি) *", "Email (User ID) *")}</label><input type="email" value={staffEditForm.email} onChange={e => setStaffEditForm(f => ({ ...f, email: e.target.value }))} /></div>
              <div className="full"><label>{L("নতুন পাসওয়ার্ড (ঐচ্ছিক)", "New Password (Optional)")}</label><input type="password" value={staffEditForm.newPassword} onChange={e => setStaffEditForm(f => ({ ...f, newPassword: e.target.value }))} placeholder={L("পরিবর্তন না করলে ফাঁকা রাখুন", "Leave blank to keep existing")} /></div>
              <div className="full" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input id="dev-staff-active" type="checkbox" checked={staffEditForm.active} onChange={e => setStaffEditForm(f => ({ ...f, active: e.target.checked }))} style={{ width: "auto" }} />
                <label htmlFor="dev-staff-active" style={{ margin: 0 }}>{L("অ্যাকাউন্ট সক্রিয় (Active)", "Account Active")}</label>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
              <button type="submit" className="btn btn-brand" disabled={staffBusy}>{staffBusy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : L("সংরক্ষণ করুন", "Save Changes")}</button>
              <button type="button" className="btn btn-ghost" onClick={() => { setEditStaff(null); onOpenModule && onOpenModule("staff-ids"); }}>🔐 {L("মডিউল পারমিশন", "Module Permissions")}</button>
              <button type="button" className="btn btn-ghost" onClick={() => setEditStaff(null)}>{L("বাতিল", "Cancel")}</button>
            </div>
          </form>
        </div>
      )}

      {editStuCred && (
        <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setEditStuCred(null); }}>
          <form className="modal" onSubmit={saveEditStudentCred}>
            <h2>✏ {L("শিক্ষার্থী অ্যাকাউন্ট ও পাসওয়ার্ড এডিট", "Edit Student Account & Password")}</h2>
            <p className="sub">{editStuCred.userId}</p>
            <div className="form-grid">
              <div className="full"><label>{L("নাম", "Name")}</label><input value={stuEditForm.name} onChange={e => setStuEditForm(f => ({ ...f, name: e.target.value }))} /></div>
              <div><label>{L("শ্রেণি", "Class")}</label><input value={stuEditForm.cls} onChange={e => setStuEditForm(f => ({ ...f, cls: e.target.value }))} /></div>
              <div><label>{L("শাখা", "Section")}</label><input value={stuEditForm.section} onChange={e => setStuEditForm(f => ({ ...f, section: e.target.value }))} /></div>
              <div><label>{L("শিক্ষাবর্ষ", "Academic Year")}</label><input value={stuEditForm.year} onChange={e => setStuEditForm(f => ({ ...f, year: e.target.value }))} /></div>
              <div><label>{L("নতুন পাসওয়ার্ড (ঐচ্ছিক, ৪+ অক্ষর)", "New Password (Optional, 4+ chars)")}</label><input type="text" value={stuEditForm.newPassword} onChange={e => setStuEditForm(f => ({ ...f, newPassword: e.target.value }))} placeholder={L("ফাঁকা রাখলে আগেরটিই থাকবে", "Leave blank to keep current")} /></div>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
              <button type="submit" className="btn btn-brand" disabled={stuBusy}>{stuBusy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : L("সংরক্ষণ করুন", "Save Changes")}</button>
              <button type="button" className="btn btn-ghost" onClick={() => setEditStuCred(null)}>{L("বাতিল", "Cancel")}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

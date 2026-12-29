import React, { useEffect, useState } from "react";
import { useLang, fmtNum } from "./i18n.js";

function sanitizeSlugInput(raw) {
  return String(raw || "")
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 40);
}

function buildShareUrl(tenantId) {
  if (typeof window === "undefined") return "";
  const origin = window.location.origin;
  if (!tenantId || tenantId === "default") return origin;
  return `${origin}/?school=${encodeURIComponent(tenantId)}`;
}

async function triggerAuthenticatedDownload(url, authToken, fallbackName) {
  const res = await fetch(url, {
    headers: { Authorization: "Bearer " + authToken },
    cache: "no-store",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || "Backup download failed");
  }
  const cd = res.headers.get("Content-Disposition") || "";
  const match = cd.match(/filename="([^"]+)"/i);
  const filename = match ? match[1] : fallbackName;
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export default function MultiClientHub({
  authToken,
  user,
  onSwitchSession,
  onOpenWorkspace,
  onBack,
  toast,
  compactHeader = false,
}) {
  const { lang, L } = useLang();
  const isPlatformOwner = Boolean(user && (user.role === "developer" || user.isPlatformOwner === true));
  const activeTenantId = (user && user.tenantId) || "default";

  const [loading, setLoading] = useState(true);
  const [institutions, setInstitutions] = useState([]);
  const [totals, setTotals] = useState({
    institutions: 0,
    active: 0,
    students: 0,
    teachers: 0,
    pendingAdmissions: 0,
    feesCollected: 0,
  });
  const [ownTenant, setOwnTenant] = useState(null);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState("");

  // Create form state
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    id: "",
    name: "",
    nameEn: "",
    eiin: "",
    address: "",
    phone: "",
    whatsapp: "",
    email: "",
    ownerName: "",
    ownerEmail: "",
    ownerPassword: "",
    note: "",
  });

  // Edit modal state
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({});

  // Safe inline delete confirmation state
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmText, setConfirmText] = useState("");

  const notify = (msg, isErr = false) => {
    if (toast) toast(msg, isErr);
  };

  const loadData = async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      if (isPlatformOwner) {
        const res = await fetch("/api/platform/institutions", {
          headers: { Authorization: "Bearer " + authToken },
          cache: "no-store",
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.ok) {
          setInstitutions(Array.isArray(json.institutions) ? json.institutions : []);
          if (json.totals) setTotals(json.totals);
        } else {
          notify(json.message || L("প্রতিষ্ঠানের তালিকা লোড করা যায়নি।", "Failed to load institutions."), true);
        }
      } else {
        const res = await fetch("/api/tenant/info", {
          headers: { Authorization: "Bearer " + authToken },
          cache: "no-store",
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.ok) {
          setOwnTenant(json.tenant || null);
        }
      }
    } catch {
      notify(L("সার্ভার সংযোগ ব্যর্থ হয়েছে।", "Server connection failed."), true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [authToken, isPlatformOwner]);

  const handleCopyLink = async (tenantId) => {
    const url = buildShareUrl(tenantId);
    try {
      await navigator.clipboard.writeText(url);
      notify(L("প্রতিষ্ঠানের ওয়েবসাইট লিংক কপি হয়েছে!", "Institution link copied!"));
    } catch {
      notify(url);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (busyId) return;
    const cleanId = sanitizeSlugInput(createForm.id);
    if (!cleanId || cleanId.length < 2) {
      notify(L("সঠিক প্রতিষ্ঠান আইডি দিন (কমপক্ষে ২ অক্ষর)।", "Enter a valid institution ID (min 2 chars)."), true);
      return;
    }
    if (!createForm.name.trim() || !createForm.ownerEmail.trim() || createForm.ownerPassword.length < 6) {
      notify(L("নাম, মালিকের লগইন আইডি এবং কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।", "Name, owner ID, and 6+ char password are required."), true);
      return;
    }
    setBusyId("create");
    try {
      const res = await fetch("/api/platform/institutions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + authToken,
        },
        body: JSON.stringify({ ...createForm, id: cleanId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        notify(json.message || L("প্রতিষ্ঠান তৈরি করা যায়নি।", "Could not create institution."), true);
        return;
      }
      notify(L("নতুন প্রতিষ্ঠান ও আলাদা ডাটাবেজ তৈরি হয়েছে!", "New institution and isolated database created!"));
      setShowCreate(false);
      setCreateForm({
        id: "",
        name: "",
        nameEn: "",
        eiin: "",
        address: "",
        phone: "",
        whatsapp: "",
        email: "",
        ownerName: "",
        ownerEmail: "",
        ownerPassword: "",
        note: "",
      });
      loadData();
    } catch {
      notify(L("সার্ভার সংযোগ ব্যর্থ হয়েছে।", "Server connection failed."), true);
    } finally {
      setBusyId("");
    }
  };

  const handleSwitchTenant = async (tenantId, openAfter = true) => {
    if (!isPlatformOwner || busyId) return;
    if (tenantId === activeTenantId) {
      if (openAfter && onOpenWorkspace) onOpenWorkspace(tenantId);
      return;
    }
    setBusyId(`switch:${tenantId}`);
    try {
      const res = await fetch("/api/platform/switch-tenant", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + authToken,
        },
        body: JSON.stringify({ tenantId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok || !json.token || !json.user) {
        notify(json.message || L("প্রতিষ্ঠানে প্রবেশ করা যায়নি।", "Could not switch institution."), true);
        return;
      }
      notify(L(`এখন "${json.user.tenantName || tenantId}" প্রতিষ্ঠানের সব অ্যাক্সেসে প্রবেশ করেছেন।`, `Switched to ${json.user.tenantName || tenantId} with full access.`));
      if (onSwitchSession) onSwitchSession(json.token, json.user);
      if (openAfter && onOpenWorkspace) onOpenWorkspace(tenantId);
    } catch {
      notify(L("সার্ভার সংযোগ ব্যর্থ হয়েছে।", "Server connection failed."), true);
    } finally {
      setBusyId("");
    }
  };

  const handleToggleStatus = async (inst) => {
    if (!isPlatformOwner || !inst || inst.isDefault || busyId) return;
    const nextStatus = inst.status === "active" ? "suspended" : "active";
    setBusyId(`status:${inst.id}`);
    try {
      const res = await fetch(`/api/platform/institutions/${encodeURIComponent(inst.id)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + authToken,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        notify(json.message || L("অবস্থা পরিবর্তন করা যায়নি।", "Could not update status."), true);
        return;
      }
      notify(
        nextStatus === "active"
          ? L(`"${inst.name}" সক্রিয় করা হয়েছে।`, `${inst.name} is now active.`)
          : L(`"${inst.name}" নিষ্ক্রিয় করা হয়েছে।`, `${inst.name} has been deactivated.`)
      );
      loadData();
    } catch {
      notify(L("সার্ভার সংযোগ ব্যর্থ হয়েছে।", "Server connection failed."), true);
    } finally {
      setBusyId("");
    }
  };

  const handleDownloadBackup = async (targetTenantId = null) => {
    const key = targetTenantId ? `dl:${targetTenantId}` : "dl:own";
    setBusyId(key);
    try {
      const url = isPlatformOwner && targetTenantId
        ? `/api/platform/institutions/${encodeURIComponent(targetTenantId)}/backup`
        : "/api/tenant/backup";
      await triggerAuthenticatedDownload(url, authToken, `backup-${targetTenantId || activeTenantId}.json`);
      notify(L("ডাটা ব্যাকআপ ডাউনলোড শুরু হয়েছে।", "Backup download started."));
    } catch (err) {
      notify(err.message || L("ব্যাকআপ ডাউনলোড ব্যর্থ হয়েছে।", "Backup download failed."), true);
    } finally {
      setBusyId("");
    }
  };

  const handleDownloadAllBackups = async () => {
    setBusyId("dl:all");
    try {
      await triggerAuthenticatedDownload("/api/platform/backup-all", authToken, "platform-all-institutions-backup.json");
      notify(L("সকল প্রতিষ্ঠানের পূর্ণ ব্যাকআপ ডাউনলোড শুরু হয়েছে।", "All-institutions backup download started."));
    } catch (err) {
      notify(err.message || L("ব্যাকআপ ডাউনলোড ব্যর্থ হয়েছে।", "Backup download failed."), true);
    } finally {
      setBusyId("");
    }
  };

  const openEditModal = (inst) => {
    setEditing(inst);
    setEditForm({
      newId: inst.id || "",
      name: inst.name || "",
      nameEn: inst.nameEn || "",
      eiin: inst.eiin || "",
      address: inst.address || "",
      phone: inst.phone || "",
      whatsapp: inst.whatsapp || "",
      email: inst.email || "",
      status: inst.status || "active",
      ownerName: inst.ownerName || "",
      ownerEmail: inst.ownerEmail || "",
      ownerPassword: "",
      note: inst.note || "",
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing || busyId) return;
    const cleanNewId = sanitizeSlugInput(editForm.newId);
    if (!editing.isDefault && cleanNewId.length < 2) {
      notify(L("সঠিক প্রতিষ্ঠান আইডি দিন (কমপক্ষে ২ অক্ষর)।", "Enter a valid institution ID (min 2 chars)."), true);
      return;
    }
    setBusyId(`edit:${editing.id}`);
    try {
      const payload = {
        ...editForm,
        ...(editing.isDefault ? {} : { newId: cleanNewId }),
      };
      const res = await fetch(`/api/platform/institutions/${encodeURIComponent(editing.id)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + authToken,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        notify(json.message || L("আপডেট করা যায়নি।", "Update failed."), true);
        return;
      }
      const nextId = json.institution?.id || editing.id;
      notify(
        json.renamedFrom
          ? L(`প্রতিষ্ঠানের আইডি "${json.renamedFrom}" থেকে "${nextId}"-এ আপডেট হয়েছে।`, `Institution ID updated to ${nextId}.`)
          : L("প্রতিষ্ঠানের তথ্য আপডেট হয়েছে।", "Institution updated.")
      );
      setEditing(null);
      if (json.renamedFrom && activeTenantId === json.renamedFrom) {
        await handleSwitchTenant(nextId, false);
      }
      loadData();
    } catch {
      notify(L("সার্ভার সংযোগ ব্যর্থ হয়েছে।", "Server connection failed."), true);
    } finally {
      setBusyId("");
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete || confirmText.trim().toLowerCase() !== confirmDelete.id.toLowerCase()) return;
    setBusyId(`del:${confirmDelete.id}`);
    try {
      const res = await fetch(`/api/platform/institutions/${encodeURIComponent(confirmDelete.id)}`, {
        method: "DELETE",
        headers: { Authorization: "Bearer " + authToken },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        notify(json.message || L("মুছে ফেলা যায়নি।", "Delete failed."), true);
        return;
      }
      notify(L("প্রতিষ্ঠানটি মুছে ফেলা হয়েছে।", "Institution deleted."));
      setConfirmDelete(null);
      setConfirmText("");
      if (activeTenantId === confirmDelete.id) {
        await handleSwitchTenant("default");
      } else {
        loadData();
      }
    } catch {
      notify(L("সার্ভার সংযোগ ব্যর্থ হয়েছে।", "Server connection failed."), true);
    } finally {
      setBusyId("");
    }
  };

  // ---------------- Client Institution Owner View ----------------
  if (!isPlatformOwner) {
    const shareUrl = buildShareUrl(activeTenantId);
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="card" style={{ padding: 20 }}>
          <h2 style={{ margin: "0 0 6px" }}>
            🏢 {L("আমার প্রতিষ্ঠান ও ডাটা ব্যাকআপ", "My Institution & Data Backup")}
          </h2>
          <p style={{ margin: 0, color: "var(--muted)", fontSize: 13.5 }}>
            {L(
              "আপনার প্রতিষ্ঠানের সকল তথ্য সম্পূর্ণ আলাদা ও সুরক্ষিত ডাটাবেজে সংরক্ষিত আছে। অন্য কোনো প্রতিষ্ঠানের অ্যাক্সেস নেই।",
              "Your institution's data is stored in a completely isolated database. Only your institution can access it."
            )}
          </p>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginTop: 18 }}>
            <div style={{ background: "rgba(15,23,42,.04)", borderRadius: 12, padding: 14, border: "1px solid var(--line)" }}>
              <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700 }}>{L("প্রতিষ্ঠানের নাম", "Institution Name")}</div>
              <div style={{ fontSize: 17, fontWeight: 800, marginTop: 4 }}>{ownTenant?.name || user?.tenantName || L("প্রধান প্রতিষ্ঠান", "Primary Institution")}</div>
            </div>
            <div style={{ background: "rgba(15,23,42,.04)", borderRadius: 12, padding: 14, border: "1px solid var(--line)" }}>
              <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700 }}>{L("প্রতিষ্ঠান আইডি (লগইনের জন্য)", "Institution ID (for login)")}</div>
              <div style={{ fontSize: 17, fontWeight: 800, marginTop: 4, fontFamily: "monospace" }}>{activeTenantId}</div>
            </div>
          </div>

          <div style={{ marginTop: 16, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
            <button
              type="button"
              className="btn btn-brand"
              disabled={busyId === "dl:own"}
              onClick={() => handleDownloadBackup(null)}
            >
              ⬇ {busyId === "dl:own"
                ? L("ব্যাকআপ তৈরি হচ্ছে...", "Preparing backup...")
                : L("আমার প্রতিষ্ঠানের ডাটা ব্যাকআপ ডাউনলোড করুন", "Download My Institution Backup")}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => handleCopyLink(activeTenantId)}
            >
              🔗 {L("ওয়েবসাইট লিংক কপি করুন", "Copy Direct Link")}
            </button>
          </div>
          <div style={{ marginTop: 10, fontSize: 12.5, color: "var(--muted)", wordBreak: "break-all" }}>
            {L("সরাসরি হোমপেজ লিংক: ", "Direct homepage link: ")}<strong>{shareUrl}</strong>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- Website Owner (Platform Owner) View ----------------
  const filtered = institutions.filter((inst) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(inst.id || "").toLowerCase().includes(q) ||
      String(inst.name || "").toLowerCase().includes(q) ||
      String(inst.eiin || "").toLowerCase().includes(q) ||
      String(inst.ownerEmail || "").toLowerCase().includes(q)
    );
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Clean Toolbar */}
      <div className={compactHeader ? "devx-toolbar" : "devx-panel devx-toolbar"}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
          {!compactHeader && onBack && (
            <button type="button" className="devx-btn is-sm" onClick={onBack}>
              {L("← ফিরে যান", "← Back")}
            </button>
          )}
          <div>
            <h3 className="devx-panel-title" style={{ fontSize: compactHeader ? 17 : 20 }}>
              {L("সকল প্রতিষ্ঠান", "All Institutions")}
            </h3>
            <p className="devx-panel-sub">
              {L(
                "নতুন প্রতিষ্ঠান যোগ করুন, যেকোনো প্রতিষ্ঠানে প্রবেশ করুন এবং ব্যাকআপ নিন।",
                "Create institutions, switch workspaces, and download isolated backups."
              )}
            </p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="devx-btn" onClick={loadData}>
            ↻ {L("রিফ্রেশ", "Refresh")}
          </button>
          <button
            type="button"
            className="devx-btn"
            disabled={busyId === "dl:all"}
            onClick={handleDownloadAllBackups}
          >
            ↓ {busyId === "dl:all" ? L("ডাউনলোড হচ্ছে...", "Downloading...") : L("সব ব্যাকআপ", "Backup All")}
          </button>
          <button
            type="button"
            className="devx-btn is-primary"
            onClick={() => setShowCreate((p) => !p)}
          >
            {showCreate ? L("✕ বন্ধ করুন", "✕ Close") : L("+ নতুন প্রতিষ্ঠান", "+ Add Institution")}
          </button>
        </div>
      </div>

      {/* 4-Column Tabular KPI Strip */}
      <div className="devx-kpi-grid">
        <div className="devx-kpi">
          <span className="devx-kpi-label">{L("মোট প্রতিষ্ঠান", "Institutions")}</span>
          <b className="devx-kpi-val">{fmtNum(totals.institutions, lang)}</b>
          <span className="devx-kpi-sub is-ok">{fmtNum(totals.active, lang)} {L("টি সক্রিয়", "active")}</span>
        </div>
        <div className="devx-kpi">
          <span className="devx-kpi-label">{L("মোট শিক্ষার্থী", "Total Students")}</span>
          <b className="devx-kpi-val">{fmtNum(totals.students, lang)}</b>
          <span className="devx-kpi-sub">{fmtNum(totals.pendingAdmissions, lang)} {L("টি অপেক্ষমান ভর্তি", "pending admissions")}</span>
        </div>
        <div className="devx-kpi">
          <span className="devx-kpi-label">{L("মোট শিক্ষক", "Total Teachers")}</span>
          <b className="devx-kpi-val">{fmtNum(totals.teachers, lang)}</b>
          <span className="devx-kpi-sub">{L("সকল প্রতিষ্ঠানে", "Across all institutions")}</span>
        </div>
        <div className="devx-kpi">
          <span className="devx-kpi-label">{L("মোট ফি আদায়", "Fees Collected")}</span>
          <b className="devx-kpi-val">৳{fmtNum(Math.round(totals.feesCollected || 0), lang)}</b>
          <span className="devx-kpi-sub">{L("সর্বমোট সংগৃহীত", "Combined total")}</span>
        </div>
      </div>

      {/* Create Form */}
      {showCreate && (
        <form onSubmit={handleCreate} className="devx-panel">
          <div className="devx-panel-head">
            <h3 className="devx-panel-title">{L("নতুন শিক্ষা প্রতিষ্ঠান তৈরি করুন", "Register New Institution")}</h3>
            <button type="button" className="devx-btn is-sm" onClick={() => setShowCreate(false)}>
              {L("← তালিকায় ফিরুন", "← Back to List")}
            </button>
          </div>
          <div className="form-grid">
            <div>
              <label>{L("প্রতিষ্ঠান আইডি (ইউনিক, ইংরেজিতে) *", "Institution ID (unique slug) *")}</label>
              <input
                type="text"
                required
                value={createForm.id}
                onChange={(e) => setCreateForm((p) => ({ ...p, id: sanitizeSlugInput(e.target.value) }))}
                placeholder="greenvalley-school"
              />
            </div>
            <div>
              <label>{L("প্রতিষ্ঠানের নাম (বাংলা) *", "Institution Name (Bangla) *")}</label>
              <input
                type="text"
                required
                value={createForm.name}
                onChange={(e) => setCreateForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="গ্রিন ভ্যালি স্কুল"
              />
            </div>
            <div>
              <label>{L("প্রতিষ্ঠানের নাম (ইংরেজি)", "Institution Name (English)")}</label>
              <input
                type="text"
                value={createForm.nameEn}
                onChange={(e) => setCreateForm((p) => ({ ...p, nameEn: e.target.value }))}
                placeholder="Green Valley School"
              />
            </div>
            <div>
              <label>{L("EIIN নম্বর", "EIIN Number")}</label>
              <input
                type="text"
                value={createForm.eiin}
                onChange={(e) => setCreateForm((p) => ({ ...p, eiin: e.target.value }))}
              />
            </div>
            <div>
              <label>{L("মোবাইল নম্বর", "Phone")}</label>
              <input
                type="text"
                value={createForm.phone}
                onChange={(e) => setCreateForm((p) => ({ ...p, phone: e.target.value }))}
              />
            </div>
            <div>
              <label>{L("WhatsApp নম্বর", "WhatsApp Number")}</label>
              <input
                type="text"
                value={createForm.whatsapp}
                onChange={(e) => setCreateForm((p) => ({ ...p, whatsapp: e.target.value }))}
                placeholder="88017XXXXXXXX"
              />
            </div>
            <div className="full">
              <label>{L("ঠিকানা", "Address")}</label>
              <input
                type="text"
                value={createForm.address}
                onChange={(e) => setCreateForm((p) => ({ ...p, address: e.target.value }))}
              />
            </div>
            <div>
              <label>{L("প্রতিষ্ঠানের মালিকের নাম", "Owner / Principal Name")}</label>
              <input
                type="text"
                value={createForm.ownerName}
                onChange={(e) => setCreateForm((p) => ({ ...p, ownerName: e.target.value }))}
              />
            </div>
            <div>
              <label>{L("মালিকের লগইন আইডি / ইমেইল *", "Owner Login ID / Email *")}</label>
              <input
                type="text"
                required
                value={createForm.ownerEmail}
                onChange={(e) => setCreateForm((p) => ({ ...p, ownerEmail: e.target.value }))}
                placeholder="principal@school.com"
              />
            </div>
            <div>
              <label>{L("মালিকের পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *", "Owner Password (min 6 chars) *")}</label>
              <input
                type="password"
                required
                minLength={6}
                value={createForm.ownerPassword}
                onChange={(e) => setCreateForm((p) => ({ ...p, ownerPassword: e.target.value }))}
              />
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <button type="submit" className="btn btn-brand" disabled={busyId === "create"}>
              {busyId === "create" ? L("তৈরি হচ্ছে...", "Creating...") : L("প্রতিষ্ঠান ও আলাদা ডাটাবেজ তৈরি করুন", "Create Institution & Database")}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>
              {L("বাতিল", "Cancel")}
            </button>
          </div>
        </form>
      )}

      {/* Search */}
      <input
        type="text"
        className="devx-search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={L("প্রতিষ্ঠানের নাম, আইডি, EIIN বা মালিকের ইমেইল দিয়ে খুঁজুন...", "Search by name, ID, EIIN, or owner email...")}
      />

      {/* Institutions Grid */}
      {loading ? (
        <div className="devx-panel" style={{ color: "#64748b", fontSize: 14 }}>
          {L("প্রতিষ্ঠানের তালিকা লোড হচ্ছে...", "Loading institutions...")}
        </div>
      ) : filtered.length === 0 ? (
        <div className="devx-panel" style={{ textAlign: "center", padding: "32px 20px" }}>
          <p style={{ margin: "0 0 12px", color: "#475569", fontSize: 14 }}>
            {search.trim()
              ? L("আপনার খোঁজার সাথে মিলে এমন কোনো প্রতিষ্ঠান পাওয়া যায়নি।", "No institutions match your search.")
              : L("এখনো কোনো প্রতিষ্ঠান যোগ করা হয়নি।", "No institutions added yet.")}
          </p>
          {search.trim() ? (
            <button type="button" className="devx-btn" onClick={() => setSearch("")}>
              {L("সার্চ মুছুন", "Clear search")}
            </button>
          ) : (
            <button type="button" className="devx-btn is-primary" onClick={() => setShowCreate(true)}>
              {L("+ প্রথম প্রতিষ্ঠান যোগ করুন", "+ Add First Institution")}
            </button>
          )}
        </div>
      ) : (
        <div className="devx-inst-grid">
          {filtered.map((inst) => {
            const isCurrent = activeTenantId === inst.id;
            const shareUrl = buildShareUrl(inst.id);
            const statusText = inst.isDefault
              ? (isCurrent ? L("মূল · চলমান", "Primary · Active") : L("মূল · সক্রিয়", "Primary"))
              : inst.status === "active"
                ? (isCurrent ? L("চলমান", "Current") : L("সক্রিয়", "Active"))
                : L("স্থগিত", "Suspended");
            const isSuspended = !inst.isDefault && inst.status !== "active";
            return (
              <div
                key={inst.id}
                className={`devx-inst-card${isCurrent ? " is-current" : ""}`}
                style={{ cursor: "pointer" }}
                onClick={() => handleSwitchTenant(inst.id, true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleSwitchTenant(inst.id, true);
                  }
                }}
              >
                <div className="devx-inst-head">
                  <div style={{ minWidth: 0 }}>
                    <h4 className="devx-inst-name">{inst.name}</h4>
                    <p className="devx-inst-sub">
                      {inst.id}
                      {inst.eiin ? ` · EIIN ${inst.eiin}` : ""}
                      {inst.phone ? ` · ${inst.phone}` : ""}
                    </p>
                  </div>
                  <span className={`devx-state-txt ${isSuspended ? "is-suspended" : "is-active"}`}>
                    {statusText}
                  </span>
                </div>

                <div className="devx-inst-metrics">
                  <div>
                    <div className="devx-inst-metric-lbl">{L("শিক্ষার্থী", "Students")}</div>
                    <div className="devx-inst-metric-val">{fmtNum(inst.stats?.students || 0, lang)}</div>
                  </div>
                  <div>
                    <div className="devx-inst-metric-lbl">{L("শিক্ষক", "Teachers")}</div>
                    <div className="devx-inst-metric-val">{fmtNum(inst.stats?.teachers || 0, lang)}</div>
                  </div>
                  <div>
                    <div className="devx-inst-metric-lbl">{L("ভর্তি বাকি", "Pending")}</div>
                    <div className="devx-inst-metric-val">{fmtNum(inst.stats?.pendingAdmissions || 0, lang)}</div>
                  </div>
                  <div>
                    <div className="devx-inst-metric-lbl">{L("ফি আদায়", "Fees")}</div>
                    <div className="devx-inst-metric-val">৳{fmtNum(Math.round(inst.stats?.feesCollected || 0), lang)}</div>
                  </div>
                </div>

                <div className="devx-inst-info">
                  <div>
                    <strong>{L("মালিক:", "Owner:")}</strong> {inst.ownerEmail || "—"}
                  </div>
                  <div style={{ wordBreak: "break-all", color: "#64748b" }}>
                    {shareUrl}
                  </div>
                </div>

                <div className="devx-inst-actions" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="devx-btn is-primary is-sm"
                    disabled={busyId === `switch:${inst.id}`}
                    onClick={() => handleSwitchTenant(inst.id, true)}
                  >
                    {busyId === `switch:${inst.id}`
                      ? "..."
                      : isCurrent
                        ? L("সব অ্যাক্সেস খুলুন →", "Open All Access →")
                        : L("প্রবেশ করুন (সব অ্যাক্সেস) →", "Open All Access →")}
                  </button>
                  {!inst.isDefault && (
                    <button
                      type="button"
                      className={`devx-btn is-sm${isSuspended ? "" : " is-danger"}`}
                      disabled={busyId === `status:${inst.id}`}
                      onClick={() => handleToggleStatus(inst)}
                    >
                      {busyId === `status:${inst.id}`
                        ? "..."
                        : isSuspended
                          ? L("সক্রিয় করুন", "Activate")
                          : L("নিষ্ক্রিয় করুন", "Deactivate")}
                    </button>
                  )}
                  {!inst.isDefault && (
                    <button
                      type="button"
                      className="devx-btn is-sm"
                      onClick={() => openEditModal(inst)}
                    >
                      {L("এডিট", "Edit")}
                    </button>
                  )}
                  <button
                    type="button"
                    className="devx-btn is-sm"
                    disabled={busyId === `dl:${inst.id}`}
                    onClick={() => handleDownloadBackup(inst.id)}
                  >
                    ↓ {L("ব্যাকআপ", "Backup")}
                  </button>
                  <button
                    type="button"
                    className="devx-btn is-sm"
                    onClick={() => handleCopyLink(inst.id)}
                  >
                    {L("লিংক", "Link")}
                  </button>
                  {!inst.isDefault && (
                    <button
                      type="button"
                      className="devx-btn is-danger is-sm"
                      onClick={() => { setConfirmDelete(inst); setConfirmText(""); }}
                    >
                      {L("মুছুন", "Delete")}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Modal (ID Rename, Update, Status & Delete) */}
      {editing && (
        <div className="modal-bg" onClick={(e) => { if (e.target === e.currentTarget) setEditing(null); }}>
          <form className="modal wide" onSubmit={handleSaveEdit}>
            <div className="devx-panel-head" style={{ marginBottom: 14 }}>
              <div>
                <h2 style={{ margin: 0 }}>{editing.name}</h2>
                <p className="devx-panel-sub" style={{ margin: "2px 0 0" }}>
                  {L("প্রতিষ্ঠান আইডি, তথ্য, মালিকের লগইন আপডেট করুন অথবা মুছে ফেলুন।", "Edit institution ID, update details/credentials, or delete.")}
                </p>
              </div>
              <button type="button" className="devx-btn is-sm" onClick={() => setEditing(null)}>
                {L("← ফিরে যান", "← Back")}
              </button>
            </div>
            <div className="form-grid">
              <div>
                <label>{L("প্রতিষ্ঠান আইডি (ইউনিক, ইংরেজিতে) *", "Institution ID (unique slug) *")}</label>
                <input
                  type="text"
                  required
                  value={editForm.newId}
                  onChange={(e) => setEditForm((p) => ({ ...p, newId: sanitizeSlugInput(e.target.value) }))}
                  placeholder="school-id"
                />
              </div>
              <div>
                <label>{L("অবস্থা (Active / Deactive)", "Status (Active / Deactive)")}</label>
                <select value={editForm.status} onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value }))}>
                  <option value="active">{L("সক্রিয় (Active)", "Active")}</option>
                  <option value="suspended">{L("নিষ্ক্রিয় (Deactive)", "Deactive / Suspended")}</option>
                </select>
              </div>
              <div>
                <label>{L("নাম (বাংলা) *", "Name (Bangla) *")}</label>
                <input type="text" required value={editForm.name} onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))} />
              </div>
              <div>
                <label>{L("নাম (ইংরেজি)", "Name (English)")}</label>
                <input type="text" value={editForm.nameEn} onChange={(e) => setEditForm((p) => ({ ...p, nameEn: e.target.value }))} />
              </div>
              <div>
                <label>{L("EIIN নম্বর", "EIIN Number")}</label>
                <input type="text" value={editForm.eiin} onChange={(e) => setEditForm((p) => ({ ...p, eiin: e.target.value }))} />
              </div>
              <div>
                <label>{L("ফোন", "Phone")}</label>
                <input type="text" value={editForm.phone} onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))} />
              </div>
              <div>
                <label>{L("WhatsApp নম্বর", "WhatsApp Number")}</label>
                <input type="text" value={editForm.whatsapp} onChange={(e) => setEditForm((p) => ({ ...p, whatsapp: e.target.value }))} />
              </div>
              <div>
                <label>{L("প্রতিষ্ঠানের ইমেইল", "Institution Email")}</label>
                <input type="text" value={editForm.email} onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))} />
              </div>
              <div className="full">
                <label>{L("ঠিকানা", "Address")}</label>
                <input type="text" value={editForm.address} onChange={(e) => setEditForm((p) => ({ ...p, address: e.target.value }))} />
              </div>
              <div>
                <label>{L("মালিকের নাম", "Owner Name")}</label>
                <input type="text" value={editForm.ownerName} onChange={(e) => setEditForm((p) => ({ ...p, ownerName: e.target.value }))} />
              </div>
              <div>
                <label>{L("মালিকের লগইন আইডি / ইমেইল", "Owner Login ID / Email")}</label>
                <input type="text" value={editForm.ownerEmail} onChange={(e) => setEditForm((p) => ({ ...p, ownerEmail: e.target.value }))} />
              </div>
              <div className="full">
                <label>{L("নতুন পাসওয়ার্ড (বদলাতে চাইলে কমপক্ষে ৬ অক্ষর)", "New Password (optional, min 6 chars)")}</label>
                <input type="password" value={editForm.ownerPassword} onChange={(e) => setEditForm((p) => ({ ...p, ownerPassword: e.target.value }))} placeholder="••••••••" />
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 18, flexWrap: "wrap" }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="submit" className="devx-btn is-primary" disabled={Boolean(busyId)}>
                  {busyId === `edit:${editing.id}` ? L("আপডেট হচ্ছে...", "Updating...") : L("আপডেট করুন", "Update")}
                </button>
                <button type="button" className="devx-btn" onClick={() => setEditing(null)}>
                  {L("বাতিল", "Cancel")}
                </button>
              </div>
              {!editing.isDefault && (
                <button
                  type="button"
                  className="devx-btn is-danger"
                  onClick={() => {
                    const target = editing;
                    setEditing(null);
                    setConfirmDelete(target);
                    setConfirmText("");
                  }}
                >
                  {L("প্রতিষ্ঠান মুছুন", "Delete Institution")}
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Safe Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="modal-bg" onClick={(e) => { if (e.target === e.currentTarget) setConfirmDelete(null); }}>
          <div className="modal">
            <h2 style={{ color: "#b91c1c" }}>🗑 {L("প্রতিষ্ঠান মুছে ফেলবেন?", "Delete Institution?")}</h2>
            <p className="sub">
              {L(
                `নিশ্চিত করতে নিচের বক্সে হুবহু "${confirmDelete.id}" লিখুন। এতে এই প্রতিষ্ঠানের আলাদা ডাটাবেজ স্থায়ীভাবে মুছে যাবে। (মূল প্রতিষ্ঠান সম্পূর্ণ সুরক্ষিত থাকবে।)`,
                `Type "${confirmDelete.id}" below to permanently remove this institution's isolated database.`
              )}
            </p>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={confirmDelete.id}
            />
            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <button
                type="button"
                className="btn"
                style={{ background: "#dc2626", color: "#fff" }}
                disabled={confirmText.trim().toLowerCase() !== confirmDelete.id.toLowerCase() || Boolean(busyId)}
                onClick={handleConfirmDelete}
              >
                {L("স্থায়ীভাবে মুছুন", "Delete Permanently")}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(null)}>
                {L("বাতিল", "Cancel")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

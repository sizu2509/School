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
  toast,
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

  const handleSwitchTenant = async (tenantId) => {
    if (!isPlatformOwner || busyId) return;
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
      notify(L(`এখন "${json.user.tenantName || tenantId}" প্রতিষ্ঠানের ড্যাশবোর্ডে প্রবেশ করেছেন।`, `Switched to ${json.user.tenantName || tenantId}.`));
      if (onSwitchSession) onSwitchSession(json.token, json.user);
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
    setBusyId(`edit:${editing.id}`);
    try {
      const res = await fetch(`/api/platform/institutions/${encodeURIComponent(editing.id)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + authToken,
        },
        body: JSON.stringify(editForm),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        notify(json.message || L("আপডেট করা যায়নি।", "Update failed."), true);
        return;
      }
      notify(L("প্রতিষ্ঠানের তথ্য আপডেট হয়েছে।", "Institution updated."));
      setEditing(null);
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
      {/* Header */}
      <div className="card" style={{ padding: "16px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 21 }}>
            🏢 {L("মাল্টি-প্রতিষ্ঠান ম্যানেজমেন্ট হাব", "Multi-Institution Hub")}
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--muted)" }}>
            {L(
              "এখান থেকে নতুন স্কুল/কলেজ যোগ করুন, যেকোনো প্রতিষ্ঠানের তথ্য দেখুন/এডিট করুন এবং আলাদা ডাটাবেজ ব্যাকআপ নিন।",
              "Create client institutions, switch into any institution's workspace, and download isolated backups."
            )}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={loadData}>
            ↻ {L("রিফ্রেশ", "Refresh")}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={busyId === "dl:all"}
            onClick={handleDownloadAllBackups}
          >
            ⬇ {busyId === "dl:all" ? L("ডাউনলোড হচ্ছে...", "Downloading...") : L("সব প্রতিষ্ঠানের ব্যাকআপ", "Backup All")}
          </button>
          <button
            type="button"
            className="btn btn-brand btn-sm"
            onClick={() => setShowCreate((p) => !p)}
          >
            {showCreate ? L("✕ ফর্ম বন্ধ করুন", "✕ Close Form") : L("➕ নতুন প্রতিষ্ঠান যোগ করুন", "➕ Add Institution")}
          </button>
        </div>
      </div>

      {/* Platform-wide Totals */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700 }}>{L("মোট প্রতিষ্ঠান", "Institutions")}</div>
          <div style={{ fontSize: 24, fontWeight: 800, marginTop: 4 }}>{fmtNum(totals.institutions, lang)}</div>
          <div style={{ fontSize: 11.5, color: "#059669", fontWeight: 600 }}>{fmtNum(totals.active, lang)} {L("টি সক্রিয়", "active")}</div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700 }}>{L("মোট শিক্ষার্থী", "Total Students")}</div>
          <div style={{ fontSize: 24, fontWeight: 800, marginTop: 4 }}>{fmtNum(totals.students, lang)}</div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700 }}>{L("মোট শিক্ষক", "Total Teachers")}</div>
          <div style={{ fontSize: 24, fontWeight: 800, marginTop: 4 }}>{fmtNum(totals.teachers, lang)}</div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700 }}>{L("পেন্ডিং ভর্তি", "Pending Admissions")}</div>
          <div style={{ fontSize: 24, fontWeight: 800, marginTop: 4 }}>{fmtNum(totals.pendingAdmissions, lang)}</div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700 }}>{L("মোট ফি আদায়", "Total Collected")}</div>
          <div style={{ fontSize: 24, fontWeight: 800, marginTop: 4 }}>৳{fmtNum(Math.round(totals.feesCollected || 0), lang)}</div>
        </div>
      </div>

      {/* Create Form */}
      {showCreate && (
        <form onSubmit={handleCreate} className="card" style={{ padding: 18 }}>
          <h3 style={{ margin: "0 0 12px" }}>➕ {L("নতুন শিক্ষা প্রতিষ্ঠান তৈরি করুন", "Register New Institution")}</h3>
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
      <div className="card" style={{ padding: 12 }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={L("প্রতিষ্ঠানের নাম, আইডি, EIIN বা মালিকের ইমেইল দিয়ে খুঁজুন...", "Search by name, ID, EIIN, or owner email...")}
        />
      </div>

      {/* Institutions Grid */}
      {loading ? (
        <div className="card" style={{ padding: 20, color: "var(--muted)" }}>{L("লোড হচ্ছে...", "Loading...")}</div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: 14 }}>
          {filtered.map((inst) => {
            const isCurrent = activeTenantId === inst.id;
            const shareUrl = buildShareUrl(inst.id);
            return (
              <div
                key={inst.id}
                className="card"
                style={{
                  padding: 16,
                  border: isCurrent ? "2px solid #0284c7" : "1px solid var(--line)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: 16.5, color: "var(--ink)" }}>
                      {inst.name}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--muted)", fontFamily: "monospace", marginTop: 2 }}>
                      ID: {inst.id} {inst.eiin ? `• EIIN: ${inst.eiin}` : ""}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                    {inst.isDefault && (
                      <span className="pill" style={{ background: "#e0f2fe", color: "#0369a1" }}>
                        {L("মূল", "Primary")}
                      </span>
                    )}
                    {isCurrent && (
                      <span className="pill" style={{ background: "#dcfce7", color: "#15803d" }}>
                        {L("চলমান", "Active")}
                      </span>
                    )}
                    {!inst.isDefault && (
                      <span
                        className="pill"
                        style={{
                          background: inst.status === "active" ? "#dcfce7" : "#fee2e2",
                          color: inst.status === "active" ? "#15803d" : "#b91c1c",
                        }}
                      >
                        {inst.status === "active" ? L("সক্রিয়", "Active") : L("স্থগিত", "Suspended")}
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, background: "rgba(15,23,42,.03)", padding: 8, borderRadius: 10, textAlign: "center" }}>
                  <div>
                    <div style={{ fontSize: 10.5, color: "var(--muted)" }}>{L("শিক্ষার্থী", "Stu")}</div>
                    <div style={{ fontWeight: 800, fontSize: 14 }}>{fmtNum(inst.stats?.students || 0, lang)}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 10.5, color: "var(--muted)" }}>{L("শিক্ষক", "Tch")}</div>
                    <div style={{ fontWeight: 800, fontSize: 14 }}>{fmtNum(inst.stats?.teachers || 0, lang)}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 10.5, color: "var(--muted)" }}>{L("ভর্তি", "Adm")}</div>
                    <div style={{ fontWeight: 800, fontSize: 14 }}>{fmtNum(inst.stats?.pendingAdmissions || 0, lang)}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 10.5, color: "var(--muted)" }}>{L("আদায়", "Fees")}</div>
                    <div style={{ fontWeight: 800, fontSize: 13 }}>৳{fmtNum(Math.round(inst.stats?.feesCollected || 0), lang)}</div>
                  </div>
                </div>

                <div style={{ fontSize: 12, color: "var(--muted)" }}>
                  <div><strong>{L("মালিক:", "Owner:")}</strong> {inst.ownerEmail || "—"}</div>
                  <div style={{ wordBreak: "break-all" }}><strong>{L("লিংক:", "Link:")}</strong> {shareUrl}</div>
                </div>

                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: "auto" }}>
                  {!isCurrent && (
                    <button
                      type="button"
                      className="btn btn-brand btn-sm"
                      disabled={busyId === `switch:${inst.id}`}
                      onClick={() => handleSwitchTenant(inst.id)}
                    >
                      {busyId === `switch:${inst.id}` ? "..." : L("↪ প্রবেশ করুন", "↪ Enter")}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={busyId === `dl:${inst.id}`}
                    onClick={() => handleDownloadBackup(inst.id)}
                  >
                    ⬇ {L("ব্যাকআপ", "Backup")}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleCopyLink(inst.id)}
                  >
                    🔗 {L("লিংক", "Link")}
                  </button>
                  {!inst.isDefault && (
                    <>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => openEditModal(inst)}
                      >
                        ✏ {L("এডিট", "Edit")}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ color: "#dc2626" }}
                        onClick={() => { setConfirmDelete(inst); setConfirmText(""); }}
                      >
                        🗑 {L("মুছুন", "Delete")}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="modal-bg" onClick={(e) => { if (e.target === e.currentTarget) setEditing(null); }}>
          <form className="modal wide" onSubmit={handleSaveEdit}>
            <h2>✏ {editing.name} ({editing.id})</h2>
            <div className="form-grid">
              <div>
                <label>{L("নাম (বাংলা)", "Name (Bangla)")}</label>
                <input type="text" value={editForm.name} onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))} />
              </div>
              <div>
                <label>{L("অবস্থা", "Status")}</label>
                <select value={editForm.status} onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value }))}>
                  <option value="active">{L("সক্রিয়", "Active")}</option>
                  <option value="suspended">{L("স্থগিত", "Suspended")}</option>
                </select>
              </div>
              <div>
                <label>{L("মালিকের লগইন আইডি / ইমেইল", "Owner Login ID / Email")}</label>
                <input type="text" value={editForm.ownerEmail} onChange={(e) => setEditForm((p) => ({ ...p, ownerEmail: e.target.value }))} />
              </div>
              <div>
                <label>{L("নতুন পাসওয়ার্ড (বদলাতে চাইলে)", "New Password (optional)")}</label>
                <input type="password" value={editForm.ownerPassword} onChange={(e) => setEditForm((p) => ({ ...p, ownerPassword: e.target.value }))} placeholder="••••••••" />
              </div>
              <div>
                <label>{L("ফোন", "Phone")}</label>
                <input type="text" value={editForm.phone} onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))} />
              </div>
              <div>
                <label>{L("WhatsApp নম্বর", "WhatsApp Number")}</label>
                <input type="text" value={editForm.whatsapp} onChange={(e) => setEditForm((p) => ({ ...p, whatsapp: e.target.value }))} />
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <button type="submit" className="btn btn-brand" disabled={Boolean(busyId)}>
                {L("সংরক্ষণ করুন", "Save Changes")}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
                {L("বাতিল", "Cancel")}
              </button>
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

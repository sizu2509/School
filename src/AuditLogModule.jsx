import React, { createContext, useContext, useMemo, useState } from "react";
import { useLang, fmtNum, fmtDate } from "./i18n.js";
import { AUDIT_COLLECTION_META, formatAuditValue } from "./auditLogUtils.js";

export const AuditLogContext = createContext({
  auditLogs: [],
  canApprove: false,
  canDeleteLogs: false,
  currentUser: null,
  openItemHistory: () => {},
  onDecision: async () => false,
  onDeleteLog: async () => false,
  onBulkDeleteLogs: async () => false,
  onRefreshLogs: async () => {},
});

export function useAuditLog() {
  return useContext(AuditLogContext);
}

function fmtAuditTime(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString("en-GB", {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(iso);
  }
}

function StatusBadge({ status, lang }) {
  if (status === "approved") {
    return (
      <span className="pill pill-ok">
        ✓ {lang === "en" ? "Approved" : "অনুমোদিত (Approved)"}
      </span>
    );
  }
  if (status === "disapproved") {
    return (
      <span className="pill pill-bad">
        ↩ {lang === "en" ? "Disapproved (Restored)" : "বাতিল ও পূর্বাবস্থায় ফেরত"}
      </span>
    );
  }
  return (
    <span className="pill pill-warn">
      ⏳ {lang === "en" ? "Pending Approval" : "অনুমোদনের অপেক্ষায়"}
    </span>
  );
}

function SnapshotPreview({ dataObj, lang }) {
  if (!dataObj || typeof dataObj !== "object") return null;
  const entries = Object.entries(dataObj)
    .filter(([k, v]) => {
      if (k === "salt" || k === "hash" || k === "encPassword" || k === "yearSnapshots") return false;
      if (v === null || v === undefined || v === "") return false;
      return true;
    })
    .slice(0, 14);
  if (entries.length === 0) return null;
  return (
    <div className="audit-snap-grid">
      {entries.map(([k, v]) => (
        <div key={k} className="audit-snap-cell">
          <small>{k}</small>
          <span>{formatAuditValue(v)}</span>
        </div>
      ))}
    </div>
  );
}

export function EditHistoryBadge({
  collectionKey,
  collectionKeys,
  recordId,
  recordIds,
  label = "",
  compact = true,
  className = "",
}) {
  const ctx = useAuditLog();
  const { lang } = useLang();
  const keys = Array.isArray(collectionKeys) && collectionKeys.length
    ? collectionKeys
    : [collectionKey];
  const idsList = useMemo(() => {
    const raw = Array.isArray(recordIds) && recordIds.length ? recordIds : [recordId];
    return raw.map((x) => String(x ?? "").trim()).filter(Boolean);
  }, [recordId, recordIds]);

  const matching = useMemo(() => {
    if (!idsList.length || !Array.isArray(ctx?.auditLogs)) return [];
    return ctx.auditLogs.filter(
      (log) =>
        log &&
        log.kind === "edit" &&
        keys.includes(log.collectionKey) &&
        idsList.includes(String(log.recordId))
    );
  }, [ctx?.auditLogs, keys.join("|"), idsList.join("|")]);

  if (!matching.length) return null;
  const hasPending = matching.some((x) => x.status === "pending");
  const toneClass = hasPending ? "is-pending" : "is-reviewed";

  return (
    <button
      type="button"
      className={`audit-inline-chip ${toneClass} ${compact ? "is-compact" : ""} ${className}`.trim()}
      title={
        lang === "en"
          ? `View Edit History (${matching.length})`
          : `এডিট হিস্টোরি দেখুন (${fmtNum(matching.length, "bn")})`
      }
      onClick={(e) => {
        e.stopPropagation();
        ctx.openItemHistory(
          keys.length > 1 ? keys : keys[0],
          idsList.length > 1 ? idsList : idsList[0],
          label || matching[0]?.recordLabel || idsList[0]
        );
      }}
    >
      <span>🕒</span>
      {compact ? (
        <span>
          {lang === "en" ? `History (${matching.length})` : `ইতিহাস (${fmtNum(matching.length, "bn")})`}
        </span>
      ) : (
        <span>
          {lang === "en"
            ? `Edit History (${matching.length})`
            : `এডিট হিস্টোরি (${fmtNum(matching.length, "bn")})`}
        </span>
      )}
    </button>
  );
}

export function ItemEditHistoryModal({ target, onClose }) {
  const ctx = useAuditLog();
  const { lang, L } = useLang();
  const [busyId, setBusyId] = useState("");
  const [sigDraft, setSigDraft] = useState(() =>
    ctx?.currentUser ? `${ctx.currentUser.name || ctx.currentUser.id}` : ""
  );
  const [noteDraft, setNoteDraft] = useState("");

  const targetKeys = useMemo(() => {
    if (!target) return [];
    if (Array.isArray(target.collectionKeys) && target.collectionKeys.length) {
      return target.collectionKeys;
    }
    if (Array.isArray(target.collectionKey)) return target.collectionKey;
    return target.collectionKey ? [target.collectionKey] : [];
  }, [target]);

  const targetIds = useMemo(() => {
    if (!target) return [];
    if (Array.isArray(target.recordIds) && target.recordIds.length) {
      return target.recordIds.map((x) => String(x));
    }
    if (Array.isArray(target.recordId)) return target.recordId.map((x) => String(x));
    return target.recordId !== undefined && target.recordId !== null ? [String(target.recordId)] : [];
  }, [target]);

  const entries = useMemo(() => {
    if (!target || !targetKeys.length || !targetIds.length || !Array.isArray(ctx?.auditLogs)) return [];
    return ctx.auditLogs.filter(
      (log) =>
        log &&
        log.kind === "edit" &&
        targetKeys.includes(log.collectionKey) &&
        targetIds.includes(String(log.recordId))
    );
  }, [target, targetKeys, targetIds, ctx?.auditLogs]);

  if (!target) return null;
  const primaryColKey = targetKeys[0] || "";
  const meta = AUDIT_COLLECTION_META[primaryColKey] || {
    bn: primaryColKey,
    en: primaryColKey,
  };

  const handleDecision = async (logEntry, decision) => {
    if (busyId) return;
    setBusyId(logEntry.id);
    try {
      await ctx.onDecision(logEntry, decision, {
        signature: sigDraft || (ctx?.currentUser?.name || ctx?.currentUser?.id || ""),
        reviewNote: noteDraft,
      });
    } finally {
      setBusyId("");
    }
  };

  const handleDelete = async (logEntry) => {
    if (!ctx.canDeleteLogs || busyId) return;
    setBusyId(logEntry.id);
    try {
      await ctx.onDeleteLog(logEntry.id);
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="modal-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal wide" style={{ maxWidth: 820, maxHeight: "90vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
          <div>
            <h2 style={{ margin: 0 }}>
              🕒 {L("এডিট হিস্টোরি (দস্তাবেজ)", "Edit History Document")}
            </h2>
            <p className="sub" style={{ margin: "4px 0 0" }}>
              <b>{target.label || targetIds[0]}</b> · {L(meta.bn, meta.en)} · {fmtNum(entries.length, lang)}{" "}
              {L("টি পরিবর্তন", "edit(s)")}
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            ✕ {L("বন্ধ করুন", "Close")}
          </button>
        </div>

        <div className="audit-notice-strip">
          <span>🔒</span>
          <span>
            {ctx.canDeleteLogs
              ? L("ডেভেলপার মোড", "Developer Mode")
              : L("লগ শুধুমাত্র ডেভেলপার মুছতে পারবেন", "Only Developer can delete logs")}
          </span>
        </div>

        {ctx.canApprove && entries.length > 0 && (
          <div className="audit-sign-bar">
            <input
              type="text"
              value={sigDraft}
              onChange={(e) => setSigDraft(e.target.value)}
              placeholder={L("অ্যাপ্রুভাল স্বাক্ষর (নাম/আইডি)", "Approval signature (Name/ID)")}
            />
            <input
              type="text"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder={L("মন্তব্য (ঐচ্ছিক)", "Review note (optional)")}
            />
          </div>
        )}

        {entries.length === 0 ? (
          <div className="empty" style={{ marginTop: 14 }}>
            {L("এই তথ্যের কোনো এডিট হিস্টোরি পাওয়া যায়নি (অথবা ডেভেলপার লগ মুছে ফেলেছেন)।", "No edit history records found for this item.")}
          </div>
        ) : (
          <div className="audit-timeline-list">
            {entries.map((entry) => {
              const isBusy = busyId === entry.id;
              return (
                <div key={entry.id} className={`audit-entry-card is-${entry.status}`}>
                  <div className="audit-entry-head">
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <StatusBadge status={entry.status} lang={lang} />
                        <span className="pill pill-info">{fmtAuditTime(entry.timestamp)}</span>
                      </div>
                      <div className="audit-actor-line">
                        {L("সম্পাদনা করেছেন:", "Edited by:")}{" "}
                        <b>{entry.actorName || entry.actorId || "Admin"}</b>
                        {entry.actorId ? ` (${entry.actorId})` : ""} · <span>{entry.actorRole}</span>
                      </div>
                    </div>
                    <div className="audit-entry-actions">
                      {ctx.canApprove && (
                        <>
                          {(entry.status !== "approved" || ctx.canDeleteLogs) && (
                            <button
                              type="button"
                              disabled={isBusy}
                              className="mini-btn"
                              style={{ background: "#ecfdf5", color: "#047857", borderColor: "#6ee7b7", fontWeight: 700 }}
                              onClick={() => handleDecision(entry, "approved")}
                            >
                              ✓ {L("অনুমোদন", "Approve")}
                            </button>
                          )}
                          {(entry.status !== "disapproved" || ctx.canDeleteLogs) && (
                            <button
                              type="button"
                              disabled={isBusy}
                              className="mini-btn"
                              style={{ background: "#fff1f2", color: "#be123c", borderColor: "#fda4af", fontWeight: 700 }}
                              onClick={() => handleDecision(entry, "disapproved")}
                            >
                              ↩ {L("বাতিল ও পূর্বের অবস্থায় ফেরত", "Disapprove & Revert")}
                            </button>
                          )}
                        </>
                      )}
                      {ctx.canDeleteLogs && (
                        <button
                          type="button"
                          disabled={isBusy}
                          className="mini-btn danger"
                          onClick={() => handleDelete(entry)}
                        >
                          🗑 {L("লগ মুছুন", "Delete Log")}
                        </button>
                      )}
                    </div>
                  </div>

                  {Array.isArray(entry.changedFields) && entry.changedFields.length > 0 && (
                    <div className="audit-diff-table-wrap">
                      <table className="audit-diff-table">
                        <thead>
                          <tr>
                            <th>{L("ক্ষেত্র (Field)", "Field")}</th>
                            <th>{L("পূর্বের তথ্য (Before)", "Before")}</th>
                            <th>{L("পরিবর্তিত তথ্য (After)", "After")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {entry.changedFields.map((ch, idx) => (
                            <tr key={`${ch.field}-${idx}`}>
                              <td><b>{ch.label || ch.field}</b></td>
                              <td className="diff-before">{ch.before || "—"}</td>
                              <td className="diff-after">{ch.after || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {entry.reviewedAt && (
                    <div className="audit-review-meta">
                      <span>
                        ✍ {L("স্বাক্ষর/অনুমোদনকারী:", "Signed by:")}{" "}
                        <b>{entry.signature || entry.reviewedBy}</b> · {fmtAuditTime(entry.reviewedAt)}
                      </span>
                      {entry.reviewNote && <span> · 📝 {entry.reviewNote}</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AuditLogRecycleBinPanel({
  logs = [],
  user = null,
  canApprove = false,
  canDeleteLogs = false,
  canDeleteRecycleLogs = false,
  onDecision,
  onDeleteLog,
  onBulkDeleteLogs,
  onRefreshLogs,
  initialSubTab = "recycle",
}) {
  const { lang, L } = useLang();
  const [subTab, setSubTab] = useState(initialSubTab === "edits" ? "edits" : "recycle");
  const [statusFilter, setStatusFilter] = useState("all");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [signature, setSignature] = useState(() =>
    user ? `${user.name || user.id}` : ""
  );
  const [reviewNote, setReviewNote] = useState("");
  const [expandedSnapIds, setExpandedSnapIds] = useState(() => new Set());
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const recycleLogs = useMemo(() => logs.filter((x) => x && x.kind === "delete"), [logs]);
  const editLogs = useMemo(() => logs.filter((x) => x && x.kind === "edit"), [logs]);

  const pendingRecycleCount = useMemo(
    () => recycleLogs.filter((x) => x.status === "pending").length,
    [recycleLogs]
  );
  const pendingEditCount = useMemo(
    () => editLogs.filter((x) => x.status === "pending").length,
    [editLogs]
  );
  const approvedCount = useMemo(
    () => logs.filter((x) => x && x.status === "approved").length,
    [logs]
  );
  const disapprovedCount = useMemo(
    () => logs.filter((x) => x && x.status === "disapproved").length,
    [logs]
  );

  const activeListRaw = subTab === "recycle" ? recycleLogs : editLogs;

  const moduleOptions = useMemo(() => {
    const seen = new Set();
    activeListRaw.forEach((x) => {
      if (x && x.collectionKey) seen.add(x.collectionKey);
    });
    return Array.from(seen).map((key) => {
      const m = AUDIT_COLLECTION_META[key] || { bn: key, en: key };
      return { key, label: L(m.bn, m.en) };
    });
  }, [activeListRaw, lang]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeListRaw.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (moduleFilter !== "all" && item.collectionKey !== moduleFilter) return false;
      if (!q) return true;
      const hay = [
        item.recordLabel,
        item.summary,
        item.actorId,
        item.actorName,
        item.collectionKey,
        item.moduleId,
        item.signature,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [activeListRaw, statusFilter, moduleFilter, search]);

  const toggleSnap = (id) => {
    setExpandedSnapIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDecision = async (entry, decision) => {
    if (!canApprove || busyId) return;
    setBusyId(entry.id);
    try {
      await onDecision(entry, decision, {
        signature: signature.trim() || `${user?.name || user?.id || "Master Admin"}`,
        reviewNote: reviewNote.trim(),
      });
    } finally {
      setBusyId("");
    }
  };

  const canDeleteEntry = (entry) =>
    Boolean(canDeleteLogs || (canDeleteRecycleLogs && entry && entry.kind === "delete"));

  const handleDelete = async (entryOrId) => {
    const id = typeof entryOrId === "object" && entryOrId ? entryOrId.id : entryOrId;
    const entryObj = typeof entryOrId === "object" && entryOrId ? entryOrId : logs.find((x) => x && x.id === id);
    if (!canDeleteEntry(entryObj) || busyId) return;
    setBusyId(id);
    try {
      await onDeleteLog(id);
    } finally {
      setBusyId("");
    }
  };

  const handleBulkClear = async (mode) => {
    const isRecycleMode = mode === "recycle-all" || mode === "recycle-resolved";
    const allowed = isRecycleMode ? (canDeleteLogs || canDeleteRecycleLogs) : canDeleteLogs;
    if (!allowed || bulkBusy) return;
    setBulkBusy(true);
    try {
      await onBulkDeleteLogs({ mode });
      setConfirmClearAll(false);
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div className="audit-panel-wrap">
      <div className="page-head">
        <div>
          <h2>
            ♻️ {L("রিসাইকেল বিন ও এডিট লগ", "Recycle Bin & Edit Logs")}
          </h2>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onRefreshLogs && onRefreshLogs(true)}>
            ↻ {L("রিফ্রেশ", "Refresh")}
          </button>
          {canDeleteLogs && logs.length > 0 && subTab === "edits" && (
            <>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={bulkBusy}
                onClick={() => handleBulkClear("resolved")}
              >
                🧹 {L("নিষ্পত্তিকৃত লগ মুছুন", "Clear Reviewed Logs")}
              </button>
              {confirmClearAll ? (
                <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                  <button
                    type="button"
                    className="btn btn-accent btn-sm"
                    disabled={bulkBusy}
                    onClick={() => handleBulkClear("all")}
                  >
                    ✓ {L("নিশ্চিত সব লগ মুছুন", "Confirm Delete All")}
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmClearAll(false)}>
                    {L("না", "Cancel")}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ color: "var(--danger)", borderColor: "#fecaca" }}
                  onClick={() => setConfirmClearAll(true)}
                >
                  🗑 {L("সব লগ মুছুন (ডেভেলপার)", "Delete All Logs (Dev)")}
                </button>
              )}
            </>
          )}
          {(canDeleteLogs || canDeleteRecycleLogs) && subTab === "recycle" && recycleLogs.length > 0 && (
            <>
              {recycleLogs.some((x) => x && x.status !== "pending") && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={bulkBusy}
                  onClick={() => handleBulkClear("recycle-resolved")}
                >
                  🧹 {L("নিষ্পত্তিকৃত রিসাইকেল লগ মুছুন", "Clear Reviewed Recycle Logs")}
                </button>
              )}
              {confirmClearAll ? (
                <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                  <button
                    type="button"
                    className="btn btn-accent btn-sm"
                    disabled={bulkBusy}
                    onClick={() => handleBulkClear("recycle-all")}
                  >
                    ✓ {L("নিশ্চিত সব রিসাইকেল লগ মুছুন", "Confirm Clear Recycle Bin")}
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmClearAll(false)}>
                    {L("না", "Cancel")}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ color: "var(--danger)", borderColor: "#fecaca" }}
                  onClick={() => setConfirmClearAll(true)}
                >
                  🗑 {L("সব রিসাইকেল লগ মুছুন", "Clear All Recycle Logs")}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <div className="kpis" style={{ marginBottom: 14 }}>
        <div className="kpi">
          <b style={{ color: "#d97706" }}>{fmtNum(pendingRecycleCount, lang)}</b>
          <span>{L("রিসাইকেল বিন (অপেক্ষমান)", "Pending Recycle Bin")}</span>
        </div>
        <div className="kpi">
          <b style={{ color: "#2563eb" }}>{fmtNum(pendingEditCount, lang)}</b>
          <span>{L("এডিট অনুমোদন বাকি", "Pending Edit Approvals")}</span>
        </div>
        <div className="kpi">
          <b style={{ color: "#059669" }}>{fmtNum(approvedCount, lang)}</b>
          <span>{L("মোট অনুমোদিত", "Total Approved")}</span>
        </div>
        <div className="kpi">
          <b style={{ color: "#be123c" }}>{fmtNum(disapprovedCount, lang)}</b>
          <span>{L("বাতিল ও পূর্বাবস্থায় ফেরত", "Disapproved & Restored")}</span>
        </div>
      </div>

      <div className="audit-subtabs">
        <button
          type="button"
          className={`audit-subtab-btn${subTab === "recycle" ? " active" : ""}`}
          onClick={() => setSubTab("recycle")}
        >
          <span>♻️ {L("রিসাইকেল বিন (ডিলিটকৃত তথ্য)", "Recycle Bin (Deleted Items)")}</span>
          <span className="pill pill-warn">{fmtNum(pendingRecycleCount, lang)} / {fmtNum(recycleLogs.length, lang)}</span>
        </button>
        <button
          type="button"
          className={`audit-subtab-btn${subTab === "edits" ? " active" : ""}`}
          onClick={() => setSubTab("edits")}
        >
          <span>📝 {L("এডিট হিস্টোরি লগ", "Edit History Logs")}</span>
          <span className="pill pill-info">{fmtNum(pendingEditCount, lang)} / {fmtNum(editLogs.length, lang)}</span>
        </button>
      </div>

      {canApprove ? (
        <div className="card" style={{ marginBottom: 12, padding: "10px 14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <strong style={{ fontSize: 13 }}>
              ✍ {L("মাস্টার অ্যাডমিন / অনুমোদনকারীর স্বাক্ষর:", "Master Admin Sign-Off:")}
            </strong>
            <input
              type="text"
              style={{ flex: "1 1 220px", maxWidth: 300 }}
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              placeholder={L("স্বাক্ষর / নাম / ইমেইল", "Signature / Name / Email")}
            />
            <input
              type="text"
              style={{ flex: "1 1 220px", maxWidth: 340 }}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder={L("অনুমোদন বা বাতিলের মন্তব্য (ঐচ্ছিক)", "Optional note on approve/disapprove")}
            />
            {!canDeleteLogs && (
              <span className="pill pill-info">
                {subTab === "recycle" && canDeleteRecycleLogs
                  ? `🗑 ${L("অ্যাডমিন রিসাইকেল বিন লগ মুছতে পারবেন", "Admin can delete Recycle Bin logs")}`
                  : `🔒 ${L("শুধুমাত্র ডেভেলপার এডিট হিস্টোরি লগ মুছতে পারবেন", "Only Developer can delete Edit History logs")}`}
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="audit-notice-strip" style={{ marginBottom: 12 }}>
          <span>👁</span>
          <span>{L("শুধুমাত্র দেখার অনুমতি", "View-only access")}</span>
        </div>
      )}

      <div className="card" style={{ marginBottom: 12, padding: "10px 14px" }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <input
            type="search"
            style={{ flex: "1 1 220px" }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={L("নাম, মডিউল বা ইউজার দিয়ে খুঁজুন…", "Search by record, module, or user…")}
          />
          <select
            style={{ width: "auto", minWidth: 165 }}
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
          >
            <option value="all">{L("সকল মডিউল", "All Modules")}</option>
            {moduleOptions.map((m) => (
              <option key={m.key} value={m.key}>{m.label}</option>
            ))}
          </select>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[
              { id: "all", bn: "সব", en: "All" },
              { id: "pending", bn: "অপেক্ষমান", en: "Pending" },
              { id: "approved", bn: "অনুমোদিত", en: "Approved" },
              { id: "disapproved", bn: "বাতিল/ফেরত", en: "Disapproved" },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                className={`mini-btn${statusFilter === st.id ? " on" : ""}`}
                style={
                  statusFilter === st.id
                    ? { background: "var(--brand)", color: "#fff", borderColor: "var(--brand)" }
                    : undefined
                }
                onClick={() => setStatusFilter(st.id)}
              >
                {L(st.bn, st.en)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filteredList.length === 0 ? (
        <div className="card empty">
          <b>
            {subTab === "recycle"
              ? L("রিসাইকেল বিনে কোনো ডিলিটকৃত আইটেম পাওয়া যায়নি", "No deleted items found in Recycle Bin")
              : L("এখনো কোনো এডিট হিস্টোরি লগ নেই", "No edit history logs found")}
          </b>
        </div>
      ) : (
        <div className="audit-timeline-list">
          {filteredList.map((entry) => {
            const meta = AUDIT_COLLECTION_META[entry.collectionKey] || {
              bn: entry.collectionKey,
              en: entry.collectionKey,
            };
            const isBusy = busyId === entry.id;
            const snapOpen = expandedSnapIds.has(entry.id);
            const showApprove = canApprove && (entry.status !== "approved" || canDeleteLogs);
            const showDisapprove = canApprove && (entry.status !== "disapproved" || canDeleteLogs);

            return (
              <div key={entry.id} className={`audit-entry-card is-${entry.status}`}>
                <div className="audit-entry-head">
                  <div style={{ minWidth: 0, flex: "1 1 260px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span className="pill pill-info">{L(meta.bn, meta.en)}</span>
                      <StatusBadge status={entry.status} lang={lang} />
                      <span style={{ fontSize: 12, color: "var(--muted)" }}>{fmtAuditTime(entry.timestamp)}</span>
                    </div>
                    <h4 style={{ margin: "6px 0 2px", fontSize: 15 }}>
                      {entry.recordLabel || entry.recordId}
                    </h4>
                    <div className="audit-actor-line">
                      {entry.kind === "delete" ? L("ডিলিট করেছেন:", "Deleted by:") : L("এডিট করেছেন:", "Edited by:")}{" "}
                      <b>{entry.actorName || entry.actorId || "Admin"}</b>
                      {entry.actorId ? ` (${entry.actorId})` : ""}
                      {entry.year ? ` · ${fmtDate ? "" : ""}${L("সাল:", "Year:")} ${entry.year}` : ""}
                    </div>
                  </div>

                  <div className="audit-entry-actions">
                    {showApprove && (
                      <button
                        type="button"
                        disabled={isBusy}
                        className="mini-btn"
                        style={{ background: "#ecfdf5", color: "#047857", borderColor: "#6ee7b7", fontWeight: 700 }}
                        onClick={() => handleDecision(entry, "approved")}
                      >
                        ✓{" "}
                        {entry.kind === "delete"
                          ? L("স্বাক্ষরসহ ডিলিট অনুমোদন", "Sign & Approve Delete")
                          : L("এডিট অনুমোদন", "Approve Edit")}
                      </button>
                    )}
                    {showDisapprove && (
                      <button
                        type="button"
                        disabled={isBusy}
                        className="mini-btn"
                        style={{ background: "#fff1f2", color: "#be123c", borderColor: "#fda4af", fontWeight: 700 }}
                        onClick={() => handleDecision(entry, "disapproved")}
                      >
                        ↩{" "}
                        {entry.kind === "delete"
                          ? L("বাতিল ও পূর্বের অবস্থায় ফেরত", "Disapprove & Restore")
                          : L("বাতিল ও আগের অবস্থায় ফেরত", "Disapprove & Revert")}
                      </button>
                    )}
                    <button type="button" className="mini-btn" onClick={() => toggleSnap(entry.id)}>
                      {snapOpen ? L("বিস্তারিত লুকান", "Hide Details") : L("বিস্তারিত দেখুন", "View Details")}
                    </button>
                    {canDeleteEntry(entry) && (
                      <button
                        type="button"
                        disabled={isBusy}
                        className="mini-btn danger"
                        onClick={() => handleDelete(entry)}
                      >
                        🗑 {L("লগ মুছুন", "Delete Log")}
                      </button>
                    )}
                  </div>
                </div>

                {entry.kind === "edit" && Array.isArray(entry.changedFields) && entry.changedFields.length > 0 && (
                  <div className="audit-diff-table-wrap">
                    <table className="audit-diff-table">
                      <thead>
                        <tr>
                          <th>{L("ক্ষেত্র (Field)", "Field")}</th>
                          <th>{L("পূর্বের তথ্য (Before)", "Before")}</th>
                          <th>{L("পরিবর্তিত তথ্য (After)", "After")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {entry.changedFields.map((ch, idx) => (
                          <tr key={`${ch.field}-${idx}`}>
                            <td><b>{ch.label || ch.field}</b></td>
                            <td className="diff-before">{ch.before || "—"}</td>
                            <td className="diff-after">{ch.after || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {snapOpen && entry.beforeData && (
                  <div style={{ marginTop: 10 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>
                      {entry.kind === "delete"
                        ? L("মুছে ফেলা তথ্যের সম্পূর্ণ স্ন্যাপশট (রিস্টোরযোগ্য):", "Deleted Item Snapshot (Restorable):")
                        : L("সম্পাদনার পূর্বের সম্পূর্ণ তথ্য:", "Previous State Snapshot:")}
                    </div>
                    <SnapshotPreview dataObj={entry.beforeData} lang={lang} />
                  </div>
                )}

                {entry.reviewedAt && (
                  <div className="audit-review-meta">
                    <span>
                      ✍ {L("স্বাক্ষর ও অনুমোদন:", "Signed by:")}{" "}
                      <b>{entry.signature || entry.reviewedBy}</b> · {fmtAuditTime(entry.reviewedAt)}
                    </span>
                    {entry.reviewNote && <span> · 📝 {entry.reviewNote}</span>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

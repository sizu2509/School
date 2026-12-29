import React, { useEffect, useRef, useState } from "react";
import { useLang, fmtNum } from "./i18n.js";

function formatShortTime(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function LiveChatAdminModule({ authToken, user, toast }) {
  const { lang, L } = useLang();
  const canManageConfig = Boolean(user && (user.isMasterAdmin || user.isSuper || user.role === "developer"));
  const [threads, setThreads] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [replyText, setReplyText] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [config, setConfig] = useState({
    enabled: true,
    whatsappNumber: "",
    welcomeMsgBn: "",
    welcomeMsgEn: "",
  });
  const [savingConfig, setSavingConfig] = useState(false);
  const endRef = useRef(null);

  const loadThreads = async (silent = false) => {
    if (!authToken) return;
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/live-chat/admin/threads", {
        headers: { Authorization: "Bearer " + authToken },
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        const list = Array.isArray(json.threads) ? json.threads : [];
        setThreads(list);
        if (json.config && !silent) {
          setConfig((prev) => ({ ...prev, ...json.config }));
        }
        if (!selectedId && list.length > 0 && !silent) {
          setSelectedId(list[0].id);
        }
      }
    } catch {
      if (!silent && toast) toast(L("লাইভ চ্যাট লোড করা যায়নি।", "Failed to load live chat threads."), true);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadThreads(false);
    const timer = setInterval(() => loadThreads(true), 6000);
    return () => clearInterval(timer);
  }, [authToken]);

  const activeThread = threads.find((t) => t.id === selectedId) || null;

  useEffect(() => {
    if (endRef.current) {
      endRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [selectedId, activeThread?.messages?.length]);

  const handleSelectThread = async (t) => {
    setSelectedId(t.id);
    if ((t.unreadAdmin || 0) > 0 && authToken) {
      try {
        await fetch(`/api/live-chat/admin/threads/${encodeURIComponent(t.id)}/read`, {
          method: "POST",
          headers: { Authorization: "Bearer " + authToken },
        });
        setThreads((prev) => prev.map((row) => (row.id === t.id ? { ...row, unreadAdmin: 0 } : row)));
      } catch {
        // ignore
      }
    }
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim() || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/live-chat/admin/threads/${encodeURIComponent(activeThread.id)}/reply`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + authToken,
        },
        body: JSON.stringify({ text: replyText.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        if (toast) toast(json.message || L("রিপ্লাই পাঠানো যায়নি।", "Could not send reply."), true);
        return;
      }
      setReplyText("");
      if (json.thread) {
        setThreads((prev) =>
          [json.thread, ...prev.filter((r) => r.id !== json.thread.id)]
        );
      }
    } catch {
      if (toast) toast(L("সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।", "Server connection failed."), true);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteThread = async (id) => {
    if (!canManageConfig || !id) return;
    try {
      const res = await fetch(`/api/live-chat/admin/threads/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { Authorization: "Bearer " + authToken },
      });
      if (res.ok) {
        setThreads((prev) => prev.filter((r) => r.id !== id));
        if (selectedId === id) setSelectedId("");
        if (toast) toast(L("চ্যাটটি মুছে ফেলা হয়েছে।", "Chat thread deleted."));
      }
    } catch {
      if (toast) toast(L("মুছে ফেলা যায়নি।", "Failed to delete thread."), true);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    if (!canManageConfig || savingConfig) return;
    setSavingConfig(true);
    try {
      const res = await fetch("/api/live-chat/admin/config", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + authToken,
        },
        body: JSON.stringify(config),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setConfig((prev) => ({ ...prev, ...(json.config || {}) }));
        setShowSettings(false);
        if (toast) toast(L("লাইভ চ্যাট ও WhatsApp সেটিংস সংরক্ষিত হয়েছে।", "Live chat & WhatsApp settings saved."));
      } else if (toast) {
        toast(json.message || L("সেটিংস সংরক্ষণ ব্যর্থ হয়েছে।", "Could not save settings."), true);
      }
    } catch {
      if (toast) toast(L("সার্ভার সংযোগ ব্যর্থ হয়েছে।", "Server connection failed."), true);
    } finally {
      setSavingConfig(false);
    }
  };

  const totalUnread = threads.reduce((acc, t) => acc + Number(t.unreadAdmin || 0), 0);
  const filtered = threads.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return String(t.name || "").toLowerCase().includes(q) || String(t.phone || "").toLowerCase().includes(q);
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", padding: "14px 16px" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20 }}>
            💬 {L("লাইভ চ্যাট ইনবক্স", "Live Chat Inbox")}
            {totalUnread > 0 && (
              <span style={{ marginLeft: 8, background: "#ef4444", color: "#fff", fontSize: 12, fontWeight: 800, padding: "2px 8px", borderRadius: 999 }}>
                {fmtNum(totalUnread, lang)} {L("নতুন", "new")}
              </span>
            )}
          </h2>
          <p style={{ margin: "2px 0 0", fontSize: 13, color: "var(--muted)" }}>
            {L("হোমপেজ থেকে আসা ভিজিটর ও অভিভাবকদের মেসেজের উত্তর সরাসরি এখান থেকেই দিন।", "Reply directly to visitors and parents messaging from the homepage.")}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => loadThreads(false)}>
            ↻ {L("রিফ্রেশ", "Refresh")}
          </button>
          {canManageConfig && (
            <button type="button" className="btn btn-brand btn-sm" onClick={() => setShowSettings((p) => !p)}>
              ⚙ {L("WhatsApp সেটিংস", "WhatsApp Settings")}
            </button>
          )}
        </div>
      </div>

      {showSettings && canManageConfig && (
        <form onSubmit={handleSaveConfig} className="card" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, padding: 16 }}>
          <div>
            <label>{L("WhatsApp নম্বর (যেমন: 017XXXXXXXX বা 88017XXXXXXXX)", "WhatsApp Number")}</label>
            <input
              type="text"
              value={config.whatsappNumber || ""}
              onChange={(e) => setConfig((p) => ({ ...p, whatsappNumber: e.target.value }))}
              placeholder="88017XXXXXXXX"
            />
          </div>
          <div>
            <label>{L("স্বাগতম মেসেজ (বাংলা)", "Welcome Message (Bangla)")}</label>
            <input
              type="text"
              value={config.welcomeMsgBn || ""}
              onChange={(e) => setConfig((p) => ({ ...p, welcomeMsgBn: e.target.value }))}
            />
          </div>
          <div>
            <label>{L("স্বাগতম মেসেজ (ইংরেজি)", "Welcome Message (English)")}</label>
            <input
              type="text"
              value={config.welcomeMsgEn || ""}
              onChange={(e) => setConfig((p) => ({ ...p, welcomeMsgEn: e.target.value }))}
            />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, paddingTop: 22 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 7, margin: 0, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={config.enabled !== false}
                onChange={(e) => setConfig((p) => ({ ...p, enabled: e.target.checked }))}
                style={{ width: 18, minHeight: 18 }}
              />
              {L("হোমপেজে লাইভ চ্যাট চালু রাখুন", "Show Live Chat on Homepage")}
            </label>
          </div>
          <div style={{ gridColumn: "1 / -1", display: "flex", gap: 8 }}>
            <button type="submit" className="btn btn-brand btn-sm" disabled={savingConfig}>
              {savingConfig ? L("সংরক্ষণ হচ্ছে...", "Saving...") : L("সেটিংস সংরক্ষণ করুন", "Save Settings")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowSettings(false)}>
              {L("বন্ধ করুন", "Cancel")}
            </button>
          </div>
        </form>
      )}

      <div className="card" style={{ padding: 0, overflow: "hidden", display: "flex", flexWrap: "wrap", minHeight: 460 }}>
        {/* Left Thread List */}
        <div style={{ flex: "1 1 240px", minWidth: 230, borderRight: "1px solid var(--line)", display: "flex", flexDirection: "column", background: "#f8fafc" }}>
          <div style={{ padding: 10, borderBottom: "1px solid var(--line)" }}>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={L("নাম বা ফোন খুঁজুন...", "Search name or phone...")}
              style={{ minHeight: 38, padding: "6px 10px", fontSize: 13.5 }}
            />
          </div>
          <div style={{ flex: 1, overflowY: "auto", maxHeight: 460 }}>
            {loading ? (
              <div style={{ padding: 16, fontSize: 13.5, color: "var(--muted)" }}>{L("লোড হচ্ছে...", "Loading...")}</div>
            ) : filtered.length === 0 ? (
              <div style={{ padding: 16, fontSize: 13.5, color: "var(--muted)" }}>
                {L("এখনো কোনো লাইভ চ্যাট মেসেজ আসেনি।", "No live chat messages yet.")}
              </div>
            ) : (
              filtered.map((t) => {
                const isSel = t.id === selectedId;
                const lastMsg = (t.messages || [])[t.messages.length - 1];
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectThread(t)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      padding: "11px 12px",
                      border: 0,
                      borderBottom: "1px solid var(--line)",
                      background: isSel ? "#e0f2fe" : "transparent",
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      gap: 3,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                      <strong style={{ fontSize: 14, color: "var(--ink)" }}>{t.name || L("অতিথি", "Visitor")}</strong>
                      {Number(t.unreadAdmin || 0) > 0 && (
                        <span style={{ background: "#25d366", color: "#fff", fontSize: 11, fontWeight: 800, padding: "1px 7px", borderRadius: 999 }}>
                          {fmtNum(t.unreadAdmin, lang)}
                        </span>
                      )}
                    </div>
                    {t.phone && <div style={{ fontSize: 11.5, color: "var(--muted)" }}>☎ {t.phone}</div>}
                    <div style={{ fontSize: 12.5, color: "#475569", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {lastMsg ? lastMsg.text : ""}
                    </div>
                    <div style={{ fontSize: 10.5, color: "#64748b" }}>{formatShortTime(t.updatedAt)}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Conversation View */}
        <div style={{ flex: "2 1 320px", display: "flex", flexDirection: "column", background: "#efeae2", minWidth: 0, minHeight: 380 }}>
          {!activeThread ? (
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, color: "#475569", fontSize: 14 }}>
              {L("বাম পাশ থেকে একটি চ্যাট নির্বাচন করুন।", "Select a conversation from the left.")}
            </div>
          ) : (
            <>
              <div style={{ background: "#075e54", color: "#fff", padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{activeThread.name}</div>
                  {activeThread.phone && <div style={{ fontSize: 12, opacity: 0.88 }}>☎ {activeThread.phone}</div>}
                </div>
                {canManageConfig && (
                  <button
                    type="button"
                    onClick={() => handleDeleteThread(activeThread.id)}
                    style={{ border: "1px solid rgba(255,255,255,.35)", background: "rgba(220,38,38,.75)", color: "#fff", borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                  >
                    {L("মুছুন", "Delete")}
                  </button>
                )}
              </div>

              <div style={{ flex: 1, overflowY: "auto", maxHeight: 370, padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
                {(activeThread.messages || []).map((m) => {
                  const isAdmin = m.sender === "admin";
                  return (
                    <div
                      key={m.id}
                      style={{
                        alignSelf: isAdmin ? "flex-end" : "flex-start",
                        maxWidth: "80%",
                        background: isAdmin ? "#d9fdd3" : "#fff",
                        color: "#111b21",
                        padding: "8px 12px 6px",
                        borderRadius: isAdmin ? "12px 4px 12px 12px" : "4px 12px 12px 12px",
                        boxShadow: "0 1px 2px rgba(0,0,0,.1)",
                        fontSize: 13.5,
                        lineHeight: 1.45,
                        wordBreak: "break-word",
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {isAdmin && (
                        <div style={{ fontSize: 11, fontWeight: 700, color: "#075e54", marginBottom: 2 }}>
                          {m.senderName || L("অ্যাডমিন", "Admin")}
                        </div>
                      )}
                      <div>{m.text}</div>
                      <div style={{ fontSize: 10.5, color: "#667781", textAlign: "right", marginTop: 3 }}>
                        {formatShortTime(m.createdAt)}
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              <form onSubmit={handleReply} style={{ background: "#f0f2f5", borderTop: "1px solid #cbd5e1", padding: "10px 12px", display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  maxLength={1000}
                  placeholder={L("উত্তর লিখুন...", "Write a reply...")}
                  style={{ flex: 1, minHeight: 40, borderRadius: 999, padding: "8px 14px", background: "#fff" }}
                />
                <button
                  type="submit"
                  disabled={busy || !replyText.trim()}
                  style={{ border: 0, borderRadius: 999, padding: "9px 18px", background: "#128c7e", color: "#fff", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}
                >
                  {busy ? "..." : L("পাঠান ➤", "Send ➤")}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

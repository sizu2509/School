import React, { useEffect, useRef, useState } from "react";
import { useLang, fmtNum } from "./i18n.js";

const STORAGE_KEY = "amar_school_live_chat_v1";

function getStorageKey(tenantId) {
  const tid = String(tenantId || "default").trim().toLowerCase() || "default";
  return tid === "default" ? STORAGE_KEY : `${STORAGE_KEY}_${tid}`;
}

function loadSavedSession(tenantId) {
  try {
    const raw = localStorage.getItem(getStorageKey(tenantId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.threadId === "string" && typeof parsed.visitorToken === "string") {
      return { threadId: parsed.threadId, visitorToken: parsed.visitorToken };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveSession(session, tenantId) {
  try {
    const key = getStorageKey(tenantId);
    if (!session) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
}

function normalizeWaNumber(raw) {
  const digits = String(raw || "").replace(/\D+/g, "");
  if (!digits) return "";
  // Normalize local Bangladesh 01XXXXXXXXX -> 8801XXXXXXXXX
  if (digits.length === 11 && digits.startsWith("01")) return "88" + digits;
  return digits;
}

function formatChatTime(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function LiveChatWidget({ settings = {}, tenantId = "default" }) {
  const { lang, L } = useLang();
  const cleanTenant = String(tenantId || "default").trim().toLowerCase() || "default";
  const tenantQs = cleanTenant !== "default" ? `tenant=${encodeURIComponent(cleanTenant)}` : "";
  const [open, setOpen] = useState(false);
  const [config, setConfig] = useState({
    enabled: true,
    whatsappNumber: "",
    welcomeMsgBn: "আসসালামু আলাইকুম! আমাদের স্কুল সম্পর্কে যেকোনো প্রশ্ন এখানে লিখুন—আমরা দ্রুত উত্তর দেব।",
    welcomeMsgEn: "Hello! Ask anything about our school here — we will reply shortly.",
  });
  const [session, setSession] = useState(() => loadSavedSession(cleanTenant));
  const [thread, setThread] = useState(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const endRef = useRef(null);

  useEffect(() => {
    setSession(loadSavedSession(cleanTenant));
    setThread(null);
    let active = true;
    fetch(`/api/live-chat/config${tenantQs ? "?" + tenantQs : ""}`)
      .then((r) => r.json())
      .then((d) => {
        if (active && d && d.ok && d.config) {
          setConfig((prev) => ({ ...prev, ...d.config }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cleanTenant, tenantQs]);

  const fetchThread = async (sess, markSeen = false) => {
    if (!sess || !sess.threadId || !sess.visitorToken) return;
    try {
      const qsParts = [];
      if (markSeen) qsParts.push("seen=1");
      if (tenantQs) qsParts.push(tenantQs);
      const res = await fetch(
        `/api/live-chat/threads/${encodeURIComponent(sess.threadId)}${qsParts.length ? "?" + qsParts.join("&") : ""}`,
        {
          headers: { "x-visitor-token": sess.visitorToken },
          cache: "no-store",
        }
      );
      if (res.status === 404 || res.status === 403) {
        saveSession(null, cleanTenant);
        setSession(null);
        setThread(null);
        setUnreadCount(0);
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok && data.thread) {
        setThread(data.thread);
        setUnreadCount(markSeen ? 0 : Number(data.thread.unreadVisitor || 0));
      }
    } catch {
      // ignore transient network errors while polling
    }
  };

  useEffect(() => {
    if (!session) return undefined;
    if (open) {
      fetchThread(session, true);
      const timer = setInterval(() => fetchThread(session, true), 5000);
      return () => clearInterval(timer);
    }
    fetchThread(session, false);
    const bgTimer = setInterval(() => fetchThread(session, false), 22000);
    return () => clearInterval(bgTimer);
  }, [session?.threadId, session?.visitorToken, open]);

  useEffect(() => {
    if (open && endRef.current) {
      endRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [open, thread?.messages?.length]);

  if (config.enabled === false) return null;

  const waDigits = normalizeWaNumber(config.whatsappNumber || settings?.whatsapp || settings?.phone || "");
  const schoolName = settings?.name || L("আমাদের স্কুল", "Our School");
  const schoolLogo = typeof settings?.headerLogo === "string" && /^https?:|^data:image\//i.test(settings.headerLogo)
    ? settings.headerLogo
    : "";

  const waMsg = String(draft || "").trim() ||
    L(`আসসালামু আলাইকুম, ${schoolName} সম্পর্কে জানতে চাই।`, `Hello, I would like to know more about ${schoolName}.`);
  const waHref = waDigits ? `https://wa.me/${waDigits}?text=${encodeURIComponent(waMsg)}` : "";

  const handleStartChat = async (e) => {
    e.preventDefault();
    setErr("");
    if (!name.trim()) {
      setErr(L("অনুগ্রহ করে আপনার নাম লিখুন।", "Please enter your name."));
      return;
    }
    if (!draft.trim()) {
      setErr(L("অনুগ্রহ করে একটি মেসেজ লিখুন।", "Please write a message."));
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/live-chat/threads${tenantQs ? "?" + tenantQs : ""}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          message: draft.trim(),
          ...(cleanTenant !== "default" ? { tenantId: cleanTenant } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok || !json.threadId || !json.visitorToken) {
        setErr(json.message || L("মেসেজ পাঠানো যায়নি। আবার চেষ্টা করুন।", "Could not send message. Please try again."));
        return;
      }
      const nextSess = { threadId: json.threadId, visitorToken: json.visitorToken };
      saveSession(nextSess, cleanTenant);
      setSession(nextSess);
      setThread(json.thread);
      setDraft("");
      setUnreadCount(0);
    } catch {
      setErr(L("ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।", "Please check your internet connection."));
    } finally {
      setBusy(false);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!session || !draft.trim() || busy) return;
    setErr("");
    setBusy(true);
    try {
      const res = await fetch(`/api/live-chat/threads/${encodeURIComponent(session.threadId)}/messages${tenantQs ? "?" + tenantQs : ""}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-visitor-token": session.visitorToken,
        },
        body: JSON.stringify({
          text: draft.trim(),
          ...(cleanTenant !== "default" ? { tenantId: cleanTenant } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setErr(json.message || L("মেসেজ পাঠানো যায়নি।", "Failed to send message."));
        return;
      }
      if (json.thread) setThread(json.thread);
      setDraft("");
    } catch {
      setErr(L("সংযোগ বিচ্ছিন্ন হয়েছে। আবার চেষ্টা করুন।", "Connection failed. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const startNewChat = () => {
    saveSession(null, cleanTenant);
    setSession(null);
    setThread(null);
    setDraft("");
    setErr("");
    setUnreadCount(0);
  };

  return (
    <div style={{ position: "fixed", right: 16, bottom: 16, zIndex: 90, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 10, maxWidth: "calc(100vw - 24px)" }}>
      {open && (
        <div
          role="dialog"
          aria-label={L("লাইভ চ্যাট বক্স", "Live Chat Box")}
          style={{
            width: "min(360px, calc(100vw - 28px))",
            height: "min(500px, calc(100vh - 108px))",
            display: "flex",
            flexDirection: "column",
            borderRadius: 18,
            overflow: "hidden",
            background: "#efeae2",
            border: "1px solid rgba(7, 94, 84, 0.25)",
            boxShadow: "0 20px 54px rgba(15, 23, 42, 0.28)",
            fontFamily: "var(--font)",
          }}
        >
          {/* WhatsApp-style Header */}
          <div style={{ background: "linear-gradient(135deg, #075e54 0%, #128c7e 100%)", color: "#fff", padding: "11px 13px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
              <div style={{ width: 38, height: 38, borderRadius: "50%", background: "#fff", color: "#075e54", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, overflow: "hidden", flexShrink: 0 }}>
                {schoolLogo ? <img src={schoolLogo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "💬"}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {schoolName}
                </div>
                <div style={{ fontSize: 11.5, opacity: 0.9, display: "flex", alignItems: "center", gap: 5 }}>
                  <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#4ade80", display: "inline-block" }} />
                  {L("লাইভ চ্যাট সাপোর্ট", "Live Chat Support")}
                </div>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
              {thread && (
                <button
                  type="button"
                  onClick={startNewChat}
                  title={L("নতুন চ্যাট শুরু করুন", "Start new chat")}
                  style={{ border: "1px solid rgba(255,255,255,.35)", background: "rgba(255,255,255,.14)", color: "#fff", borderRadius: 8, padding: "4px 7px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                >
                  {L("নতুন", "New")}
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={L("বন্ধ করুন", "Close")}
                style={{ width: 30, height: 30, borderRadius: 8, border: 0, background: "rgba(255,255,255,.18)", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer" }}
              >
                ✕
              </button>
            </div>
          </div>

          {/* Direct WhatsApp Shortcut Bar */}
          {waDigits && (
            <div style={{ background: "#e2f5ea", borderBottom: "1px solid rgba(18,140,126,.18)", padding: "7px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <span style={{ fontSize: 11.5, color: "#065f46", fontWeight: 600 }}>
                {L("চাইলে সরাসরি WhatsApp-এও লিখুন", "Or message directly on WhatsApp")}
              </span>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                style={{ border: 0, borderRadius: 999, background: "#25d366", color: "#fff", fontWeight: 700, fontSize: 11.5, padding: "5px 10px", cursor: "pointer", whiteSpace: "nowrap", textDecoration: "none", display: "inline-block" }}
              >
                WhatsApp ↗
              </a>
            </div>
          )}

          {/* Chat Body */}
          <div style={{ flex: 1, overflowY: "auto", padding: "12px 11px", display: "flex", flexDirection: "column", gap: 8 }}>
            {/* Welcome Bubble */}
            <div style={{ alignSelf: "flex-start", maxWidth: "86%", background: "#fff", color: "#111b21", padding: "8px 11px", borderRadius: "4px 12px 12px 12px", fontSize: 13.5, lineHeight: 1.45, boxShadow: "0 1px 2px rgba(0,0,0,.1)" }}>
              {L(config.welcomeMsgBn, config.welcomeMsgEn)}
            </div>

            {!thread ? (
              <form onSubmit={handleStartChat} style={{ background: "#fff", borderRadius: 14, padding: "12px", marginTop: 4, display: "flex", flexDirection: "column", gap: 8, boxShadow: "0 2px 8px rgba(15,23,42,.08)" }}>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                  placeholder={L("আপনার নাম *", "Your Name *")}
                  style={{ minHeight: 38, padding: "7px 10px", fontSize: 13.5, borderRadius: 9, border: "1px solid #cbd5e1", background: "#f8fafc" }}
                />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={25}
                  placeholder={L("মোবাইল নম্বর (ঐচ্ছিক)", "Mobile Number (optional)")}
                  style={{ minHeight: 38, padding: "7px 10px", fontSize: 13.5, borderRadius: 9, border: "1px solid #cbd5e1", background: "#f8fafc" }}
                />
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={1000}
                  rows={3}
                  placeholder={L("আপনার প্রশ্ন বা মেসেজ লিখুন...", "Write your question or message...")}
                  style={{ padding: "8px 10px", fontSize: 13.5, borderRadius: 9, border: "1px solid #cbd5e1", background: "#f8fafc", resize: "none", fontFamily: "inherit" }}
                />
                {err && <div style={{ fontSize: 12, color: "#b91c1c", fontWeight: 600 }}>{err}</div>}
                <button
                  type="submit"
                  disabled={busy}
                  style={{ border: 0, borderRadius: 10, padding: "10px 14px", background: "#128c7e", color: "#fff", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}
                >
                  {busy ? L("পাঠানো হচ্ছে...", "Sending...") : L("চ্যাট শুরু করুন ➤", "Start Chat ➤")}
                </button>
              </form>
            ) : (
              <>
                {(thread.messages || []).map((m) => {
                  const isVisitor = m.sender === "visitor";
                  return (
                    <div
                      key={m.id}
                      style={{
                        alignSelf: isVisitor ? "flex-end" : "flex-start",
                        maxWidth: "84%",
                        background: isVisitor ? "#d9fdd3" : "#ffffff",
                        color: "#111b21",
                        padding: "7px 10px 5px",
                        borderRadius: isVisitor ? "12px 4px 12px 12px" : "4px 12px 12px 12px",
                        boxShadow: "0 1px 2px rgba(0,0,0,.1)",
                        fontSize: 13.5,
                        lineHeight: 1.45,
                        wordBreak: "break-word",
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {!isVisitor && (
                        <div style={{ fontSize: 11, fontWeight: 700, color: "#075e54", marginBottom: 2 }}>
                          {m.senderName || L("স্কুল কর্তৃপক্ষ", "School Support")}
                        </div>
                      )}
                      <div>{m.text}</div>
                      <div style={{ fontSize: 10, color: "#667781", textAlign: "right", marginTop: 2 }}>
                        {formatChatTime(m.createdAt)}
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </>
            )}
          </div>

          {/* Reply Bar (when thread is active) */}
          {thread && (
            <form
              onSubmit={handleSendReply}
              style={{ background: "#f0f2f5", borderTop: "1px solid #d1d5db", padding: "8px 9px", display: "flex", alignItems: "center", gap: 7 }}
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={1000}
                placeholder={L("মেসেজ লিখুন...", "Type a message...")}
                style={{ flex: 1, minHeight: 38, padding: "7px 12px", borderRadius: 999, border: "1px solid #cbd5e1", background: "#fff", fontSize: 13.5 }}
              />
              <button
                type="submit"
                disabled={busy || !draft.trim()}
                aria-label={L("পাঠান", "Send")}
                style={{ width: 38, height: 38, borderRadius: "50%", border: 0, background: draft.trim() ? "#128c7e" : "#94a3b8", color: "#fff", fontSize: 16, fontWeight: 700, cursor: "pointer", flexShrink: 0 }}
              >
                ➤
              </button>
            </form>
          )}
          {thread && err && (
            <div style={{ background: "#fee2e2", color: "#991b1b", fontSize: 11.5, padding: "4px 10px", fontWeight: 600 }}>
              {err}
            </div>
          )}
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) setUnreadCount(0);
        }}
        aria-label={open ? L("লাইভ চ্যাট বন্ধ করুন", "Close live chat") : L("লাইভ চ্যাট খুলুন", "Open live chat")}
        style={{
          position: "relative",
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          padding: open ? "0" : "0 16px 0 12px",
          width: open ? 54 : "auto",
          height: 54,
          borderRadius: 999,
          border: "2px solid rgba(255,255,255,.85)",
          background: "linear-gradient(135deg, #25d366 0%, #128c7e 100%)",
          color: "#fff",
          fontSize: 14.5,
          fontWeight: 700,
          justifyContent: "center",
          boxShadow: "0 12px 30px rgba(7, 94, 84, 0.38)",
          cursor: "pointer",
        }}
      >
        <span style={{ fontSize: 22, lineHeight: 1 }}>{open ? "✕" : "💬"}</span>
        {!open && <span>{L("লাইভ চ্যাট", "Live Chat")}</span>}
        {!open && unreadCount > 0 && (
          <span
            style={{
              position: "absolute",
              top: -4,
              right: -4,
              minWidth: 22,
              height: 22,
              borderRadius: 999,
              background: "#ef4444",
              color: "#fff",
              fontSize: 11.5,
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0 5px",
              border: "2px solid #fff",
            }}
          >
            {fmtNum(unreadCount, lang)}
          </span>
        )}
      </button>
    </div>
  );
}

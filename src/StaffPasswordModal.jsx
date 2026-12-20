import React, { useEffect, useState } from "react";
import { useLang, fmtDate } from "./i18n.js";

export default function StaffPasswordModal({
  user,
  authToken,
  onClose,
  onUpdateSession,
  toast,
}) {
  const { lang, L } = useLang();
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState("");
  const [info, setInfo] = useState({
    email: user?.id || "",
    name: user?.name || "",
    designation: user?.designation || "",
    passwordPlain: "",
    updatedAt: "",
  });
  const [showSavedPw, setShowSavedPw] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurInput, setShowCurInput] = useState(false);
  const [showNewInput, setShowNewInput] = useState(false);
  const [showConfirmInput, setShowConfirmInput] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState("");

  useEffect(() => {
    let active = true;
    const loadMyPassword = async () => {
      if (!authToken) {
        if (active) {
          setLoading(false);
          setLoadErr(L("সেশন পাওয়া যায়নি — অনুগ্রহ করে পুনরায় লগইন করুন।", "Session missing — please log in again."));
        }
        return;
      }
      setLoading(true);
      setLoadErr("");
      try {
        const res = await fetch("/api/staff/me/password", {
          headers: { Authorization: "Bearer " + authToken },
          cache: "no-store",
        });
        const json = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok || !json.ok) {
          setLoadErr(json.message || L("পাসওয়ার্ড তথ্য লোড করা যায়নি।", "Could not load password details."));
          return;
        }
        const plain = typeof json.passwordPlain === "string" ? json.passwordPlain : "";
        setInfo({
          email: json.email || user?.id || "",
          name: json.name || user?.name || "",
          designation: json.designation || user?.designation || "",
          passwordPlain: plain,
          updatedAt: json.updatedAt || "",
        });
        if (plain) {
          setCurrentPassword(plain);
        }
      } catch {
        if (active) {
          setLoadErr(L("সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।", "Could not connect to server."));
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadMyPassword();
    return () => {
      active = false;
    };
  }, [authToken]);

  const copyValue = (val, labelBn, labelEn) => {
    const text = String(val || "").trim();
    if (!text) return;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => {
          toast && toast(L(`${labelBn} কপি হয়েছে`, `${labelEn} copied`));
        })
        .catch(() => {});
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormErr("");
    if (!currentPassword) {
      setFormErr(L("বর্তমান পাসওয়ার্ড লিখুন।", "Please enter your current password."));
      return;
    }
    if (newPassword.length < 6) {
      setFormErr(L("নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।", "New password must be at least 6 characters."));
      return;
    }
    if (newPassword.length > 128) {
      setFormErr(L("নতুন পাসওয়ার্ড সর্বোচ্চ ১২৮ অক্ষরের হতে পারে।", "New password must be under 128 characters."));
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormErr(L("নতুন পাসওয়ার্ড ও নিশ্চিতকরণ পাসওয়ার্ড মিলছে না।", "New password and confirmation do not match."));
      return;
    }
    if (newPassword === currentPassword) {
      setFormErr(L("নতুন পাসওয়ার্ড বর্তমান পাসওয়ার্ড থেকে আলাদা দিন।", "New password must be different from your current password."));
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/staff/me/password", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + authToken,
        },
        cache: "no-store",
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        const msg = json.message || L("পাসওয়ার্ড পরিবর্তন করা যায়নি।", "Failed to change password.");
        setFormErr(msg);
        toast && toast(msg, true);
        return;
      }

      if (onUpdateSession && (json.token || json.user)) {
        onUpdateSession(json.token, json.user);
      }
      const nextPlain = typeof json.passwordPlain === "string" ? json.passwordPlain : newPassword;
      setInfo((prev) => ({
        ...prev,
        passwordPlain: nextPlain,
        updatedAt: json.updatedAt || new Date().toISOString(),
      }));
      setCurrentPassword(nextPlain);
      setNewPassword("");
      setConfirmPassword("");
      setShowSavedPw(true);
      toast && toast(L("আপনার পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে!", "Your password has been updated!"));
    } catch {
      const msg = L("সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।", "Could not connect to server.");
      setFormErr(msg);
      toast && toast(msg, true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-bg"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-pw-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="modal" style={{ maxWidth: 520, width: "100%" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <h3 id="staff-pw-modal-title" style={{ margin: 0 }}>
            🔑 {L("আমার আইডি ও পাসওয়ার্ড", "My ID & Password")}
          </h3>
          <button
            type="button"
            className="mini-btn"
            disabled={saving}
            onClick={onClose}
            aria-label={L("বন্ধ করুন", "Close")}
          >
            ✕
          </button>
        </div>

        <div
          style={{
            padding: 12,
            borderRadius: 10,
            border: "1px solid var(--line)",
            background: "var(--surface2)",
            display: "grid",
            gap: 8,
            marginBottom: 16,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <div style={{ minWidth: 0 }}>
              <span style={{ fontSize: 12.5, color: "var(--muted)" }}>{L("ইউজার আইডি (ইমেইল):", "User ID (Email):")} </span>
              <code style={{ fontSize: 13.5, fontWeight: 700, wordBreak: "break-all" }}>{info.email || "—"}</code>
            </div>
            {info.email && (
              <button type="button" className="mini-btn" onClick={() => copyValue(info.email, "ইউজার আইডি", "User ID")}>
                📋 {L("কপি", "Copy")}
              </button>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <div style={{ minWidth: 0 }}>
              <span style={{ fontSize: 12.5, color: "var(--muted)" }}>{L("বর্তমান পাসওয়ার্ড:", "Current Password:")} </span>
              {loading ? (
                <span style={{ fontSize: 13, color: "var(--muted)" }}>{L("লোড হচ্ছে…", "Loading…")}</span>
              ) : info.passwordPlain ? (
                <code style={{ fontSize: 13.5, fontWeight: 700 }}>
                  {showSavedPw ? info.passwordPlain : "••••••••"}
                </code>
              ) : (
                <span style={{ fontSize: 12.5, color: "var(--muted)" }}>
                  {L("নিচের ফর্ম থেকে পাসওয়ার্ড আপডেট করুন", "Update password below to view it")}
                </span>
              )}
            </div>
            {!loading && info.passwordPlain && (
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => setShowSavedPw((v) => !v)}
                >
                  {showSavedPw ? `🙈 ${L("লুকান", "Hide")}` : `👁 ${L("দেখুন", "Show")}`}
                </button>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => copyValue(info.passwordPlain, "পাসওয়ার্ড", "Password")}
                >
                  📋 {L("কপি", "Copy")}
                </button>
              </div>
            )}
          </div>

          {info.updatedAt && (
            <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
              {L("সর্বশেষ আপডেট:", "Last updated:")} {fmtDate(String(info.updatedAt).slice(0, 10), lang)}
            </div>
          )}
        </div>

        {loadErr && (
          <div
            role="alert"
            style={{
              marginBottom: 12,
              padding: "9px 12px",
              borderRadius: 8,
              background: "var(--danger-soft)",
              color: "var(--danger)",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            {loadErr}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
          <h4 style={{ margin: 0, fontSize: 14.5 }}>
            ✏ {L("পাসওয়ার্ড পরিবর্তন করুন", "Change Password")}
          </h4>

          <div>
            <label>{L("বর্তমান পাসওয়ার্ড *", "Current Password *")}</label>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                type={showCurInput ? "text" : "password"}
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={L("বর্তমান পাসওয়ার্ড লিখুন", "Enter current password")}
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowCurInput((v) => !v)}
              >
                {showCurInput ? "🙈" : "👁"}
              </button>
            </div>
          </div>

          <div>
            <label>{L("নতুন পাসওয়ার্ড * (কমপক্ষে ৬ অক্ষর)", "New Password * (min 6 characters)")}</label>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                type={showNewInput ? "text" : "password"}
                required
                minLength={6}
                maxLength={128}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={L("নতুন পাসওয়ার্ড লিখুন", "Enter new password")}
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowNewInput((v) => !v)}
              >
                {showNewInput ? "🙈" : "👁"}
              </button>
            </div>
          </div>

          <div>
            <label>{L("নতুন পাসওয়ার্ড নিশ্চিত করুন *", "Confirm New Password *")}</label>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                type={showConfirmInput ? "text" : "password"}
                required
                minLength={6}
                maxLength={128}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={L("নতুন পাসওয়ার্ড পুনরায় লিখুন", "Re-enter new password")}
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowConfirmInput((v) => !v)}
              >
                {showConfirmInput ? "🙈" : "👁"}
              </button>
            </div>
          </div>

          {formErr && (
            <div
              role="alert"
              style={{
                padding: "9px 12px",
                borderRadius: 8,
                background: "var(--danger-soft)",
                color: "var(--danger)",
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {formErr}
            </div>
          )}

          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap", marginTop: 4 }}>
            <button type="button" className="btn btn-ghost" disabled={saving} onClick={onClose}>
              {L("বন্ধ করুন", "Close")}
            </button>
            <button type="submit" className="btn btn-brand" disabled={saving}>
              {saving ? L("সংরক্ষণ হচ্ছে…", "Saving…") : L("পাসওয়ার্ড পরিবর্তন করুন", "Update Password")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

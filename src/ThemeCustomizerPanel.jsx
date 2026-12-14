import React, { useState, useEffect, useMemo } from "react";
import { useLang } from "./i18n.js";
import {
  HEADER_GLASS_PRESETS,
  BODY_GLASS_PRESETS,
  FOOTER_GLASS_PRESETS,
  pickThemeSettings,
  buildThemeCssVars,
  normalizeThemeHex,
  DEFAULT_THEME_SETTINGS,
} from "./themeUtils.js";

function SwatchButton({ preset, active, onClick, isBody = false, isFooter = false }) {
  const bg = !preset.c1
    ? isFooter
      ? "linear-gradient(135deg,#0a1b3e,#102f63)"
      : isBody
        ? "linear-gradient(135deg,#ffffff,#e2e8f0)"
        : "linear-gradient(135deg,#ffffff,#dbeafe)"
    : `linear-gradient(135deg, ${preset.c1}, ${preset.c2 || preset.c1})`;
  return (
    <button
      type="button"
      className={`theme-swatch-btn${active ? " is-active" : ""}`}
      onClick={onClick}
      title={preset.bn}
    >
      <span className="theme-swatch-dot" style={{ background: bg }} />
      <span className="theme-swatch-name">{preset.bn}</span>
    </button>
  );
}

function ColorPickerPair({ label1, label2, val1, val2, fallback1, fallback2, onChange1, onChange2, disabled }) {
  const safeVal1 = normalizeThemeHex(val1) || fallback1;
  const safeVal2 = normalizeThemeHex(val2) || fallback2;
  return (
    <div className="theme-picker-row">
      <div className="theme-picker-box">
        <span className="theme-picker-lbl">{label1}</span>
        <div className="theme-picker-inputs">
          <input
            type="color"
            value={safeVal1}
            disabled={disabled}
            onChange={e => onChange1(e.target.value)}
            aria-label={label1}
          />
          <input
            type="text"
            value={val1 || ""}
            disabled={disabled}
            placeholder={fallback1}
            maxLength={7}
            onChange={e => onChange1(e.target.value)}
            className="theme-hex-input"
          />
        </div>
      </div>
      <div className="theme-picker-box">
        <span className="theme-picker-lbl">{label2}</span>
        <div className="theme-picker-inputs">
          <input
            type="color"
            value={safeVal2}
            disabled={disabled}
            onChange={e => onChange2(e.target.value)}
            aria-label={label2}
          />
          <input
            type="text"
            value={val2 || ""}
            disabled={disabled}
            placeholder={fallback2}
            maxLength={7}
            onChange={e => onChange2(e.target.value)}
            className="theme-hex-input"
          />
        </div>
      </div>
    </div>
  );
}

export function ThemeCustomizerPanel({
  settings,
  schoolName = "আমার স্কুল",
  authToken = "",
  canEdit = true,
  onSaveSettings,
  onAfterSave,
  toast,
  compact = false,
}) {
  const { L } = useLang();
  const [draft, setDraft] = useState(() => pickThemeSettings(settings));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraft(pickThemeSettings(settings));
  }, [
    settings?.themeHeaderColor1,
    settings?.themeHeaderColor2,
    settings?.themeBodyColor1,
    settings?.themeBodyColor2,
    settings?.themeFooterColor1,
    settings?.themeFooterColor2,
    settings?.themeGlassAnimSpeed,
  ]);

  const previewVars = useMemo(() => buildThemeCssVars(draft), [draft]);

  const isPresetActive = (p, k1, k2) =>
    normalizeThemeHex(draft[k1]) === normalizeThemeHex(p.c1) &&
    normalizeThemeHex(draft[k2]) === normalizeThemeHex(p.c2);

  const applyDraftPatch = patchObj => {
    setDraft(prev => ({ ...prev, ...patchObj }));
  };

  const handleSaveTheme = async () => {
    if (!canEdit || busy) return;
    const cleanTheme = pickThemeSettings(draft);
    setBusy(true);
    try {
      let apiSaved = false;
      if (authToken) {
        try {
          const r = await fetch("/api/school/theme", {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: "Bearer " + authToken,
            },
            body: JSON.stringify(cleanTheme),
          });
          const j = await r.json().catch(() => ({}));
          if (r.ok && j.ok) apiSaved = true;
        } catch {
          // Fall back to onSaveSettings sync
        }
      }
      if (onSaveSettings) {
        await onSaveSettings(cleanTheme, { brandingPatch: true, skipServerSync: apiSaved });
      }
      toast && toast(L("ওয়েবসাইটের হেডার, বডি ও ফুটারের গ্লাস রঙ সংরক্ষিত হয়েছে", "Header, Body & Footer glass theme colors saved"));
      if (onAfterSave) onAfterSave(cleanTheme);
    } catch {
      toast && toast(L("থিম রঙ সংরক্ষণ করা যায়নি", "Could not save theme colors"), true);
    } finally {
      setBusy(false);
    }
  };

  const handleResetTheme = async () => {
    if (!canEdit || busy) return;
    setBusy(true);
    try {
      let apiReset = false;
      if (authToken) {
        try {
          const r = await fetch("/api/school/theme", {
            method: "DELETE",
            headers: { Authorization: "Bearer " + authToken },
          });
          if (r.ok) apiReset = true;
        } catch {
          // Ignore and sync via onSaveSettings
        }
      }
      const defTheme = { ...DEFAULT_THEME_SETTINGS };
      setDraft(defTheme);
      if (onSaveSettings) {
        await onSaveSettings(defTheme, { brandingPatch: true, skipServerSync: apiReset });
      }
      toast && toast(L("ডিফল্ট সাদা গ্লাস থিম ফিরে এসেছে", "Restored default white glass theme"));
    } catch {
      toast && toast(L("রিসেট করা যায়নি", "Could not reset theme"), true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`theme-customizer-panel${compact ? " is-compact" : ""}`}>
      <div className="theme-cust-head">
        <div>
          <h3 style={{ margin: 0 }}>🎨 {L("ওয়েবসাইট গ্লাস অ্যানিমেটেড কালার কাস্টমাইজার", "Website Glass Animated Color Customizer")}</h3>
          <p className="theme-cust-sub">
            {L(
              "ওয়েবসাইটের হেডার (Header), বডি (Body) এবং ফুটার (Footer)-এর জন্য নিজের পছন্দমতো গ্লাস অ্যানিমেটেড রঙ নির্বাচন করুন।",
              "Pick custom frosted glass animated colors for the public website Header, Body, and Footer."
            )}
          </p>
        </div>
        <div className="theme-speed-box">
          <span className="theme-speed-lbl">✨ {L("অ্যানিমেশন গতি:", "Glass Glow:")}</span>
          <div className="theme-speed-pills">
            {[
              { id: "calm", bn: "ধীর", en: "Calm" },
              { id: "normal", bn: "স্বাভাবিক", en: "Smooth" },
              { id: "vivid", bn: "উৎসবমুখর", en: "Vivid" },
            ].map(sp => (
              <button
                key={sp.id}
                type="button"
                disabled={!canEdit}
                className={`theme-speed-btn${draft.themeGlassAnimSpeed === sp.id ? " on" : ""}`}
                onClick={() => applyDraftPatch({ themeGlassAnimSpeed: sp.id })}
              >
                {L(sp.bn, sp.en)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Miniature Animated Website Preview */}
      <div className="theme-live-preview" style={previewVars}>
        <div className="theme-prev-hdr">
          <div className="theme-prev-prism" />
          <div className="theme-prev-hdr-in">
            <span className="theme-prev-dot">🎓</span>
            <strong className="theme-prev-title">{schoolName || L("আমার স্কুল", "My School")}</strong>
            <span className="theme-prev-pill">{L("হেডার প্রিভিউ", "Header")}</span>
          </div>
        </div>
        <div className="theme-prev-body">
          <div className="theme-prev-orb p1" />
          <div className="theme-prev-orb p2" />
          <div className="theme-prev-sheen" />
          <div className="theme-prev-body-content">
            <div className="theme-prev-body-title">{L("বডি গ্লাস অ্যানিমেশন প্রিভিউ", "Body Glass Animation Preview")}</div>
            <div className="theme-prev-card-row">
              <span className="theme-prev-mini-card">{L("নোটিশ বোর্ড", "Notice Board")}</span>
              <span className="theme-prev-mini-card">{L("শ্রেণি ও বিষয়", "Classes")}</span>
              <span className="theme-prev-mini-card">{L("ফটো গ্যালারি", "Gallery")}</span>
            </div>
          </div>
        </div>
        <div className="theme-prev-foot">
          <div className="theme-prev-prism" />
          <div className="theme-prev-foot-in">
            <span>© {schoolName || L("আমার স্কুল", "My School")}</span>
            <span className="theme-prev-foot-chip">{L("ফুটার প্রিভিউ", "Footer")}</span>
          </div>
        </div>
      </div>

      {/* 3 Region Controls: Header, Body, Footer */}
      <div className="theme-regions-grid">
        {/* 1. HEADER */}
        <section className="theme-region-card">
          <div className="theme-region-head">
            <span className="theme-region-badge">🧭 {L("১. হেডার (Header)", "1. Header")}</span>
            {(draft.themeHeaderColor1 || draft.themeHeaderColor2) && canEdit && (
              <button
                type="button"
                className="theme-mini-clear"
                onClick={() => applyDraftPatch({ themeHeaderColor1: "", themeHeaderColor2: "" })}
              >
                {L("ডিফল্ট", "Reset")}
              </button>
            )}
          </div>
          <ColorPickerPair
            label1={L("প্রধান রঙ", "Primary Color")}
            label2={L("গ্লাস শিমার রঙ", "Glass Glow Color")}
            val1={draft.themeHeaderColor1}
            val2={draft.themeHeaderColor2}
            fallback1="#ffffff"
            fallback2="#dbeafe"
            disabled={!canEdit}
            onChange1={v => applyDraftPatch({ themeHeaderColor1: v })}
            onChange2={v => applyDraftPatch({ themeHeaderColor2: v })}
          />
          <div className="theme-swatch-grid">
            {HEADER_GLASS_PRESETS.map(p => (
              <SwatchButton
                key={p.id}
                preset={p}
                active={isPresetActive(p, "themeHeaderColor1", "themeHeaderColor2")}
                onClick={() => canEdit && applyDraftPatch({ themeHeaderColor1: p.c1, themeHeaderColor2: p.c2 })}
              />
            ))}
          </div>
        </section>

        {/* 2. BODY */}
        <section className="theme-region-card">
          <div className="theme-region-head">
            <span className="theme-region-badge">🧊 {L("২. বডি (Body)", "2. Body")}</span>
            {(draft.themeBodyColor1 || draft.themeBodyColor2) && canEdit && (
              <button
                type="button"
                className="theme-mini-clear"
                onClick={() => applyDraftPatch({ themeBodyColor1: "", themeBodyColor2: "" })}
              >
                {L("ডিফল্ট", "Reset")}
              </button>
            )}
          </div>
          <ColorPickerPair
            label1={L("বডি বেস রঙ", "Base Color")}
            label2={L("অ্যানিমেটেড গ্লাস রঙ", "Animated Orb Color")}
            val1={draft.themeBodyColor1}
            val2={draft.themeBodyColor2}
            fallback1="#ffffff"
            fallback2="#dbeafe"
            disabled={!canEdit}
            onChange1={v => applyDraftPatch({ themeBodyColor1: v })}
            onChange2={v => applyDraftPatch({ themeBodyColor2: v })}
          />
          <div className="theme-swatch-grid">
            {BODY_GLASS_PRESETS.map(p => (
              <SwatchButton
                key={p.id}
                preset={p}
                isBody
                active={isPresetActive(p, "themeBodyColor1", "themeBodyColor2")}
                onClick={() => canEdit && applyDraftPatch({ themeBodyColor1: p.c1, themeBodyColor2: p.c2 })}
              />
            ))}
          </div>
        </section>

        {/* 3. FOOTER */}
        <section className="theme-region-card">
          <div className="theme-region-head">
            <span className="theme-region-badge">🏛 {L("৩. ফুটার (Footer)", "3. Footer")}</span>
            {(draft.themeFooterColor1 || draft.themeFooterColor2) && canEdit && (
              <button
                type="button"
                className="theme-mini-clear"
                onClick={() => applyDraftPatch({ themeFooterColor1: "", themeFooterColor2: "" })}
              >
                {L("ডিফল্ট", "Reset")}
              </button>
            )}
          </div>
          <ColorPickerPair
            label1={L("ফুটার প্রধান রঙ", "Primary Color")}
            label2={L("ফুটার গ্লাস গ্লো", "Glass Glow Color")}
            val1={draft.themeFooterColor1}
            val2={draft.themeFooterColor2}
            fallback1="#0a1b3e"
            fallback2="#102f63"
            disabled={!canEdit}
            onChange1={v => applyDraftPatch({ themeFooterColor1: v })}
            onChange2={v => applyDraftPatch({ themeFooterColor2: v })}
          />
          <div className="theme-swatch-grid">
            {FOOTER_GLASS_PRESETS.map(p => (
              <SwatchButton
                key={p.id}
                preset={p}
                isFooter
                active={isPresetActive(p, "themeFooterColor1", "themeFooterColor2")}
                onClick={() => canEdit && applyDraftPatch({ themeFooterColor1: p.c1, themeFooterColor2: p.c2 })}
              />
            ))}
          </div>
        </section>
      </div>

      {canEdit && (
        <div className="theme-cust-actions">
          <button
            type="button"
            className={`btn btn-brand${busy ? " is-busy" : ""}`}
            disabled={busy}
            onClick={handleSaveTheme}
          >
            🎨 {busy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : L("রঙ সেভ ও প্রয়োগ করুন", "Save & Apply Glass Colors")}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={busy}
            onClick={handleResetTheme}
          >
            ↺ {L("ডিফল্ট রঙ ফিরিয়ে আনুন", "Reset to Default")}
          </button>
        </div>
      )}
    </div>
  );
}

export function ThemeCustomizerModal({ open, onClose, ...panelProps }) {
  const { L } = useLang();
  if (!open) return null;
  return (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      <div className="modal" style={{ maxWidth: 940, width: "96vw", maxHeight: "92vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 10 }}>
          <span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--brand-dark)" }}>
            ✨ {L("অ্যাডমিন থিম স্টুডিও", "Admin Theme Studio")}
          </span>
          <button type="button" className="mini-btn" onClick={onClose}>✕ {L("বন্ধ করুন", "Close")}</button>
        </div>
        <ThemeCustomizerPanel {...panelProps} onAfterSave={() => { if (panelProps.onAfterSave) panelProps.onAfterSave(); }} />
      </div>
    </div>
  );
}

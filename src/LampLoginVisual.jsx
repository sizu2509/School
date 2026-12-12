import React, { useState, useRef } from "react";
import { useLang } from "./i18n.js";

export const LAMP_MOODS = [
  {
    id: "azure",
    bn: "স্বচ্ছ নীল",
    en: "Ice Blue",
    accent: "#38bdf8",
    accentSoft: "rgba(56, 189, 248, 0.26)",
    glow: "rgba(59, 130, 246, 0.44)",
    beam: "rgba(56, 189, 248, 0.30)",
    shadeTop: "#e0f2fe",
    shadeMid: "#7dd3fc",
    shadeBot: "#2563eb",
    btnGrad: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
  },
  {
    id: "amber",
    bn: "সোনালী উষ্ণ",
    en: "Warm Amber",
    accent: "#f59e0b",
    accentSoft: "rgba(245, 158, 11, 0.24)",
    glow: "rgba(251, 191, 36, 0.42)",
    beam: "rgba(245, 158, 11, 0.28)",
    shadeTop: "#f7e4b6",
    shadeMid: "#e5b869",
    shadeBot: "#c4842d",
    btnGrad: "linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)",
  },
  {
    id: "coral",
    bn: "প্রবাল আভা",
    en: "Sunset Coral",
    accent: "#fb7185",
    accentSoft: "rgba(251, 113, 133, 0.24)",
    glow: "rgba(249, 115, 22, 0.4)",
    beam: "rgba(251, 113, 133, 0.26)",
    shadeTop: "#fde2d8",
    shadeMid: "#f59e7e",
    shadeBot: "#d95d4a",
    btnGrad: "linear-gradient(135deg, #f97316 0%, #e11d48 100%)",
  },
  {
    id: "crimson",
    bn: "লালচে সন্ধ্যা",
    en: "Crimson Dusk",
    accent: "#f43f5e",
    accentSoft: "rgba(244, 63, 94, 0.24)",
    glow: "rgba(225, 29, 72, 0.4)",
    beam: "rgba(244, 63, 94, 0.24)",
    shadeTop: "#fbd5dd",
    shadeMid: "#ea758c",
    shadeBot: "#be2e4e",
    btnGrad: "linear-gradient(135deg, #fb7185 0%, #be123c 100%)",
  },
  {
    id: "emerald",
    bn: "সবুজ স্টাডি",
    en: "Emerald Study",
    accent: "#10b981",
    accentSoft: "rgba(16, 185, 129, 0.24)",
    glow: "rgba(16, 185, 129, 0.36)",
    beam: "rgba(16, 185, 129, 0.22)",
    shadeTop: "#d7f7ea",
    shadeMid: "#6ee7b7",
    shadeBot: "#159a6e",
    btnGrad: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
  },
];

export default function LampLoginVisual({
  isOn,
  moodIndex,
  brightness,
  cordTugging,
  onPullCord,
  onSelectMood,
  onTogglePower,
  onChangeBrightness,
}) {
  const { L } = useLang();
  const [dragPull, setDragPull] = useState(0);
  const dragRef = useRef({ active: false, startY: 0, moved: false });
  const mood = LAMP_MOODS[moodIndex % LAMP_MOODS.length] || LAMP_MOODS[0];
  const powerFactor = isOn ? Math.max(0.35, Math.min(1, brightness / 100)) : 0;
  const effectiveCordOffset = Math.min(40, Math.max(dragPull, cordTugging ? 26 : 0));

  const onCordPointerDown = e => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    dragRef.current = { active: true, startY: e.clientY, moved: false };
    setDragPull(10);
  };

  const onCordPointerMove = e => {
    if (!dragRef.current.active) return;
    const dy = Math.max(0, e.clientY - dragRef.current.startY);
    if (dy > 4) dragRef.current.moved = true;
    setDragPull(Math.min(38, 10 + dy * 0.72));
  };

  const onCordPointerUp = e => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    setDragPull(0);
    onPullCord();
  };

  return (
    <div className="lamp-scene-col">
      <div
        className={`lamp-beam ${isOn ? "is-on" : "is-dim"}`}
        style={{
          opacity: isOn ? 0.42 + powerFactor * 0.58 : 0.22,
        }}
        aria-hidden="true"
      />
      <div
        className={`lamp-beam-cone ${isOn ? "is-on" : "is-dim"}`}
        style={{
          opacity: isOn ? 0.32 + powerFactor * 0.62 : 0.18,
        }}
        aria-hidden="true"
      />
      <div
        className="lamp-floor-halo"
        style={{
          opacity: isOn ? 0.3 + powerFactor * 0.68 : 0.22,
        }}
        aria-hidden="true"
      />

      <div className="lamp-svg-wrap">
        <svg
          className="lamp-svg"
          viewBox="0 0 260 390"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label={L("ইন্টারঅ্যাক্টিভ লগইন ল্যাম্প", "Interactive Login Lamp")}
        >
          <defs>
            <linearGradient id="lampShadeGrad" x1="115" y1="36" x2="115" y2="146" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={isOn ? mood.shadeTop : "#263f6b"} />
              <stop offset="55%" stopColor={isOn ? mood.shadeMid : "#172b50"} />
              <stop offset="100%" stopColor={isOn ? mood.shadeBot : "#0d1b36"} />
            </linearGradient>
            <radialGradient id="lampInnerGlow" cx="0.5" cy="0.72" r="0.72">
              <stop offset="0%" stopColor={isOn ? "#f0f9ff" : "#38bdf8"} stopOpacity={isOn ? 0.96 : 0.28} />
              <stop offset="52%" stopColor={isOn ? mood.accent : "#2563eb"} stopOpacity={isOn ? 0.68 : 0.18} />
              <stop offset="100%" stopColor="#071329" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="lampBulbCore" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0%" stopColor={isOn ? "#ffffff" : "#bae6fd"} stopOpacity={isOn ? 0.98 : 0.45} />
              <stop offset="55%" stopColor={isOn ? mood.shadeTop : "#38bdf8"} stopOpacity={isOn ? 0.9 : 0.22} />
              <stop offset="100%" stopColor={mood.accent} stopOpacity="0" />
            </radialGradient>
            <linearGradient id="lampPoleGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#263348" />
              <stop offset="50%" stopColor={isOn ? "#7c94b8" : "#4b5e7c"} />
              <stop offset="100%" stopColor="#162133" />
            </linearGradient>
          </defs>

          {/* Soft ambient halo behind and above shade (dim warm glow before pull, full glow when lit) */}
          <ellipse
            cx="118"
            cy="112"
            rx="98"
            ry="82"
            fill="url(#lampInnerGlow)"
            style={{
              opacity: isOn ? 0.42 + powerFactor * 0.58 : 0.45,
              transition: "opacity 0.45s ease",
            }}
          />

          {/* Top brass finial */}
          <circle cx="118" cy="31" r="4" fill={isOn ? "#d6b376" : "#78654b"} />
          <rect x="116" y="34" width="4" height="6" rx="1.5" fill={isOn ? "#b58d52" : "#5a4d3c"} />

          {/* Lampshade body (clickable to toggle/cycle) */}
          <g
            onClick={onPullCord}
            style={{ cursor: "pointer" }}
            role="button"
            tabIndex={0}
            aria-label={isOn ? L("ল্যাম্পের আলো পরিবর্তন করুন", "Change lamp color") : L("সুইচ টেনে লগইন প্যানেল খুলুন", "Pull switch to open login")}
            onKeyDown={e => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onPullCord();
              }
            }}
          >
            <path
              d="M74 42 C76 38, 160 38, 162 42 L182 140 C183 145, 53 145, 54 140 Z"
              fill="url(#lampShadeGrad)"
              stroke={isOn ? "rgba(255,255,255,0.28)" : "rgba(245,198,110,0.22)"}
              strokeWidth="1.2"
            />
            {/* Pleat ribs */}
            <g stroke={isOn ? "rgba(92,50,12,0.22)" : "rgba(245,198,110,0.12)"} strokeWidth="1.1">
              <line x1="88" y1="41" x2="72" y2="142" />
              <line x1="103" y1="40" x2="95" y2="143" />
              <line x1="118" y1="40" x2="118" y2="144" />
              <line x1="133" y1="40" x2="141" y2="143" />
              <line x1="148" y1="41" x2="164" y2="142" />
            </g>
            {/* Warm under-shade rim + glowing inner bulb core */}
            <ellipse
              cx="118"
              cy="143"
              rx="63"
              ry="7"
              fill={isOn ? "#fffbeb" : "#d99b43"}
              fillOpacity={isOn ? 0.36 + powerFactor * 0.46 : 0.24}
            />
            <circle
              cx="118"
              cy="142"
              r="14"
              fill="url(#lampBulbCore)"
              style={{
                opacity: isOn ? 0.55 + powerFactor * 0.45 : 0.42,
                transition: "opacity 0.35s ease",
              }}
            />
          </g>

          {/* Center neck & tripod legs */}
          <rect x="114.5" y="146" width="7" height="22" rx="3" fill="url(#lampPoleGrad)" />
          <ellipse cx="118" cy="171" rx="11" ry="4.5" fill={isOn ? "#b5915b" : "#61533f"} />
          <line x1="114" y1="173" x2="70" y2="368" stroke="url(#lampPoleGrad)" strokeWidth="5.5" strokeLinecap="round" />
          <line x1="118" y1="174" x2="122" y2="354" stroke="#2c2a27" strokeWidth="4.6" strokeLinecap="round" />
          <line x1="122" y1="173" x2="168" y2="368" stroke="url(#lampPoleGrad)" strokeWidth="5.5" strokeLinecap="round" />

          {/* Floor feet shadows */}
          <ellipse cx="70" cy="370" rx="8" ry="2.5" fill="#000" fillOpacity="0.65" />
          <ellipse cx="122" cy="356" rx="7" ry="2.2" fill="#000" fillOpacity="0.5" />
          <ellipse cx="168" cy="370" rx="8" ry="2.5" fill="#000" fillOpacity="0.65" />

          {/* Interactive Hanging Pull Cord */}
          <g
            onPointerDown={onCordPointerDown}
            onPointerMove={onCordPointerMove}
            onPointerUp={onCordPointerUp}
            onPointerCancel={onCordPointerUp}
            style={{ cursor: "grab" }}
          >
            {/* Transparent generous touch target */}
            <rect x="146" y="138" width="56" height={135 + effectiveCordOffset} fill="transparent" />
            <line
              x1="172"
              y1="142"
              x2="172"
              y2={206 + effectiveCordOffset}
              stroke={isOn ? "#e7d8be" : "#cbb389"}
              strokeWidth="1.7"
              strokeDasharray="2.5 2"
              style={{
                transition: dragPull > 0 ? "none" : "all 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)",
              }}
            />
            <g
              className={!isOn ? "lamp-cord-knob-invite" : ""}
              style={{
                transform: `translateY(${effectiveCordOffset}px)`,
                transition: dragPull > 0 ? "none" : "transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)",
              }}
            >
              {!isOn && (
                <circle cx="172" cy="218" r="14" fill="rgba(56, 189, 248, 0.24)" />
              )}
              <circle cx="172" cy="208" r="3.2" fill={isOn ? mood.accent : "#38bdf8"} />
              <rect
                x="167"
                y="211"
                width="10"
                height="17"
                rx="5"
                fill={isOn ? "#bae6fd" : "#7dd3fc"}
                stroke="rgba(255,255,255,0.48)"
                strokeWidth="1"
              />
            </g>
          </g>
        </svg>

        <button
          type="button"
          className={`lamp-cord-hint ${!isOn ? "is-dim-cta" : ""}`}
          onClick={onPullCord}
        >
          {isOn
            ? L("দড়িতে টান দিন / রঙ বদলান", "Pull cord to change color")
            : L("সুইচের দড়ি টানুন — লগইন খুলুন", "Pull switch cord to open login")}
        </button>
      </div>

      {/* Clean Lamp Mood & Dimmer Strip (shown once lit) */}
      {isOn && (
        <div className="lamp-controls-bar">
          <button
            type="button"
            className="lamp-power-btn is-on"
            onClick={onTogglePower}
            title={L("বাতি বন্ধ করুন", "Turn off lamp")}
          >
            {L("💡 চালু", "💡 On")}
          </button>

          <div className="lamp-mood-dots" role="group" aria-label={L("আলোর রঙ", "Light color")}>
            {LAMP_MOODS.map((m, idx) => (
              <button
                key={m.id}
                type="button"
                className={`lamp-mood-swatch ${moodIndex === idx ? "on" : ""}`}
                style={{ "--swatch": m.accent }}
                onClick={() => onSelectMood(idx)}
                title={L(m.bn, m.en)}
                aria-label={L(m.bn, m.en)}
              />
            ))}
          </div>

          <label className="lamp-dim-wrap" title={L("আলোর উজ্জ্বলতা", "Dimmer brightness")}>
            <span className="lamp-dim-lbl">{L("আলো", "Dim")}</span>
            <input
              type="range"
              min="35"
              max="100"
              value={brightness}
              onChange={e => onChangeBrightness(Number(e.target.value))}
              aria-label={L("আলোর উজ্জ্বলতা", "Lamp brightness")}
            />
          </label>
        </div>
      )}
    </div>
  );
}

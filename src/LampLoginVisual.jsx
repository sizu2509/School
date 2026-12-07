import React, { useState, useRef } from "react";
import { useLang } from "./i18n.js";

export const LAMP_MOODS = [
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
        className={`lamp-beam ${isOn ? "is-on" : ""}`}
        style={{
          opacity: isOn ? 0.42 + powerFactor * 0.58 : 0,
        }}
        aria-hidden="true"
      />
      <div
        className={`lamp-beam-cone ${isOn ? "is-on" : ""}`}
        style={{
          opacity: isOn ? 0.32 + powerFactor * 0.62 : 0,
        }}
        aria-hidden="true"
      />
      <div
        className="lamp-floor-halo"
        style={{
          opacity: isOn ? 0.3 + powerFactor * 0.68 : 0.05,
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
              <stop offset="0%" stopColor={isOn ? mood.shadeTop : "#262830"} />
              <stop offset="55%" stopColor={isOn ? mood.shadeMid : "#1b1d24"} />
              <stop offset="100%" stopColor={isOn ? mood.shadeBot : "#121318"} />
            </linearGradient>
            <radialGradient id="lampInnerGlow" cx="0.5" cy="0.72" r="0.72">
              <stop offset="0%" stopColor={isOn ? "#fffbeb" : "#22252e"} stopOpacity={isOn ? 0.96 : 0.2} />
              <stop offset="52%" stopColor={isOn ? mood.accent : "#181a20"} stopOpacity={isOn ? 0.68 : 0.1} />
              <stop offset="100%" stopColor="#090a0e" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="lampBulbCore" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0%" stopColor="#ffffff" stopOpacity={isOn ? 0.98 : 0} />
              <stop offset="55%" stopColor={mood.shadeTop} stopOpacity={isOn ? 0.9 : 0} />
              <stop offset="100%" stopColor={mood.accent} stopOpacity="0" />
            </radialGradient>
            <linearGradient id="lampPoleGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#35312c" />
              <stop offset="50%" stopColor={isOn ? "#927c5c" : "#4a4b52"} />
              <stop offset="100%" stopColor="#211f1c" />
            </linearGradient>
          </defs>

          {/* Soft ambient halo behind and above shade when lit */}
          <ellipse
            cx="118"
            cy="112"
            rx="98"
            ry="82"
            fill="url(#lampInnerGlow)"
            style={{
              opacity: isOn ? 0.42 + powerFactor * 0.58 : 0,
              transition: "opacity 0.45s ease",
            }}
          />

          {/* Top brass finial */}
          <circle cx="118" cy="31" r="4" fill={isOn ? "#d6b376" : "#484a54"} />
          <rect x="116" y="34" width="4" height="6" rx="1.5" fill={isOn ? "#b58d52" : "#3a3c44"} />

          {/* Lampshade body (clickable to toggle/cycle) */}
          <g
            onClick={onPullCord}
            style={{ cursor: "pointer" }}
            role="button"
            tabIndex={0}
            aria-label={L("ল্যাম্পের আলো পরিবর্তন করুন", "Toggle or change lamp light")}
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
              stroke={isOn ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.08)"}
              strokeWidth="1.2"
            />
            {/* Pleat ribs */}
            <g stroke={isOn ? "rgba(92,50,12,0.22)" : "rgba(255,255,255,0.06)"} strokeWidth="1.1">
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
              fill={isOn ? "#fffbeb" : "#14161c"}
              fillOpacity={isOn ? 0.36 + powerFactor * 0.46 : 0.78}
            />
            <circle
              cx="118"
              cy="142"
              r="14"
              fill="url(#lampBulbCore)"
              style={{
                opacity: isOn ? 0.55 + powerFactor * 0.45 : 0,
                transition: "opacity 0.35s ease",
              }}
            />
          </g>

          {/* Center neck & tripod legs */}
          <rect x="114.5" y="146" width="7" height="22" rx="3" fill="url(#lampPoleGrad)" />
          <ellipse cx="118" cy="171" rx="11" ry="4.5" fill={isOn ? "#b5915b" : "#3b3e47"} />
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
            <rect x="150" y="138" width="48" height={125 + effectiveCordOffset} fill="transparent" />
            <line
              x1="172"
              y1="142"
              x2="172"
              y2={206 + effectiveCordOffset}
              stroke={isOn ? "#e7d8be" : "#6c7280"}
              strokeWidth="1.6"
              strokeDasharray="2.5 2"
              style={{
                transition: dragPull > 0 ? "none" : "all 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)",
              }}
            />
            <g
              style={{
                transform: `translateY(${effectiveCordOffset}px)`,
                transition: dragPull > 0 ? "none" : "transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)",
              }}
            >
              <circle cx="172" cy="208" r="3" fill={isOn ? mood.accent : "#5b6170"} />
              <rect
                x="167.5"
                y="211"
                width="9"
                height="16"
                rx="4.5"
                fill={isOn ? "#f5d796" : "#4b505d"}
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="0.9"
              />
            </g>
          </g>
        </svg>

        <button
          type="button"
          className="lamp-cord-hint"
          onClick={onPullCord}
        >
          {isOn
            ? L("দড়িতে টান দিন / ক্লিক করুন", "Pull cord or click lamp")
            : L("বাতি জ্বালাতে ক্লিক করুন", "Pull cord to turn on")}
        </button>
      </div>

      {/* Clean Lamp Mood & Dimmer Strip */}
      <div className="lamp-controls-bar">
        <button
          type="button"
          className={`lamp-power-btn ${isOn ? "is-on" : ""}`}
          onClick={onTogglePower}
          title={isOn ? L("বাতি বন্ধ করুন", "Turn off lamp") : L("বাতি জ্বালান", "Turn on lamp")}
        >
          {isOn ? L("💡 চালু", "💡 On") : L("⏻ বন্ধ", "⏻ Off")}
        </button>

        <div className="lamp-mood-dots" role="group" aria-label={L("আলোর রঙ", "Light color")}>
          {LAMP_MOODS.map((m, idx) => (
            <button
              key={m.id}
              type="button"
              className={`lamp-mood-swatch ${isOn && moodIndex === idx ? "on" : ""}`}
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
            value={isOn ? brightness : 35}
            onChange={e => onChangeBrightness(Number(e.target.value))}
            aria-label={L("আলোর উজ্জ্বলতা", "Lamp brightness")}
          />
        </label>
      </div>
    </div>
  );
}

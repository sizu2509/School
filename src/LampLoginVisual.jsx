import React from "react";
import { useLang } from "./i18n.js";

export const LAMP_MOODS = [
  {
    id: "holo-cyan",
    bn: "সাইবার নীল",
    en: "Holo Cyan",
    accent: "#22d3ee",
    accentSoft: "rgba(34, 211, 238, 0.24)",
    glow: "rgba(56, 189, 248, 0.55)",
    beam: "rgba(56, 189, 248, 0.42)",
    btnGrad: "linear-gradient(135deg, #4f46e5 0%, #3b82f6 52%, #06b6d4 100%)",
  },
];

const BUBBLE_SPECS = [
  { cls: "b1", size: 68, left: "11%", top: "24%", delay: "0s" },
  { cls: "b2", size: 42, left: "21%", top: "14%", delay: "0.4s" },
  { cls: "b3", size: 30, left: "7%", top: "54%", delay: "0.8s" },
  { cls: "b4", size: 54, left: "18%", top: "68%", delay: "0.2s" },
  { cls: "b5", size: 36, right: "14%", top: "16%", delay: "0.5s" },
  { cls: "b6", size: 26, right: "22%", top: "28%", delay: "1.0s" },
  { cls: "b7", size: 60, right: "11%", top: "64%", delay: "0.3s" },
  { cls: "b8", size: 24, right: "26%", bottom: "18%", delay: "0.7s" },
  { cls: "b9", size: 18, left: "31%", bottom: "15%", delay: "0.9s" },
];

export function HolographicAtmosphere({ isOpen, burstActive }) {
  return (
    <div
      className={`holo-atmosphere ${isOpen ? "is-open" : "is-dormant"} ${burstActive ? "is-burst" : ""}`}
      aria-hidden="true"
    >
      {/* Ambient magenta & violet cosmic halos */}
      <div className="holo-halo holo-halo-pink" />
      <div className="holo-halo holo-halo-violet" />
      <div className="holo-halo holo-halo-cyan" />

      {/* Organic translucent pink-cyan liquid glass blob on the right (video signature shape) */}
      <div className="holo-liquid-blob holo-blob-right" />
      <div className="holo-liquid-blob holo-blob-left" />

      {/* Subtle twinkling cosmic dust motes */}
      <div className="holo-motes">
        <span className="m1" />
        <span className="m2" />
        <span className="m3" />
        <span className="m4" />
        <span className="m5" />
        <span className="m6" />
        <span className="m7" />
        <span className="m8" />
      </div>

      {/* Floating iridescent liquid-glass bubbles */}
      <div className="holo-bubbles">
        {BUBBLE_SPECS.map((b) => (
          <span
            key={b.cls}
            className={`holo-bubble ${b.cls}`}
            style={{
              width: b.size,
              height: b.size,
              left: b.left,
              right: b.right,
              top: b.top,
              bottom: b.bottom,
              animationDelay: b.delay,
            }}
          />
        ))}
      </div>
    </div>
  );
}

export default function LampLoginVisual({
  isOn,
  burstActive = false,
  onPullCord,
}) {
  const { L } = useLang();

  return (
    <div className={`holo-emitter-zone ${isOn ? "is-open" : "is-dormant"} ${burstActive ? "is-burst" : ""}`}>
      {/* Volumetric upward cyan projection cone + sharp light rays */}
      <div className="holo-beam-cone" aria-hidden="true" />
      <div className="holo-beam-core" aria-hidden="true" />
      <div className="holo-beam-rays" aria-hidden="true">
        <span className="ray r1" />
        <span className="ray r2" />
        <span className="ray r3" />
        <span className="ray r4" />
        <span className="ray r5" />
      </div>

      {/* Burst shockwave ring when unlocking */}
      {burstActive && <div className="holo-burst-ring" aria-hidden="true" />}

      {/* Interactive Holographic Emitter Sphere */}
      <button
        type="button"
        className={`holo-orb-btn ${isOn ? "is-open" : "is-dormant"} ${burstActive ? "is-burst" : ""}`}
        onClick={onPullCord}
        aria-label={
          isOn
            ? L("হলোগ্রাম রশ্মি পালস / লুকান", "Toggle hologram beam")
            : L("অরব-এ ক্লিক করে লগইন প্যানেল খুলুন", "Tap orb to unlock login panel")
        }
      >
        {/* Crackling electric cyan plasma arcs around the orb */}
        <svg className="holo-arcs-svg" viewBox="0 0 180 120" fill="none" aria-hidden="true">
          <path
            className="holo-arc arc-1"
            d="M42 78 C32 62, 48 48, 60 54 C54 40, 72 30, 82 40"
          />
          <path
            className="holo-arc arc-2"
            d="M138 78 C148 60, 134 44, 120 52 C126 36, 108 28, 98 40"
          />
          <path
            className="holo-arc arc-3"
            d="M36 88 C52 104, 128 104, 144 88"
          />
          <path
            className="holo-arc arc-4"
            d="M52 72 L40 62 L49 56 L36 44"
          />
          <path
            className="holo-arc arc-5"
            d="M128 72 L140 60 L131 54 L144 42"
          />
        </svg>

        <span className="holo-orb-floor-glow" aria-hidden="true" />
        <span className="holo-orb-ring" aria-hidden="true" />

        {/* Metallic holographic sphere body */}
        <svg className="holo-orb-svg" viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="holoShellGrad" cx="38%" cy="32%" r="68%">
              <stop offset="0%" stopColor={isOn ? "#e0f2fe" : "#64748b"} />
              <stop offset="32%" stopColor={isOn ? "#38bdf8" : "#334155"} />
              <stop offset="68%" stopColor={isOn ? "#1d4ed8" : "#1e1b4b"} />
              <stop offset="100%" stopColor="#090d24" />
            </radialGradient>
            <radialGradient id="holoApertureGrad" cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor={isOn ? "#ffffff" : "#38bdf8"} stopOpacity={isOn ? "1" : "0.45"} />
              <stop offset="48%" stopColor={isOn ? "#38bdf8" : "#1e3a8a"} stopOpacity={isOn ? "0.92" : "0.55"} />
              <stop offset="100%" stopColor="#050816" stopOpacity="1" />
            </radialGradient>
            <radialGradient id="holoRimLight" cx="50%" cy="84%" r="50%">
              <stop offset="0%" stopColor="#e879f9" stopOpacity={isOn ? "0.65" : "0.35"} />
              <stop offset="65%" stopColor="#22d3ee" stopOpacity={isOn ? "0.45" : "0.2"} />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Outer shell */}
          <circle cx="50" cy="54" r="34" fill="url(#holoShellGrad)" />
          <circle cx="50" cy="54" r="34" fill="url(#holoRimLight)" />
          <circle
            cx="50"
            cy="54"
            r="33.5"
            stroke={isOn ? "rgba(186,230,253,0.9)" : "rgba(148,163,184,0.45)"}
            strokeWidth="1.5"
          />

          {/* Metallic equator seam */}
          <path
            d="M21 63 Q50 74 79 63"
            stroke={isOn ? "rgba(224,242,254,0.55)" : "rgba(148,163,184,0.28)"}
            strokeWidth="1.4"
          />

          {/* Top emitter aperture facing up */}
          <ellipse cx="50" cy="34" rx="18" ry="8.5" fill="#071024" stroke={isOn ? "#7dd3fc" : "rgba(148,163,184,0.55)"} strokeWidth="1.6" />
          <ellipse cx="50" cy="34" rx="13.5" ry="6" fill="url(#holoApertureGrad)" />

          {/* Crisp glass specular highlights */}
          <path d="M27 49 C28 38, 36 30, 44 27" stroke="rgba(255,255,255,0.45)" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="33" cy="61" r="2.2" fill="rgba(255,255,255,0.5)" />
        </svg>
      </button>

      {!isOn && (
        <button type="button" className="holo-tap-hint" onClick={onPullCord}>
          {L("✦ ক্লিক করুন — লগইন প্যানেল খুলুন", "✦ Tap to unlock login panel")}
        </button>
      )}
    </div>
  );
}

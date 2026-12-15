export const THEME_SETTING_KEYS = [
  "themeHeaderColor1",
  "themeHeaderColor2",
  "themeBodyColor1",
  "themeBodyColor2",
  "themeFooterColor1",
  "themeFooterColor2",
  "themeGlassAnimSpeed",
];

export const DEFAULT_THEME_SETTINGS = {
  themeHeaderColor1: "",
  themeHeaderColor2: "",
  themeBodyColor1: "",
  themeBodyColor2: "",
  themeFooterColor1: "",
  themeFooterColor2: "",
  themeGlassAnimSpeed: "normal",
};

export const HEADER_GLASS_PRESETS = [
  { id: "default", bn: "ডিফল্ট সাদা গ্লাস", en: "Default White Glass", c1: "", c2: "" },
  { id: "ice-blue", bn: "আইস ব্লু গ্লাস", en: "Ice Blue Glass", c1: "#eef6ff", c2: "#dbeafe" },
  { id: "sapphire", bn: "নীলকান্ত গ্লাস", en: "Sapphire Glass", c1: "#0f2d6b", c2: "#1d4ed8" },
  { id: "emerald", bn: "সবুজ পান্না গ্লাস", en: "Emerald Glass", c1: "#064e3b", c2: "#0d9488" },
  { id: "mint-light", bn: "মিন্ট হোয়াইট গ্লাস", en: "Mint Light Glass", c1: "#ecfdf5", c2: "#cffafe" },
  { id: "royal-violet", bn: "রয়্যাল ভায়োলেট", en: "Royal Violet", c1: "#312e81", c2: "#6d28d9" },
  { id: "rose-frost", bn: "রোজ ফ্রস্ট গ্লাস", en: "Rose Frost", c1: "#fff1f2", c2: "#fce7f3" },
  { id: "crimson-gold", bn: "মেরুন গ্লাস", en: "Crimson Glass", c1: "#7f1d1d", c2: "#be123c" },
];

export const BODY_GLASS_PRESETS = [
  { id: "default", bn: "ডিফল্ট সাদা গ্লাস", en: "Default White Glass", c1: "", c2: "" },
  { id: "sky-frost", bn: "আকাশী গ্লাস", en: "Sky Frost Glass", c1: "#f0f9ff", c2: "#bae6fd" },
  { id: "pearl-mint", bn: "মুক্তা ও মিন্ট", en: "Pearl Mint Glass", c1: "#f0fdf4", c2: "#a7f3d0" },
  { id: "lavender", bn: "ল্যাভেন্ডার গ্লাস", en: "Lavender Glass", c1: "#f5f3ff", c2: "#ddd6fe" },
  { id: "peach-glow", bn: "পিচ সিল্ক গ্লাস", en: "Peach Silk", c1: "#fff7ed", c2: "#fed7aa" },
  { id: "blush-rose", bn: "গোলাপী গ্লাস", en: "Blush Rose", c1: "#fff1f2", c2: "#fecdd3" },
  { id: "midnight-blue", bn: "মিডনাইট ব্লু গ্লাস", en: "Midnight Blue", c1: "#0b1e3f", c2: "#1d4ed8" },
  { id: "deep-teal", bn: "ডিপ টিল গ্লাস", en: "Deep Teal Glass", c1: "#042f2e", c2: "#0f766e" },
];

export const FOOTER_GLASS_PRESETS = [
  { id: "default", bn: "ডিফল্ট নেভি গ্লাস", en: "Default Navy Glass", c1: "", c2: "" },
  { id: "royal-ocean", bn: "রয়্যাল ওশান", en: "Royal Ocean", c1: "#0c4a6e", c2: "#0284c7" },
  { id: "emerald-night", bn: "এমেরাল্ড নাইট", en: "Emerald Night", c1: "#064e3b", c2: "#059669" },
  { id: "indigo-aura", bn: "ইন্ডিগো অরা", en: "Indigo Aura", c1: "#1e1b4b", c2: "#4f46e5" },
  { id: "crimson-velvet", bn: "ক্রিমসন ভেলভেট", en: "Crimson Velvet", c1: "#4c0519", c2: "#be123c" },
  { id: "slate-dark", bn: "চারকোল গ্লাস", en: "Charcoal Glass", c1: "#0f172a", c2: "#334155" },
  { id: "white-ice", bn: "সাদা বরফ গ্লাস", en: "White Ice Glass", c1: "#f8fafc", c2: "#dbeafe" },
  { id: "soft-cream", bn: "ক্রিম সিল্ক গ্লাস", en: "Cream Silk", c1: "#fffbeb", c2: "#fde68a" },
];

export function normalizeThemeHex(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  const short = s.match(/^#([0-9a-fA-F]{3})$/);
  if (short) {
    const h = short[1];
    return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`.toLowerCase();
  }
  return "";
}

export function normalizeThemeSpeed(raw) {
  const v = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return v === "calm" || v === "vivid" ? v : "normal";
}

export function hexToRgb(hex) {
  const clean = normalizeThemeHex(hex);
  if (!clean) return { r: 255, g: 255, b: 255 };
  const n = parseInt(clean.slice(1), 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

export function rgbaHex(hex, alpha = 1) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function mixHex(hex1, hex2, weight = 0.5) {
  const a = hexToRgb(hex1);
  const b = hexToRgb(hex2);
  const w = Math.max(0, Math.min(1, weight));
  const r = Math.round(a.r * (1 - w) + b.r * w);
  const g = Math.round(a.g * (1 - w) + b.g * w);
  const bl = Math.round(a.b * (1 - w) + b.b * w);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

export function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const chan = v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
}

export function isLightThemeColor(hex) {
  const c = normalizeThemeHex(hex);
  if (!c) return true;
  return relativeLuminance(c) >= 0.36;
}

export function pickThemeSettings(src) {
  const s = src && typeof src === "object" ? src : {};
  return {
    themeHeaderColor1: normalizeThemeHex(s.themeHeaderColor1),
    themeHeaderColor2: normalizeThemeHex(s.themeHeaderColor2),
    themeBodyColor1: normalizeThemeHex(s.themeBodyColor1),
    themeBodyColor2: normalizeThemeHex(s.themeBodyColor2),
    themeFooterColor1: normalizeThemeHex(s.themeFooterColor1),
    themeFooterColor2: normalizeThemeHex(s.themeFooterColor2),
    themeGlassAnimSpeed: normalizeThemeSpeed(s.themeGlassAnimSpeed),
  };
}

export function buildThemeCssVars(settings) {
  const t = pickThemeSettings(settings);
  const vars = {};

  // Animation speed vars
  if (t.themeGlassAnimSpeed === "calm") {
    vars["--glass-orb-dur"] = "24s";
    vars["--glass-prism-dur"] = "15s";
    vars["--glass-sheen-dur"] = "19s";
    vars["--glass-sheen-opacity"] = "0.58";
  } else if (t.themeGlassAnimSpeed === "vivid") {
    vars["--glass-orb-dur"] = "9s";
    vars["--glass-prism-dur"] = "4.8s";
    vars["--glass-sheen-dur"] = "7s";
    vars["--glass-sheen-opacity"] = "1";
  } else {
    vars["--glass-orb-dur"] = "15s";
    vars["--glass-prism-dur"] = "9s";
    vars["--glass-sheen-dur"] = "12s";
    vars["--glass-sheen-opacity"] = "0.85";
  }

  // 1. Header Glass Animated Colors
  if (t.themeHeaderColor1 || t.themeHeaderColor2) {
    const c1 = t.themeHeaderColor1 || t.themeHeaderColor2 || "#ffffff";
    const c2 = t.themeHeaderColor2 || mixHex(c1, isLightThemeColor(c1) ? "#dbeafe" : "#0ea5e9", 0.45);
    const mid = mixHex(c1, c2, 0.5);
    const light = isLightThemeColor(mid);
    const topDark = light ? mixHex(c1, "#0f254f", 0.72) : mixHex(c1, "#020617", 0.35);
    const topDark2 = light ? mixHex(c2, "#153e82", 0.72) : mixHex(c2, "#0f172a", 0.35);

    vars["--hdr-topbar-bg"] = `linear-gradient(115deg, ${rgbaHex(topDark, 0.88)} 0%, ${rgbaHex(topDark2, 0.86)} 52%, ${rgbaHex(topDark, 0.90)} 100%)`;
    vars["--hdr-topbar-ink"] = "#eef6ff";
    vars["--hdr-head-bg"] = `linear-gradient(130deg, ${rgbaHex(c1, 0.86)} 0%, ${rgbaHex(mid, 0.80)} 50%, ${rgbaHex(c2, 0.86)} 100%)`;
    vars["--hdr-head-border"] = light ? rgbaHex(mixHex(c2, "#94a3b8", 0.4), 0.55) : "rgba(255,255,255,0.28)";
    vars["--hdr-head-ink"] = light ? "#0f172a" : "#ffffff";
    vars["--hdr-head-sub"] = light ? mixHex(c2, "#1d4ed8", 0.65) : "#dbeafe";
    vars["--hdr-nav-bg"] = `linear-gradient(135deg, ${rgbaHex(c1, 0.82)} 0%, ${rgbaHex(c2, 0.78)} 100%)`;
    vars["--hdr-nav-ink"] = light ? "#1e293b" : "#f1f5f9";
    vars["--hdr-nav-hover"] = light ? rgbaHex(c2, 0.28) : "rgba(255,255,255,0.18)";
    vars["--hdr-prism-bg"] = `linear-gradient(90deg, ${c1}, ${c2}, ${mixHex(c2, "#ffffff", 0.45)}, ${c1}, ${c2})`;
    vars["--hdr-pill-bg"] = light
      ? `linear-gradient(135deg, ${mixHex(c2, "#2563eb", 0.65)} 0%, ${mixHex(c1, "#0ea5e9", 0.72)} 100%)`
      : `linear-gradient(135deg, ${mixHex(c2, "#ffffff", 0.2)} 0%, ${c1} 100%)`;
    vars["--hdr-sheen-color"] = light ? "rgba(255,255,255,0.58)" : "rgba(255,255,255,0.22)";
  }

  // 2. Body Glass Animated Colors
  if (t.themeBodyColor1 || t.themeBodyColor2) {
    const b1 = t.themeBodyColor1 || t.themeBodyColor2 || "#ffffff";
    const b2 = t.themeBodyColor2 || mixHex(b1, isLightThemeColor(b1) ? "#dbeafe" : "#38bdf8", 0.48);
    const bMid = mixHex(b1, b2, 0.5);
    const bodyLight = isLightThemeColor(bMid);

    vars["--body-backdrop-bg"] = `linear-gradient(155deg, ${rgbaHex(b1, 0.94)} 0%, ${rgbaHex(bMid, 0.88)} 52%, ${rgbaHex(b2, 0.92)} 100%)`;
    vars["--body-orb1-bg"] = `radial-gradient(circle at 35% 35%, ${rgbaHex(b1, 0.98)}, ${rgbaHex(b2, 0.62)} 58%, transparent 76%)`;
    vars["--body-orb2-bg"] = `radial-gradient(circle at 45% 40%, ${rgbaHex(b2, 0.94)}, ${rgbaHex(b1, 0.52)} 56%, transparent 76%)`;
    vars["--body-orb3-bg"] = `radial-gradient(circle at 50% 50%, ${rgbaHex(bMid, 0.96)}, ${rgbaHex(b2, 0.56)} 58%, transparent 78%)`;
    vars["--body-sheen-bg"] = bodyLight
      ? `linear-gradient(112deg, transparent 26%, rgba(255,255,255,.92) 47%, ${rgbaHex(b2, 0.45)} 53%, transparent 74%)`
      : `linear-gradient(112deg, transparent 26%, rgba(255,255,255,.26) 47%, ${rgbaHex(b2, 0.35)} 53%, transparent 74%)`;
    vars["--body-droplet-bg"] = bodyLight
      ? `radial-gradient(circle at 30% 28%, rgba(255,255,255,.98) 0%, ${rgbaHex(b2, 0.68)} 54%, ${rgbaHex(b1, 0.44)} 100%)`
      : `radial-gradient(circle at 30% 28%, rgba(255,255,255,.46) 0%, ${rgbaHex(b2, 0.48)} 54%, ${rgbaHex(b1, 0.36)} 100%)`;
    vars["--body-droplet-border"] = bodyLight ? "rgba(255,255,255,.98)" : "rgba(255,255,255,.42)";
    vars["--body-heading-ink"] = bodyLight ? "#0f172a" : "#ffffff";
    vars["--body-sub-ink"] = bodyLight ? "#475569" : "#dbeafe";
    vars["--body-bar-bg"] = bodyLight
      ? `linear-gradient(90deg, ${mixHex(b2, "#2563eb", 0.58)}, #38bdf8, ${mixHex(b1, "#60a5fa", 0.65)})`
      : `linear-gradient(90deg, #38bdf8, ${mixHex(b2, "#ffffff", 0.35)}, #60a5fa)`;
  }

  // 3. Footer Glass Animated Colors
  if (t.themeFooterColor1 || t.themeFooterColor2) {
    const f1 = t.themeFooterColor1 || t.themeFooterColor2 || "#0a1b3e";
    const f2 = t.themeFooterColor2 || mixHex(f1, isLightThemeColor(f1) ? "#dbeafe" : "#0ea5e9", 0.45);
    const fMid = mixHex(f1, f2, 0.5);
    const footLight = isLightThemeColor(fMid);

    vars["--foot-bg"] = `linear-gradient(145deg, ${rgbaHex(f1, 0.90)} 0%, ${rgbaHex(fMid, 0.86)} 50%, ${rgbaHex(f2, 0.92)} 100%)`;
    vars["--foot-prism-bg"] = `linear-gradient(90deg, ${f2}, ${mixHex(f2, "#ffffff", 0.45)}, ${f1}, ${f2})`;
    vars["--foot-border"] = footLight ? rgbaHex(mixHex(f2, "#64748b", 0.4), 0.48) : "rgba(191,219,254,.28)";
    vars["--foot-ink"] = footLight ? "#0f172a" : "#ffffff";
    vars["--foot-text"] = footLight ? "#1e293b" : "#dbeafe";
    vars["--foot-link"] = footLight ? "#1d4ed8" : "#e0edff";
    vars["--foot-muted"] = footLight ? "#334155" : "#93c5fd";
    vars["--foot-card-bg"] = footLight
      ? `linear-gradient(145deg, rgba(255,255,255,.78) 0%, ${rgbaHex(f2, 0.38)} 100%)`
      : `linear-gradient(145deg, rgba(255,255,255,.13) 0%, ${rgbaHex(f2, 0.18)} 60%, rgba(14,165,233,.12) 100%)`;
    vars["--foot-card-border"] = footLight ? rgbaHex(mixHex(f2, "#3b82f6", 0.45), 0.42) : "rgba(191,219,254,.30)";
    vars["--foot-sheen-color"] = footLight ? "rgba(255,255,255,0.62)" : "rgba(255,255,255,0.16)";
    vars["--foot-link-btn-bg"] = footLight ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.12)";
    vars["--foot-link-btn-hover"] = footLight ? "#1d4ed8" : "#7dd3fc";
  }

  return vars;
}

function rgbToHsl({ r, g, b }) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { h, s, l };
}

function hslToHex(h, s, l) {
  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  let r;
  let g;
  let b;
  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  const toByte = v => Math.max(0, Math.min(255, Math.round(v * 255)));
  return `#${((1 << 24) + (toByte(r) << 16) + (toByte(g) << 8) + toByte(b)).toString(16).slice(1)}`;
}

/**
 * Produces a rich, contrast-safe ink/border hex preserving the exact hue of a light or dark color.
 */
export function deriveDocumentAccentHex(hex) {
  const clean = normalizeThemeHex(hex);
  if (!clean) return "#153e82";
  const { h, s, l } = rgbToHsl(hexToRgb(clean));
  if (l <= 0.42) return clean;
  // Neutral / grayscale light color (no hue saturation) -> deep slate-navy
  if (s < 0.08) return "#1e3a5f";
  const richSat = Math.min(0.86, Math.max(0.58, s));
  const richLight = 0.31;
  return hslToHex(h, richSat, richLight);
}

/**
 * Builds CSS variables (--doc-*) for Printable/PDF Admission Forms & Blank Vouchers
 * matching whatever color is currently selected for the Website Homepage Header.
 */
export function buildDocumentHeaderThemeVars(settings) {
  const t = pickThemeSettings(settings);
  const hasCustomHeader = Boolean(t.themeHeaderColor1 || t.themeHeaderColor2);

  // Default homepage header palette: Royal Ice-Blue glass matching .topbar & .head-prism-line
  const c1 = hasCustomHeader ? (t.themeHeaderColor1 || t.themeHeaderColor2) : "#0f2d6b";
  const c2 = hasCustomHeader
    ? (t.themeHeaderColor2 || mixHex(c1, isLightThemeColor(c1) ? "#dbeafe" : "#0ea5e9", 0.45))
    : "#1d4ed8";

  const mid = mixHex(c1, c2, 0.5);
  const isLightHeader = isLightThemeColor(mid);
  const accent = isLightHeader ? deriveDocumentAccentHex(c2 || c1) : c1;
  const accent2 = isLightHeader ? deriveDocumentAccentHex(c1 || c2) : c2;
  const deepAccent = isLightHeader ? mixHex(accent, "#0f172a", 0.18) : mixHex(accent, "#020617", 0.22);

  return {
    "--doc-border": accent,
    "--doc-accent": deepAccent,
    "--doc-accent-2": accent2,
    "--doc-accent-soft": isLightHeader ? rgbaHex(c2, 0.42) : rgbaHex(c2, 0.10),
    "--doc-cell-border": rgbaHex(accent, 0.34),
    "--doc-header-bg": `linear-gradient(130deg, ${c1} 0%, ${mid} 52%, ${c2} 100%)`,
    "--doc-header-ink": isLightHeader ? deepAccent : "#ffffff",
    "--doc-header-sub": isLightHeader ? mixHex(deepAccent, "#334155", 0.35) : "rgba(255,255,255,0.90)",
    "--doc-header-inner-border": isLightHeader ? rgbaHex(accent, 0.45) : "rgba(255,255,255,0.42)",
    "--doc-prism-bg": isLightHeader
      ? `linear-gradient(90deg, ${accent}, ${accent2}, ${c2}, ${accent})`
      : `linear-gradient(90deg, ${c1}, ${c2}, ${mixHex(c2, "#ffffff", 0.48)}, ${c1}, ${c2})`,
    "--doc-badge-bg": isLightHeader ? deepAccent : "rgba(255,255,255,0.18)",
    "--doc-badge-border": isLightHeader ? deepAccent : "rgba(255,255,255,0.58)",
    "--doc-badge-ink": "#ffffff",
    "--doc-sec-bg": isLightHeader ? rgbaHex(c2, 0.46) : rgbaHex(c2, 0.11),
    "--doc-sec-border": accent,
    "--doc-sec-ink": deepAccent,
    "--doc-th-bg": isLightHeader ? rgbaHex(c2, 0.45) : rgbaHex(c2, 0.12),
    "--doc-th-ink": deepAccent,
    "--doc-footer-bg": `linear-gradient(130deg, ${c1} 0%, ${mid} 52%, ${c2} 100%)`,
    "--doc-footer-ink": isLightHeader ? deepAccent : "#ffffff",
    "--doc-footer-sub": isLightHeader ? mixHex(deepAccent, "#334155", 0.35) : "rgba(255,255,255,0.88)",
    "--doc-watermark-ink": accent,
  };
}

export function isTransportPaymentRow(p) {
  if (!p) return false;
  const ct = String(p.costTypeId || "").trim().toLowerCase();
  const head = String(p.head || "").trim();
  if (ct === "ct-transport") return true;
  return /পরিবহ[নণ]|বাস\s*ভা[ড়ড]া|transport|bus\s*(fee|fare)/i.test(head);
}

export function isTransportExpenseRow(x) {
  if (!x) return false;
  const cat = String(x.category || "").trim();
  const title = String(x.title || "").trim();
  if (/^(পরিবহ[নণ]|transport)$/i.test(cat)) return true;
  return /পরিবহ[নণ]|জ্বালানি|ডিজেল|পেট্রোল|সিএনজি|গ্যারেজ|টোল|রুট\s*পারমিট|বাস\s*(মেরামত|ভা[ড়ড]া)|transport|fuel|diesel/i.test(
    `${cat} ${title}`
  );
}


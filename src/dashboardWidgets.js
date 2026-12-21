export const DASHBOARD_WIDGET_OPTIONS = [
  // Primary stat cards
  { id: "stu", group: "primary", icon: "🎓", bn: "মোট শিক্ষার্থী", en: "Total Students", fallbackMod: "students" },
  { id: "tch", group: "primary", icon: "👩‍🏫", bn: "শিক্ষক", en: "Teachers", fallbackMod: "teachers" },
  { id: "col", group: "primary", icon: "💰", bn: "ফি আদায়", en: "Fee Collected", fallbackMod: "fees" },
  { id: "due", group: "primary", icon: "🧾", bn: "মোট বকেয়া", en: "Total Dues", fallbackMod: "fees" },
  // Secondary stat cards
  { id: "cls", group: "secondary", icon: "🏫", bn: "শ্রেণি", en: "Classes", fallbackMod: "classes" },
  { id: "emp", group: "secondary", icon: "🧑‍💼", bn: "অফিস কর্মী", en: "Office Staff", fallbackMod: "employees" },
  { id: "sub", group: "secondary", icon: "📚", bn: "বিষয়", en: "Subjects", fallbackMod: "classes" },
  { id: "adm", group: "secondary", icon: "📝", bn: "ভর্তি আবেদন", en: "Admissions", fallbackMod: "admissions" },
  { id: "lib", group: "secondary", icon: "📖", bn: "লাইব্রেরি বই", en: "Library Books", fallbackMod: "library" },
  { id: "exp", group: "secondary", icon: "💸", bn: "অফিস খরচ", en: "Office Expenses", fallbackMod: "expenses" },
  { id: "trn", group: "secondary", icon: "🚌", bn: "পরিবহন রুট", en: "Transport Routes", fallbackMod: "transport" },
  // Charts & shortcuts
  { id: "chart_class", group: "charts", icon: "📊", bn: "শ্রেণিভিত্তিক শিক্ষার্থী চার্ট", en: "Students by Class Chart", fallbackMod: "students" },
  { id: "gauge_fee", group: "charts", icon: "🎯", bn: "ফি আদায় গজ (%)", en: "Fee Collection Gauge (%)", fallbackMod: "fees" },
  { id: "gauge_att", group: "charts", icon: "✓", bn: "হাজিরা গজ (%)", en: "Attendance Gauge (%)", fallbackMod: "attendance" },
  { id: "shortcuts", group: "charts", icon: "⚡", bn: "দ্রুত শর্টকাট বাটন", en: "Quick Shortcuts", fallbackMod: null },
];

export const ALL_DASHBOARD_WIDGET_IDS = DASHBOARD_WIDGET_OPTIONS.map((w) => w.id);

export const PRIMARY_DASHBOARD_WIDGET_IDS = DASHBOARD_WIDGET_OPTIONS
  .filter((w) => w.group === "primary")
  .map((w) => w.id);

export const DASHBOARD_WIDGET_GROUPS = [
  { key: "primary", bn: "মূল পরিসংখ্যান কার্ড", en: "Primary Stat Cards" },
  { key: "secondary", bn: "অতিরিক্ত কার্ড", en: "Secondary Cards" },
  { key: "charts", bn: "চার্ট, গজ ও শর্টকাট", en: "Charts, Gauges & Shortcuts" },
];

export function normalizeDashboardWidgetsList(raw) {
  if (!Array.isArray(raw)) return undefined;
  const valid = new Set(ALL_DASHBOARD_WIDGET_IDS);
  const out = [];
  const seen = new Set();
  for (const item of raw) {
    const id = String(item || "").trim();
    if (valid.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

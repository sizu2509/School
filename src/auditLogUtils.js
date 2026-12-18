// Pure audit diffing, edit history indexing, and disapprove/restore state helpers

export const AUDIT_COLLECTION_META = {
  students: { moduleId: "students", bn: "শিক্ষার্থী", en: "Students" },
  teachers: { moduleId: "teachers", bn: "শিক্ষক", en: "Teachers" },
  classes: { moduleId: "classes", bn: "শ্রেণি ও শাখা", en: "Classes & Sections" },
  subjects: { moduleId: "classes", bn: "বিষয়সমূহ", en: "Subjects" },
  notices: { moduleId: "notices", bn: "নোটিশ", en: "Notices" },
  circulars: { moduleId: "circulars", bn: "সার্কুলার", en: "Circulars" },
  homework: { moduleId: "homework", bn: "বাড়ির কাজ", en: "Homework" },
  achievements: { moduleId: "achievements", bn: "আমাদের অর্জনসমূহ", en: "Achievements" },
  questionBank: { moduleId: "question-bank", bn: "প্রশ্ন ব্যাংক", en: "Question Bank" },
  books: { moduleId: "library", bn: "লাইব্রেরি বই", en: "Library Books" },
  loans: { moduleId: "library", bn: "বই ধার/ফেরত", en: "Library Loans" },
  routes: { moduleId: "transport", bn: "পরিবহন রুট", en: "Transport Routes" },
  admissions: { moduleId: "admissions", bn: "ভর্তি আবেদন", en: "Admissions" },
  costTypes: { moduleId: "student-costs", bn: "খরচের খাত", en: "Fee / Cost Heads" },
  studentCosts: { moduleId: "student-costs", bn: "শিক্ষার্থীর বার্ষিক খরচ", en: "Student Annual Costs" },
  paymentHistory: { moduleId: "fees", bn: "ফি পেমেন্ট লেনদেন", en: "Fee Payments" },
  studentFeePayments: { moduleId: "fees", bn: "শিক্ষার্থী ফি রিসিট", en: "Student Fee Receipts" },
  financialAccounts: { moduleId: "financial-accounts", bn: "আর্থিক হিসাব", en: "Financial Accounts" },
  expenses: { moduleId: "expenses", bn: "অফিস খরচ", en: "Office Expenses" },
  payroll: { moduleId: "payroll", bn: "বেতন / পেরোল", en: "Payroll" },
  employees: { moduleId: "employees", bn: "অফিস কর্মী", en: "Employees" },
  departments: { moduleId: "departments", bn: "বিভাগসমূহ", en: "Departments" },
  leaves: { moduleId: "leaves", bn: "ছুটি ব্যবস্থাপনা", en: "Leave Management" },
  tasks: { moduleId: "tasks", bn: "অফিসের কাজ", en: "Office Tasks" },
  officeDocs: { moduleId: "office-docs", bn: "অফিস নথি", en: "Office Documents" },
  media: { moduleId: "media", bn: "ফটো ও ভিডিও", en: "Photos & Videos" },
  recruitmentApplications: { moduleId: "recruitment", bn: "রিকুইটমেন্ট আবেদন", en: "Recruitment" },
  staffAccounts: { moduleId: "staff-ids", bn: "শিক্ষক ও কর্মচারী আইডি", en: "Staff & Admin IDs" },
  settings: { moduleId: "settings", bn: "ওয়েবসাইট ও প্রতিষ্ঠান সেটিংস", en: "Website & Settings" },
  examSeatPlans: { moduleId: "exam-seat-plan", bn: "পরীক্ষার সীট প্লান", en: "Exam Seat Plan" },
  routineConfig: { moduleId: "routine", bn: "রুটিন সময় ও বিরতি সেটিংস", en: "Routine Schedule Config" },
  routineEntries: { moduleId: "routine", bn: "ক্লাস রুটিন পিরিয়ড", en: "Class Routine Period" },
  routinePeriods: { moduleId: "routine", bn: "রুটিন পিরিয়ড", en: "Routine Periods" },
  routineSlots: { moduleId: "routine", bn: "ক্লাস রুটিন স্লট", en: "Class Routine Slots" },
  routineClassTeachers: { moduleId: "routine", bn: "রুটিন শ্রেণি শিক্ষক", en: "Routine Class Teachers" },
  results: { moduleId: "results", bn: "পরীক্ষা ও ফলাফল", en: "Exams & Results" },
  attendance: { moduleId: "attendance", bn: "শিক্ষার্থী হাজিরা", en: "Student Attendance" },
  officeAttendance: { moduleId: "office-attendance", bn: "অফিস হাজিরা", en: "Office Attendance" },
};

export const ARRAY_COLLECTION_KEYS = [
  "students",
  "teachers",
  "classes",
  "subjects",
  "notices",
  "circulars",
  "homework",
  "achievements",
  "questionBank",
  "books",
  "loans",
  "routes",
  "admissions",
  "costTypes",
  "studentCosts",
  "paymentHistory",
  "studentFeePayments",
  "financialAccounts",
  "expenses",
  "payroll",
  "employees",
  "departments",
  "leaves",
  "tasks",
  "officeDocs",
  "media",
  "recruitmentApplications",
];

const IGNORED_DIFF_FIELDS = new Set([
  "updatedAt",
  "lastUpdated",
  "ts",
  "_year",
]);

const IGNORED_SETTINGS_KEYS = new Set([
  "activeYear",
  "availableYears",
  "yearSnapshots",
  "examSeatPlans",
  "updatedAt",
]);

function makeAuditUid() {
  return `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function deepCloneAudit(val) {
  if (val === null || val === undefined) return val;
  try {
    return JSON.parse(JSON.stringify(val));
  } catch {
    return val;
  }
}

export function stableEqual(a, b) {
  if (a === b) return true;
  if (a === null || b === null || a === undefined || b === undefined) return a === b;
  if (typeof a !== typeof b) return false;
  if (typeof a !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!stableEqual(a[i], b[i])) return false;
    }
    return true;
  }
  const keysA = Object.keys(a).filter((k) => a[k] !== undefined);
  const keysB = Object.keys(b).filter((k) => b[k] !== undefined);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
    if (!stableEqual(a[k], b[k])) return false;
  }
  return true;
}

export function formatAuditValue(val) {
  if (val === null || val === undefined || val === "") return "—";
  if (typeof val === "boolean") return val ? "Yes / চালু" : "No / বন্ধ";
  if (typeof val === "number") return String(val);
  if (typeof val === "string") {
    if (val.startsWith("data:image/")) return "[Uploaded Image]";
    if (val.startsWith("data:")) return "[Uploaded File]";
    return val.length > 180 ? `${val.slice(0, 177)}...` : val;
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return "[]";
    if (val.every((x) => typeof x === "string" || typeof x === "number")) {
      const joined = val.join(", ");
      return joined.length > 180 ? `${joined.slice(0, 177)}...` : joined;
    }
    return `[${val.length} items]`;
  }
  if (typeof val === "object") {
    try {
      const json = JSON.stringify(val);
      return json.length > 180 ? `${json.slice(0, 177)}...` : json;
    } catch {
      return "[Object]";
    }
  }
  return String(val);
}

const FIELD_LABEL_MAP = {
  name: "নাম (Name)",
  nameEn: "ইংরেজি নাম (English Name)",
  title: "শিরোনাম (Title)",
  cls: "শ্রেণি (Class)",
  section: "শাখা (Section)",
  sections: "শাখাসমূহ (Sections)",
  roll: "রোল (Roll)",
  phone: "মোবাইল (Phone)",
  email: "ইমেইল / আইডি (Email/ID)",
  designation: "পদবী (Designation)",
  subject: "বিষয় (Subject)",
  guardian: "অভিভাবক (Guardian)",
  address: "ঠিকানা (Address)",
  amount: "টাকার পরিমাণ (Amount)",
  paid: "পরিশোধিত (Paid)",
  head: "ফি / হিসাবের খাত (Head)",
  category: "ক্যাটাগরি (Category)",
  subCategory: "সাব-ক্যাটাগরি (Sub-Category)",
  status: "স্ট্যাটাস (Status)",
  date: "তারিখ (Date)",
  note: "মন্তব্য (Note)",
  month: "মাস (Month)",
  salary: "বেতন (Salary)",
  active: "সক্রিয় (Active)",
  hiddenClasses: "লুকানো শ্রেণি (Hidden Classes)",
  hiddenSections: "লুকানো শাখা (Hidden Sections)",
  teacherId: "শিক্ষক (Teacher)",
  time: "সময় (Time)",
  day: "দিন (Day)",
  feeHead: "ফি খাত (Fee Head)",
  description: "বিবরণ (Description)",
  details: "বিস্তারিত (Details)",
  type: "ধরন (Type)",
  url: "লিংক / URL",
  year: "শিক্ষাবর্ষ (Year)",
};

export function computeFieldDiffs(beforeObj, afterObj, ignoredSet = IGNORED_DIFF_FIELDS) {
  if (!beforeObj || !afterObj || typeof beforeObj !== "object" || typeof afterObj !== "object") {
    return [];
  }
  const keys = new Set([...Object.keys(beforeObj), ...Object.keys(afterObj)]);
  const diffs = [];
  for (const field of keys) {
    if (ignoredSet.has(field)) continue;
    const bVal = beforeObj[field];
    const aVal = afterObj[field];
    if (stableEqual(bVal, aVal)) continue;
    // Normalize empty string vs undefined when neither holds data
    if ((bVal === undefined || bVal === null || bVal === "") && (aVal === undefined || aVal === null || aVal === "")) {
      continue;
    }
    diffs.push({
      field,
      label: FIELD_LABEL_MAP[field] || field,
      before: formatAuditValue(bVal),
      after: formatAuditValue(aVal),
    });
  }
  return diffs;
}

export function getRecordLabel(collectionKey, item, fallbackId = "") {
  if (!item || typeof item !== "object") return String(fallbackId || collectionKey || "Record");
  if (collectionKey === "settings") {
    return "প্রতিষ্ঠান ও ওয়েবসাইট সেটিংস (School Settings)";
  }
  if (item.id === "__fin_option_config_v1__" || item.recordType === "option_config") {
    return "আর্থিক হিসাব সাব-ক্যাটাগরি অপশনসমূহ (Sub-Category Options)";
  }
  const primary =
    item.name ||
    item.title ||
    item.head ||
    item.subCategory ||
    item.studentName ||
    item.empName ||
    item.bookTitle ||
    item.applicantName ||
    item.email ||
    item.cls ||
    item.label ||
    item.feeHead ||
    fallbackId;
  const extraParts = [];
  if (item.cls && item.cls !== primary) extraParts.push(item.cls);
  if (item.section) extraParts.push(item.section);
  if (item.roll) extraParts.push(`Roll ${item.roll}`);
  if (item.month && !String(primary || "").includes(String(item.month))) extraParts.push(item.month);
  if (item.amount !== undefined && item.amount !== null && item.amount !== "" && !extraParts.length) {
    extraParts.push(`৳${item.amount}`);
  }
  const extra = extraParts.length ? ` (${extraParts.join(" · ")})` : "";
  return `${String(primary || fallbackId || collectionKey).trim()}${extra}`.slice(0, 200);
}

function getRecordIdOf(item) {
  if (!item || typeof item !== "object") return "";
  if (item.id !== undefined && item.id !== null && String(item.id).trim()) {
    return String(item.id).trim();
  }
  return "";
}

export function diffDataChange(prevData, nextData, opts = {}) {
  if (!prevData || !nextData || prevData === nextData) return [];
  const curYr = String(opts.year || nextData.activeYear || prevData.activeYear || "").trim();
  const entries = [];
  const nowIso = new Date().toISOString();

  // 1. Array collections (students, teachers, classes, subjects, notices, fees, financialAccounts, etc.)
  for (const colKey of ARRAY_COLLECTION_KEYS) {
    const prevArr = Array.isArray(prevData[colKey]) ? prevData[colKey] : [];
    const nextArr = Array.isArray(nextData[colKey]) ? nextData[colKey] : [];
    if (prevArr === nextArr) continue;

    const meta = AUDIT_COLLECTION_META[colKey] || { moduleId: colKey, bn: colKey, en: colKey };
    const prevMap = new Map();
    const nextMap = new Map();
    for (const item of prevArr) {
      const id = getRecordIdOf(item);
      if (id) prevMap.set(id, item);
    }
    for (const item of nextArr) {
      const id = getRecordIdOf(item);
      if (id) nextMap.set(id, item);
    }

    // Edited records
    for (const [id, nextItem] of nextMap.entries()) {
      const prevItem = prevMap.get(id);
      if (!prevItem) continue; // Newly created records don't go to edit log
      if (prevItem === nextItem || stableEqual(prevItem, nextItem)) continue;
      const changedFields = computeFieldDiffs(prevItem, nextItem);
      if (changedFields.length === 0) continue;
      entries.push({
        id: makeAuditUid(),
        kind: "edit",
        moduleId: meta.moduleId,
        collectionKey: colKey,
        recordId: id,
        recordLabel: getRecordLabel(colKey, nextItem, id),
        summary: `${meta.en} edited: ${changedFields.slice(0, 4).map((c) => c.label).join(", ")}`,
        changedFields,
        beforeData: deepCloneAudit(prevItem),
        afterData: deepCloneAudit(nextItem),
        timestamp: nowIso,
        year: curYr,
      });
    }

    // Deleted records -> Recycle Bin
    for (const [id, prevItem] of prevMap.entries()) {
      if (nextMap.has(id)) continue;
      entries.push({
        id: makeAuditUid(),
        kind: "delete",
        moduleId: meta.moduleId,
        collectionKey: colKey,
        recordId: id,
        recordLabel: getRecordLabel(colKey, prevItem, id),
        summary: `${meta.en} deleted & moved to Recycle Bin`,
        changedFields: [],
        beforeData: deepCloneAudit(prevItem),
        afterData: null,
        timestamp: nowIso,
        year: curYr,
      });
    }
  }

  // 2. Settings (website branding, school info, hiddenClasses, hiddenSections, etc.)
  const prevSet = prevData.settings && typeof prevData.settings === "object" ? prevData.settings : {};
  const nextSet = nextData.settings && typeof nextData.settings === "object" ? nextData.settings : {};
  if (prevSet !== nextSet) {
    const settingDiffs = computeFieldDiffs(prevSet, nextSet, IGNORED_SETTINGS_KEYS);
    if (settingDiffs.length > 0) {
      const beforeSetTrimmed = {};
      const afterSetTrimmed = {};
      for (const d of settingDiffs) {
        beforeSetTrimmed[d.field] = deepCloneAudit(prevSet[d.field]);
        afterSetTrimmed[d.field] = deepCloneAudit(nextSet[d.field]);
      }
      entries.push({
        id: makeAuditUid(),
        kind: "edit",
        moduleId: "settings",
        collectionKey: "settings",
        recordId: "school_settings",
        recordLabel: "প্রতিষ্ঠান ও ওয়েবসাইট সেটিংস (Settings)",
        summary: `Settings edited: ${settingDiffs.slice(0, 4).map((c) => c.label).join(", ")}`,
        changedFields: settingDiffs,
        beforeData: beforeSetTrimmed,
        afterData: afterSetTrimmed,
        timestamp: nowIso,
        year: curYr,
      });
    }

    // 2b. Exam Seat Plans inside settings.examSeatPlans.plans (array or map)
    const rawPrevPlans = prevSet.examSeatPlans?.plans;
    const rawNextPlans = nextSet.examSeatPlans?.plans;
    const prevPlanMap = new Map();
    const nextPlanMap = new Map();
    if (Array.isArray(rawPrevPlans)) {
      for (const p of rawPrevPlans) {
        if (p && p.id) prevPlanMap.set(String(p.id), p);
      }
    } else if (rawPrevPlans && typeof rawPrevPlans === "object") {
      for (const [k, p] of Object.entries(rawPrevPlans)) {
        if (p) prevPlanMap.set(String(p.id || k), p);
      }
    }
    if (Array.isArray(rawNextPlans)) {
      for (const p of rawNextPlans) {
        if (p && p.id) nextPlanMap.set(String(p.id), p);
      }
    } else if (rawNextPlans && typeof rawNextPlans === "object") {
      for (const [k, p] of Object.entries(rawNextPlans)) {
        if (p) nextPlanMap.set(String(p.id || k), p);
      }
    }
    if (rawPrevPlans !== rawNextPlans) {
      for (const [planId, nextPlan] of nextPlanMap.entries()) {
        const prevPlan = prevPlanMap.get(planId);
        if (!prevPlan || prevPlan === nextPlan || stableEqual(prevPlan, nextPlan)) continue;
        const diffs = computeFieldDiffs(prevPlan, nextPlan);
        if (diffs.length === 0) continue;
        entries.push({
          id: makeAuditUid(),
          kind: "edit",
          moduleId: "exam-seat-plan",
          collectionKey: "examSeatPlans",
          recordId: planId,
          recordLabel: getRecordLabel("examSeatPlans", nextPlan, planId),
          summary: `Exam Seat Plan edited: ${diffs.slice(0, 4).map((c) => c.label).join(", ")}`,
          changedFields: diffs,
          beforeData: deepCloneAudit(prevPlan),
          afterData: deepCloneAudit(nextPlan),
          timestamp: nowIso,
          year: curYr,
        });
      }
      for (const [planId, prevPlan] of prevPlanMap.entries()) {
        if (nextPlanMap.has(planId)) continue;
        entries.push({
          id: makeAuditUid(),
          kind: "delete",
          moduleId: "exam-seat-plan",
          collectionKey: "examSeatPlans",
          recordId: planId,
          recordLabel: getRecordLabel("examSeatPlans", prevPlan, planId),
          summary: "Exam Seat Plan moved to Recycle Bin",
          changedFields: [],
          beforeData: deepCloneAudit(prevPlan),
          afterData: null,
          timestamp: nowIso,
          year: curYr,
        });
      }
    }
  }

  // 3. Routine (config + entries + legacy periods/classes)
  const prevRout = prevData.routine && typeof prevData.routine === "object" ? prevData.routine : {};
  const nextRout = nextData.routine && typeof nextData.routine === "object" ? nextData.routine : {};
  if (prevRout !== nextRout) {
    const prevCfg = prevRout.config && typeof prevRout.config === "object" ? prevRout.config : null;
    const nextCfg = nextRout.config && typeof nextRout.config === "object" ? nextRout.config : null;
    if (prevCfg && nextCfg && prevCfg !== nextCfg && !stableEqual(prevCfg, nextCfg)) {
      const cfgDiffs = computeFieldDiffs(prevCfg, nextCfg);
      if (cfgDiffs.length > 0) {
        entries.push({
          id: makeAuditUid(),
          kind: "edit",
          moduleId: "routine",
          collectionKey: "routineConfig",
          recordId: "routine_config",
          recordLabel: "রুটিন সময় ও বিরতি কনফিগারেশন (Schedule Config)",
          summary: `Routine config edited: ${cfgDiffs.slice(0, 4).map((c) => c.label).join(", ")}`,
          changedFields: cfgDiffs,
          beforeData: deepCloneAudit(prevCfg),
          afterData: deepCloneAudit(nextCfg),
          timestamp: nowIso,
          year: curYr,
        });
      }
    }

    const prevEntries = prevRout.entries && typeof prevRout.entries === "object" ? prevRout.entries : {};
    const nextEntries = nextRout.entries && typeof nextRout.entries === "object" ? nextRout.entries : {};
    if (prevEntries !== nextEntries) {
      for (const [slotKey, nextSlot] of Object.entries(nextEntries)) {
        const prevSlot = prevEntries[slotKey];
        if (!prevSlot || prevSlot === nextSlot || stableEqual(prevSlot, nextSlot)) continue;
        const diffs = computeFieldDiffs(prevSlot, nextSlot);
        if (!diffs.length) continue;
        entries.push({
          id: makeAuditUid(),
          kind: "edit",
          moduleId: "routine",
          collectionKey: "routineEntries",
          recordId: slotKey,
          recordLabel: `ক্লাস রুটিন (${slotKey})`,
          summary: `Class routine slot edited (${slotKey})`,
          changedFields: diffs,
          beforeData: deepCloneAudit(prevSlot),
          afterData: deepCloneAudit(nextSlot),
          timestamp: nowIso,
          year: curYr,
        });
      }
      for (const [slotKey, prevSlot] of Object.entries(prevEntries)) {
        if (Object.prototype.hasOwnProperty.call(nextEntries, slotKey)) continue;
        entries.push({
          id: makeAuditUid(),
          kind: "delete",
          moduleId: "routine",
          collectionKey: "routineEntries",
          recordId: slotKey,
          recordLabel: `ক্লাস রুটিন (${slotKey})`,
          summary: `Class routine slot deleted & moved to Recycle Bin (${slotKey})`,
          changedFields: [],
          beforeData: deepCloneAudit(prevSlot),
          afterData: null,
          timestamp: nowIso,
          year: curYr,
        });
      }
    }

    const prevPer = Array.isArray(prevRout.periods) ? prevRout.periods : [];
    const nextPer = Array.isArray(nextRout.periods) ? nextRout.periods : [];
    if (prevPer.length > 0 || nextPer.length > 0) {
      const prevPerMap = new Map(prevPer.filter((p) => p && p.id).map((p) => [String(p.id), p]));
      const nextPerMap = new Map(nextPer.filter((p) => p && p.id).map((p) => [String(p.id), p]));
      for (const [pid, np] of nextPerMap.entries()) {
        const pp = prevPerMap.get(pid);
        if (!pp || stableEqual(pp, np)) continue;
        const diffs = computeFieldDiffs(pp, np);
        if (!diffs.length) continue;
        entries.push({
          id: makeAuditUid(),
          kind: "edit",
          moduleId: "routine",
          collectionKey: "routinePeriods",
          recordId: pid,
          recordLabel: `${np.label || np.name || "Period"} (${np.time || ""})`,
          summary: `Routine period edited`,
          changedFields: diffs,
          beforeData: deepCloneAudit(pp),
          afterData: deepCloneAudit(np),
          timestamp: nowIso,
          year: curYr,
        });
      }
      for (const [pid, pp] of prevPerMap.entries()) {
        if (nextPerMap.has(pid)) continue;
        entries.push({
          id: makeAuditUid(),
          kind: "delete",
          moduleId: "routine",
          collectionKey: "routinePeriods",
          recordId: pid,
          recordLabel: `${pp.label || pp.name || "Period"} (${pp.time || ""})`,
          summary: `Routine period deleted`,
          changedFields: [],
          beforeData: deepCloneAudit(pp),
          afterData: null,
          timestamp: nowIso,
          year: curYr,
        });
      }
    }

    const prevSlots = prevRout.classes && typeof prevRout.classes === "object" ? prevRout.classes : {};
    const nextSlots = nextRout.classes && typeof nextRout.classes === "object" ? nextRout.classes : {};
    for (const [slotKey, nextSlot] of Object.entries(nextSlots)) {
      const prevSlot = prevSlots[slotKey];
      if (!prevSlot || prevSlot === nextSlot || stableEqual(prevSlot, nextSlot)) continue;
      const diffs = computeFieldDiffs(prevSlot, nextSlot);
      if (!diffs.length) continue;
      entries.push({
        id: makeAuditUid(),
        kind: "edit",
        moduleId: "routine",
        collectionKey: "routineSlots",
        recordId: slotKey,
        recordLabel: `রুটিন (${slotKey})`,
        summary: `Class routine edited (${slotKey})`,
        changedFields: diffs,
        beforeData: deepCloneAudit(prevSlot),
        afterData: deepCloneAudit(nextSlot),
        timestamp: nowIso,
        year: curYr,
      });
    }
    for (const [slotKey, prevSlot] of Object.entries(prevSlots)) {
      if (Object.prototype.hasOwnProperty.call(nextSlots, slotKey)) continue;
      entries.push({
        id: makeAuditUid(),
        kind: "delete",
        moduleId: "routine",
        collectionKey: "routineSlots",
        recordId: slotKey,
        recordLabel: `রুটিন (${slotKey})`,
        summary: `Class routine entry moved to Recycle Bin (${slotKey})`,
        changedFields: [],
        beforeData: deepCloneAudit(prevSlot),
        afterData: null,
        timestamp: nowIso,
        year: curYr,
      });
    }
  }

  // 4. Key-mapped collections (results, attendance, officeAttendance)
  for (const mapKey of ["results", "attendance", "officeAttendance"]) {
    const prevMapObj = prevData[mapKey] && typeof prevData[mapKey] === "object" ? prevData[mapKey] : {};
    const nextMapObj = nextData[mapKey] && typeof nextData[mapKey] === "object" ? nextData[mapKey] : {};
    if (prevMapObj === nextMapObj) continue;
    const meta = AUDIT_COLLECTION_META[mapKey] || { moduleId: mapKey, bn: mapKey, en: mapKey };
    for (const [k, nextVal] of Object.entries(nextMapObj)) {
      const prevVal = prevMapObj[k];
      if (!prevVal || prevVal === nextVal || stableEqual(prevVal, nextVal)) continue;
      const diffs = computeFieldDiffs(
        typeof prevVal === "object" ? prevVal : { value: prevVal },
        typeof nextVal === "object" ? nextVal : { value: nextVal }
      );
      if (!diffs.length) continue;
      entries.push({
        id: makeAuditUid(),
        kind: "edit",
        moduleId: meta.moduleId,
        collectionKey: mapKey,
        recordId: k,
        recordLabel: `${meta.bn} (${k})`,
        summary: `${meta.en} updated (${k})`,
        changedFields: diffs,
        beforeData: deepCloneAudit(prevVal),
        afterData: deepCloneAudit(nextVal),
        timestamp: nowIso,
        year: curYr,
      });
    }
    for (const [k, prevVal] of Object.entries(prevMapObj)) {
      if (Object.prototype.hasOwnProperty.call(nextMapObj, k)) continue;
      entries.push({
        id: makeAuditUid(),
        kind: "delete",
        moduleId: meta.moduleId,
        collectionKey: mapKey,
        recordId: k,
        recordLabel: `${meta.bn} (${k})`,
        summary: `${meta.en} deleted & moved to Recycle Bin (${k})`,
        changedFields: [],
        beforeData: deepCloneAudit(prevVal),
        afterData: null,
        timestamp: nowIso,
        year: curYr,
      });
    }
  }

  return entries;
}

/**
 * Applies either a Disapprove-Revert (kind === "edit") or Disapprove-Restore (kind === "delete")
 * onto the live `data` state object, returning { nextData, applied }.
 */
export function applyAuditRevertOrRestore(curData, logEntry) {
  if (!curData || !logEntry) return { nextData: curData, applied: false };
  const { kind, collectionKey, recordId, beforeData } = logEntry;
  if (!collectionKey || beforeData === undefined || beforeData === null) {
    return { nextData: curData, applied: false };
  }

  // 1. Array collections
  if (ARRAY_COLLECTION_KEYS.includes(collectionKey)) {
    const curArr = Array.isArray(curData[collectionKey]) ? curData[collectionKey] : [];
    const restoredItem = deepCloneAudit(beforeData);
    const existsIdx = curArr.findIndex((item) => getRecordIdOf(item) === String(recordId));
    let nextArr;
    if (kind === "delete") {
      nextArr = existsIdx >= 0
        ? curArr.map((item, idx) => (idx === existsIdx ? restoredItem : item))
        : [restoredItem, ...curArr];
    } else {
      // Edit revert -> replace item if present, or re-insert if missing
      nextArr = existsIdx >= 0
        ? curArr.map((item, idx) => (idx === existsIdx ? restoredItem : item))
        : [restoredItem, ...curArr];
    }
    return {
      nextData: { ...curData, [collectionKey]: nextArr },
      applied: true,
    };
  }

  // 2. Settings (partial field patch from beforeData)
  if (collectionKey === "settings" && typeof beforeData === "object") {
    const curSet = curData.settings && typeof curData.settings === "object" ? curData.settings : {};
    const patchedSet = { ...curSet };
    for (const [k, v] of Object.entries(beforeData)) {
      if (v === undefined) {
        delete patchedSet[k];
      } else {
        patchedSet[k] = deepCloneAudit(v);
      }
    }
    return {
      nextData: { ...curData, settings: patchedSet },
      applied: true,
    };
  }

  // 3. Exam Seat Plans inside settings.examSeatPlans.plans (array or object)
  if (collectionKey === "examSeatPlans") {
    const curSet = curData.settings && typeof curData.settings === "object" ? curData.settings : {};
    const curEsp = curSet.examSeatPlans && typeof curSet.examSeatPlans === "object" ? curSet.examSeatPlans : {};
    const rawPlans = curEsp.plans;
    const clonedPlan = deepCloneAudit(beforeData);
    let nextPlans;
    if (Array.isArray(rawPlans)) {
      const idx = rawPlans.findIndex((p) => p && String(p.id) === String(recordId));
      nextPlans = idx >= 0
        ? rawPlans.map((p, i) => (i === idx ? clonedPlan : p))
        : [...rawPlans, clonedPlan];
    } else {
      const objPlans = rawPlans && typeof rawPlans === "object" ? rawPlans : {};
      nextPlans = { ...objPlans, [recordId]: clonedPlan };
    }
    return {
      nextData: {
        ...curData,
        settings: {
          ...curSet,
          examSeatPlans: {
            ...curEsp,
            activePlanId: curEsp.activePlanId || String(recordId),
            plans: nextPlans,
          },
        },
      },
      applied: true,
    };
  }

  // 4. Routine config
  if (collectionKey === "routineConfig" && typeof beforeData === "object") {
    const curRout = curData.routine && typeof curData.routine === "object"
      ? curData.routine
      : { config: {}, entries: {}, excludedTeacherIds: [] };
    return {
      nextData: {
        ...curData,
        routine: { ...curRout, config: deepCloneAudit(beforeData) },
      },
      applied: true,
    };
  }

  // 5. Routine entries
  if (collectionKey === "routineEntries") {
    const curRout = curData.routine && typeof curData.routine === "object"
      ? curData.routine
      : { config: {}, entries: {}, excludedTeacherIds: [] };
    const curEntries = curRout.entries && typeof curRout.entries === "object" ? curRout.entries : {};
    return {
      nextData: {
        ...curData,
        routine: {
          ...curRout,
          entries: {
            ...curEntries,
            [recordId]: deepCloneAudit(beforeData),
          },
        },
      },
      applied: true,
    };
  }

  // 6. Routine periods (legacy)
  if (collectionKey === "routinePeriods") {
    const curRout = curData.routine && typeof curData.routine === "object"
      ? curData.routine
      : { periods: [], classes: {}, classTeachers: {} };
    const curPer = Array.isArray(curRout.periods) ? curRout.periods : [];
    const idx = curPer.findIndex((p) => p && String(p.id) === String(recordId));
    const nextPer = idx >= 0
      ? curPer.map((p, i) => (i === idx ? deepCloneAudit(beforeData) : p))
      : [...curPer, deepCloneAudit(beforeData)];
    return {
      nextData: {
        ...curData,
        routine: { ...curRout, periods: nextPer },
      },
      applied: true,
    };
  }

  // 7. Routine slots (legacy)
  if (collectionKey === "routineSlots") {
    const curRout = curData.routine && typeof curData.routine === "object"
      ? curData.routine
      : { periods: [], classes: {}, classTeachers: {} };
    const curClasses = curRout.classes && typeof curRout.classes === "object" ? curRout.classes : {};
    return {
      nextData: {
        ...curData,
        routine: {
          ...curRout,
          classes: {
            ...curClasses,
            [recordId]: deepCloneAudit(beforeData),
          },
        },
      },
      applied: true,
    };
  }

  // 8. Key-mapped collections (results, attendance, officeAttendance)
  if (collectionKey === "results" || collectionKey === "attendance" || collectionKey === "officeAttendance") {
    const curMap = curData[collectionKey] && typeof curData[collectionKey] === "object" ? curData[collectionKey] : {};
    return {
      nextData: {
        ...curData,
        [collectionKey]: {
          ...curMap,
          [recordId]: deepCloneAudit(beforeData),
        },
      },
      applied: true,
    };
  }

  return { nextData: curData, applied: false };
}

/**
 * Re-applies afterData when Developer/Master Admin changes a previously disapproved Edit back to Approved.
 */
export function applyAuditForwardApprove(curData, logEntry) {
  if (!curData || !logEntry) return { nextData: curData, applied: false };
  const { kind, collectionKey, recordId, afterData } = logEntry;
  if (kind === "delete") {
    if (ARRAY_COLLECTION_KEYS.includes(collectionKey)) {
      const curArr = Array.isArray(curData[collectionKey]) ? curData[collectionKey] : [];
      return {
        nextData: {
          ...curData,
          [collectionKey]: curArr.filter((x) => getRecordIdOf(x) !== String(recordId)),
        },
        applied: true,
      };
    }
    if (collectionKey === "examSeatPlans") {
      const curSet = curData.settings && typeof curData.settings === "object" ? curData.settings : {};
      const curEsp = curSet.examSeatPlans && typeof curSet.examSeatPlans === "object" ? curSet.examSeatPlans : {};
      const rawPlans = curEsp.plans;
      let nextPlans = rawPlans;
      if (Array.isArray(rawPlans)) {
        nextPlans = rawPlans.filter((p) => p && String(p.id) !== String(recordId));
      } else if (rawPlans && typeof rawPlans === "object") {
        nextPlans = { ...rawPlans };
        delete nextPlans[recordId];
      }
      return {
        nextData: {
          ...curData,
          settings: {
            ...curSet,
            examSeatPlans: { ...curEsp, plans: nextPlans },
          },
        },
        applied: true,
      };
    }
    if (collectionKey === "routineEntries") {
      const curRout = curData.routine && typeof curData.routine === "object" ? curData.routine : {};
      const nextEntries = { ...(curRout.entries || {}) };
      delete nextEntries[recordId];
      return { nextData: { ...curData, routine: { ...curRout, entries: nextEntries } }, applied: true };
    }
    if (collectionKey === "results" || collectionKey === "attendance" || collectionKey === "officeAttendance") {
      const nextMap = { ...(curData[collectionKey] || {}) };
      delete nextMap[recordId];
      return { nextData: { ...curData, [collectionKey]: nextMap }, applied: true };
    }
    return { nextData: curData, applied: false };
  }
  if (!afterData) return { nextData: curData, applied: false };
  return applyAuditRevertOrRestore(curData, { ...logEntry, beforeData: afterData });
}

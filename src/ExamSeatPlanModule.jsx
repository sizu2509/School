import React, { useState, useMemo, useEffect } from "react";
import { useElasticIndicator } from "./motion";
import { EditHistoryBadge } from "./AuditLogModule.jsx";
import {
  useLang,
  fmtNum,
  fmtYear,
  fmtDate,
  tClass,
  tSection,
  tDay,
  tSubject,
  normalizeYearId,
  DEFAULT_ACTIVE_YEAR,
  translateHtmlFragment,
} from "./i18n.js";

function escapeHtml(v) {
  return String(v == null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function Field({ label, children, full }) {
  return <div className={full ? "full" : ""}><label>{label}</label>{children}</div>;
}

function makeId(prefix = "esp") {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function yearToday(yr) {
  const iso = new Date().toISOString().slice(0, 10);
  const norm = normalizeYearId(yr);
  return iso.slice(0, 4) === norm ? iso : `${norm}-06-15`;
}

function addDaysIso(isoDate, offset) {
  const base = isoDate ? new Date(isoDate + "T00:00:00") : new Date();
  if (Number.isNaN(base.getTime())) return isoDate;
  base.setDate(base.getDate() + offset);
  return base.toISOString().slice(0, 10);
}

function weekdayBnFromIso(isoDate) {
  if (!isoDate) return "";
  const d = new Date(isoDate + "T00:00:00");
  if (Number.isNaN(d.getTime())) return "";
  const names = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];
  return names[d.getDay()] || "";
}

function formatTime12h(hhmm, lang) {
  if (!hhmm || !hhmm.includes(":")) return hhmm || "";
  const [hhRaw, mmRaw] = hhmm.split(":");
  let h = Number(hhRaw);
  const m = Number(mmRaw) || 0;
  if (Number.isNaN(h)) return hhmm;
  const periodEn = h >= 12 ? "PM" : "AM";
  let periodBn = "সকাল";
  if (h >= 12 && h < 15) periodBn = "দুপুর";
  else if (h >= 15 && h < 18) periodBn = "বিকাল";
  else if (h >= 18) periodBn = "সন্ধ্যা";
  else if (h < 5) periodBn = "রাত";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const mmStr = String(m).padStart(2, "0");
  if (lang === "en") return `${h12}:${mmStr} ${periodEn}`;
  return `${periodBn} ${fmtNum(h12, "bn")}:${fmtNum(mmStr, "bn")}`;
}

function isHolidayRoutineRow(row) {
  if (!row) return false;
  if (row.isHoliday) return true;
  const s = String(row.subject || "").trim().toLowerCase();
  return s === "ছুটি" || s === "holiday" || s === "বন্ধ";
}

function defaultRoomsList() {
  return [
    { id: "rm-101", roomNo: "১০১", title: "ভবন ১ · নিচতলা", capacity: 30, cols: 3 },
    { id: "rm-102", roomNo: "১০২", title: "ভবন ১ · নিচতলা", capacity: 30, cols: 3 },
    { id: "rm-201", roomNo: "২০১", title: "ভবন ১ · ২য় তলা", capacity: 36, cols: 3 },
    { id: "rm-202", roomNo: "২০২", title: "ভবন ১ · ২য় তলা", capacity: 36, cols: 3 },
    { id: "rm-hall", roomNo: "হল রুম ১", title: "অডিটোরিয়াম / বড় হল", capacity: 60, cols: 4 },
  ];
}

function createEmptyExamPlan(yr, lang = "bn") {
  const normYr = normalizeYearId(yr || DEFAULT_ACTIVE_YEAR);
  const bnYr = fmtYear(normYr, "bn");
  return {
    id: makeId("exam"),
    year: normYr,
    name: lang === "en" ? `Half-Yearly Exam ${normYr}` : `ষান্মাসিক পরীক্ষা ${bnYr}`,
    examType: "half_yearly",
    defaultStartTime: "10:00",
    defaultEndTime: "13:00",
    rooms: defaultRoomsList(),
    routineItems: [],
    seatAllocations: [],
    updatedAt: new Date().toISOString(),
  };
}

function normalizeExamStore(rawStore, activeYear, lang) {
  const yr = normalizeYearId(activeYear || DEFAULT_ACTIVE_YEAR);
  const plans = Array.isArray(rawStore?.plans) ? rawStore.plans : [];
  if (plans.length === 0) {
    const initPlan = createEmptyExamPlan(yr, lang);
    return { activePlanId: initPlan.id, plans: [initPlan] };
  }
  const activePlanId = plans.some(p => p.id === rawStore?.activePlanId) ? rawStore.activePlanId : plans[0].id;
  return { activePlanId, plans };
}

function interleaveStudentsByClass(list) {
  const buckets = new Map();
  list.forEach(item => {
    const key = `${item.cls}||${item.section}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(item);
  });
  const queues = Array.from(buckets.values());
  const out = [];
  let added = true;
  while (added) {
    added = false;
    for (const q of queues) {
      if (q.length > 0) {
        out.push(q.shift());
        added = true;
      }
    }
  }
  return out;
}

export default function ExamSeatPlanModule({
  data,
  setData,
  isStudent,
  canEdit = true,
  canDelete = true,
  settings,
  activeYear,
  allSchoolSubjectNames,
  classOptions,
  normalizeClassSections,
  normalizeSectionSubjects,
  toast,
}) {
  const { lang, L } = useLang();
  const allowEdit = !isStudent && canEdit;
  const allowDelete = !isStudent && canDelete;
  const curYr = normalizeYearId(activeYear || data?.activeYear || DEFAULT_ACTIVE_YEAR);

  const examStore = useMemo(
    () => normalizeExamStore(settings?.examSeatPlans, curYr, lang),
    [settings?.examSeatPlans, curYr, lang]
  );

  const activePlan = useMemo(
    () => examStore.plans.find(p => p.id === examStore.activePlanId) || examStore.plans[0],
    [examStore]
  );

  const updateStore = updater => {
    setData(prev => {
      const prevStore = normalizeExamStore(prev.settings?.examSeatPlans, curYr, lang);
      const nextStore = typeof updater === "function" ? updater(prevStore) : updater;
      return {
        ...prev,
        settings: {
          ...(prev.settings || {}),
          examSeatPlans: nextStore,
        },
      };
    });
  };

  const updateActivePlan = updater => {
    updateStore(prevStore => {
      const targetPlanId = prevStore.plans.some(p => p.id === activePlan.id)
        ? activePlan.id
        : prevStore.activePlanId;
      const nextPlans = prevStore.plans.map(p => {
        if (p.id !== targetPlanId) return p;
        const patched = typeof updater === "function" ? updater(p) : { ...p, ...updater };
        return { ...patched, updatedAt: new Date().toISOString() };
      });
      return { ...prevStore, plans: nextPlans };
    });
  };

  // Top sub-tabs inside Exam Seat Plan (1. Routine [Master -> Class-wise] -> 2. Select Students & Room -> 3. Seat Plan -> 4. Seat Tags -> 5. Attendance)
  const [subTab, setSubTab] = useState("routine"); // routine | generator | seatplan | tags | attendance
  const [routineView, setRoutineView] = useState("master"); // master | classwise
  const subTabsRef = useElasticIndicator(subTab);
  const routineViewTabsRef = useElasticIndicator(`${routineView}|${subTab}`);

  // Create new Exam Campaign inline
  const [newExamModal, setNewExamModal] = useState(false);
  const [newExamForm, setNewExamForm] = useState({ name: "", examType: "annual", startTime: "10:00", endTime: "13:00" });

  // Master Exam Routine & Class-wise Routine Builder state
  const firstClass = classOptions[0] || "";
  const [masterRtClasses, setMasterRtClasses] = useState(() => classOptions.slice());
  const [rtCls, setRtCls] = useState(firstClass);
  const [rtSection, setRtSection] = useState("সব শাখা");
  const [rtDate, setRtDate] = useState(() => yearToday(curYr));
  const [rtStart, setRtStart] = useState(activePlan?.defaultStartTime || "10:00");
  const [rtEnd, setRtEnd] = useState(activePlan?.defaultEndTime || "13:00");
  const [rtEntryType, setRtEntryType] = useState("exam"); // exam | holiday
  const [rtSubject, setRtSubject] = useState("");
  const [rtCustomSubject, setRtCustomSubject] = useState("");
  const [rtNote, setRtNote] = useState("");
  const [showAutoGenPanel, setShowAutoGenPanel] = useState(false);
  const [rtFilterCls, setRtFilterCls] = useState("সব");
  const [rtFilterSec, setRtFilterSec] = useState("সব শাখা");
  const [rtSkipWeekend, setRtSkipWeekend] = useState(true);
  const [editingMatrixCell, setEditingMatrixCell] = useState(null); // { rowId, date, startTime, endTime, cls, section, isHoliday, subject, note }
  const [editingSlotTime, setEditingSlotTime] = useState(null); // { origDate, origStart, origEnd, date, startTime, endTime }

  useEffect(() => {
    setMasterRtClasses(prev => {
      const valid = prev.filter(c => classOptions.includes(c));
      return valid.length > 0 ? valid : classOptions.slice();
    });
    if (classOptions.length > 0 && !classOptions.includes(rtCls)) {
      setRtCls(classOptions[0]);
    }
  }, [classOptions, rtCls]);

  useEffect(() => {
    setRtDate(prev => (prev && prev.length >= 10 ? `${curYr}-${prev.slice(5)}` : yearToday(curYr)));
  }, [curYr]);

  // Selection -> Generator Step 1 -> Step 2 -> Step 3 -> Step 4 state
  const [selCls, setSelCls] = useState(firstClass);
  const [selSection, setSelSection] = useState("");
  const [stuSearch, setStuSearch] = useState("");
  const [rollFrom, setRollFrom] = useState("");
  const [rollTo, setRollTo] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [targetRoomNo, setTargetRoomNo] = useState(() => (activePlan?.rooms?.[0]?.roomNo || "১০১"));
  const [customRoomNo, setCustomRoomNo] = useState("");
  const [roomAssignMode, setRoomAssignMode] = useState("append"); // append | replace
  const [interleaveOnGenerate, setInterleaveOnGenerate] = useState(false);

  // Room Add Box
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [roomForm, setRoomForm] = useState({ roomNo: "", title: "", capacity: "30", cols: "3" });

  // View Filters for Seat Plan, Seat Tags, Attendance Sheet
  const [viewRoomFilter, setViewRoomFilter] = useState("সব");
  const [seatViewStyle, setSeatViewStyle] = useState("grid"); // grid | table
  const [tagClsFilter, setTagClsFilter] = useState("সব");
  const [tagSecFilter, setTagSecFilter] = useState("সব");
  const [tagCols, setTagCols] = useState("3");
  const [attGroupBy, setAttGroupBy] = useState("room-cls-sec"); // room-cls-sec | room | cls-sec
  const [attMode, setAttMode] = useState("matrix"); // matrix | single-day
  const [attSingleRoutineId, setAttSingleRoutineId] = useState("");
  const [attShowPhoto, setAttShowPhoto] = useState(true);
  const [attClsFilter, setAttClsFilter] = useState("সব");
  const [attSecFilter, setAttSecFilter] = useState("সব");

  // Admit Card Builder filters
  const [admitCls, setAdmitCls] = useState(firstClass || "সব");
  const [admitSec, setAdmitSec] = useState("সব শাখা");
  const [admitScope, setAdmitScope] = useState("all"); // all | seated
  const [admitSearch, setAdmitSearch] = useState("");
  const [admitPerPage, setAdmitPerPage] = useState("2"); // 1 | 2
  const [singlePrintAdmitId, setSinglePrintAdmitId] = useState("");

  const visibleClasses = useMemo(
    () => (data?.classes || []).filter(c => c && !c.hidden && !(Array.isArray(c.sectionDetails) && c.sectionDetails.length > 0 && c.sectionDetails.every(s => s && s.hidden))),
    [data?.classes]
  );
  const { hiddenClsSet, hiddenSecSet } = useMemo(() => {
    const clsSet = new Set();
    const secSet = new Set();
    const norm = v => String(v || "").trim().replace(/\s+/g, " ");
    (data?.classes || []).forEach(c => {
      if (!c || !c.name) return;
      const cn = norm(c.name);
      const sd = Array.isArray(c.sectionDetails) ? c.sectionDetails : [];
      const allSecsHidden = sd.length > 0 && sd.every(s => s && s.hidden);
      if (c.hidden || allSecsHidden) clsSet.add(cn);
      sd.forEach(s => {
        const sn = norm(s?.name);
        if (sn && (c.hidden || (s && s.hidden))) secSet.add(`${cn}::${sn}`);
      });
    });
    return { hiddenClsSet: clsSet, hiddenSecSet: secSet };
  }, [data?.classes]);
  const visibleStudents = useMemo(
    () => (data?.students || []).filter(s => {
      if (!s) return false;
      const cn = String(s.cls || "").trim().replace(/\s+/g, " ");
      const sn = String(s.section || "ক").trim().replace(/\s+/g, " ") || "ক";
      return !hiddenClsSet.has(cn) && !hiddenSecSet.has(`${cn}::${sn}`);
    }),
    [data?.students, hiddenClsSet, hiddenSecSet]
  );

  // Keep selCls valid when classes change
  useEffect(() => {
    if (classOptions.length > 0 && !classOptions.includes(selCls)) {
      setSelCls(classOptions[0]);
    }
  }, [classOptions, selCls]);

  // Sections for Routine Class & Selector Class
  const getSectionsForClass = clsName => {
    const clsObj = visibleClasses.find(c => c.name === clsName);
    if (clsObj) {
      const secs = normalizeClassSections(clsObj).map(s => s.name).filter(Boolean);
      if (secs.length > 0) return secs;
    }
    const fromStu = Array.from(
      new Set(visibleStudents.filter(s => s.cls === clsName).map(s => s.section).filter(Boolean))
    );
    return fromStu.length > 0 ? fromStu : ["ক"];
  };

  const rtSections = useMemo(() => getSectionsForClass(rtCls), [rtCls, visibleClasses, visibleStudents]);
  const selSections = useMemo(() => getSectionsForClass(selCls), [selCls, visibleClasses, visibleStudents]);
  const admitSections = useMemo(() => {
    if (!admitCls || admitCls === "সব") {
      return Array.from(new Set(classOptions.flatMap(c => getSectionsForClass(c))));
    }
    return getSectionsForClass(admitCls);
  }, [admitCls, classOptions, visibleClasses, visibleStudents]);

  useEffect(() => {
    if (admitCls !== "সব" && classOptions.length > 0 && !classOptions.includes(admitCls)) {
      setAdmitCls(classOptions[0]);
    }
  }, [classOptions, admitCls]);

  useEffect(() => {
    if (admitSec !== "সব শাখা" && !admitSections.includes(admitSec)) {
      setAdmitSec("সব শাখা");
    }
  }, [admitCls, admitSections, admitSec]);

  // Helper: subjects configured for any class (+ school fallback)
  const getSubjectsForClass = (clsName, secFilter = "সব শাখা") => {
    const clsObj = visibleClasses.find(c => c.name === clsName);
    const list = [];
    const seen = new Set();
    const pushName = nm => {
      const clean = String(nm || "").trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        list.push(clean);
      }
    };
    if (clsObj) {
      const secs = normalizeClassSections(clsObj);
      const targetSecs = secFilter === "সব শাখা" ? secs : secs.filter(s => s.name === secFilter);
      targetSecs.forEach(sec => {
        normalizeSectionSubjects(clsObj, sec, data?.subjects || []).forEach(sb => pushName(sb.name));
      });
    }
    if (list.length === 0) {
      (allSchoolSubjectNames || []).forEach(pushName);
    }
    return list;
  };

  const rtSubjects = useMemo(
    () => getSubjectsForClass(rtCls, rtSection),
    [rtCls, rtSection, visibleClasses, data?.subjects, allSchoolSubjectNames]
  );

  // Reset rtSection when class changes if current section isn't in new class
  useEffect(() => {
    if (rtSection !== "সব শাখা" && !rtSections.includes(rtSection)) {
      setRtSection("সব শাখা");
    }
  }, [rtCls, rtSections]);

  // Keep rtSubject synced with selected class's subjects
  useEffect(() => {
    if (rtSubjects.length > 0 && !rtSubjects.includes(rtSubject)) {
      setRtSubject(rtSubjects[0]);
    } else if (rtSubjects.length === 0) {
      setRtSubject("");
    }
  }, [rtSubjects, rtSubject]);

  // Default selSection to first section of selected class (Step 1 -> Step 2 -> Step 3)
  useEffect(() => {
    if (selSections.length === 0) {
      setSelSection("সব শাখা");
    } else if (selSection !== "সব শাখা" && !selSections.includes(selSection)) {
      setSelSection(selSections[0]);
    }
    setSelectedStudentIds([]);
  }, [selCls, selSections]);

  useEffect(() => {
    setSelectedStudentIds([]);
  }, [selSection]);

  // Live student map (to enrich allocations with latest photo/name/roll)
  const studentById = useMemo(() => {
    const map = new Map();
    visibleStudents.forEach(s => map.set(s.id, s));
    return map;
  }, [visibleStudents]);

  // Students for Step 3 list
  const filteredStep3Students = useMemo(() => {
    const q = stuSearch.trim().toLowerCase();
    return visibleStudents
      .filter(s => {
        if (selCls && s.cls !== selCls) return false;
        if (selSection && selSection !== "সব শাখা" && (s.section || "ক") !== selSection) return false;
        if (q) {
          return (
            (s.name || "").toLowerCase().includes(q) ||
            String(s.roll || "").toLowerCase().includes(q) ||
            (s.guardian || "").toLowerCase().includes(q)
          );
        }
        return true;
      })
      .slice()
      .sort((a, b) => {
        const secCmp = String(a.section || "").localeCompare(String(b.section || ""), "bn");
        if (secCmp !== 0) return secCmp;
        return (+a.roll || 0) - (+b.roll || 0);
      });
  }, [visibleStudents, selCls, selSection, stuSearch]);

  // Current allocations normalized + joined with student photo/name (excluding academically hidden classes & sections)
  const allocations = useMemo(() => {
    const raw = Array.isArray(activePlan?.seatAllocations) ? activePlan.seatAllocations : [];
    return raw
      .filter(a => {
        if (!a) return false;
        const cn = String(a.cls || "").trim().replace(/\s+/g, " ");
        const sn = String(a.section || "ক").trim().replace(/\s+/g, " ") || "ক";
        return !hiddenClsSet.has(cn) && !hiddenSecSet.has(`${cn}::${sn}`);
      })
      .map(a => {
      const live = studentById.get(a.studentId);
      return {
        ...a,
        name: live ? live.name : a.name,
        cls: live ? live.cls : a.cls,
        section: live ? (live.section || "ক") : (a.section || "ক"),
        roll: live ? live.roll : a.roll,
        photo: live ? live.photo : (a.photo || ""),
        guardian: live ? live.guardian : (a.guardian || ""),
        phone: live ? live.phone : (a.phone || ""),
      };
    });
  }, [activePlan?.seatAllocations, studentById, hiddenClsSet, hiddenSecSet]);

  const allocByStudentId = useMemo(() => {
    const map = new Map();
    allocations.forEach(a => map.set(a.studentId, a));
    return map;
  }, [allocations]);

  const rooms = useMemo(
    () => (Array.isArray(activePlan?.rooms) && activePlan.rooms.length > 0 ? activePlan.rooms : defaultRoomsList()),
    [activePlan?.rooms]
  );

  // Room list combining configured rooms + any room numbers found in allocations
  const allRoomNos = useMemo(() => {
    const set = new Set(rooms.map(r => r.roomNo).filter(Boolean));
    allocations.forEach(a => { if (a.roomNo) set.add(a.roomNo); });
    return Array.from(set);
  }, [rooms, allocations]);

  const allocationsByRoom = useMemo(() => {
    const map = new Map();
    allocations.forEach(a => {
      if (!a.roomNo) return;
      if (!map.has(a.roomNo)) map.set(a.roomNo, []);
      map.get(a.roomNo).push(a);
    });
    map.forEach((arr, rNo) => {
      arr.sort((a, b) => (+a.seatNo || 0) - (+b.seatNo || 0));
      map.set(rNo, arr);
    });
    return map;
  }, [allocations]);

  const routineItems = useMemo(() => {
    const raw = Array.isArray(activePlan?.routineItems) ? activePlan.routineItems : [];
    return raw
      .filter(it => {
        if (!it) return false;
        const cn = String(it.cls || "").trim().replace(/\s+/g, " ");
        const sn = String(it.section || "").trim().replace(/\s+/g, " ");
        if (hiddenClsSet.has(cn)) return false;
        if (sn && sn !== "সব শাখা" && sn !== "সব বিভাগ" && hiddenSecSet.has(`${cn}::${sn}`)) return false;
        return true;
      })
      .slice()
      .sort((a, b) => {
        const dCmp = String(a.date || "").localeCompare(String(b.date || ""));
        if (dCmp !== 0) return dCmp;
        const tCmp = String(a.startTime || "").localeCompare(String(b.startTime || ""));
        if (tCmp !== 0) return tCmp;
        return String(a.cls || "").localeCompare(String(b.cls || ""), "bn");
      });
  }, [activePlan?.routineItems, hiddenClsSet, hiddenSecSet]);

  // Non-holiday exam entries (for Attendance Sheets)
  const examRoutineItems = useMemo(
    () => routineItems.filter(it => !isHolidayRoutineRow(it)),
    [routineItems]
  );

  // Entries already added on currently selected builder date
  const sameDateEntries = useMemo(
    () => routineItems.filter(it => (it.date || "") === (rtDate || "")),
    [routineItems, rtDate]
  );

  // Helper: get routine dates/subjects for a given class + section (excludes holidays for attendance sheets)
  const getRoutineForClassSection = (clsName, secName) => {
    return examRoutineItems.filter(it => {
      if (it.cls !== clsName) return false;
      if (!it.section || it.section === "সব শাখা") return true;
      return it.section === (secName || "ক");
    });
  };

  // Master Exam Routine Matrix slots grouped by Date + Time
  const masterRoutineColumns = useMemo(() => {
    const fromItems = new Set(routineItems.map(r => r.cls).filter(Boolean));
    const ordered = classOptions.filter(c => masterRtClasses.includes(c) || fromItems.has(c));
    fromItems.forEach(c => {
      if (!ordered.includes(c)) ordered.push(c);
    });
    return ordered;
  }, [classOptions, masterRtClasses, routineItems]);

  const masterRoutineSlots = useMemo(() => {
    const map = new Map();
    routineItems.forEach(it => {
      const key = `${it.date || ""}||${it.startTime || "10:00"}||${it.endTime || "13:00"}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          date: it.date || "",
          startTime: it.startTime || "10:00",
          endTime: it.endTime || "13:00",
          byClass: {},
        });
      }
      const slot = map.get(key);
      if (!slot.byClass[it.cls]) slot.byClass[it.cls] = [];
      slot.byClass[it.cls].push(it);
    });
    return Array.from(map.values()).sort((a, b) => {
      const dCmp = String(a.date).localeCompare(String(b.date));
      if (dCmp !== 0) return dCmp;
      return String(a.startTime).localeCompare(String(b.startTime));
    });
  }, [routineItems]);

  // Derived Class-wise Exam Routine grouped by Class (auto-generated from Master Routine)
  const classwiseRoutineGroups = useMemo(() => {
    const map = new Map();
    routineItems.forEach(it => {
      if (rtFilterCls !== "সব" && it.cls !== rtFilterCls) return;
      if (rtFilterSec !== "সব শাখা" && it.section && it.section !== "সব শাখা" && it.section !== rtFilterSec) return;
      if (!map.has(it.cls)) map.set(it.cls, []);
      map.get(it.cls).push(it);
    });
    const ordered = [];
    classOptions.forEach(cls => {
      if (map.has(cls)) ordered.push({ cls, rows: map.get(cls) });
    });
    map.forEach((rows, cls) => {
      if (!classOptions.includes(cls)) ordered.push({ cls, rows });
    });
    return ordered;
  }, [routineItems, rtFilterCls, rtFilterSec, classOptions]);

  const nextExamDate = isoDate => {
    let nextD = addDaysIso(isoDate || yearToday(curYr), 1);
    if (rtSkipWeekend) {
      let guard = 0;
      while (guard < 6) {
        const wd = new Date(nextD + "T00:00:00").getDay();
        if (wd === 5 || wd === 6) nextD = addDaysIso(nextD, 1);
        else break;
        guard++;
      }
    }
    return nextD;
  };

  const toggleMasterRtClass = clsName => {
    setMasterRtClasses(prev =>
      prev.includes(clsName) ? prev.filter(c => c !== clsName) : [...prev, clsName]
    );
  };

  // Sequential Class-by-Class Master Routine Add (same date stays pinned -> advances to next class!)
  const addSingleMasterEntry = (advanceDateAfter = false) => {
    if (!rtDate) { toast(L("পরীক্ষার তারিখ দিন", "Select an exam date"), true); return; }
    if (!rtCls) { toast(L("শ্রেণি নির্বাচন করুন", "Select a class"), true); return; }
    const isHol = rtEntryType === "holiday";
    const subName = isHol ? "ছুটি" : (rtCustomSubject.trim() || rtSubject.trim());
    if (!subName) {
      toast(L("বিষয়ের নাম নির্বাচন বা লিখুন, অথবা 'ছুটি' নির্বাচন করুন", "Select/enter a subject or choose Holiday"), true);
      return;
    }

    const duplicate = routineItems.find(
      r =>
        r.cls === rtCls &&
        (r.section || "সব শাখা") === (rtSection || "সব শাখা") &&
        r.date === rtDate &&
        (r.startTime || "10:00") === (rtStart || "10:00") &&
        r.subject === subName
    );
    if (duplicate) {
      toast(
        L("এই তারিখ, শ্রেণি, শাখা ও সময়ের জন্য এটি ইতিমধ্যেই যুক্ত আছে", "Already added for this date, class, section & time"),
        true
      );
      return;
    }

    const newRow = {
      id: makeId("rt"),
      cls: rtCls,
      section: rtSection || "সব শাখা",
      date: rtDate,
      startTime: rtStart || "10:00",
      endTime: rtEnd || "13:00",
      subject: subName,
      isHoliday: isHol,
      note: rtNote.trim(),
    };

    updateActivePlan(p => ({ ...p, routineItems: [...(p.routineItems || []), newRow] }));
    if (!masterRtClasses.includes(rtCls)) {
      setMasterRtClasses(prev => [...prev, rtCls]);
    }

    setRtCustomSubject("");
    setRtNote("");
    setRtEntryType("exam");
    setRtSection("সব শাখা");

    if (advanceDateAfter) {
      setRtDate(nextExamDate(rtDate));
      if (classOptions.length > 0) setRtCls(classOptions[0]);
      toast(
        L(
          `${tClass(rtCls, "bn")} (${rtSection === "সব শাখা" ? "সব শাখা" : tSection(rtSection, "bn")}) যুক্ত হয়েছে — পরবর্তী তারিখে প্রস্তুত!`,
          `Added ${tClass(rtCls, "en")} — ready for next date!`
        )
      );
    } else {
      // Advance to next class on the SAME date so admin can quickly set Play -> 1st -> 2nd -> 3rd
      const curIdx = classOptions.indexOf(rtCls);
      if (curIdx >= 0 && curIdx + 1 < classOptions.length) {
        setRtCls(classOptions[curIdx + 1]);
      }
      toast(
        L(
          `${fmtDate(rtDate, "bn")} তারিখে ${tClass(rtCls, "bn")} (${rtSection === "সব শাখা" ? "সব শাখা" : tSection(rtSection, "bn")}) যুক্ত হয়েছে — পরবর্তী শ্রেণি বাছুন`,
          `Added ${tClass(rtCls, "en")} on ${fmtDate(rtDate, "en")} — select next class`
        )
      );
    }
  };

  const autoGenerateMasterRoutine = () => {
    if (!allowEdit) return;
    if (masterRtClasses.length === 0) {
      toast(L("অন্তত একটি শ্রেণি নির্বাচন করুন", "Select at least one class"), true);
      return;
    }
    const existing = activePlan?.routineItems || [];
    const created = [];
    const startCursor = rtDate || yearToday(curYr);

    const classQueues = masterRtClasses.map(clsName => {
      const subs = getSubjectsForClass(clsName, "সব শাখা");
      const existingSubs = new Set(
        existing
          .filter(r => r.cls === clsName && !isHolidayRoutineRow(r))
          .map(r => r.subject)
      );
      return {
        clsName,
        pending: subs.filter(s => !existingSubs.has(s)),
      };
    });

    const maxRounds = Math.max(0, ...classQueues.map(q => q.pending.length));
    if (maxRounds === 0) {
      toast(
        L("নির্বাচিত শ্রেণিগুলোর সব বিষয় ইতিমধ্যেই মাস্টার রুটিনে যুক্ত আছে", "All subjects of selected classes are already scheduled")
      );
      return;
    }

    let cursor = startCursor;
    for (let round = 0; round < maxRounds; round++) {
      if (rtSkipWeekend) {
        let guard = 0;
        while (guard < 6) {
          const wd = new Date(cursor + "T00:00:00").getDay();
          if (wd === 5 || wd === 6) cursor = addDaysIso(cursor, 1);
          else break;
          guard++;
        }
      }
      classQueues.forEach(q => {
        const subName = q.pending[round];
        if (!subName) return;
        created.push({
          id: makeId("rt"),
          cls: q.clsName,
          section: "সব শাখা",
          date: cursor,
          startTime: rtStart || "10:00",
          endTime: rtEnd || "13:00",
          subject: subName,
          isHoliday: false,
          note: "",
        });
      });
      cursor = addDaysIso(cursor, 1);
    }

    updateActivePlan(p => ({ ...p, routineItems: [...(p.routineItems || []), ...created] }));
    toast(
      L(
        `${fmtNum(masterRtClasses.length, "bn")}টি শ্রেণির মোট ${fmtNum(created.length, "bn")}টি বিষয়ের মাস্টার রুটিন তৈরি হয়েছে! নিচে থেকে তারিখ/বিষয় এডিট করতে পারবেন।`,
        `Generated Master Routine (${created.length} entries across ${masterRtClasses.length} classes)! You can edit any cell anytime.`
      )
    );
  };

  const openEntryModal = (opts = {}) => {
    if (!allowEdit) return;
    const cls = opts.cls || classOptions[0] || "";
    const isHol = Boolean(opts.isHoliday || isHolidayRoutineRow(opts));
    setEditingMatrixCell({
      rowId: opts.rowId || null,
      date: opts.date || rtDate || yearToday(curYr),
      startTime: opts.startTime || rtStart || "10:00",
      endTime: opts.endTime || rtEnd || "13:00",
      cls,
      section: opts.section || "সব শাখা",
      isHoliday: isHol,
      subject: isHol ? "ছুটি" : (opts.subject || ""),
      note: opts.note || "",
    });
  };

  const saveMatrixCellEdit = (openAnotherOnSameDate = false) => {
    if (!allowEdit || !editingMatrixCell) return;
    if (!editingMatrixCell.date) { toast(L("তারিখ দিন", "Select a date"), true); return; }
    if (!editingMatrixCell.cls) { toast(L("শ্রেণি নির্বাচন করুন", "Select a class"), true); return; }
    const isHol = Boolean(editingMatrixCell.isHoliday);
    const subName = isHol ? "ছুটি" : (editingMatrixCell.subject || "").trim();
    const noteVal = (editingMatrixCell.note || "").trim();
    const secVal = editingMatrixCell.section || "সব শাখা";

    updateActivePlan(p => {
      const list = p.routineItems || [];
      if (editingMatrixCell.rowId) {
        if (!subName) {
          if (!allowDelete) return p;
          return { ...p, routineItems: list.filter(r => r.id !== editingMatrixCell.rowId) };
        }
        return {
          ...p,
          routineItems: list.map(r =>
            r.id === editingMatrixCell.rowId
              ? {
                  ...r,
                  date: editingMatrixCell.date,
                  startTime: editingMatrixCell.startTime || "10:00",
                  endTime: editingMatrixCell.endTime || "13:00",
                  cls: editingMatrixCell.cls,
                  section: secVal,
                  isHoliday: isHol,
                  subject: subName,
                  note: noteVal,
                }
              : r
          ),
        };
      }
      if (!subName) return p;
      return {
        ...p,
        routineItems: [
          ...list,
          {
            id: makeId("rt"),
            cls: editingMatrixCell.cls,
            section: secVal,
            date: editingMatrixCell.date,
            startTime: editingMatrixCell.startTime || "10:00",
            endTime: editingMatrixCell.endTime || "13:00",
            isHoliday: isHol,
            subject: subName,
            note: noteVal,
          },
        ],
      };
    });

    if (openAnotherOnSameDate) {
      setEditingMatrixCell(prev => ({
        rowId: null,
        date: prev.date,
        startTime: prev.startTime,
        endTime: prev.endTime,
        cls: prev.cls,
        section: "সব শাখা",
        isHoliday: false,
        subject: "",
        note: "",
      }));
      toast(L("সংরক্ষণ হয়েছে — এই তারিখে নতুন এন্ট্রি লিখুন", "Saved — add another entry for this date"));
    } else {
      setEditingMatrixCell(null);
      toast(L("মাস্টার ও ক্লাস ওয়াইজ রুটিন আপডেট হয়েছে", "Master & Class-wise Routine updated"));
    }
  };

  const saveSlotDateTimeEdit = () => {
    if (!allowEdit || !editingSlotTime) return;
    if (!editingSlotTime.date) { toast(L("নতুন তারিখ দিন", "Enter a date"), true); return; }
    updateActivePlan(p => ({
      ...p,
      routineItems: (p.routineItems || []).map(r => {
        if (
          (r.date || "") === editingSlotTime.origDate &&
          (r.startTime || "10:00") === editingSlotTime.origStart &&
          (r.endTime || "13:00") === editingSlotTime.origEnd
        ) {
          return {
            ...r,
            date: editingSlotTime.date,
            startTime: editingSlotTime.startTime || "10:00",
            endTime: editingSlotTime.endTime || "13:00",
          };
        }
        return r;
      }),
    }));
    setEditingSlotTime(null);
    toast(L("তারিখ ও সময় আপডেট হয়েছে", "Slot date & time updated"));
  };

  const deleteMasterDateSlot = slot => {
    if (!allowDelete) return;
    updateActivePlan(p => ({
      ...p,
      routineItems: (p.routineItems || []).filter(
        r =>
          !(
            (r.date || "") === slot.date &&
            (r.startTime || "10:00") === slot.startTime &&
            (r.endTime || "13:00") === slot.endTime
          )
      ),
    }));
    toast(L("তারিখ স্লটটি মাস্টার রুটিন থেকে সরানো হয়েছে", "Date slot removed from Master Routine"));
  };

  const updateRoutineRowField = (rowId, field, value) => {
    if (!allowEdit) return;
    updateActivePlan(p => ({
      ...p,
      routineItems: (p.routineItems || []).map(r => (r.id === rowId ? { ...r, [field]: value } : r)),
    }));
  };

  const deleteRoutineRow = rowId => {
    if (!allowDelete) return;
    updateActivePlan(p => ({
      ...p,
      routineItems: (p.routineItems || []).filter(r => r.id !== rowId),
    }));
  };

  // Actions: Student Selection
  const toggleStudentSel = sid => {
    setSelectedStudentIds(prev => (prev.includes(sid) ? prev.filter(x => x !== sid) : [...prev, sid]));
  };

  const selectAllFiltered = () => {
    setSelectedStudentIds(filteredStep3Students.map(s => s.id));
  };

  const selectUnassignedFiltered = () => {
    setSelectedStudentIds(filteredStep3Students.filter(s => !allocByStudentId.has(s.id)).map(s => s.id));
  };

  const selectByRollRange = () => {
    const fromN = Number(rollFrom);
    const toN = Number(rollTo);
    if (Number.isNaN(fromN) && Number.isNaN(toN)) return;
    const minR = rollFrom.trim() ? fromN : -Infinity;
    const maxR = rollTo.trim() ? toN : Infinity;
    const matched = filteredStep3Students
      .filter(s => {
        const r = Number(s.roll) || 0;
        return r >= minR && r <= maxR;
      })
      .map(s => s.id);
    setSelectedStudentIds(matched);
    toast(L(
      `রোল রেঞ্জ অনুযায়ী ${fmtNum(matched.length, "bn")} জন শিক্ষার্থী সিলেক্ট হয়েছে`,
      `Selected ${matched.length} student(s) in roll range`
    ));
  };

  // Actions: Rooms
  const addNewRoom = () => {
    if (!allowEdit) return;
    const rNo = roomForm.roomNo.trim();
    if (!rNo) { toast(L("রুম নং লিখুন", "Enter a room number"), true); return; }
    if (rooms.some(r => r.roomNo === rNo)) {
      toast(L("এই রুম নং ইতিমধ্যেই আছে", "This room number already exists"), true);
      return;
    }
    const newRm = {
      id: makeId("rm"),
      roomNo: rNo,
      title: roomForm.title.trim() || L(`কক্ষ ${rNo}`, `Room ${rNo}`),
      capacity: Math.max(1, Number(roomForm.capacity) || 30),
      cols: Math.min(6, Math.max(1, Number(roomForm.cols) || 3)),
    };
    updateActivePlan(p => ({ ...p, rooms: [...(p.rooms || defaultRoomsList()), newRm] }));
    setTargetRoomNo(rNo);
    setRoomForm({ roomNo: "", title: "", capacity: "30", cols: "3" });
    setShowAddRoom(false);
    toast(L(`রুম "${rNo}" যোগ হয়েছে`, `Room "${rNo}" added`));
  };

  // Primary Action: GENERATE Seat Plan, Seat Tags & Attendance Sheets!
  const handleGenerateSeatPlan = () => {
    if (!allowEdit) return;
    const finalRoom = (customRoomNo.trim() || targetRoomNo || "").trim();
    if (!finalRoom) {
      toast(L("প্রথমে রুম নং নির্বাচন বা লিখুন", "Please select or enter a Room No"), true);
      return;
    }
    if (selectedStudentIds.length === 0) {
      toast(L("অন্তত একজন শিক্ষার্থী নির্বাচন করুন (সব বা একক সিলেকশন)", "Please select at least one student"), true);
      return;
    }

    const selectedSet = new Set(selectedStudentIds);
    const chosenStudents = filteredStep3Students.filter(s => selectedSet.has(s.id));
    if (chosenStudents.length === 0) {
      toast(L("নির্বাচিত শ্রেণি/শাখার কোনো শিক্ষার্থী পাওয়া যায়নি", "No matching selected students found"), true);
      return;
    }

    updateActivePlan(prevPlan => {
      const prevRooms = Array.isArray(prevPlan.rooms) && prevPlan.rooms.length > 0 ? prevPlan.rooms : defaultRoomsList();
      const nextRooms = prevRooms.some(r => r.roomNo === finalRoom)
        ? prevRooms
        : [...prevRooms, { id: makeId("rm"), roomNo: finalRoom, title: `কক্ষ ${finalRoom}`, capacity: Math.max(30, chosenStudents.length), cols: 3 }];

      const prevAllocs = Array.isArray(prevPlan.seatAllocations) ? prevPlan.seatAllocations : [];

      // Remove chosen students from previous rooms, AND if replace mode clear the target room first
      const remainingAllocs = prevAllocs.filter(a => {
        if (selectedSet.has(a.studentId)) return false;
        if (roomAssignMode === "replace" && a.roomNo === finalRoom) return false;
        return true;
      });

      const existingInTarget = remainingAllocs
        .filter(a => a.roomNo === finalRoom)
        .sort((a, b) => (+a.seatNo || 0) - (+b.seatNo || 0));

      const others = remainingAllocs.filter(a => a.roomNo !== finalRoom);

      const newItems = chosenStudents.map(s => ({
        id: makeId("seat"),
        studentId: s.id,
        roomNo: finalRoom,
        seatNo: 0,
        cls: s.cls,
        section: s.section || "ক",
        roll: s.roll,
        name: s.name,
        photo: s.photo || "",
      }));

      let combinedRoomList = [...existingInTarget, ...newItems];
      if (interleaveOnGenerate) {
        combinedRoomList = interleaveStudentsByClass(combinedRoomList);
      }

      const renumberedRoom = combinedRoomList.map((item, idx) => ({
        ...item,
        roomNo: finalRoom,
        seatNo: idx + 1,
      }));

      return {
        ...prevPlan,
        rooms: nextRooms,
        seatAllocations: [...others, ...renumberedRoom],
      };
    });

    if (customRoomNo.trim()) {
      setTargetRoomNo(finalRoom);
      setCustomRoomNo("");
    }
    setSelectedStudentIds([]);
    setViewRoomFilter(finalRoom);
    setSubTab("seatplan");
    toast(L(
      `রুম "${finalRoom}"-এ ${fmtNum(chosenStudents.length, "bn")} জন শিক্ষার্থীর সীট প্লান, সীট ট্যাগ ও হাজিরা শীট তৈরি হয়েছে!`,
      `Generated Seat Plan, Seat Tags & Attendance Sheet for ${chosenStudents.length} student(s) in Room "${finalRoom}"!`
    ));
  };

  const removeSelectedFromRooms = () => {
    if (!allowDelete || selectedStudentIds.length === 0) return;
    const remSet = new Set(selectedStudentIds);
    updateActivePlan(prevPlan => {
      const kept = (prevPlan.seatAllocations || []).filter(a => !remSet.has(a.studentId));
      // Re-number seats per room cleanly
      const byRoom = new Map();
      kept.forEach(a => {
        if (!byRoom.has(a.roomNo)) byRoom.set(a.roomNo, []);
        byRoom.get(a.roomNo).push(a);
      });
      const renumbered = [];
      byRoom.forEach(arr => {
        arr.sort((a, b) => (+a.seatNo || 0) - (+b.seatNo || 0)).forEach((item, i) => {
          renumbered.push({ ...item, seatNo: i + 1 });
        });
      });
      return { ...prevPlan, seatAllocations: renumbered };
    });
    setSelectedStudentIds([]);
    toast(L("নির্বাচিত শিক্ষার্থীদের রুম বরাদ্দ সরানো হয়েছে", "Removed selected students from room assignments"));
  };

  const clearRoomAllocations = roomNo => {
    if (!allowDelete) return;
    updateActivePlan(p => ({
      ...p,
      seatAllocations: (p.seatAllocations || []).filter(a => a.roomNo !== roomNo),
    }));
    toast(L(`রুম "${roomNo}" খালি করা হয়েছে`, `Cleared Room "${roomNo}"`));
  };

  const removeSingleAllocation = studentId => {
    if (!allowDelete) return;
    updateActivePlan(p => {
      const target = (p.seatAllocations || []).find(a => a.studentId === studentId);
      const rNo = target?.roomNo;
      const kept = (p.seatAllocations || []).filter(a => a.studentId !== studentId);
      let seatCounter = 0;
      const updated = kept.map(a => {
        if (a.roomNo !== rNo) return a;
        seatCounter++;
        return { ...a, seatNo: seatCounter };
      });
      return { ...p, seatAllocations: updated };
    });
  };

  // Filtered views for Seat Plan / Seat Tags / Attendance Sheet
  const visibleRoomNos = useMemo(() => {
    const activeRooms = Array.from(allocationsByRoom.keys());
    if (viewRoomFilter === "সব") return activeRooms;
    return activeRooms.filter(r => r === viewRoomFilter);
  }, [allocationsByRoom, viewRoomFilter]);

  const filteredTags = useMemo(() => {
    return allocations
      .filter(a => {
        if (viewRoomFilter !== "সব" && a.roomNo !== viewRoomFilter) return false;
        if (tagClsFilter !== "সব" && a.cls !== tagClsFilter) return false;
        if (tagSecFilter !== "সব" && (a.section || "ক") !== tagSecFilter) return false;
        return true;
      })
      .slice()
      .sort((a, b) => {
        const rCmp = String(a.roomNo || "").localeCompare(String(b.roomNo || ""), "bn");
        if (rCmp !== 0) return rCmp;
        return (+a.seatNo || 0) - (+b.seatNo || 0);
      });
  }, [allocations, viewRoomFilter, tagClsFilter, tagSecFilter]);

  // Attendance Sheet groups (By Room + Class + Section, OR Room, OR Class + Section)
  const attendanceGroups = useMemo(() => {
    const list = allocations.filter(a => {
      if (viewRoomFilter !== "সব" && a.roomNo !== viewRoomFilter) return false;
      if (attClsFilter !== "সব" && a.cls !== attClsFilter) return false;
      if (attSecFilter !== "সব" && (a.section || "ক") !== attSecFilter) return false;
      return true;
    });
    const map = new Map();
    list.forEach(a => {
      const sec = a.section || "ক";
      let key = "";
      if (attGroupBy === "room-cls-sec") key = `${a.roomNo}|||${a.cls}|||${sec}`;
      else if (attGroupBy === "room") key = `${a.roomNo}|||ALL|||ALL`;
      else key = `ALL|||${a.cls}|||${sec}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          roomNo: attGroupBy === "cls-sec" ? "" : a.roomNo,
          cls: attGroupBy === "room" ? "" : a.cls,
          section: attGroupBy === "room" ? "" : sec,
          students: [],
        });
      }
      map.get(key).students.push(a);
    });
    const groups = Array.from(map.values());
    groups.forEach(g => {
      g.students.sort((a, b) => {
        if (attGroupBy === "room") return (+a.seatNo || 0) - (+b.seatNo || 0);
        return (+a.roll || 0) - (+b.roll || 0);
      });
      // Resolve routine exams for this group
      if (g.cls) {
        g.exams = getRoutineForClassSection(g.cls, g.section);
      } else {
        // Room contains potentially multiple classes -> collect union of all classes' non-holiday exam rows sorted by date+subject
        const roomClasses = new Set(g.students.map(s => `${s.cls}||${s.section || "ক"}`));
        const seenEx = new Set();
        const combined = [];
        examRoutineItems.forEach(it => {
          const matches = Array.from(roomClasses).some(rc => {
            const [rcCls, rcSec] = rc.split("||");
            return it.cls === rcCls && (!it.section || it.section === "সব শাখা" || it.section === rcSec);
          });
          if (!matches) return;
          const exKey = `${it.date}||${it.subject}`;
          if (!seenEx.has(exKey)) {
            seenEx.add(exKey);
            combined.push(it);
          }
        });
        g.exams = combined;
      }
    });
    return groups;
  }, [allocations, viewRoomFilter, attClsFilter, attSecFilter, attGroupBy, examRoutineItems]);

  // Admit Card students filtered by Class, Section, Scope & Search
  const admitStudents = useMemo(() => {
    const q = admitSearch.trim().toLowerCase();
    return visibleStudents
      .filter(s => {
        if (admitCls && admitCls !== "সব" && s.cls !== admitCls) return false;
        const sec = s.section || "ক";
        if (admitSec && admitSec !== "সব শাখা" && sec !== admitSec) return false;
        if (admitScope === "seated" && !allocByStudentId.has(s.id)) return false;
        if (q) {
          return (
            (s.name || "").toLowerCase().includes(q) ||
            (s.nameEn || "").toLowerCase().includes(q) ||
            String(s.roll || "").toLowerCase().includes(q) ||
            String(s.studentUserId || "").toLowerCase().includes(q)
          );
        }
        return true;
      })
      .slice()
      .sort((a, b) => {
        const clsA = classOptions.indexOf(a.cls);
        const clsB = classOptions.indexOf(b.cls);
        if (clsA !== clsB) {
          if (clsA === -1) return 1;
          if (clsB === -1) return -1;
          return clsA - clsB;
        }
        const secCmp = String(a.section || "").localeCompare(String(b.section || ""), "bn");
        if (secCmp !== 0) return secCmp;
        return (+a.roll || 0) - (+b.roll || 0);
      });
  }, [visibleStudents, admitCls, admitSec, admitScope, admitSearch, allocByStudentId, classOptions]);

  // Print & Download HTML helpers
  const triggerPrint = () => {
    setSinglePrintAdmitId("");
    document.body.classList.add("printing-seatplan");
    const cleanup = () => {
      document.body.classList.remove("printing-seatplan");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 80);
  };

  const triggerSingleAdmitPrint = studentId => {
    setSinglePrintAdmitId(studentId);
    document.body.classList.add("printing-seatplan");
    const cleanup = () => {
      document.body.classList.remove("printing-seatplan");
      setSinglePrintAdmitId("");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 90);
  };

  const downloadSectionHtml = (selector, filenameSlug, landscape = false) => {
    const area = document.querySelector(selector);
    if (!area) return;
    const schoolName = (settings && settings.name) || L("আমার স্কুল", "My School");
    const examTitle = activePlan?.name || L("পরীক্ষা", "Exam");
    const rawContent = selector.startsWith("#esp-admit-") ? area.outerHTML : area.innerHTML;
    const bodyHtml = translateHtmlFragment(rawContent, lang);
    const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(schoolName)} — ${escapeHtml(examTitle)}</title>
<link href="https://fonts.maateen.me/solaiman-lipi/font.css" rel="stylesheet" />
<link href="https://fonts.maateen.me/kalpurush/font.css" rel="stylesheet" />
<style>
  @page{size:${landscape ? "A4 landscape" : "A4 portrait"};margin:8mm}
  *{box-sizing:border-box}
  body{font-family:'SutonnyOMJ','SolaimanLipi','Kalpurush','Noto Serif Bengali',sans-serif;color:#111;margin:0;padding:10px;background:#fff;font-size:12.5px}
  h1,h2,h3,h4{margin:0 0 4px;color:#111;font-weight:700}
  .no-print,button,select,input{display:none!important}
  .esp-sheet-card{border:1.5px solid #1e293b;border-radius:8px;padding:12px;margin-bottom:16px;page-break-inside:avoid;break-inside:avoid;background:#fff}
  .esp-room-head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1e293b;padding-bottom:8px;margin-bottom:10px}
  .esp-desk-grid{display:grid;gap:8px;grid-template-columns:repeat(var(--cols,3),1fr)}
  .esp-desk-card{border:1.5px solid #64748b;border-radius:7px;padding:7px;display:flex;gap:8px;align-items:center;background:#fafcfb;page-break-inside:avoid}
  .esp-desk-ava{width:38px;height:42px;border-radius:6px;object-fit:cover;border:1px solid #94a3b8;background:#e2efe3;color:#123f24;display:flex;align-items:center;justify-content:center;font-weight:700;flex:none;overflow:hidden}
  .esp-desk-ava img{width:100%;height:100%;object-fit:cover;display:block}
  .esp-tag-grid{display:grid;grid-template-columns:repeat(var(--tag-cols,3),1fr);gap:10px}
  .esp-seat-tag{border:1.8px dashed #123f24;border-radius:8px;overflow:hidden;page-break-inside:avoid;break-inside:avoid;background:#fff}
  .esp-tag-top{background:#123f24;color:#fff;padding:6px 8px;display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:700}
  .esp-tag-body{padding:9px;display:flex;gap:9px;align-items:center}
  .esp-tag-photo{width:54px;height:62px;border-radius:6px;border:1.5px solid #1d6b3c;overflow:hidden;background:#edf1e6;color:#123f24;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700;flex:none}
  .esp-tag-photo img{width:100%;height:100%;object-fit:cover;display:block}
  .esp-tag-foot{background:#f1f5f9;border-top:1px solid #cbd5e1;padding:4px 8px;display:flex;justify-content:space-between;font-size:10.5px;font-weight:700}
  table{width:100%;border-collapse:collapse;font-size:11.5px;margin-top:6px}
  th,td{border:1px solid #334155;padding:5px 6px;text-align:left;vertical-align:middle}
  th{background:#f1f5f9;font-weight:700;text-align:center}
  .esp-sig-cell{min-width:95px;height:34px;text-align:center}
  .esp-att-photo{width:28px;height:30px;border-radius:4px;object-fit:cover;display:inline-flex;align-items:center;justify-content:center;background:#e2efe3;color:#123f24;font-weight:700;overflow:hidden;vertical-align:middle;margin-right:6px}
  .esp-att-photo img{width:100%;height:100%;object-fit:cover;display:block}
  .esp-sheet-foot{display:flex;justify-content:space-between;margin-top:18px;padding-top:8px;font-size:11.5px;font-weight:700}
  .esp-sig-line{border-top:1.5px solid #0f172a;padding-top:3px;min-width:150px;text-align:center}
  .pill{display:inline-block;padding:1px 6px;border-radius:4px;background:#e2efe3;color:#123f24;font-weight:700;font-size:10.5px}
  .esp-admit-list{display:grid;gap:14px}
  .esp-admit-card{border:2px solid #123f24;border-radius:10px;background:#fff;color:#18261a;padding:13px 15px;page-break-inside:avoid;break-inside:avoid}
  .esp-admit-head{display:flex;justify-content:space-between;align-items:center;gap:10px;border-bottom:2px solid #123f24;padding-bottom:8px;margin-bottom:10px}
  .esp-admit-brand{display:flex;align-items:center;gap:10px;flex:1}
  .esp-admit-logo{width:46px;height:46px;border-radius:8px;border:1.5px solid #1d6b3c;background:#f4f6f1;display:flex;align-items:center;justify-content:center;font-size:22px;overflow:hidden;flex:none}
  .esp-admit-logo img{width:100%;height:100%;object-fit:contain;display:block}
  .esp-admit-badge{display:inline-block;padding:3px 12px;border-radius:5px;background:#123f24;color:#fff;font-weight:800;font-size:12px;margin-top:3px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .esp-admit-profile{display:flex;gap:12px;align-items:flex-start;margin-bottom:10px}
  .esp-admit-photo{width:76px;height:88px;border-radius:8px;border:1.8px solid #1d6b3c;background:#edf1e6;color:#123f24;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:800;flex:none;overflow:hidden}
  .esp-admit-photo img{width:100%;height:100%;object-fit:cover;display:block}
  .esp-admit-info-grid{flex:1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
  .esp-admit-field{border:1px solid #d8dfd0;border-radius:6px;padding:4px 8px;background:#fafbf8}
  .esp-admit-field.wide{grid-column:span 2}
  .esp-admit-field small{display:block;font-size:10px;font-weight:700;color:#53634e;margin-bottom:1px}
  .esp-admit-field b{font-size:12px;color:#123f24}
  .esp-admit-routine-title{font-size:12px;font-weight:700;color:#123f24;margin:6px 0 4px;display:flex;justify-content:space-between;align-items:center}
  .esp-admit-table th{background:#e2efe3;color:#123f24;border:1px solid #94a3b8;padding:4px 6px;font-size:11px;text-align:left;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .esp-admit-table td{border:1px solid #cbd5e1;padding:4px 6px;font-size:11px}
  .esp-admit-note{margin-top:7px;padding:5px 8px;border-radius:5px;background:#f4f6f1;border:1px dashed #94a3b8;font-size:10.5px;color:#334155}
  .esp-admit-foot{display:flex;justify-content:space-between;align-items:flex-end;gap:14px;margin-top:20px;padding-top:4px;font-size:11px;font-weight:700}
  .esp-admit-sig-box{text-align:center;min-width:135px}
  .esp-admit-sig-img{max-height:28px;max-width:100px;object-fit:contain;display:block;margin:0 auto 2px}
  @media print{
    .esp-sheet-card{page-break-after:always}.esp-sheet-card:last-child{page-break-after:auto}
    .esp-admit-list.per-page-1 .esp-admit-card{page-break-after:always;break-after:page}
    .esp-admit-list.per-page-1 .esp-admit-card:last-child{page-break-after:auto;break-after:auto}
    .esp-admit-list.per-page-2 .esp-admit-card:nth-child(2n){page-break-after:always;break-after:page}
    .esp-admit-list.per-page-2 .esp-admit-card:last-child{page-break-after:auto;break-after:auto}
  }
</style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filenameSlug}-${curYr}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(L("প্রিন্ট উপযোগী HTML ফাইল ডাউনলোড হয়েছে", "Printable HTML file downloaded"));
  };

  // Exam campaign create / delete
  const handleCreateExam = e => {
    e.preventDefault();
    if (!allowEdit) return;
    const nm = newExamForm.name.trim();
    if (!nm) { toast(L("পরীক্ষার নাম লিখুন", "Enter exam name"), true); return; }
    const created = {
      id: makeId("exam"),
      year: curYr,
      name: nm,
      examType: newExamForm.examType,
      defaultStartTime: newExamForm.startTime || "10:00",
      defaultEndTime: newExamForm.endTime || "13:00",
      rooms: activePlan?.rooms ? JSON.parse(JSON.stringify(activePlan.rooms)) : defaultRoomsList(),
      routineItems: [],
      seatAllocations: [],
      updatedAt: new Date().toISOString(),
    };
    updateStore(prevStore => ({
      activePlanId: created.id,
      plans: [...prevStore.plans, created],
    }));
    setNewExamModal(false);
    setNewExamForm({ name: "", examType: "annual", startTime: "10:00", endTime: "13:00" });
    toast(L(`নতুন পরীক্ষা "${nm}" তৈরি হয়েছে`, `Created exam "${nm}"`));
  };

  const handleDeleteCurrentExam = () => {
    if (!allowDelete) return;
    if (examStore.plans.length <= 1) {
      updateActivePlan(p => ({ ...p, routineItems: [], seatAllocations: [] }));
      toast(L("পরীক্ষার রুটিন ও সীট প্লান রিসেট করা হয়েছে", "Exam routine & seat plan cleared"));
      return;
    }
    updateStore(prevStore => {
      const rem = prevStore.plans.filter(p => p.id !== activePlan.id);
      return {
        activePlanId: rem[0]?.id || "",
        plans: rem,
      };
    });
    toast(L("পরীক্ষাটি মুছে ফেলা হয়েছে", "Exam plan deleted"));
  };

  const singleRoutineRow = useMemo(() => {
    if (!examRoutineItems.length) return null;
    return examRoutineItems.find(r => r.id === attSingleRoutineId) || examRoutineItems[0];
  }, [examRoutineItems, attSingleRoutineId]);

  return (
    <div className="esp-root">
      {/* Page Title & Active Exam Campaign Selector */}
      <div className="routine-header no-print">
        <div>
          <h1 style={{ margin: 0 }}>🪑 {L("পরীক্ষার সীট প্লান ও রুটিন", "Exam Seat Plan & Routine")} ({fmtYear(curYr, lang)})</h1>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {activePlan?.id && (
            <EditHistoryBadge
              collectionKey="examSeatPlans"
              recordId={activePlan.id}
              label={activePlan.name || L("পরীক্ষার সীট প্লান", "Exam Seat Plan")}
              compact={false}
            />
          )}
          <select
            aria-label={L("পরীক্ষা নির্বাচন", "Select Exam")}
            style={{ width: "auto", minWidth: 210, fontWeight: 700 }}
            value={activePlan?.id || ""}
            onChange={e => updateStore(prev => ({ ...prev, activePlanId: e.target.value }))}
          >
            {examStore.plans.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <button
            type="button"
            className={`btn btn-sm ${subTab === "admit" ? "btn-brand" : "btn-accent"}`}
            onClick={() => setSubTab("admit")}
          >
            🎫 {L("অ্যাডমিট কার্ড", "Admit Card")}
          </button>
          {allowEdit && (
            <button type="button" className="btn btn-brand btn-sm" onClick={() => setNewExamModal(true)}>
              + {L("নতুন পরীক্ষা", "New Exam")}
            </button>
          )}
          {allowDelete && (
            <button type="button" className="btn btn-danger btn-sm" onClick={handleDeleteCurrentExam}>
              {examStore.plans.length > 1 ? L("পরীক্ষা মুছুন", "Delete Exam") : L("রিসেট", "Reset")}
            </button>
          )}
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="routine-kpis no-print">
        <div className="routine-kpi">
          <b className="tabular-nums">{fmtNum(routineItems.length, lang)}</b>
          <span>{L("মোট পরীক্ষার বিষয়/তারিখ", "Scheduled Exam Entries")}</span>
        </div>
        <div className="routine-kpi">
          <b className="tabular-nums">{fmtNum(allRoomNos.length, lang)}</b>
          <span>{L("মোট পরীক্ষার রুম", "Configured Exam Rooms")}</span>
        </div>
        <div className="routine-kpi ok">
          <b className="tabular-nums">{fmtNum(allocations.length, lang)}</b>
          <span>{L("সীট বরাদ্দকৃত শিক্ষার্থী", "Seated Students")}</span>
        </div>
        <div className="routine-kpi">
          <b className="tabular-nums">{fmtNum(allocationsByRoom.size, lang)}</b>
          <span>{L("সক্রিয় রুম সংখ্যা", "Active Rooms Assigned")}</span>
        </div>
        <div className="routine-kpi">
          <b className="tabular-nums">{fmtNum(Math.max(0, visibleStudents.length - allocations.length), lang)}</b>
          <span>{L("বরাদ্দ বাকি শিক্ষার্থী", "Unassigned Students")}</span>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="routine-nav-bar no-print">
        <div className="routine-tabs" ref={subTabsRef}>
          <button type="button" className={`routine-tab-btn${subTab === "routine" ? " on" : ""}`} onClick={() => setSubTab("routine")}>
            📅 {L("১. মাস্টার ও ক্লাস ওয়াইজ রুটিন", "1. Master & Class-wise Routine")}
          </button>
          <button type="button" className={`routine-tab-btn${subTab === "generator" ? " on" : ""}`} onClick={() => setSubTab("generator")}>
            ⚡ {L("২. শ্রেণি/শাখা/শিক্ষার্থী নির্বাচন ও জেনারেট", "2. Select Students & Generate")}
          </button>
          <button type="button" className={`routine-tab-btn${subTab === "seatplan" ? " on" : ""}`} onClick={() => setSubTab("seatplan")}>
            🗺 {L("৩. সীট প্লান", "3. Seat Plan")} ({fmtNum(allocationsByRoom.size, lang)})
          </button>
          <button type="button" className={`routine-tab-btn${subTab === "tags" ? " on" : ""}`} onClick={() => setSubTab("tags")}>
            🏷 {L("৪. সীট ট্যাগ (ছবিসহ)", "4. Seat Tags")} ({fmtNum(allocations.length, lang)})
          </button>
          <button type="button" className={`routine-tab-btn${subTab === "attendance" ? " on" : ""}`} onClick={() => setSubTab("attendance")}>
            📋 {L("৫. পরীক্ষা হাজিরা শীট", "5. Exam Attendance Sheet")}
          </button>
          <button type="button" className={`routine-tab-btn${subTab === "admit" ? " on" : ""}`} onClick={() => setSubTab("admit")}>
            🎫 {L("৬. অ্যাডমিট কার্ড", "6. Admit Card")}
          </button>
        </div>
      </div>

      {/* ================================================================
          TAB 1: প্রথমে মাস্টার পরীক্ষার রুটিন তৈরি ➔ তারপর ক্লাস ওয়াইজ রুটিন
      ================================================================ */}
      {subTab === "routine" && (
        <div style={{ display: "grid", gap: 14 }}>
          {/* Master-First -> Class-Wise Step Switcher */}
          <div className="card no-print" style={{ padding: "12px 16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div className="routine-tabs" ref={routineViewTabsRef}>
                <button
                  type="button"
                  className={`routine-tab-btn${routineView === "master" ? " on" : ""}`}
                  onClick={() => setRoutineView("master")}
                >
                  📋 {L("১. মাস্টার পরীক্ষার রুটিন", "1. Master Exam Routine")}
                </button>
                <button
                  type="button"
                  className={`routine-tab-btn${routineView === "classwise" ? " on" : ""}`}
                  onClick={() => setRoutineView("classwise")}
                >
                  🎓 {L("২. ক্লাস ওয়াইজ রুটিন", "2. Class-wise Routine")} ({fmtNum(classwiseRoutineGroups.length, lang)})
                </button>
              </div>
              <button type="button" className="btn btn-brand btn-sm" onClick={() => setSubTab("generator")}>
                {L("শিক্ষার্থী ও রুম নির্বাচন →", "Select Students & Room →")}
              </button>
            </div>
          </div>

          {/* ── STEP 1A: MASTER EXAM ROUTINE BUILDER & MATRIX ── */}
          {routineView === "master" && (
            <>
              {allowEdit && (
                <div className="card no-print">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
                    <div>
                      <h3 style={{ margin: 0 }}>📋 {L("মাস্টার পরীক্ষার রুটিন", "Master Exam Routine")}</h3>
                    </div>
                    <button
                      type="button"
                      className={`mini-btn ${showAutoGenPanel ? "active-chip" : ""}`}
                      onClick={() => setShowAutoGenPanel(v => !v)}
                    >
                      ⚡ {showAutoGenPanel ? L("অটো-জেনারেট বন্ধ", "Hide Auto-Generate") : L("অটো-জেনারেট ও শ্রেণি কলাম", "Auto-Generate & Columns")}
                    </button>
                  </div>

                  {/* Step A: Date & Time (pinned for adding multiple classes on the same date) */}
                  <div style={{ padding: 12, borderRadius: 10, background: "var(--surface2)", border: "1px solid var(--line)", marginBottom: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                      <b style={{ fontSize: 13, color: "var(--brand-dark)" }}>
                        📅 {L("তারিখ ও সময়", "Exam Date & Time")}
                      </b>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                        <button
                          type="button"
                          className="mini-btn"
                          onClick={() => setRtDate(nextExamDate(rtDate))}
                        >
                          {L("পরবর্তী তারিখ ➔", "Next Date ➔")}
                        </button>
                        <label style={{ display: "inline-flex", alignItems: "center", gap: 5, margin: 0, cursor: "pointer", fontSize: 12.5 }}>
                          <input type="checkbox" style={{ width: "auto", minHeight: "auto" }} checked={rtSkipWeekend} onChange={e => setRtSkipWeekend(e.target.checked)} />
                          {L("শুক্র ও শনি বাদ", "Skip Fri/Sat")}
                        </label>
                      </div>
                    </div>
                    <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
                      <Field label={L("পরীক্ষার তারিখ*", "Exam Date*")}>
                        <input type="date" value={rtDate} onChange={e => setRtDate(e.target.value)} />
                      </Field>
                      <Field label={L("শুরুর সময়", "Start Time")}>
                        <input type="time" value={rtStart} onChange={e => setRtStart(e.target.value)} />
                      </Field>
                      <Field label={L("শেষের সময়", "End Time")}>
                        <input type="time" value={rtEnd} onChange={e => setRtEnd(e.target.value)} />
                      </Field>
                    </div>
                  </div>

                  {/* Step B: Sequential Class -> Section -> Subject or Holiday */}
                  <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
                    <Field label={L("১. শ্রেণি নির্বাচন", "1. Select Class")}>
                      <select value={rtCls} onChange={e => setRtCls(e.target.value)}>
                        {classOptions.map(c => <option key={c} value={c}>{tClass(c, lang)}</option>)}
                      </select>
                    </Field>
                    <Field label={L("২. শাখা নির্বাচন", "2. Select Section")}>
                      <select value={rtSection} onChange={e => setRtSection(e.target.value)}>
                        <option value="সব শাখা">{L("সব শাখা", "All Sections")}</option>
                        {rtSections.map(s => <option key={s} value={s}>{tSection(s, lang)}</option>)}
                      </select>
                    </Field>
                    <Field label={L("৩. ধরন (পরীক্ষা / ছুটি)", "3. Type (Exam / Holiday)")}>
                      <select value={rtEntryType} onChange={e => setRtEntryType(e.target.value)}>
                        <option value="exam">📝 {L("পরীক্ষা (বিষয়)", "Exam (Subject)")}</option>
                        <option value="holiday">🏖 {L("ছুটি / পরীক্ষা নেই", "Holiday / Off")}</option>
                      </select>
                    </Field>
                    {rtEntryType === "exam" ? (
                      <>
                        <Field label={L("৪. বিষয় নির্বাচন", "4. Select Subject")}>
                          <select value={rtSubject} onChange={e => setRtSubject(e.target.value)}>
                            {rtSubjects.length === 0 && <option value="">{L("— বিষয় লিখুন —", "— Type subject —")}</option>}
                            {rtSubjects.map(s => <option key={s} value={s}>{tSubject(s, lang)}</option>)}
                          </select>
                        </Field>
                        <Field label={L("অথবা কাস্টম বিষয় লিখুন", "Or Custom Subject")}>
                          <input
                            value={rtCustomSubject}
                            onChange={e => setRtCustomSubject(e.target.value)}
                            placeholder={L("যেমন: ব্যবহারিক / মৌখিক", "e.g. Practical / Viva")}
                          />
                        </Field>
                      </>
                    ) : (
                      <Field label={L("ছুটির অবস্থা", "Holiday Status")}>
                        <div style={{ minHeight: 40, display: "flex", alignItems: "center", padding: "0 12px", borderRadius: 8, background: "#fef3c7", border: "1px solid #f59e0b", color: "#92400e", fontWeight: 700, fontSize: 13 }}>
                          🏖 {L("ছুটি / পরীক্ষা নেই", "Holiday / No Exam")}
                        </div>
                      </Field>
                    )}
                    <Field label={L("মন্তব্য / নোট (ঐচ্ছিক)", "Note (Optional)")}>
                      <input
                        value={rtNote}
                        onChange={e => setRtNote(e.target.value)}
                        placeholder={rtEntryType === "holiday" ? L("যেমন: পরীক্ষা বিরতি", "e.g. Exam Break") : L("যেমন: সৃজনশীল + MCQ", "e.g. Written + MCQ")}
                      />
                    </Field>
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 14 }}>
                    <button type="button" className="btn btn-brand" onClick={() => addSingleMasterEntry(false)}>
                      + {L("এই তারিখে যুক্ত করুন (পরবর্তী শ্রেণি)", "Add to Date & Next Class")}
                    </button>
                    <button type="button" className="btn btn-accent" onClick={() => addSingleMasterEntry(true)}>
                      + {L("যুক্ত করে পরবর্তী তারিখে যান ➔", "Add & Advance Date ➔")}
                    </button>
                    <span style={{ flex: 1 }} />
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRoutineView("classwise")}>
                      🎓 {L("ক্লাস ওয়াইজ রুটিন দেখুন →", "View Class-wise Routine →")}
                    </button>
                  </div>

                  {/* Live Summary of entries scheduled on selected date */}
                  <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 9, background: "var(--surface2)", border: "1px solid var(--line)" }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--brand-dark)", marginBottom: 6 }}>
                      📌 {L(
                        `${fmtDate(rtDate, "bn")} তারিখে মাস্টার রুটিনে যুক্ত হয়েছে (${fmtNum(sameDateEntries.length, "bn")}টি):`,
                        `Scheduled on ${fmtDate(rtDate, "en")} (${sameDateEntries.length}):`
                      )}
                    </div>
                    {sameDateEntries.length === 0 ? (
                      <div style={{ fontSize: 12.5, color: "var(--muted)" }}>
                        {L("এই তারিখে কোনো এন্ট্রি নেই।", "Nothing scheduled on this date.")}
                      </div>
                    ) : (
                      <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                        {sameDateEntries.map(it => {
                          const isHol = isHolidayRoutineRow(it);
                          return (
                            <span
                              key={it.id}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                padding: "5px 9px",
                                borderRadius: 8,
                                fontSize: 12.5,
                                background: isHol ? "#fef3c7" : "#eef6ee",
                                border: `1px solid ${isHol ? "#f59e0b" : "var(--brand)"}`,
                                color: isHol ? "#92400e" : "var(--brand-dark)",
                                fontWeight: 600,
                              }}
                            >
                              <span style={{ cursor: "pointer" }} onClick={() => openEntryModal(it)} title={L("এডিট করতে ক্লিক করুন", "Click to edit")}>
                                <b>{tClass(it.cls, lang)}</b> ({it.section === "সব শাখা" ? L("সব শাখা", "All Sec") : tSection(it.section, lang)}):{" "}
                                {isHol ? `🏖 ${L("ছুটি", "Holiday")}` : tSubject(it.subject, lang)}
                              </span>
                              <button
                                type="button"
                                style={{ border: "none", background: "transparent", cursor: "pointer", padding: "0 2px", fontSize: 13, color: "inherit", minHeight: "auto" }}
                                title={L("এডিট", "Edit")}
                                onClick={() => openEntryModal(it)}
                              >
                                ✎
                              </button>
                              {allowDelete && (
                                <button
                                  type="button"
                                  style={{ border: "none", background: "transparent", cursor: "pointer", padding: "0 2px", fontSize: 14, color: "#b91c1c", fontWeight: 700, minHeight: "auto" }}
                                  title={L("মুছুন", "Delete")}
                                  onClick={() => deleteRoutineRow(it.id)}
                                >
                                  ×
                                </button>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Optional Collapsible Multi-Class Column Selector & Auto-Generate */}
                  {showAutoGenPanel && (
                    <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: "#f8faf7", border: "1px dashed var(--brand)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                        <b style={{ fontSize: 13, color: "var(--brand-dark)" }}>
                          {L("মাস্টার রুটিনের কলাম শ্রেণি নির্বাচন ও এক-ক্লিক অটো-তৈরি:", "Master Table Class Columns & One-Click Auto-Fill:")}
                        </b>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button type="button" className="mini-btn" onClick={() => setMasterRtClasses(classOptions.slice())}>
                            {L("সব শ্রেণি", "All Classes")}
                          </button>
                          <button type="button" className="mini-btn" onClick={() => setMasterRtClasses([])}>
                            {L("ক্লিয়ার", "Clear")}
                          </button>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                        {classOptions.map(c => {
                          const checked = masterRtClasses.includes(c);
                          return (
                            <button
                              key={c}
                              type="button"
                              className={`mini-btn ${checked ? "active-chip" : ""}`}
                              onClick={() => toggleMasterRtClass(c)}
                            >
                              {checked ? "✓ " : ""}{tClass(c, lang)}
                            </button>
                          );
                        })}
                      </div>
                      <button type="button" className="btn btn-accent btn-sm" onClick={autoGenerateMasterRoutine}>
                        ⚡ {L("নির্বাচিত সব শ্রেণির বিষয় দিয়ে মাস্টার রুটিন অটো-তৈরি করুন", "Auto-Generate Master Routine for Selected Classes")}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Master Routine Print Sheet (Unified Multi-Class Matrix) */}
              <div className="card esp-print-area">
                <div className="toolbar no-print">
                  <span style={{ fontWeight: 700, color: "var(--brand-dark)", fontSize: 14 }}>
                    📋 {L("মাস্টার পরীক্ষার রুটিন (যেকোনো ঘরে ক্লিক করে এডিট/যোগ/ডিলিট করুন)", "Master Exam Routine (Click any cell to Edit/Add/Delete)")}
                  </span>
                  <span className="sp" />
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRoutineView("classwise")}>
                    🎓 {L("ক্লাস ওয়াইজ রুটিনে যান →", "Go to Class-wise Routine →")}
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={triggerPrint}>
                    🖨 {L("মাস্টার রুটিন প্রিন্ট", "Print Master Routine")}
                  </button>
                  <button
                    type="button"
                    className="btn btn-brand btn-sm"
                    onClick={() => downloadSectionHtml(".esp-print-area", `master-exam-routine-${activePlan?.id || "plan"}`, true)}
                  >
                    ⬇ {L("HTML ডাউনলোড", "Download HTML")}
                  </button>
                </div>

                <div className="esp-sheet-card" style={{ border: "none", padding: 0, margin: 0 }}>
                  <div style={{ textAlign: "center", borderBottom: "2px solid var(--ink)", paddingBottom: 10, marginBottom: 12 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)" }}>{settings?.name || L("আমার স্কুল", "My School")} · {settings?.address || ""}</div>
                    <h2 style={{ margin: "2px 0", fontSize: 21, color: "var(--brand-dark)" }}>
                      {activePlan?.name} — {L("মাস্টার পরীক্ষার রুটিন (সকল শ্রেণি)", "Master Exam Routine (All Classes)")} ({fmtYear(curYr, lang)})
                    </h2>
                  </div>

                  {masterRoutineSlots.length === 0 ? (
                    <div className="empty">
                      <b>{L("মাস্টার পরীক্ষার রুটিন খালি", "Master Exam Routine Empty")}</b>
                    </div>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>{L("তারিখ ও বার", "Date & Day")}</th>
                            <th>{L("সময়", "Time")}</th>
                            {masterRoutineColumns.map(cls => (
                              <th key={`mcol-${cls}`} style={{ textAlign: "center" }}>{tClass(cls, lang)}</th>
                            ))}
                            {(allowEdit || allowDelete) && <th className="no-print">{L("অ্যাকশন", "Action")}</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {masterRoutineSlots.map(slot => (
                            <tr key={slot.key}>
                              <td style={{ whiteSpace: "nowrap" }}>
                                <b>{fmtDate(slot.date, lang)}</b>
                                <div style={{ fontSize: 11.5, color: "var(--muted)" }}>{tDay(weekdayBnFromIso(slot.date), lang)}</div>
                                {allowEdit && (
                                  <button
                                    type="button"
                                    className="mini-btn no-print"
                                    style={{ marginTop: 4, minHeight: 24, padding: "1px 6px", fontSize: 11 }}
                                    onClick={() => setEditingSlotTime({
                                      origDate: slot.date,
                                      origStart: slot.startTime,
                                      origEnd: slot.endTime,
                                      date: slot.date,
                                      startTime: slot.startTime,
                                      endTime: slot.endTime,
                                    })}
                                  >
                                    ✎ {L("তারিখ/সময়", "Date/Time")}
                                  </button>
                                )}
                              </td>
                              <td style={{ whiteSpace: "nowrap", fontSize: 12.5 }}>
                                {formatTime12h(slot.startTime, lang)} — {formatTime12h(slot.endTime, lang)}
                              </td>
                              {masterRoutineColumns.map(cls => {
                                const cellRows = slot.byClass[cls] || [];
                                return (
                                  <td
                                    key={`mcell-${slot.key}-${cls}`}
                                    style={{
                                      textAlign: "center",
                                      background: cellRows.length > 0 ? "#fafcf9" : "transparent",
                                      minWidth: 125,
                                      verticalAlign: "middle",
                                    }}
                                  >
                                    {cellRows.length === 0 ? (
                                      allowEdit ? (
                                        <button
                                          type="button"
                                          className="mini-btn no-print"
                                          style={{ minHeight: 28, fontSize: 11.5, padding: "2px 8px" }}
                                          onClick={() => openEntryModal({ date: slot.date, startTime: slot.startTime, endTime: slot.endTime, cls })}
                                        >
                                          + {L("যুক্ত / ছুটি", "Add / Off")}
                                        </button>
                                      ) : "—"
                                    ) : (
                                      <div style={{ display: "grid", gap: 5 }}>
                                        {cellRows.map(r => {
                                          const isHol = isHolidayRoutineRow(r);
                                          return (
                                            <div
                                              key={r.id}
                                              onClick={() => { if (allowEdit) openEntryModal(r); }}
                                              title={allowEdit ? L("এডিট / ডিলিট করতে ক্লিক করুন", "Click to Edit / Delete") : ""}
                                              style={{
                                                cursor: allowEdit ? "pointer" : "default",
                                                padding: "4px 6px",
                                                borderRadius: 6,
                                                background: isHol ? "#fef3c7" : "#eef6ee",
                                                border: `1px solid ${isHol ? "#f59e0b" : "#cde3ce"}`,
                                              }}
                                            >
                                              <b style={{ color: isHol ? "#92400e" : "var(--brand-dark)", fontSize: 12.5 }}>
                                                {isHol ? `🏖 ${L("ছুটি", "Holiday")}` : tSubject(r.subject, lang)}
                                              </b>
                                              <div style={{ fontSize: 11, color: "var(--ink2)" }}>
                                                ({r.section === "সব শাখা" ? L("সব শাখা", "All Sec") : `${tSection(r.section, lang)} ${L("শাখা", "Sec")}`})
                                              </div>
                                              {r.note && <div style={{ fontSize: 10.5, color: "var(--muted)" }}>{r.note}</div>}
                                            </div>
                                          );
                                        })}
                                        {allowEdit && (
                                          <button
                                            type="button"
                                            className="mini-btn no-print"
                                            style={{ minHeight: 22, fontSize: 10.5, padding: "1px 6px", justifySelf: "center" }}
                                            onClick={() => openEntryModal({ date: slot.date, startTime: slot.startTime, endTime: slot.endTime, cls })}
                                          >
                                            + {L("আরও শাখা", "+ Section")}
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                );
                              })}
                              {(allowEdit || allowDelete) && (
                                <td className="no-print" style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                                  <div style={{ display: "grid", gap: 4 }}>
                                    {allowEdit && (
                                      <button
                                        type="button"
                                        className="mini-btn"
                                        onClick={() => {
                                          setRtDate(slot.date);
                                          setRtStart(slot.startTime);
                                          setRtEnd(slot.endTime);
                                          try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { try { window.scrollTo(0, 0); } catch {} }
                                          toast(L(`${fmtDate(slot.date, lang)} তারিখ উপরের ফরমে সেট হয়েছে`, `Set ${fmtDate(slot.date, lang)} in builder above`));
                                        }}
                                      >
                                        + {L("শ্রেণি যোগ", "Add Class")}
                                      </button>
                                    )}
                                    {allowDelete && (
                                      <button type="button" className="mini-btn red" onClick={() => deleteMasterDateSlot(slot)}>
                                        {L("স্লট মুছুন", "Delete Slot")}
                                      </button>
                                    )}
                                  </div>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="esp-sheet-foot">
                    <div className="esp-sig-line">{L("পরীক্ষা নিয়ন্ত্রক", "Exam Controller")}</div>
                    <div className="esp-sig-line">{L("প্রধান শিক্ষক / অধ্যক্ষ", "Head Teacher / Principal")}</div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ── STEP 1B: AUTO-DERIVED CLASS-WISE EXAM ROUTINE ── */}
          {routineView === "classwise" && (
            <div className="esp-print-area" style={{ display: "grid", gap: 14 }}>
              <div className="card no-print">
                <div className="toolbar" style={{ marginBottom: 0 }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRoutineView("master")}>
                    ← {L("ধাপ ১: মাস্টার রুটিন সম্পাদনা", "Step 1: Edit Master Routine")}
                  </button>
                  <select style={{ maxWidth: 185 }} value={rtFilterCls} onChange={e => setRtFilterCls(e.target.value)}>
                    <option value="সব">{L("সকল শ্রেণির রুটিন", "All Classes Routine")}</option>
                    {classOptions.map(c => <option key={c} value={c}>{tClass(c, lang)}</option>)}
                  </select>
                  <select style={{ maxWidth: 170 }} value={rtFilterSec} onChange={e => setRtFilterSec(e.target.value)}>
                    <option value="সব শাখা">{L("সকল শাখা", "All Sections")}</option>
                    {Array.from(new Set(classOptions.flatMap(c => getSectionsForClass(c)))).map(s => (
                      <option key={s} value={s}>{tSection(s, lang)}</option>
                    ))}
                  </select>
                  <span className="sp" />
                  <button type="button" className="btn btn-ghost btn-sm" onClick={triggerPrint}>
                    🖨 {L("ক্লাস ওয়াইজ রুটিন প্রিন্ট", "Print Class-wise Routine")}
                  </button>
                  <button
                    type="button"
                    className="btn btn-brand btn-sm"
                    onClick={() => downloadSectionHtml(".esp-print-area", `classwise-exam-routine-${activePlan?.id || "plan"}`, false)}
                  >
                    ⬇ {L("HTML ডাউনলোড", "Download HTML")}
                  </button>
                </div>
              </div>

              {routineItems.length === 0 ? (
                <div className="card empty">
                  <b>{L("মাস্টার পরীক্ষার রুটিন খালি", "Master Exam Routine Empty")}</b>
                  <button type="button" className="btn btn-brand" style={{ marginTop: 10 }} onClick={() => setRoutineView("master")}>
                    ← {L("মাস্টার পরীক্ষার রুটিন", "Go to Master Routine")}
                  </button>
                </div>
              ) : classwiseRoutineGroups.length === 0 ? (
                <div className="card empty">
                  <b>{L("কোনো রুটিন নেই", "No Routine Entries")}</b>
                </div>
              ) : (
                classwiseRoutineGroups.map(group => (
                  <div className="card esp-sheet-card" key={`cw-${group.cls}`}>
                    <div style={{ textAlign: "center", borderBottom: "2px solid var(--ink)", paddingBottom: 10, marginBottom: 12 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)" }}>{settings?.name || L("আমার স্কুল", "My School")} · {settings?.address || ""}</div>
                      <h2 style={{ margin: "2px 0", fontSize: 20, color: "var(--brand-dark)" }}>
                        {activePlan?.name} — {L("ক্লাস ওয়াইজ পরীক্ষার রুটিন", "Class-wise Exam Routine")} ({fmtYear(curYr, lang)})
                      </h2>
                      <div style={{ marginTop: 6 }}>
                        <span className="pill" style={{ fontSize: 13, padding: "4px 12px" }}>
                          {L("শ্রেণি:", "Class:")} {tClass(group.cls, lang)}
                        </span>
                      </div>
                    </div>

                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>{L("ক্র.নং", "SL")}</th>
                            <th>{L("তারিখ", "Date")}</th>
                            <th>{L("বার", "Day")}</th>
                            <th>{L("সময়", "Time")}</th>
                            <th>{L("শাখা", "Section")}</th>
                            <th>{L("বিষয় / অবস্থা", "Subject / Status")}</th>
                            <th>{L("মন্তব্য", "Note")}</th>
                            {(allowEdit || allowDelete) && <th className="no-print">{L("অ্যাকশন", "Action")}</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {group.rows.map((row, idx) => {
                            const isHol = isHolidayRoutineRow(row);
                            return (
                              <tr key={row.id} style={isHol ? { background: "#fffbeb" } : undefined}>
                                <td style={{ textAlign: "center" }}>{fmtNum(idx + 1, lang)}</td>
                                <td>
                                  {!allowEdit ? fmtDate(row.date, lang) : (
                                    <input
                                      type="date"
                                      style={{ minHeight: 34, padding: "4px 6px", fontSize: 13 }}
                                      value={row.date}
                                      onChange={e => updateRoutineRowField(row.id, "date", e.target.value)}
                                    />
                                  )}
                                </td>
                                <td>{tDay(weekdayBnFromIso(row.date), lang)}</td>
                                <td style={{ whiteSpace: "nowrap" }}>
                                  {isHol ? "—" : `${formatTime12h(row.startTime, lang)} — ${formatTime12h(row.endTime, lang)}`}
                                </td>
                                <td>{row.section === "সব শাখা" ? L("সব শাখা", "All Sections") : tSection(row.section, lang)}</td>
                                <td>
                                  {isHol ? (
                                    <span className="pill" style={{ background: "#fef3c7", color: "#92400e" }}>
                                      🏖 {L("ছুটি", "Holiday")}
                                    </span>
                                  ) : (
                                    <b>{tSubject(row.subject, lang)}</b>
                                  )}
                                </td>
                                <td>{row.note || "—"}</td>
                                {(allowEdit || allowDelete) && (
                                  <td className="no-print" style={{ whiteSpace: "nowrap" }}>
                                    {allowEdit && (
                                      <button type="button" className="mini-btn" style={{ marginRight: 5 }} onClick={() => openEntryModal(row)}>
                                        ✎ {L("এডিট", "Edit")}
                                      </button>
                                    )}
                                    {allowDelete && (
                                      <button type="button" className="mini-btn red" onClick={() => deleteRoutineRow(row.id)}>
                                        {L("মুছুন", "Delete")}
                                      </button>
                                    )}
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="esp-sheet-foot">
                      <div className="esp-sig-line">{L("শ্রেণি শিক্ষক", "Class Teacher")}</div>
                      <div className="esp-sig-line">{L("পরীক্ষা নিয়ন্ত্রক", "Exam Controller")}</div>
                      <div className="esp-sig-line">{L("প্রধান শিক্ষক / অধ্যক্ষ", "Head Teacher / Principal")}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Full Admin Edit / Add Entry Modal (Editable Date, Time, Class, Section, Subject or Holiday, Note) */}
          {editingMatrixCell && allowEdit && (
            <div className="modal-bg" onClick={() => setEditingMatrixCell(null)}>
              <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 500 }}>
                <h3 style={{ marginTop: 0 }}>
                  {editingMatrixCell.rowId
                    ? `✏ ${L("রুটিন এন্ট্রি এডিট করুন", "Edit Routine Entry")}`
                    : `+ ${L("নতুন পরীক্ষা / ছুটি যোগ করুন", "Add Exam / Holiday Entry")}`}
                </h3>
                <div className="form-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
                  <Field label={L("তারিখ*", "Date*")}>
                    <input
                      type="date"
                      value={editingMatrixCell.date}
                      onChange={e => setEditingMatrixCell(prev => ({ ...prev, date: e.target.value }))}
                    />
                  </Field>
                  <Field label={L("শ্রেণি*", "Class*")}>
                    <select
                      value={editingMatrixCell.cls}
                      onChange={e => {
                        const nextCls = e.target.value;
                        const secs = getSectionsForClass(nextCls);
                        setEditingMatrixCell(prev => ({
                          ...prev,
                          cls: nextCls,
                          section: prev.section === "সব শাখা" || secs.includes(prev.section) ? prev.section : "সব শাখা",
                        }));
                      }}
                    >
                      {classOptions.map(c => <option key={c} value={c}>{tClass(c, lang)}</option>)}
                    </select>
                  </Field>
                  <Field label={L("শুরুর সময়", "Start Time")}>
                    <input
                      type="time"
                      value={editingMatrixCell.startTime}
                      onChange={e => setEditingMatrixCell(prev => ({ ...prev, startTime: e.target.value }))}
                    />
                  </Field>
                  <Field label={L("শেষের সময়", "End Time")}>
                    <input
                      type="time"
                      value={editingMatrixCell.endTime}
                      onChange={e => setEditingMatrixCell(prev => ({ ...prev, endTime: e.target.value }))}
                    />
                  </Field>
                  <Field label={L("শাখা", "Section")}>
                    <select
                      value={editingMatrixCell.section}
                      onChange={e => setEditingMatrixCell(prev => ({ ...prev, section: e.target.value }))}
                    >
                      <option value="সব শাখা">{L("সব শাখা", "All Sections")}</option>
                      {getSectionsForClass(editingMatrixCell.cls).map(s => (
                        <option key={s} value={s}>{tSection(s, lang)}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label={L("ধরন", "Type")}>
                    <select
                      value={editingMatrixCell.isHoliday ? "holiday" : "exam"}
                      onChange={e => {
                        const hol = e.target.value === "holiday";
                        setEditingMatrixCell(prev => ({
                          ...prev,
                          isHoliday: hol,
                          subject: hol ? "ছুটি" : (prev.subject === "ছুটি" ? "" : prev.subject),
                        }));
                      }}
                    >
                      <option value="exam">📝 {L("পরীক্ষা", "Exam")}</option>
                      <option value="holiday">🏖 {L("ছুটি / পরীক্ষা নেই", "Holiday / Off")}</option>
                    </select>
                  </Field>
                  {!editingMatrixCell.isHoliday && (
                    <Field label={L("বিষয়ের নাম*", "Subject Name*")} full>
                      <input
                        list="esp-edit-cell-subs"
                        value={editingMatrixCell.subject}
                        onChange={e => setEditingMatrixCell(prev => ({ ...prev, subject: e.target.value }))}
                        placeholder={L("বিষয় নির্বাচন বা লিখুন", "Select or enter subject")}
                        autoFocus
                      />
                      <datalist id="esp-edit-cell-subs">
                        {getSubjectsForClass(editingMatrixCell.cls, editingMatrixCell.section).map(s => (
                          <option key={s} value={s} />
                        ))}
                      </datalist>
                    </Field>
                  )}
                  <Field label={L("মন্তব্য / নোট (ঐচ্ছিক)", "Note (Optional)")} full>
                    <input
                      value={editingMatrixCell.note}
                      onChange={e => setEditingMatrixCell(prev => ({ ...prev, note: e.target.value }))}
                      placeholder={L("যেমন: সৃজনশীল + MCQ / পরীক্ষা বিরতি", "e.g. Written + MCQ / Break")}
                    />
                  </Field>
                </div>
                <div className="modal-actions" style={{ flexWrap: "wrap" }}>
                  <button type="button" className="btn btn-brand" onClick={() => saveMatrixCellEdit(false)}>
                    {L("সংরক্ষণ করুন", "Save")}
                  </button>
                  <button type="button" className="btn btn-accent" onClick={() => saveMatrixCellEdit(true)}>
                    + {L("সংরক্ষণ ও আরেকটি যোগ", "Save & Add Another")}
                  </button>
                  {editingMatrixCell.rowId && allowDelete && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => {
                        deleteRoutineRow(editingMatrixCell.rowId);
                        setEditingMatrixCell(null);
                        toast(L("রুটিন এন্ট্রি মুছে ফেলা হয়েছে", "Routine entry removed"));
                      }}
                    >
                      {L("মুছুন", "Delete")}
                    </button>
                  )}
                  <button type="button" className="btn btn-ghost" onClick={() => setEditingMatrixCell(null)}>
                    {L("বাতিল", "Cancel")}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Slot-Wide Date & Time Shift Modal */}
          {editingSlotTime && allowEdit && (
            <div className="modal-bg" onClick={() => setEditingSlotTime(null)}>
              <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
                <h3 style={{ marginTop: 0 }}>📅 {L("এই স্লটের তারিখ ও সময় পরিবর্তন করুন", "Change Slot Date & Time")}</h3>
                <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 0 }}>
                  {L("এই তারিখের সকল শ্রেণির পরীক্ষার তারিখ ও সময় একসাথে আপডেট হবে।", "Updates the date & time for all classes scheduled in this slot.")}
                </p>
                <div className="form-grid" style={{ gridTemplateColumns: "1fr" }}>
                  <Field label={L("নতুন তারিখ*", "New Date*")}>
                    <input type="date" value={editingSlotTime.date} onChange={e => setEditingSlotTime(prev => ({ ...prev, date: e.target.value }))} />
                  </Field>
                  <Field label={L("শুরুর সময়", "Start Time")}>
                    <input type="time" value={editingSlotTime.startTime} onChange={e => setEditingSlotTime(prev => ({ ...prev, startTime: e.target.value }))} />
                  </Field>
                  <Field label={L("শেষের সময়", "End Time")}>
                    <input type="time" value={editingSlotTime.endTime} onChange={e => setEditingSlotTime(prev => ({ ...prev, endTime: e.target.value }))} />
                  </Field>
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn btn-brand" onClick={saveSlotDateTimeEdit}>{L("আপডেট করুন", "Update")}</button>
                  <button type="button" className="btn btn-ghost" onClick={() => setEditingSlotTime(null)}>{L("বাতিল", "Cancel")}</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================
          TAB 2: শ্রেণি -> শাখা -> শিক্ষার্থী লিস্ট -> রুম নং -> জেনারেট
      ================================================================ */}
      {subTab === "generator" && (
        <div style={{ display: "grid", gap: 14 }}>
          {/* Rooms Management Strip */}
          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
              <div>
                <h3 style={{ margin: 0 }}>🏫 {L("পরীক্ষার রুম সমূহ", "Exam Rooms")}</h3>
              </div>
              {allowEdit && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAddRoom(v => !v)}>
                  {showAddRoom ? L("ফরম বন্ধ", "Close") : L("+ নতুন রুম যোগ", "+ Add New Room")}
                </button>
              )}
            </div>

            {showAddRoom && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, padding: 12, borderRadius: 10, background: "var(--surface2)", border: "1px solid var(--line)", marginBottom: 12 }}>
                <Field label={L("রুম নং*", "Room No*")}>
                  <input value={roomForm.roomNo} onChange={e => setRoomForm({ ...roomForm, roomNo: e.target.value })} placeholder={L("যেমন: ১০৩", "e.g. 103")} />
                </Field>
                <Field label={L("ভবন / পরিচিতি", "Location / Note")}>
                  <input value={roomForm.title} onChange={e => setRoomForm({ ...roomForm, title: e.target.value })} placeholder={L("যেমন: ২য় তলা", "e.g. 2nd Floor")} />
                </Field>
                <Field label={L("সর্বোচ্চ আসন", "Capacity")}>
                  <input type="number" min="1" value={roomForm.capacity} onChange={e => setRoomForm({ ...roomForm, capacity: e.target.value })} />
                </Field>
                <Field label={L("গ্রিড কলাম", "Grid Columns")}>
                  <select value={roomForm.cols} onChange={e => setRoomForm({ ...roomForm, cols: e.target.value })}>
                    <option value="2">{L("২ কলাম", "2 Columns")}</option>
                    <option value="3">{L("৩ কলাম", "3 Columns")}</option>
                    <option value="4">{L("৪ কলাম", "4 Columns")}</option>
                  </select>
                </Field>
                <div style={{ display: "flex", alignItems: "flex-end" }}>
                  <button type="button" className="btn btn-brand btn-sm btn-block" onClick={addNewRoom}>{L("রুম যোগ করুন", "Add Room")}</button>
                </div>
              </div>
            )}

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {allRoomNos.map(rNo => {
                const count = (allocationsByRoom.get(rNo) || []).length;
                const meta = rooms.find(r => r.roomNo === rNo);
                const cap = meta?.capacity || 30;
                const isSelected = (customRoomNo.trim() || targetRoomNo) === rNo;
                return (
                  <div
                    key={rNo}
                    onClick={() => { setTargetRoomNo(rNo); setCustomRoomNo(""); }}
                    style={{
                      cursor: "pointer",
                      padding: "7px 12px",
                      borderRadius: 9,
                      border: `1.5px solid ${isSelected ? "var(--brand)" : "var(--line)"}`,
                      background: isSelected ? "var(--brand-soft)" : "var(--surface2)",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <div>
                      <b style={{ fontSize: 13.5, color: isSelected ? "var(--brand-dark)" : "var(--ink)" }}>{L("রুম", "Room")} {rNo}</b>
                      <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                        {fmtNum(count, lang)} / {fmtNum(cap, lang)} {L("জন", "seats")}
                      </div>
                    </div>
                    {count > 0 && (
                      <button
                        type="button"
                        className="mini-btn"
                        style={{ minHeight: 26, padding: "2px 7px", fontSize: 11.5 }}
                        onClick={e => { e.stopPropagation(); setViewRoomFilter(rNo); setSubTab("seatplan"); }}
                      >
                        {L("দেখুন", "View")}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Step 1 -> Step 2 -> Step 3 -> Step 4 Card */}
          <div className="card">
            <h3 style={{ marginTop: 0, marginBottom: 12 }}>
              🎯 {L("ধাপে ধাপে শ্রেণি, শাখা ও শিক্ষার্থী নির্বাচন করে রুম বরাদ্দ করুন", "Step-by-Step: Select Class → Section → Students → Room & Generate")}
            </h3>

            {/* Step 1 & Step 2 */}
            <div className="form-grid" style={{ gridTemplateColumns: "1fr 1fr 1fr", marginBottom: 14 }}>
              <Field label={L("ধাপ ১ · শ্রেণি নির্বাচন করুন", "Step 1 · Select Class")}>
                <select value={selCls} onChange={e => setSelCls(e.target.value)}>
                  {classOptions.map(c => <option key={c} value={c}>{tClass(c, lang)}</option>)}
                </select>
              </Field>
              <Field label={L("ধাপ ২ · শাখা নির্বাচন করুন", "Step 2 · Select Section")}>
                <select value={selSection} onChange={e => setSelSection(e.target.value)}>
                  {selSections.map(s => <option key={s} value={s}>{tSection(s, lang)}</option>)}
                  <option value="সব শাখা">{L("সকল শাখা একসাথে", "All Sections Together")}</option>
                </select>
              </Field>
              <Field label={L("শিক্ষার্থী খুঁজুন (নাম / রোল)", "Search Student (Name / Roll)")}>
                <input
                  type="search"
                  value={stuSearch}
                  onChange={e => setStuSearch(e.target.value)}
                  placeholder={L("নাম বা রোল লিখুন…", "Type name or roll…")}
                />
              </Field>
            </div>

            {/* Step 3 Selection Controls */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "10px 12px", borderRadius: 10, background: "var(--surface2)", border: "1px solid var(--line)", marginBottom: 12 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <b style={{ fontSize: 13.5, color: "var(--brand-dark)" }}>
                  {L(`ধাপ ৩ · শিক্ষার্থী তালিকা (${fmtNum(filteredStep3Students.length, "bn")} জন)`, `Step 3 · Student List (${filteredStep3Students.length})`)}:
                </b>
                <button type="button" className="mini-btn" onClick={selectAllFiltered}>
                  ☑ {L("সব শিক্ষার্থী সিলেক্ট (মোট)", "Select All (Total)")}
                </button>
                <button type="button" className="mini-btn" onClick={selectUnassignedFiltered}>
                  ✨ {L("অবরাদ্দকৃত সব সিলেক্ট", "Select Unassigned")}
                </button>
                <button type="button" className="mini-btn" onClick={() => setSelectedStudentIds([])}>
                  {L("সিলেকশন বাতিল", "Clear Selection")}
                </button>
              </div>
              <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: "var(--ink2)" }}>{L("রোল রেঞ্জ:", "Roll Range:")}</span>
                <input
                  type="number"
                  min="1"
                  value={rollFrom}
                  onChange={e => setRollFrom(e.target.value)}
                  placeholder={L("থেকে", "From")}
                  style={{ width: 76, minHeight: 34, padding: "4px 7px" }}
                />
                <span>—</span>
                <input
                  type="number"
                  min="1"
                  value={rollTo}
                  onChange={e => setRollTo(e.target.value)}
                  placeholder={L("পর্যন্ত", "To")}
                  style={{ width: 76, minHeight: 34, padding: "4px 7px" }}
                />
                <button type="button" className="mini-btn" onClick={selectByRollRange}>{L("রেঞ্জ সিলেক্ট", "Select Range")}</button>
              </div>
            </div>

            {/* Step 3 Student Table (Total OR Single checkboxes) */}
            {filteredStep3Students.length === 0 ? (
              <div className="empty">
                <b>{L("এই শ্রেণি ও শাখায় কোনো শিক্ষার্থী নেই", "No students in this class & section")}</b>
                {L("শিক্ষার্থী মডিউলে শিক্ষার্থী যোগ করুন অথবা অন্য শ্রেণি/শাখা নির্বাচন করুন।", "Add students in the Students module or pick another class/section.")}
              </div>
            ) : (
              <div className="table-wrap" style={{ maxHeight: 370, overflowY: "auto" }}>
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: 44, textAlign: "center" }}>
                        <input
                          type="checkbox"
                          style={{ width: "auto", minHeight: "auto" }}
                          checked={filteredStep3Students.length > 0 && filteredStep3Students.every(s => selectedStudentIds.includes(s.id))}
                          onChange={e => (e.target.checked ? selectAllFiltered() : setSelectedStudentIds([]))}
                        />
                      </th>
                      <th>{L("রোল", "Roll")}</th>
                      <th>{L("শিক্ষার্থীর নাম ও ছবি", "Student Name & Photo")}</th>
                      <th>{L("শ্রেণি", "Class")}</th>
                      <th>{L("শাখা", "Section")}</th>
                      <th>{L("বর্তমান রুম / সীট", "Current Room / Seat")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStep3Students.map(st => {
                      const isChecked = selectedStudentIds.includes(st.id);
                      const existing = allocByStudentId.get(st.id);
                      return (
                        <tr
                          key={st.id}
                          onClick={() => toggleStudentSel(st.id)}
                          style={{
                            cursor: "pointer",
                            background: isChecked ? "var(--brand-soft)" : undefined,
                          }}
                        >
                          <td style={{ textAlign: "center" }} onClick={e => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              style={{ width: "auto", minHeight: "auto" }}
                              checked={isChecked}
                              onChange={() => toggleStudentSel(st.id)}
                            />
                          </td>
                          <td><b>{fmtNum(st.roll, lang)}</b></td>
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                              {st.photo
                                ? <img src={st.photo} alt={st.name} className="stu-ava-sm" />
                                : <span className="stu-ava-sm">{(st.name || "S").trim().charAt(0)}</span>}
                              <div>
                                <b>{st.name}</b>
                                {st.guardian && <div style={{ fontSize: 12, color: "var(--muted)" }}>{st.guardian}</div>}
                              </div>
                            </div>
                          </td>
                          <td>{tClass(st.cls, lang)}</td>
                          <td>{tSection(st.section || "ক", lang)}</td>
                          <td>
                            {existing ? (
                              <span className="pill pill-ok">
                                {L("রুম", "Room")} {existing.roomNo} · {L("সীট", "Seat")} {fmtNum(existing.seatNo, lang)}
                              </span>
                            ) : (
                              <span className="pill pill-warn">{L("বরাদ্দ হয়নি", "Unassigned")}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Step 4: Room Selection & Generate Button */}
            {allowEdit && (
              <div style={{ marginTop: 14, padding: 14, borderRadius: 12, background: "var(--surface2)", border: "1.5px solid var(--brand)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                  <b style={{ fontSize: 15, color: "var(--brand-dark)" }}>
                    🚪 {L("ধাপ ৪ · রুম নং নির্বাচন করুন ও জেনারেট করুন", "Step 4 · Select Room No & Generate Outputs")}
                  </b>
                  <span className="pill pill-ok" style={{ fontSize: 13 }}>
                    {L(`নির্বাচিত শিক্ষার্থী: ${fmtNum(selectedStudentIds.length, "bn")} জন`, `Selected Students: ${selectedStudentIds.length}`)}
                  </span>
                </div>
                <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", alignItems: "end" }}>
                  <Field label={L("তালিকা থেকে রুম নং বাছুন", "Choose Room No")}>
                    <select value={targetRoomNo} onChange={e => { setTargetRoomNo(e.target.value); setCustomRoomNo(""); }}>
                      {allRoomNos.map(rNo => (
                        <option key={rNo} value={rNo}>
                          {L("রুম", "Room")} {rNo} ({fmtNum((allocationsByRoom.get(rNo) || []).length, lang)} {L("জন আছে", "seated")})
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label={L("অথবা নতুন রুম নং লিখুন", "Or Enter Custom Room No")}>
                    <input
                      value={customRoomNo}
                      onChange={e => setCustomRoomNo(e.target.value)}
                      placeholder={L("যেমন: ১০৫ বা হল-২", "e.g. 105 or Hall-2")}
                    />
                  </Field>
                  <Field label={L("রুম বরাদ্দ মোড", "Room Assignment Mode")}>
                    <select value={roomAssignMode} onChange={e => setRoomAssignMode(e.target.value)}>
                      <option value="append">{L("রুমের পূর্বের সিটের সাথে যোগ করুন", "Add to Existing Room Seats")}</option>
                      {allowDelete && (
                        <option value="replace">{L("এই রুম নতুনভাবে সাজান (Replace)", "Replace Existing Seats in Room")}</option>
                      )}
                    </select>
                  </Field>
                  <div style={{ display: "flex", alignItems: "center", minHeight: 44 }}>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 7, margin: 0, cursor: "pointer", fontSize: 13 }}>
                      <input
                        type="checkbox"
                        style={{ width: "auto", minHeight: "auto" }}
                        checked={interleaveOnGenerate}
                        onChange={e => setInterleaveOnGenerate(e.target.checked)}
                      />
                      {L("একাধিক শ্রেণি/শাখা পাশাপাশি মিক্স করুন", "Interleave different classes/sections")}
                    </label>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
                  <button
                    type="button"
                    className="btn btn-brand"
                    disabled={selectedStudentIds.length === 0}
                    onClick={handleGenerateSeatPlan}
                  >
                    ✨ {L("জেনারেট করুন (সীট প্লান, সীট ট্যাগ ও হাজিরা শীট)", "Generate Seat Plan, Tags & Attendance Sheet")}
                  </button>
                  {allowDelete && selectedStudentIds.some(id => allocByStudentId.has(id)) && (
                    <button type="button" className="btn btn-danger btn-sm" onClick={removeSelectedFromRooms}>
                      {L("নির্বাচিতদের রুম থেকে সরান", "Remove Selected from Rooms")}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================
          TAB 3: জেনারেটকৃত পরীক্ষার সীট প্লান (GENERATED SEAT PLAN)
      ================================================================ */}
      {subTab === "seatplan" && (
        <div style={{ display: "grid", gap: 14 }}>
          <div className="toolbar no-print">
            <select style={{ maxWidth: 190 }} value={viewRoomFilter} onChange={e => setViewRoomFilter(e.target.value)}>
              <option value="সব">{L("সকল রুম", "All Rooms")} ({fmtNum(allocationsByRoom.size, lang)})</option>
              {allRoomNos.map(rNo => (
                <option key={rNo} value={rNo}>{L("রুম", "Room")} {rNo} ({fmtNum((allocationsByRoom.get(rNo) || []).length, lang)})</option>
              ))}
            </select>
            <select style={{ maxWidth: 185 }} value={seatViewStyle} onChange={e => setSeatViewStyle(e.target.value)}>
              <option value="grid">{L("ডেস্ক / গ্রিড ভিউ", "Desk Grid View")}</option>
              <option value="table">{L("তালিকা ও রোল ভিউ", "Compact Table View")}</option>
            </select>
            <span className="sp" />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSubTab("tags")}>
              🏷 {L("সীট ট্যাগ দেখুন", "View Seat Tags")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSubTab("attendance")}>
              📋 {L("হাজিরা শীট দেখুন", "View Attendance Sheet")}
            </button>
            <button type="button" className="btn btn-accent btn-sm" onClick={() => setSubTab("admit")}>
              🎫 {L("অ্যাডমিট কার্ড", "Admit Card")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={triggerPrint}>
              🖨 {L("প্রিন্ট করুন", "Print")}
            </button>
            <button type="button" className="btn btn-brand btn-sm" onClick={() => downloadSectionHtml(".esp-print-area", `exam-seat-plan-${viewRoomFilter}`, false)}>
              ⬇ {L("HTML ডাউনলোড", "Download HTML")}
            </button>
          </div>

          <div className="esp-print-area">
            {visibleRoomNos.length === 0 ? (
              <div className="card empty">
                <b>{L("কোনো রুমে সীট প্লান জেনারেট করা হয়নি", "No Seat Plan Generated Yet")}</b>
                {L("“২. শ্রেণি/শাখা/শিক্ষার্থী নির্বাচন ও জেনারেট” ট্যাবে গিয়ে শিক্ষার্থী ও রুম নির্বাচন করে জেনারেট বাটনে ক্লিক করুন।", "Go to '2. Select Students & Generate' tab, pick students & room, and click Generate.")}
              </div>
            ) : (
              visibleRoomNos.map(rNo => {
                const roomStudents = allocationsByRoom.get(rNo) || [];
                const roomMeta = rooms.find(r => r.roomNo === rNo) || { title: "", capacity: 30, cols: 3 };
                const cols = Math.min(4, Math.max(2, Number(roomMeta.cols) || 3));

                // Summary breakdown by class & section in this room
                const breakdownMap = new Map();
                roomStudents.forEach(st => {
                  const k = `${st.cls} (${st.section || "ক"})`;
                  if (!breakdownMap.has(k)) breakdownMap.set(k, []);
                  breakdownMap.get(k).push(+st.roll || 0);
                });
                const summaryParts = Array.from(breakdownMap.entries()).map(([k, rolls]) => {
                  const minR = Math.min(...rolls);
                  const maxR = Math.max(...rolls);
                  return `${k}: ${L("রোল", "Roll")} ${fmtNum(minR, lang)}–${fmtNum(maxR, lang)} (${fmtNum(rolls.length, lang)})`;
                });

                return (
                  <div key={rNo} className="card esp-sheet-card" style={{ marginBottom: 16 }}>
                    <div className="esp-room-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap", borderBottom: "2px solid var(--brand-dark)", paddingBottom: 10, marginBottom: 12 }}>
                      <div>
                        <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--muted)" }}>
                          {settings?.name || L("আমার স্কুল", "My School")} · {activePlan?.name} ({fmtYear(curYr, lang)})
                        </div>
                        <h2 style={{ margin: "2px 0", fontSize: 20, color: "var(--brand-dark)" }}>
                          {L("পরীক্ষার সীট প্লান — রুম নং:", "Exam Seat Plan — Room No:")} {rNo}
                        </h2>
                        <div style={{ fontSize: 13, color: "var(--ink2)" }}>
                          {roomMeta.title ? `${roomMeta.title} · ` : ""}{summaryParts.join(" | ")}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <span className="pill pill-ok" style={{ fontSize: 13 }}>
                          {L("মোট পরীক্ষার্থী:", "Total:")} {fmtNum(roomStudents.length, lang)}
                        </span>
                        {allowDelete && (
                          <button type="button" className="mini-btn red no-print" onClick={() => clearRoomAllocations(rNo)}>
                            {L("রুম খালি করুন", "Clear Room")}
                          </button>
                        )}
                      </div>
                    </div>

                    <div style={{ textAlign: "center", padding: "5px 10px", borderRadius: 7, background: "var(--surface2)", border: "1px dashed var(--line)", fontSize: 12.5, fontWeight: 700, color: "var(--ink2)", marginBottom: 12 }}>
                      📋 {L("ব্ল্যাকবোর্ড / কক্ষ পরিদর্শকের টেবিল (রুমের সামনের দিক)", "Whiteboard / Invigilator's Desk (Front of Room)")}
                    </div>

                    {seatViewStyle === "grid" ? (
                      <div className="esp-desk-grid" style={{ "--cols": cols }}>
                        {roomStudents.map(st => (
                          <div key={st.studentId} className="esp-desk-card">
                            <div className="esp-desk-ava">
                              {st.photo
                                ? <img src={st.photo} alt={st.name} />
                                : (st.name || "S").trim().charAt(0)}
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 4 }}>
                                <span className="pill pill-ok" style={{ fontSize: 11, padding: "1px 7px" }}>
                                  {L("সীট", "Seat")} {fmtNum(st.seatNo, lang)}
                                </span>
                                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--brand-dark)" }}>
                                  {L("রোল", "Roll")} {fmtNum(st.roll, lang)}
                                </span>
                              </div>
                              <div style={{ fontWeight: 700, fontSize: 13.5, marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {st.name}
                              </div>
                              <div style={{ fontSize: 12, color: "var(--ink2)" }}>
                                {tClass(st.cls, lang)} · {tSection(st.section || "ক", lang)}
                              </div>
                            </div>
                            {allowDelete && (
                              <button
                                type="button"
                                className="mini-btn red no-print"
                                style={{ minHeight: 26, padding: "2px 6px", fontSize: 11 }}
                                title={L("রুম থেকে সরান", "Remove")}
                                onClick={() => removeSingleAllocation(st.studentId)}
                              >
                                ×
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="table-wrap">
                        <table>
                          <thead>
                            <tr>
                              <th>{L("সীট নং", "Seat No")}</th>
                              <th>{L("রোল", "Roll")}</th>
                              <th>{L("শিক্ষার্থীর নাম", "Student Name")}</th>
                              <th>{L("শ্রেণি", "Class")}</th>
                              <th>{L("শাখা", "Section")}</th>
                              {allowDelete && <th className="no-print">{L("অ্যাকশন", "Action")}</th>}
                            </tr>
                          </thead>
                          <tbody>
                            {roomStudents.map(st => (
                              <tr key={st.studentId}>
                                <td style={{ textAlign: "center" }}><b>{fmtNum(st.seatNo, lang)}</b></td>
                                <td style={{ textAlign: "center" }}><b>{fmtNum(st.roll, lang)}</b></td>
                                <td>
                                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                    {st.photo
                                      ? <img src={st.photo} alt={st.name} className="stu-ava-sm" />
                                      : <span className="stu-ava-sm">{(st.name || "S").trim().charAt(0)}</span>}
                                    <b>{st.name}</b>
                                  </div>
                                </td>
                                <td>{tClass(st.cls, lang)}</td>
                                <td>{tSection(st.section || "ক", lang)}</td>
                                {allowDelete && (
                                  <td className="no-print">
                                    <button type="button" className="mini-btn red" onClick={() => removeSingleAllocation(st.studentId)}>{L("সরান", "Remove")}</button>
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ================================================================
          TAB 4: সীট ট্যাগ / ডেস্ক লেবেল (নাম, রোল, শাখা ও ছবিসহ)
      ================================================================ */}
      {subTab === "tags" && (
        <div style={{ display: "grid", gap: 14 }}>
          <div className="toolbar no-print">
            <select style={{ maxWidth: 165 }} value={viewRoomFilter} onChange={e => setViewRoomFilter(e.target.value)}>
              <option value="সব">{L("সকল রুম", "All Rooms")}</option>
              {allRoomNos.map(rNo => <option key={rNo} value={rNo}>{L("রুম", "Room")} {rNo}</option>)}
            </select>
            <select style={{ maxWidth: 155 }} value={tagClsFilter} onChange={e => { setTagClsFilter(e.target.value); setTagSecFilter("সব"); }}>
              <option value="সব">{L("সকল শ্রেণি", "All Classes")}</option>
              {classOptions.map(c => <option key={c} value={c}>{tClass(c, lang)}</option>)}
            </select>
            <select style={{ maxWidth: 145 }} value={tagSecFilter} onChange={e => setTagSecFilter(e.target.value)}>
              <option value="সব">{L("সকল শাখা", "All Sections")}</option>
              {Array.from(new Set(allocations.filter(a => tagClsFilter === "সব" || a.cls === tagClsFilter).map(a => a.section || "ক"))).map(sec => (
                <option key={sec} value={sec}>{tSection(sec, lang)}</option>
              ))}
            </select>
            <select style={{ maxWidth: 145 }} value={tagCols} onChange={e => setTagCols(e.target.value)}>
              <option value="2">{L("প্রতি সারিতে ২টি ট্যাগ", "2 Tags / Row")}</option>
              <option value="3">{L("প্রতি সারিতে ৩টি ট্যাগ", "3 Tags / Row")}</option>
            </select>
            <span className="sp" />
            <button type="button" className="btn btn-ghost btn-sm" onClick={triggerPrint}>
              🖨 {L("ট্যাগ প্রিন্ট করুন", "Print Seat Tags")}
            </button>
            <button type="button" className="btn btn-brand btn-sm" onClick={() => downloadSectionHtml(".esp-print-area", `exam-seat-tags-${viewRoomFilter}`, false)}>
              ⬇ {L("HTML ডাউনলোড", "Download HTML")}
            </button>
          </div>

          <div className="esp-print-area">
            {filteredTags.length === 0 ? (
              <div className="card empty">
                <b>{L("কোনো সীট ট্যাগ পাওয়া যায়নি", "No Seat Tags Found")}</b>
                {L("“২. শ্রেণি/শাখা/শিক্ষার্থী নির্বাচন ও জেনারেট” থেকে রুম বরাদ্দ করুন।", "Assign students to a room in Step 2 first.")}
              </div>
            ) : (
              <div className="esp-tag-grid" style={{ "--tag-cols": tagCols }}>
                {filteredTags.map(st => (
                  <div key={st.studentId} className="esp-seat-tag">
                    <div className="esp-tag-top">
                      <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {settings?.name || L("আমার স্কুল", "My School")}
                      </span>
                      <span style={{ background: "#d97706", color: "#fff", padding: "1px 7px", borderRadius: 4, flex: "none" }}>
                        {L("রুম", "Room")} {st.roomNo}
                      </span>
                    </div>
                    <div style={{ background: "#f4f7f2", textAlign: "center", fontSize: 11, fontWeight: 700, padding: "2px 6px", color: "#123f24", borderBottom: "1px solid #d8dfd0" }}>
                      {activePlan?.name} · {fmtYear(curYr, lang)}
                    </div>
                    <div className="esp-tag-body">
                      <div className="esp-tag-photo">
                        {st.photo
                          ? <img src={st.photo} alt={st.name} />
                          : (st.name || "S").trim().charAt(0)}
                      </div>
                      <div style={{ flex: 1, minWidth: 0, fontSize: 12.5, lineHeight: 1.4 }}>
                        <div style={{ fontWeight: 700, fontSize: 14, color: "#123f24", marginBottom: 2 }}>{st.name}</div>
                        <div>{L("শ্রেণি:", "Class:")} <b>{tClass(st.cls, lang)}</b></div>
                        <div>{L("শাখা:", "Section:")} <b>{tSection(st.section || "ক", lang)}</b></div>
                        <div>{L("রোল নং:", "Roll No:")} <b>{fmtNum(st.roll, lang)}</b></div>
                      </div>
                    </div>
                    <div className="esp-tag-foot">
                      <span>{L("সীট নং:", "Seat No:")} <b>{fmtNum(st.seatNo, lang)}</b></span>
                      <span>{L("রুম:", "Room:")} <b>{st.roomNo}</b></span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================
          TAB 5: রুম, শ্রেণি ও শাখা অনুসারে পরীক্ষা হাজিরা শীট (বিষয় ও তারিখসহ স্বাক্ষর)
      ================================================================ */}
      {subTab === "attendance" && (
        <div style={{ display: "grid", gap: 14 }}>
          {examRoutineItems.length === 0 && (
            <div className="note-box no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <b>{L("রুটিন তৈরি হয়নি", "No Exam Routine")}</b>
              <button type="button" className="btn btn-accent btn-sm" onClick={() => setSubTab("routine")}>
                📅 {L("রুটিন তৈরি করুন", "Build Exam Routine")}
              </button>
            </div>
          )}

          <div className="toolbar no-print">
            <select style={{ maxWidth: 165 }} value={viewRoomFilter} onChange={e => setViewRoomFilter(e.target.value)}>
              <option value="সব">{L("সকল রুম", "All Rooms")}</option>
              {allRoomNos.map(rNo => <option key={rNo} value={rNo}>{L("রুম", "Room")} {rNo}</option>)}
            </select>
            <select style={{ maxWidth: 155 }} value={attClsFilter} onChange={e => { setAttClsFilter(e.target.value); setAttSecFilter("সব"); }}>
              <option value="সব">{L("সকল শ্রেণি", "All Classes")}</option>
              {classOptions.map(c => <option key={c} value={c}>{tClass(c, lang)}</option>)}
            </select>
            <select style={{ maxWidth: 145 }} value={attSecFilter} onChange={e => setAttSecFilter(e.target.value)}>
              <option value="সব">{L("সকল শাখা", "All Sections")}</option>
              {Array.from(new Set(allocations.filter(a => attClsFilter === "সব" || a.cls === attClsFilter).map(a => a.section || "ক"))).map(sec => (
                <option key={sec} value={sec}>{tSection(sec, lang)}</option>
              ))}
            </select>
            <select style={{ maxWidth: 215 }} value={attGroupBy} onChange={e => setAttGroupBy(e.target.value)}>
              <option value="room-cls-sec">{L("রুম + শ্রেণি + শাখা অনুসারে শীট", "Per Room + Class + Section")}</option>
              <option value="room">{L("রুম নং অনুসারে একত্রিত শীট", "Grouped by Room No")}</option>
              <option value="cls-sec">{L("শ্রেণি ও শাখা অনুসারে শীট", "Grouped by Class & Section")}</option>
            </select>
            <select style={{ maxWidth: 215 }} value={attMode} onChange={e => setAttMode(e.target.value)}>
              <option value="matrix">{L("সব পরীক্ষার তারিখ ও বিষয় (স্বাক্ষর শীট)", "All Dates & Subjects Matrix")}</option>
              <option value="single-day">{L("একক পরীক্ষার দিন ও বিষয় শীট", "Single Exam Day Sheet")}</option>
            </select>
            {attMode === "single-day" && examRoutineItems.length > 0 && (
              <select
                style={{ maxWidth: 230 }}
                value={singleRoutineRow?.id || ""}
                onChange={e => setAttSingleRoutineId(e.target.value)}
              >
                {examRoutineItems.map(r => (
                  <option key={r.id} value={r.id}>
                    {fmtDate(r.date, lang)} — {tSubject(r.subject, lang)} ({tClass(r.cls, lang)})
                  </option>
                ))}
              </select>
            )}
            <label style={{ display: "inline-flex", alignItems: "center", gap: 5, margin: 0, cursor: "pointer", fontSize: 13 }}>
              <input type="checkbox" style={{ width: "auto", minHeight: "auto" }} checked={attShowPhoto} onChange={e => setAttShowPhoto(e.target.checked)} />
              {L("ছবি দেখান", "Show Photo")}
            </label>
            <span className="sp" />
            <button type="button" className="btn btn-ghost btn-sm" onClick={triggerPrint}>
              🖨 {L("হাজিরা শীট প্রিন্ট", "Print Attendance Sheet")}
            </button>
            <button
              type="button"
              className="btn btn-brand btn-sm"
              onClick={() => downloadSectionHtml(".esp-print-area", `exam-attendance-${viewRoomFilter}`, attMode === "matrix")}
            >
              ⬇ {L("HTML ডাউনলোড", "Download HTML")}
            </button>
          </div>

          <div className="esp-print-area">
            {attendanceGroups.length === 0 ? (
              <div className="card empty">
                <b>{L("কোনো হাজিরা শীট তৈরি হয়নি", "No Attendance Sheet Available")}</b>
                {L("প্রথমে “২. শ্রেণি/শাখা/শিক্ষার্থী নির্বাচন ও জেনারেট” থেকে শিক্ষার্থীদের রুম বরাদ্দ করুন।", "Please assign students to rooms in Step 2 first.")}
              </div>
            ) : (
              attendanceGroups.map(grp => {
                const examCols = attMode === "single-day"
                  ? (singleRoutineRow
                      ? grp.exams.filter(ex => ex.date === singleRoutineRow.date && ex.subject === singleRoutineRow.subject)
                      : [])
                  : grp.exams;
                const displayCols = examCols.length > 0
                  ? examCols
                  : [{ id: "placeholder", date: "", subject: L("বিষয় ও তারিখ (রুটিন যুক্ত করুন)", "Subject & Date"), startTime: "", endTime: "" }];

                return (
                  <div key={grp.key} className="card esp-sheet-card" style={{ marginBottom: 18 }}>
                    {/* Sheet Official Header */}
                    <div style={{ textAlign: "center", borderBottom: "2px solid #123f24", paddingBottom: 8, marginBottom: 10 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "var(--ink2)" }}>
                        {settings?.name || L("আমার স্কুল", "My School")} · {settings?.address || ""}
                      </div>
                      <h2 style={{ margin: "2px 0", fontSize: 19, color: "var(--brand-dark)" }}>
                        {activePlan?.name} — {L("পরীক্ষার্থীর হাজিরা ও স্বাক্ষর শীট", "Examinee Attendance & Signature Sheet")} ({fmtYear(curYr, lang)})
                      </h2>
                      <div style={{ display: "flex", justifyContent: "center", gap: 16, flexWrap: "wrap", marginTop: 4, fontSize: 13.5, fontWeight: 700 }}>
                        {grp.roomNo && <span>{L("রুম নং:", "Room No:")} <u>{grp.roomNo}</u></span>}
                        {grp.cls && <span>{L("শ্রেণি:", "Class:")} <u>{tClass(grp.cls, lang)}</u></span>}
                        {grp.section && <span>{L("শাখা:", "Section:")} <u>{tSection(grp.section, lang)}</u></span>}
                        <span>{L("মোট পরীক্ষার্থী:", "Total Examinees:")} <u>{fmtNum(grp.students.length, lang)}</u></span>
                      </div>
                    </div>

                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th style={{ width: 58 }}>{L("রোল", "Roll")}</th>
                            <th style={{ minWidth: 160, textAlign: "left" }}>{L("শিক্ষার্থীর নাম", "Student Name")}</th>
                            {!grp.cls && <th>{L("শ্রেণি ও শাখা", "Class & Sec")}</th>}
                            {displayCols.map(ex => (
                              <th key={ex.id} style={{ minWidth: attMode === "single-day" ? 170 : 112 }}>
                                <div style={{ fontWeight: 700, fontSize: 12.5 }}>{ex.subject ? tSubject(ex.subject, lang) : L("বিষয়", "Subject")}</div>
                                {ex.date && (
                                  <div style={{ fontSize: 11, fontWeight: 600, color: "var(--brand-dark)" }}>
                                    {fmtDate(ex.date, lang)}
                                  </div>
                                )}
                                <div style={{ fontSize: 10.5, fontWeight: 600, color: "var(--muted)", marginTop: 1 }}>
                                  {L("শিক্ষার্থীর স্বাক্ষর", "Student Signature")}
                                </div>
                              </th>
                            ))}
                            {attMode === "single-day" && (
                              <th style={{ minWidth: 110 }}>{L("উত্তরপত্র / খাতা নং", "Script No.")}</th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {grp.students.map(st => (
                            <tr key={st.studentId}>
                              <td style={{ textAlign: "center" }}><b>{fmtNum(st.roll, lang)}</b></td>
                              <td>
                                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                                  {attShowPhoto && (
                                    st.photo
                                      ? <img src={st.photo} alt={st.name} className="esp-att-photo" />
                                      : <span className="esp-att-photo">{(st.name || "S").trim().charAt(0)}</span>
                                  )}
                                  <b>{st.name}</b>
                                </div>
                              </td>
                              {!grp.cls && <td>{tClass(st.cls, lang)} ({tSection(st.section || "ক", lang)})</td>}
                              {displayCols.map(ex => (
                                <td key={ex.id} className="esp-sig-cell" style={{ height: 38, borderLeft: "1.5px solid var(--line)" }} />
                              ))}
                              {attMode === "single-day" && <td className="esp-sig-cell" />}
                            </tr>
                          ))}
                          {/* Daily Present / Absent Summary Rows */}
                          <tr style={{ background: "var(--surface2)", fontWeight: 700 }}>
                            <td colSpan={grp.cls ? 2 : 3} style={{ textAlign: "right" }}>
                              {L("মোট উপস্থিত / অনুপস্থিত:", "Total Present / Absent:")}
                            </td>
                            {displayCols.map(ex => (
                              <td key={ex.id} style={{ textAlign: "center", fontSize: 11, color: "var(--muted)" }}>
                                {L("উপ: ___ | অনু: ___", "P: ___ | A: ___")}
                              </td>
                            ))}
                            {attMode === "single-day" && <td />}
                          </tr>
                          <tr style={{ background: "var(--surface2)", fontWeight: 700 }}>
                            <td colSpan={grp.cls ? 2 : 3} style={{ textAlign: "right" }}>
                              {L("কক্ষ পরিদর্শকের স্বাক্ষর:", "Invigilator Signature:")}
                            </td>
                            {displayCols.map(ex => (
                              <td key={ex.id} style={{ height: 32 }} />
                            ))}
                            {attMode === "single-day" && <td />}
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="esp-sheet-foot">
                      <div className="esp-sig-line">{L("পরীক্ষা নিয়ন্ত্রকের স্বাক্ষর", "Exam Controller Signature")}</div>
                      <div className="esp-sig-line">{L("প্রধান শিক্ষক / অধ্যক্ষের স্বাক্ষর", "Principal / Head Teacher Signature")}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ================================================================
          TAB 6: শ্রেণি ও শাখা অনুযায়ী পরীক্ষার রুটিনসহ অ্যাডমিট কার্ড (ADMIT CARDS)
      ================================================================ */}
      {subTab === "admit" && (
        <div style={{ display: "grid", gap: 14 }}>
          {examRoutineItems.length === 0 && (
            <div className="note-box no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span>
                <b>{L("পরীক্ষার রুটিন এখনো যুক্ত করা হয়নি।", "Exam routine has not been added yet.")}</b>{" "}
                {L("রুটিন যুক্ত করলে প্রতিটি অ্যাডমিট কার্ডে শ্রেণি ও শাখা অনুযায়ী পরীক্ষার রুটিন স্বয়ংক্রিয়ভাবে যুক্ত হবে।", "Adding the routine will automatically attach the section-wise exam schedule onto every Admit Card.")}
              </span>
              <button type="button" className="btn btn-accent btn-sm" onClick={() => setSubTab("routine")}>
                📅 {L("রুটিন তৈরি করুন", "Build Exam Routine")}
              </button>
            </div>
          )}

          <div className="card no-print">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
              <div>
                <h3 style={{ margin: 0 }}>🎫 {L("শ্রেণি ও শাখা অনুযায়ী অ্যাডমিট কার্ড (পরীক্ষার রুটিনসহ)", "Class & Section Admit Cards (With Exam Routine)")}</h3>
                <p className="sub" style={{ margin: "2px 0 0" }}>
                  {L("শ্রেণি ও শাখা নির্বাচন করলেই সেই শাখার পরীক্ষার রুটিনসহ ছবি, নাম, রোল, শ্রেণি ও শাখাসহ অ্যাডমিট কার্ড তৈরি ও ডাউনলোড করা যাবে।", "Select Class & Section to automatically generate & download Admit Cards with Student Photo, Name, Roll, Class, Section and that section's Exam Routine.")}
                </p>
              </div>
              <span className="pill pill-ok" style={{ fontSize: 13 }}>
                {L(`মোট অ্যাডমিট কার্ড: ${fmtNum(admitStudents.length, "bn")}টি`, `Admit Cards: ${admitStudents.length}`)}
              </span>
            </div>

            <div className="toolbar" style={{ marginBottom: 0 }}>
              <select style={{ maxWidth: 165 }} value={admitCls} onChange={e => setAdmitCls(e.target.value)}>
                <option value="সব">{L("সকল শ্রেণি", "All Classes")}</option>
                {classOptions.map(c => (
                  <option key={c} value={c}>{tClass(c, lang)}</option>
                ))}
              </select>
              <select style={{ maxWidth: 155 }} value={admitSec} onChange={e => setAdmitSec(e.target.value)}>
                <option value="সব শাখা">{L("সকল শাখা", "All Sections")}</option>
                {admitSections.map(s => (
                  <option key={s} value={s}>{tSection(s, lang)}</option>
                ))}
              </select>
              <select style={{ maxWidth: 195 }} value={admitScope} onChange={e => setAdmitScope(e.target.value)}>
                <option value="all">{L("শ্রেণি ও শাখার সকল শিক্ষার্থী", "All Students in Class/Sec")}</option>
                <option value="seated">{L("শুধু সীট বরাদ্দকৃত শিক্ষার্থী", "Seated Students Only")}</option>
              </select>
              <select style={{ maxWidth: 190 }} value={admitPerPage} onChange={e => setAdmitPerPage(e.target.value)}>
                <option value="2">{L("প্রতি পেজে ২টি কার্ড (A4)", "2 Cards / Page (A4)")}</option>
                <option value="1">{L("প্রতি পেজে ১টি পূর্ণ কার্ড (A4)", "1 Full Card / Page (A4)")}</option>
              </select>
              <input
                type="search"
                style={{ maxWidth: 205 }}
                value={admitSearch}
                onChange={e => setAdmitSearch(e.target.value)}
                placeholder={L("নাম বা রোল খুঁজুন…", "Search name or roll…")}
              />
              <span className="sp" />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={admitStudents.length === 0}
                onClick={triggerPrint}
              >
                🖨 {L("সকল প্রিন্ট / PDF সেভ", "Print All / Save PDF")}
              </button>
              <button
                type="button"
                className="btn btn-brand btn-sm"
                disabled={admitStudents.length === 0}
                onClick={() => downloadSectionHtml(".esp-print-area", `admit-cards-${admitCls}-${admitSec}`, false)}
              >
                ⬇ {L("সকল ডাউনলোড (HTML)", "Download All (HTML)")}
              </button>
            </div>
          </div>

          <div className="esp-print-area">
            {admitStudents.length === 0 ? (
              <div className="card empty">
                <b>{L("নির্বাচিত শ্রেণি ও শাখায় কোনো শিক্ষার্থী পাওয়া যায়নি", "No Students Found for Selected Class & Section")}</b>
                {admitScope === "seated"
                  ? L("এই শ্রেণি/শাখার কোনো শিক্ষার্থীকে এখনো সীট বরাদ্দ দেওয়া হয়নি — উপরের ফিল্টার থেকে 'সকল শিক্ষার্থী' নির্বাচন করুন।", "No students are seated yet — switch scope to 'All Students' above.")
                  : L("অন্য শ্রেণি বা শাখা নির্বাচন করুন অথবা শিক্ষার্থী যোগ করুন।", "Try selecting another class/section or add students.")}
              </div>
            ) : (
              <div className={`esp-admit-list per-page-${admitPerPage}${singlePrintAdmitId ? " single-only" : ""}`}>
                {admitStudents.map(st => {
                  const secName = st.section || "ক";
                  const stRoutine = getRoutineForClassSection(st.cls, secName);
                  const alloc = allocByStudentId.get(st.id);
                  const cardId = `esp-admit-${st.id}`;
                  const isSingleTarget = singlePrintAdmitId === st.id;
                  const schoolName = settings?.name || L("আমার স্কুল", "My School");
                  const schoolAddr = settings?.address || "";

                  return (
                    <div
                      id={cardId}
                      key={st.id}
                      className={`esp-admit-card${isSingleTarget ? " is-single-target" : ""}`}
                    >
                      {/* Individual Admit Card Action Strip */}
                      <div className="esp-admit-topbar no-print">
                        <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--brand-dark)" }}>
                          {tClass(st.cls, lang)} ({tSection(secName, lang)}) · {L("রোল", "Roll")} {fmtNum(st.roll, lang)} — <b>{st.name}</b>
                        </span>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="mini-btn"
                            onClick={() => triggerSingleAdmitPrint(st.id)}
                          >
                            🖨 {L("প্রিন্ট / PDF", "Print / PDF")}
                          </button>
                          <button
                            type="button"
                            className="mini-btn"
                            style={{ background: "var(--brand)", color: "#fff", borderColor: "var(--brand)" }}
                            onClick={() =>
                              downloadSectionHtml(
                                `#${cardId}`,
                                `admit-card-${st.cls}-${secName}-roll-${st.roll}`,
                                false
                              )
                            }
                          >
                            ⬇ {L("ডাউনলোড", "Download")}
                          </button>
                        </div>
                      </div>

                      {/* Official Institution & Exam Header */}
                      <div className="esp-admit-head">
                        <div className="esp-admit-brand">
                          <div className="esp-admit-logo">
                            {settings?.idLogo ? <img src={settings.idLogo} alt={schoolName} /> : "🏫"}
                          </div>
                          <div>
                            <h2 style={{ margin: 0, fontSize: 18, color: "#123f24", lineHeight: 1.2 }}>{schoolName}</h2>
                            {schoolAddr && (
                              <div style={{ fontSize: 12, color: "#46543f", fontWeight: 600 }}>{schoolAddr}</div>
                            )}
                            <div style={{ fontSize: 13, fontWeight: 700, color: "#1d6b3c", marginTop: 2 }}>
                              {activePlan?.name} ({fmtYear(curYr, lang)})
                            </div>
                          </div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div className="esp-admit-badge">
                            {L("প্রবেশপত্র · ADMIT CARD", "ADMIT CARD")}
                          </div>
                          {st.studentUserId && (
                            <div style={{ fontSize: 11, fontWeight: 700, color: "#46543f", marginTop: 4 }}>
                              {L("আইডি:", "ID:")} {st.studentUserId}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Student Photo, Name, Roll, Class & Section (+ Seat if allocated) */}
                      <div className="esp-admit-profile">
                        <div className="esp-admit-photo">
                          {st.photo
                            ? <img src={st.photo} alt={st.name} />
                            : (st.name || "S").trim().charAt(0)}
                        </div>
                        <div className="esp-admit-info-grid">
                          <div className="esp-admit-field wide">
                            <small>{L("শিক্ষার্থীর নাম", "Student Name")}</small>
                            <b>
                              {st.name}
                              {st.nameEn ? <span style={{ fontWeight: 600, color: "#46543f", marginLeft: 6 }}>({st.nameEn})</span> : ""}
                            </b>
                          </div>
                          <div className="esp-admit-field">
                            <small>{L("রোল নং", "Roll No")}</small>
                            <b style={{ fontSize: 15 }}>{fmtNum(st.roll, lang)}</b>
                          </div>
                          <div className="esp-admit-field">
                            <small>{L("শ্রেণি", "Class")}</small>
                            <b>{tClass(st.cls, lang)}</b>
                          </div>
                          <div className="esp-admit-field">
                            <small>{L("শাখা", "Section")}</small>
                            <b>{tSection(secName, lang)}</b>
                          </div>
                          <div className="esp-admit-field">
                            <small>{alloc ? L("রুম ও সীট নং", "Room & Seat") : L("পিতা / অভিভাবক", "Father / Guardian")}</small>
                            <b>
                              {alloc
                                ? `${L("রুম", "Room")} ${alloc.roomNo} · ${L("সীট", "Seat")} ${fmtNum(alloc.seatNo, lang)}`
                                : (st.fatherName || st.guardian || "—")}
                            </b>
                          </div>
                        </div>
                      </div>

                      {/* Class & Section Exam Routine Table */}
                      <div className="esp-admit-routine-title">
                        <span>
                          📅 {L(
                            `পরীক্ষার সময়সূচি (${tClass(st.cls, lang)} — ${tSection(secName, lang)} শাখা)`,
                            `Exam Routine (${tClass(st.cls, lang)} — Section ${tSection(secName, lang)})`
                          )}
                        </span>
                        <span style={{ fontSize: 11.5, color: "#46543f" }}>
                          {L(`মোট পরীক্ষা: ${fmtNum(stRoutine.length, "bn")}টি`, `Total Exams: ${stRoutine.length}`)}
                        </span>
                      </div>

                      {stRoutine.length === 0 ? (
                        <div className="esp-admit-note" style={{ textAlign: "center", fontWeight: 600 }}>
                          {L(
                            `${tClass(st.cls, lang)} (${tSection(secName, lang)}) শ্রেণির পরীক্ষার রুটিন এখনো যুক্ত করা হয়নি।`,
                            `No exam routine found yet for ${tClass(st.cls, lang)} (${tSection(secName, lang)}).`
                          )}
                        </div>
                      ) : (
                        <table className="esp-admit-table">
                          <thead>
                            <tr>
                              <th style={{ width: 42, textAlign: "center" }}>{L("ক্রম", "SL")}</th>
                              <th>{L("তারিখ ও বার", "Date & Day")}</th>
                              <th>{L("সময়", "Time")}</th>
                              <th>{L("বিষয়ের নাম", "Subject")}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {stRoutine.map((ex, idx) => (
                              <tr key={ex.id || idx}>
                                <td style={{ textAlign: "center" }}>{fmtNum(idx + 1, lang)}</td>
                                <td>
                                  <b>{fmtDate(ex.date, lang)}</b>{" "}
                                  <span style={{ color: "#46543f" }}>({tDay(weekdayBnFromIso(ex.date), lang)})</span>
                                </td>
                                <td style={{ whiteSpace: "nowrap" }}>
                                  {formatTime12h(ex.startTime, lang)} — {formatTime12h(ex.endTime, lang)}
                                </td>
                                <td>
                                  <b>{tSubject(ex.subject, lang)}</b>
                                  {ex.note ? <span style={{ color: "#53634e", marginLeft: 5 }}>({ex.note})</span> : ""}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}

                      <div className="esp-admit-note">
                        <b>{L("নির্দেশাবলি:", "Instructions:")}</b>{" "}
                        {L(
                          "পরীক্ষা শুরু হওয়ার অন্তত ১৫ মিনিট পূর্বে নির্ধারিত আসনে উপস্থিত থাকতে হবে এবং প্রতিটি পরীক্ষার দিন এই প্রবেশপত্র অবশ্যই সাথে আনতে হবে।",
                          "Examinees must take their seat at least 15 minutes before the exam starts and carry this Admit Card on every exam day."
                        )}
                      </div>

                      <div className="esp-admit-foot">
                        <div className="esp-admit-sig-box">
                          <div style={{ height: 28 }} />
                          <div style={{ borderTop: "1.5px solid #18261a", paddingTop: 3 }}>
                            {L("শ্রেণি শিক্ষক", "Class Teacher")}
                          </div>
                        </div>
                        <div className="esp-admit-sig-box">
                          <div style={{ height: 28 }} />
                          <div style={{ borderTop: "1.5px solid #18261a", paddingTop: 3 }}>
                            {L("পরীক্ষা নিয়ন্ত্রক", "Exam Controller")}
                          </div>
                        </div>
                        <div className="esp-admit-sig-box">
                          {settings?.principalSignature
                            ? <img src={settings.principalSignature} alt={L("প্রধান শিক্ষকের স্বাক্ষর", "Principal Signature")} className="esp-admit-sig-img" />
                            : <div style={{ height: 28 }} />}
                          <div style={{ borderTop: "1.5px solid #18261a", paddingTop: 3 }}>
                            {L("প্রধান শিক্ষক / অধ্যক্ষ", "Principal / Head Teacher")}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* New Exam Campaign Modal */}
      {newExamModal && (
        <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setNewExamModal(false); }}>
          <form className="modal" onSubmit={handleCreateExam}>
            <h2>{L("নতুন পরীক্ষা তৈরি করুন", "Create New Exam")} ({fmtYear(curYr, lang)})</h2>
            <p className="sub">{L("এই শিক্ষাবর্ষের জন্য আলাদা রুটিন ও সীট প্লান তৈরি হবে", "Creates an independent routine & seat plan for this year")}</p>
            <div className="form-grid">
              <div className="full">
                <label>{L("পরীক্ষার নাম*", "Exam Name*")}</label>
                <input
                  required
                  value={newExamForm.name}
                  onChange={e => setNewExamForm({ ...newExamForm, name: e.target.value })}
                  placeholder={L(`যেমন: বার্ষিক পরীক্ষা ${fmtYear(curYr, "bn")}`, `e.g. Annual Exam ${curYr}`)}
                />
              </div>
              <div>
                <label>{L("পরীক্ষার ধরন", "Exam Type")}</label>
                <select value={newExamForm.examType} onChange={e => setNewExamForm({ ...newExamForm, examType: e.target.value })}>
                  <option value="half_yearly">{L("ষান্মাসিক পরীক্ষা", "Half-Yearly Exam")}</option>
                  <option value="annual">{L("বার্ষিক পরীক্ষা", "Annual Exam")}</option>
                  <option value="class_test">{L("শ্রেণি / মডেল টেস্ট", "Class / Model Test")}</option>
                  <option value="custom">{L("অন্যান্য", "Custom")}</option>
                </select>
              </div>
              <div>
                <label>{L("শুরুর সময়", "Default Start Time")}</label>
                <input type="time" value={newExamForm.startTime} onChange={e => setNewExamForm({ ...newExamForm, startTime: e.target.value })} />
              </div>
              <div>
                <label>{L("শেষের সময়", "Default End Time")}</label>
                <input type="time" value={newExamForm.endTime} onChange={e => setNewExamForm({ ...newExamForm, endTime: e.target.value })} />
              </div>
            </div>
            <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
              <button type="submit" className="btn btn-brand" style={{ flex: 1 }}>{L("তৈরি করুন", "Create")}</button>
              <button type="button" className="btn btn-ghost" onClick={() => setNewExamModal(false)}>{L("বাতিল", "Cancel")}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

import React, { useMemo, useState, useEffect } from "react";
import { useElasticIndicator } from "./motion";
import { EditHistoryBadge } from "./AuditLogModule.jsx";
import {
  ROUTINE_ALL_DAYS,
  toBnStr,
  ordinalPeriodBn,
  secSlotKey,
  cellSlotKey,
  formatMinutes12hBn,
  parseTimeMinutes,
  defaultRoutineConfig,
  normalizeRoutineConfig,
  normalizeRoutineState,
  buildRoutineTimeline,
  maxSpanFromPeriod,
  mergedPeriodTimeRangeBn,
  getCoveredPeriodsForRow,
  findTeacherClashes,
  getConsecutiveStreakMap,
  checkTeacherStreakIfAssigned,
  computeTeacherWeeklyStats,
  deriveTeacherDayRow,
  generateSmartMasterRoutine,
  autoCoordinateRoutineViolations,
  buildTeacherShortCodeMap,
  getTeacherClassAssignmentsMap,
  teacherCoversClassSubject
} from "./routineUtils.js";
import {
  useLang,
  fmtYear,
  tClass,
  tSection,
  tDay,
  tSubject,
  tDesignation,
  tBreakLabel,
  translateHtmlFragment
} from "./i18n.js";

function escapeHtml(v) {
  return String(v == null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function slotFreeStatusForTeacher(entries, day, period, span, teacherId, ignoreSecKey, ignoreCommonId, timeline) {
  if (!teacherId) return { free: true, busyAt: [] };
  const busyAt = [];
  const pEnd = period + Math.max(1, span) - 1;
  Object.entries(entries || {}).forEach(([k, entry]) => {
    if (!entry) return;
    const parts = k.split("|");
    if (parts.length !== 3) return;
    const [eDay, eSecKey, ePStr] = parts;
    if (eDay !== day) return;
    if (eSecKey === ignoreSecKey && Number(ePStr) === Number(period)) return;
    if (ignoreCommonId && entry.commonId && entry.commonId === ignoreCommonId) return;
    const eStart = Number(ePStr) || 1;
    const eSpan = Math.min(Math.max(1, entry.span || 1), maxSpanFromPeriod(timeline, eStart));
    const eEnd = eStart + eSpan - 1;
    if (period <= eEnd && eStart <= pEnd) {
      if ((entry.items || []).some(it => it.teacherId === teacherId)) {
        busyAt.push(eSecKey.replace("::", " (") + ")");
      }
    }
  });
  return { free: busyAt.length === 0, busyAt: Array.from(new Set(busyAt)) };
}

function ClassSubjectAssignModal({
  teacher,
  classes,
  allSchoolSubjectNames,
  normalizeClassSections,
  normalizeSectionSubjects,
  initialFocusClass,
  weeklyPeriods = 0,
  onSave,
  onClose
}) {
  const { lang, L } = useLang();
  const schoolClassNames = useMemo(
    () => (classes || []).map(c => c.name).filter(Boolean),
    [classes]
  );

  const initialState = useMemo(() => {
    const existingMap = getTeacherClassAssignmentsMap(teacher, schoolClassNames);
    const baseClasses = (teacher.teachingClasses || []).filter(c => schoolClassNames.includes(c));
    const initClasses = Array.from(
      new Set([
        ...baseClasses,
        ...Array.from(existingMap.keys()),
        ...(initialFocusClass && schoolClassNames.includes(initialFocusClass) ? [initialFocusClass] : [])
      ])
    );
    const orderedClasses = schoolClassNames.filter(c => initClasses.includes(c));
    const subMap = {};
    const secMap = {};
    orderedClasses.forEach(cls => {
      const ex = existingMap.get(cls);
      subMap[cls] = ex ? [...ex.subjects] : [];
      secMap[cls] = ex && ex.section ? ex.section : "সব শাখা";
    });
    const focus =
      (initialFocusClass && orderedClasses.includes(initialFocusClass) && initialFocusClass) ||
      orderedClasses[0] ||
      schoolClassNames[0] ||
      "";
    return { orderedClasses, subMap, secMap, focus };
  }, [teacher, schoolClassNames, initialFocusClass]);

  const [selectedClasses, setSelectedClasses] = useState(initialState.orderedClasses);
  const [classSubjectsMap, setClassSubjectsMap] = useState(initialState.subMap);
  const [classSectionMap, setClassSectionMap] = useState(initialState.secMap);
  const [activeClass, setActiveClass] = useState(initialState.focus);
  const [subSearchQ, setSubSearchQ] = useState("");
  const [showAllSchoolSubs, setShowAllSchoolSubs] = useState(false);
  const [customSubInput, setCustomSubInput] = useState("");

  useEffect(() => {
    setSelectedClasses(initialState.orderedClasses);
    setClassSubjectsMap(initialState.subMap);
    setClassSectionMap(initialState.secMap);
    setActiveClass(initialState.focus);
    setSubSearchQ("");
    setCustomSubInput("");
  }, [initialState]);

  const selectOrFocusClass = clsName => {
    if (!selectedClasses.includes(clsName)) {
      const nextSet = new Set([...selectedClasses, clsName]);
      setSelectedClasses(schoolClassNames.filter(c => nextSet.has(c)));
      setClassSubjectsMap(prev => (prev[clsName] ? prev : { ...prev, [clsName]: [] }));
      setClassSectionMap(prev => (prev[clsName] ? prev : { ...prev, [clsName]: "সব শাখা" }));
    }
    setActiveClass(clsName);
  };

  const removeSelectedClass = clsName => {
    const nextList = selectedClasses.filter(c => c !== clsName);
    setSelectedClasses(nextList);
    if (activeClass === clsName) {
      setActiveClass(nextList[0] || "");
    }
  };

  const activeClsObj = useMemo(
    () => (classes || []).find(c => c.name === activeClass) || null,
    [classes, activeClass]
  );

  const activeClassSections = useMemo(() => {
    if (!activeClsObj) return [];
    return normalizeClassSections(activeClsObj).map(s => s.name);
  }, [activeClsObj, normalizeClassSections]);

  const activeClassNativeSubjects = useMemo(() => {
    if (!activeClsObj) return [];
    const seen = new Set();
    const out = [];
    normalizeClassSections(activeClsObj).forEach(sec => {
      normalizeSectionSubjects(activeClsObj, sec, []).forEach(sb => {
        const nm = String(sb && sb.name ? sb.name : sb || "").trim();
        if (nm && !seen.has(nm)) {
          seen.add(nm);
          out.push(nm);
        }
      });
    });
    return out;
  }, [activeClsObj, normalizeClassSections, normalizeSectionSubjects]);

  const teacherCoreSubjects = useMemo(() => {
    return Array.from(
      new Set([teacher.subject, ...(teacher.additionalSubjects || [])].map(s => String(s || "").trim()).filter(Boolean))
    );
  }, [teacher.subject, teacher.additionalSubjects]);

  const activeSelectedSubs = useMemo(
    () => (activeClass ? classSubjectsMap[activeClass] || [] : []),
    [classSubjectsMap, activeClass]
  );

  const candidateSubjects = useMemo(() => {
    const combined = showAllSchoolSubs
      ? [...activeClassNativeSubjects, ...teacherCoreSubjects, ...(allSchoolSubjectNames || []), ...activeSelectedSubs]
      : [...activeClassNativeSubjects, ...teacherCoreSubjects, ...activeSelectedSubs];
    const uniq = Array.from(new Set(combined.map(s => String(s || "").trim()).filter(Boolean)));
    const q = subSearchQ.trim().toLowerCase();
    if (!q) return uniq;
    return uniq.filter(s => s.toLowerCase().includes(q));
  }, [showAllSchoolSubs, activeClassNativeSubjects, teacherCoreSubjects, allSchoolSubjectNames, activeSelectedSubs, subSearchQ]);

  const toggleSubjectForActiveClass = subName => {
    if (!activeClass) return;
    if (!selectedClasses.includes(activeClass)) {
      selectOrFocusClass(activeClass);
    }
    setClassSubjectsMap(prev => {
      const cur = prev[activeClass] || [];
      const next = cur.includes(subName) ? cur.filter(s => s !== subName) : [...cur, subName];
      return { ...prev, [activeClass]: next };
    });
  };

  const addCustomSubjectToActiveClass = () => {
    const clean = customSubInput.trim();
    if (!clean || !activeClass) return;
    if (!selectedClasses.includes(activeClass)) {
      selectOrFocusClass(activeClass);
    }
    setClassSubjectsMap(prev => {
      const cur = prev[activeClass] || [];
      if (cur.includes(clean)) return prev;
      return { ...prev, [activeClass]: [...cur, clean] };
    });
    setCustomSubInput("");
  };

  const addTeacherDefaultsToActiveClass = () => {
    if (!activeClass) return;
    if (!selectedClasses.includes(activeClass)) {
      selectOrFocusClass(activeClass);
    }
    setClassSubjectsMap(prev => ({
      ...prev,
      [activeClass]: Array.from(new Set([...(prev[activeClass] || []), ...teacherCoreSubjects]))
    }));
  };

  const handleSave = e => {
    e.preventDefault();
    const ordered = schoolClassNames.filter(c => selectedClasses.includes(c));
    onSave({
      teacherId: teacher.id,
      teachingClasses: ordered,
      assignments: ordered.map(cls => {
        const subs = Array.from(new Set((classSubjectsMap[cls] || []).map(s => s.trim()).filter(Boolean)));
        return {
          cls,
          section: classSectionMap[cls] || "সব শাখা",
          subject: subs.join(", "),
          subjects: subs
        };
      })
    });
  };

  return (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="modal xl" onSubmit={handleSave}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
          <div>
            <h2>{L("বরাদ্দকৃত শ্রেণি ও শ্রেণিভিত্তিক বিষয় নির্ধারণ", "Assign Classes & Class-wise Subjects")}</h2>
            <p className="sub tabular-nums" style={{ marginBottom: 8 }}>
              {teacher.name} ({toBnStr(teacher.teacherCode, lang)}) · {L("প্রধান বিষয়", "Primary Subject")}: <b>{tSubject(teacher.subject, lang)}</b> · {L("সাপ্তাহিক ক্লাস", "Weekly Classes")}: <b>{toBnStr(weeklyPeriods, lang)}{L("টি", "")}</b>
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>{L("বন্ধ করুন", "Close")}</button>
        </div>

        {/* ধাপ ১: শ্রেণি নির্বাচন */}
        <div className="routine-modal-box" style={{ marginTop: 4 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <label style={{ margin: 0 }}>
              {L(
                `ধাপ ১ — বরাদ্দকৃত শ্রেণি নির্বাচন করুন (${toBnStr(selectedClasses.length, lang)}টি শ্রেণি নির্বাচিত)`,
                `Step 1 — Select Assigned Classes (${toBnStr(selectedClasses.length, lang)} selected)`
              )}
            </label>
            <span style={{ fontSize: "12px", color: "var(--muted)" }}>
              {L("যেকোনো শ্রেণিতে ক্লিক করে সেটি নির্বাচন করুন ও নিচে ওই শ্রেণির বিষয় বরাদ্দ করুন", "Click any class to select it and assign its subjects below")}
            </span>
          </div>
          <div className="class-chip-grid">
            {schoolClassNames.map(clsName => {
              const isSelected = selectedClasses.includes(clsName);
              const isFocused = activeClass === clsName;
              const subCnt = (classSubjectsMap[clsName] || []).length;
              return (
                <div key={clsName} style={{ display: "inline-flex", alignItems: "stretch" }}>
                  <button
                    type="button"
                    className={`class-chip-btn ${isSelected ? "on" : ""}`}
                    style={{
                      borderTopRightRadius: isSelected ? 0 : 8,
                      borderBottomRightRadius: isSelected ? 0 : 8,
                      boxShadow: isFocused ? "0 0 0 2px var(--accent)" : undefined
                    }}
                    onClick={() => selectOrFocusClass(clsName)}
                  >
                    {isSelected ? "✓ " : "+ "}
                    {tClass(clsName, lang)}
                    {isSelected && subCnt > 0 ? ` (${toBnStr(subCnt, lang)})` : ""}
                  </button>
                  {isSelected && (
                    <button
                      type="button"
                      aria-label={L(`${clsName} শ্রেণি সরান`, `Remove ${tClass(clsName, lang)}`)}
                      title={L(`${clsName} শ্রেণি সরান`, `Remove ${tClass(clsName, lang)}`)}
                      onClick={() => removeSelectedClass(clsName)}
                      style={{
                        minHeight: 34,
                        padding: "0 8px",
                        border: "1px solid var(--brand)",
                        borderLeft: "1px solid rgba(255,255,255,.35)",
                        borderRadius: "0 8px 8px 0",
                        background: "var(--brand)",
                        color: "#fff",
                        fontWeight: 700,
                        fontSize: "13px"
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ধাপ ২: নির্বাচিত শ্রেণির জন্য বিষয় বরাদ্দ */}
        <div className="routine-modal-box">
          {!activeClass || !selectedClasses.includes(activeClass) ? (
            <div style={{ textAlign: "center", padding: "14px 8px", color: "var(--muted)", fontSize: "13.5px" }}>
              {L("উপরের ধাপ ১ থেকে একটি শ্রেণিতে ক্লিক করুন — এরপর সেই শ্রেণির বিষয়সমূহ নির্বাচন করতে পারবেন।", "Click a class in Step 1 above to assign its subjects.")}
            </div>
          ) : (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                <div>
                  <label style={{ margin: 0, fontSize: "14px", color: "var(--brand)" }}>
                    {L(
                      `ধাপ ২ — "${activeClass}" শ্রেণির জন্য বিষয় বরাদ্দ করুন (${toBnStr(activeSelectedSubs.length, lang)}টি নির্বাচিত)`,
                      `Step 2 — Assign Subjects for ${tClass(activeClass, lang)} (${toBnStr(activeSelectedSubs.length, lang)} selected)`
                    )}
                  </label>
                  <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                    {L(`${activeClass} শ্রেণির পাঠ্যবই ও বিষয় তালিকা থেকে ক্লিক করে নির্বাচন করুন`, `Click subjects from ${tClass(activeClass, lang)} curriculum below`)}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  <select
                    aria-label={L(`${activeClass}-এর শাখা`, `Section for ${tClass(activeClass, lang)}`)}
                    style={{ width: "auto", minHeight: 34, padding: "4px 8px", fontSize: "12.5px" }}
                    value={classSectionMap[activeClass] || "সব শাখা"}
                    onChange={e => setClassSectionMap(prev => ({ ...prev, [activeClass]: e.target.value }))}
                  >
                    <option value="সব শাখা">{L("সব শাখা", "All Sections")}</option>
                    {activeClassSections.map(sec => (
                      <option key={sec} value={sec}>{tSection(sec, lang)}{L(" শাখা", "")}</option>
                    ))}
                  </select>
                  <button type="button" className="mini-btn" onClick={addTeacherDefaultsToActiveClass}>
                    {L("+ শিক্ষকের নিজের বিষয়", "+ Teacher's Own Subjects")}
                  </button>
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => setClassSubjectsMap(prev => ({ ...prev, [activeClass]: [] }))}
                  >
                    {L("খালি করুন", "Clear")}
                  </button>
                  <button type="button" className="mini-btn red" onClick={() => removeSelectedClass(activeClass)}>
                    {L("শ্রেণি বাদ দিন", "Remove Class")}
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
                <input
                  type="search"
                  style={{ flex: "1 1 200px", minHeight: 36 }}
                  value={subSearchQ}
                  onChange={e => setSubSearchQ(e.target.value)}
                  placeholder={L("বিষয় খুঁজুন…", "Search subjects…")}
                />
                <div style={{ display: "flex", gap: 6, flex: "1 1 230px" }}>
                  <input
                    style={{ minHeight: 36 }}
                    value={customSubInput}
                    onChange={e => setCustomSubInput(e.target.value)}
                    placeholder={L("তালিকায় না থাকলে বিষয় লিখুন…", "Type custom subject…")}
                    onKeyDown={e => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomSubjectToActiveClass();
                      }
                    }}
                  />
                  <button type="button" className="btn btn-ghost btn-sm" onClick={addCustomSubjectToActiveClass}>
                    {L("+ যুক্ত", "+ Add")}
                  </button>
                </div>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 6, margin: 0, cursor: "pointer", fontSize: "12.5px" }}>
                  <input
                    type="checkbox"
                    style={{ width: "auto", minHeight: "auto" }}
                    checked={showAllSchoolSubs}
                    onChange={e => setShowAllSchoolSubs(e.target.checked)}
                  />
                  {L("অন্যান্য শ্রেণির বিষয়ও দেখান", "Show all school subjects")}
                </label>
              </div>

              <div className="subject-pick-grid">
                {candidateSubjects.map(sb => {
                  const on = activeSelectedSubs.includes(sb);
                  return (
                    <button
                      key={sb}
                      type="button"
                      className={`class-chip-btn ${on ? "on" : ""}`}
                      onClick={() => toggleSubjectForActiveClass(sb)}
                    >
                      {on ? `✓ ${tSubject(sb, lang)}` : `+ ${tSubject(sb, lang)}`}
                    </button>
                  );
                })}
                {candidateSubjects.length === 0 && (
                  <span style={{ fontSize: "12.5px", color: "var(--muted)" }}>
                    {L('কোনো বিষয় পাওয়া যায়নি — উপরে লিখুন বা "অন্যান্য শ্রেণির বিষয়ও দেখান" টিক দিন।', 'No subjects found — add custom above or tick "Show all school subjects".')}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* সারসংক্ষেপ */}
        {selectedClasses.length > 0 && (
          <div style={{ marginTop: 10, padding: "10px 12px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--surface)", fontSize: "12.5px", display: "grid", gap: 4 }}>
            <b style={{ color: "var(--ink)" }}>{L("নির্বাচিত শ্রেণি ও বিষয়ের সারসংক্ষেপ:", "Summary of Selected Classes & Subjects:")}</b>
            {selectedClasses.map(cls => {
              const subs = classSubjectsMap[cls] || [];
              const secLabel = classSectionMap[cls] && classSectionMap[cls] !== "সব শাখা" ? ` (${tSection(classSectionMap[cls], lang)})` : "";
              return (
                <div key={cls} style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "baseline" }}>
                  <button
                    type="button"
                    onClick={() => setActiveClass(cls)}
                    style={{ background: "none", border: "none", padding: 0, fontWeight: 700, color: "var(--brand)", textDecoration: "underline dotted" }}
                  >
                    {tClass(cls, lang)}{secLabel}:
                  </button>
                  <span style={{ color: subs.length ? "var(--ink2)" : "var(--muted)" }}>
                    {subs.length ? subs.map(sb => tSubject(sb, lang)).join(", ") : L(`বিষয় নির্ধারিত নয় (প্রধান বিষয়: ${teacher.subject})`, `No subjects assigned (Primary: ${tSubject(teacher.subject, lang)})`)}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <div style={{ display: "flex", gap: 9, marginTop: 14, flexWrap: "wrap" }}>
          <button type="submit" className="btn btn-brand" style={{ flex: 1 }}>
            {L("✓ বরাদ্দকৃত শ্রেণি ও বিষয় সংরক্ষণ করুন", "✓ Save Assigned Classes & Subjects")}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {L("বাতিল", "Cancel")}
          </button>
        </div>
      </form>
    </div>
  );
}

function AddRoutineTeacherModal({
  allTeachers,
  excludedIds,
  classes,
  allSchoolSubjectNames,
  normalizeClassSections,
  onSave,
  onClose
}) {
  const { lang, L } = useLang();
  const excludedSet = useMemo(() => new Set(excludedIds || []), [excludedIds]);
  const notInRoutineTeachers = useMemo(
    () => (allTeachers || []).filter(t => excludedSet.has(t.id)),
    [allTeachers, excludedSet]
  );
  const inRoutineTeachers = useMemo(
    () => (allTeachers || []).filter(t => !excludedSet.has(t.id)),
    [allTeachers, excludedSet]
  );

  const [selectedId, setSelectedId] = useState(() =>
    notInRoutineTeachers[0] ? notInRoutineTeachers[0].id : ""
  );

  const selectedTeacher = useMemo(
    () => (allTeachers || []).find(t => t.id === selectedId) || null,
    [allTeachers, selectedId]
  );

  const [shortCode, setShortCode] = useState("");
  const [primarySub, setPrimarySub] = useState("");
  const [extraSubs, setExtraSubs] = useState([]);
  const [teachClasses, setTeachClasses] = useState([]);
  const [ctClass, setCtClass] = useState("");
  const [ctSection, setCtSection] = useState("ক");
  const [subSearchQ, setSubSearchQ] = useState("");

  useEffect(() => {
    if (!selectedTeacher) {
      setShortCode("");
      setPrimarySub("");
      setExtraSubs([]);
      setTeachClasses([]);
      setCtClass("");
      setCtSection("ক");
      return;
    }
    setShortCode(selectedTeacher.shortCode || "");
    setPrimarySub(selectedTeacher.subject || "");
    setExtraSubs(Array.isArray(selectedTeacher.additionalSubjects) ? [...selectedTeacher.additionalSubjects] : []);
    setTeachClasses(Array.isArray(selectedTeacher.teachingClasses) ? [...selectedTeacher.teachingClasses] : []);
    setCtClass(selectedTeacher.classTeacherClass || "");
    setCtSection(selectedTeacher.classTeacherSection || "ক");
    setSubSearchQ("");
  }, [selectedTeacher]);

  const schoolClassNames = useMemo(
    () => (classes || []).map(c => c.name).filter(Boolean),
    [classes]
  );

  const ctSecOpts = useMemo(() => {
    if (!ctClass) return ["ক", "খ", "গ"];
    const matched = (classes || []).find(c => c.name === ctClass);
    return matched ? normalizeClassSections(matched).map(s => s.name) : ["ক", "খ", "গ"];
  }, [ctClass, classes, normalizeClassSections]);

  const subjectChoices = useMemo(() => {
    const base = Array.from(
      new Set([...(allSchoolSubjectNames || []), primarySub, ...extraSubs].filter(Boolean))
    );
    const q = subSearchQ.trim().toLowerCase();
    return q ? base.filter(s => s.toLowerCase().includes(q)) : base;
  }, [allSchoolSubjectNames, primarySub, extraSubs, subSearchQ]);

  const handleSubmit = e => {
    e.preventDefault();
    if (!selectedTeacher) return;
    onSave({
      teacherId: selectedTeacher.id,
      shortCode: shortCode.trim().slice(0, 12),
      subject: primarySub.trim() || selectedTeacher.subject || "সাধারণ",
      additionalSubjects: Array.from(
        new Set(extraSubs.map(s => String(s || "").trim()).filter(s => s && s !== primarySub.trim()))
      ),
      teachingClasses: teachClasses,
      classTeacherClass: ctClass,
      classTeacherSection: ctClass ? (ctSection || ctSecOpts[0] || "ক") : ""
    });
  };

  return (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="modal wide" onSubmit={handleSubmit}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
          <div>
            <h2>{L("নতুন শিক্ষক যোগ করুন", "Add Teacher to Routine")}</h2>
            <p className="sub" style={{ marginBottom: 10 }}>
              {L("ওয়েবসাইটের “শিক্ষক” তালিকা থেকে ড্রপডাউনের মাধ্যমে শিক্ষক নির্বাচন করে রুটিনে যুক্ত করুন", "Select a teacher from the school roster dropdown to add to the routine")}
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>{L("বন্ধ করুন", "Close")}</button>
        </div>

        <div className="routine-modal-box" style={{ marginTop: 0 }}>
          <label htmlFor="routine-add-teacher-select">{L("শিক্ষকের নাম *", "Teacher Name *")}</label>
          <select
            id="routine-add-teacher-select"
            required
            value={selectedId}
            onChange={e => setSelectedId(e.target.value)}
          >
            <option value="">{L("— ওয়েবসাইটের শিক্ষক তালিকা থেকে নির্বাচন করুন —", "— Select from school teacher roster —")}</option>
            {notInRoutineTeachers.length > 0 && (
              <optgroup label={L(`রুটিন তালিকায় যুক্ত নেই (${toBnStr(notInRoutineTeachers.length, lang)} জন)`, `Not in Routine (${toBnStr(notInRoutineTeachers.length, lang)})`)}>
                {notInRoutineTeachers.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({toBnStr(t.teacherCode, lang)} · {tSubject(t.subject, lang)})
                  </option>
                ))}
              </optgroup>
            )}
            {inRoutineTeachers.length > 0 && (
              <optgroup label={L(`ওয়েবসাইটের শিক্ষক তালিকা — রুটিনে সক্রিয় (${toBnStr(inRoutineTeachers.length, lang)} জন)`, `Active in Routine (${toBnStr(inRoutineTeachers.length, lang)})`)}>
                {inRoutineTeachers.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({toBnStr(t.teacherCode, lang)} · {tSubject(t.subject, lang)}) ✓
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          {(allTeachers || []).length === 0 && (
            <div style={{ marginTop: 6, fontSize: "12.5px", color: "var(--danger)" }}>
              {L("ওয়েবসাইটের “শিক্ষক” তালিকায় কোনো শিক্ষক নেই — প্রথমে “শিক্ষক” পাতা থেকে শিক্ষক যোগ করুন।", "No teachers found in school roster — please add teachers first.")}
            </div>
          )}
        </div>

        {selectedTeacher && (
          <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
            <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", padding: "10px 12px", borderRadius: 8, background: "var(--surface2)", border: "1px solid var(--line)" }}>
              {selectedTeacher.photo
                ? <img src={selectedTeacher.photo} alt={selectedTeacher.name} className="stu-ava-sm" style={{ borderRadius: "50%" }} />
                : <span className="stu-ava-sm" style={{ borderRadius: "50%" }}>{(selectedTeacher.name || "T").trim().charAt(0)}</span>}
              <div style={{ fontSize: "13px" }}>
                <b>{selectedTeacher.name}</b> · <span>{tDesignation(selectedTeacher.designation, lang)}</span>
                <div className="tabular-nums" style={{ fontSize: "12px", color: "var(--muted)" }}>
                  {L("আইডি", "ID")}: {toBnStr(selectedTeacher.teacherCode, lang)} · {L("মোবাইল", "Phone")}: {toBnStr(selectedTeacher.phone || "—", lang)}
                </div>
              </div>
            </div>

            <div className="form-grid">
              <div>
                <label>{L("প্রধান বিষয় *", "Primary Subject *")}</label>
                <select value={primarySub} onChange={e => setPrimarySub(e.target.value)} required>
                  {Array.from(new Set([...(allSchoolSubjectNames || []), primarySub].filter(Boolean))).map(sb => (
                    <option key={sb} value={sb}>{tSubject(sb, lang)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>{L("রুটিন শর্ট কোড (ঐচ্ছিক)", "Routine Short Code (Optional)")}</label>
                <input
                  value={shortCode}
                  maxLength={12}
                  onChange={e => setShortCode(e.target.value)}
                  placeholder={L("যেমন: LR / আ.কা", "e.g. LR / AK")}
                />
              </div>
              <div>
                <label>{L("শ্রেণি শিক্ষক", "Class Teacher")}</label>
                <select
                  value={ctClass}
                  onChange={e => {
                    const clsVal = e.target.value;
                    setCtClass(clsVal);
                    if (clsVal) {
                      const m = (classes || []).find(c => c.name === clsVal);
                      const secs = m ? normalizeClassSections(m).map(s => s.name) : ["ক"];
                      if (!secs.includes(ctSection)) setCtSection(secs[0] || "ক");
                    }
                  }}
                >
                  <option value="">{L("— শ্রেণি শিক্ষক নন —", "— None —")}</option>
                  {schoolClassNames.map(c => <option key={c} value={c}>{tClass(c, lang)}</option>)}
                </select>
              </div>
              <div>
                <label>{L("শ্রেণি শিক্ষকের শাখা", "Class Teacher Section")}</label>
                <select value={ctSection} onChange={e => setCtSection(e.target.value)} disabled={!ctClass}>
                  {ctSecOpts.map(sec => <option key={sec} value={sec}>{tSection(sec, lang)}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label>{L(`বরাদ্দকৃত শ্রেণি (${toBnStr(teachClasses.length, lang)}টি নির্বাচিত)`, `Assigned Classes (${toBnStr(teachClasses.length, lang)} selected)`)}</label>
              <div className="class-chip-grid">
                {schoolClassNames.map(clsName => {
                  const on = teachClasses.includes(clsName);
                  return (
                    <button
                      key={clsName}
                      type="button"
                      className={`class-chip-btn ${on ? "on" : ""}`}
                      onClick={() =>
                        setTeachClasses(prev =>
                          prev.includes(clsName) ? prev.filter(x => x !== clsName) : [...prev, clsName]
                        )
                      }
                    >
                      {on ? "✓ " : "+ "}{tClass(clsName, lang)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label>{L(`অতিরিক্ত পাঠদান বিষয়সমূহ (${toBnStr(extraSubs.length, lang)}টি নির্বাচিত)`, `Additional Teaching Subjects (${toBnStr(extraSubs.length, lang)} selected)`)}</label>
              <input
                type="search"
                value={subSearchQ}
                onChange={e => setSubSearchQ(e.target.value)}
                placeholder={L("বিষয় খুঁজুন…", "Search subjects…")}
                style={{ marginBottom: 6, minHeight: 36 }}
              />
              <div className="subject-pick-grid">
                {subjectChoices.map(sb => {
                  const isPrimary = sb === primarySub;
                  const on = extraSubs.includes(sb);
                  return (
                    <button
                      key={sb}
                      type="button"
                      disabled={isPrimary}
                      className={`class-chip-btn ${on || isPrimary ? "on" : ""}`}
                      style={isPrimary ? { opacity: 0.7 } : undefined}
                      onClick={() =>
                        setExtraSubs(prev => (prev.includes(sb) ? prev.filter(x => x !== sb) : [...prev, sb]))
                      }
                    >
                      {isPrimary ? `★ ${tSubject(sb, lang)}` : on ? `✓ ${tSubject(sb, lang)}` : `+ ${tSubject(sb, lang)}`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div style={{ display: "flex", gap: 9, marginTop: 16, flexWrap: "wrap" }}>
          <button type="submit" className="btn btn-brand" style={{ flex: 1 }} disabled={!selectedTeacher}>
            {L("✓ রুটিনে শিক্ষক যুক্ত ও সংরক্ষণ করুন", "✓ Add Teacher & Save")}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {L("বাতিল", "Cancel")}
          </button>
        </div>
      </form>
    </div>
  );
}

function RoutineSlotModal({
  initial,
  routine,
  timeline,
  allSectionsMeta,
  allSectionKeys,
  teachers,
  allSubjectNames,
  normalizeSectionSubjects,
  teacherCoversSubject,
  canApproveConsecutive,
  canDelete = true,
  onSave,
  onDelete,
  onClose
}) {
  const { lang, L } = useLang();
  const secByKey = useMemo(() => new Map(allSectionsMeta.map(s => [s.secKey, s])), [allSectionsMeta]);
  const ALL_DAYS_VAL = "__ALL_DAYS__";
  const allDaysList = routine.config.days && routine.config.days.length ? routine.config.days : ["রবিবার"];
  const allDaysRangeLabel = allDaysList.length > 1
    ? `${tDay(allDaysList[0], lang)}-${tDay(allDaysList[allDaysList.length - 1], lang)}`
    : tDay(allDaysList[0], lang);

  const [day, setDay] = useState(initial.day || allDaysList[0] || "রবিবার");
  const isAllDays = day === ALL_DAYS_VAL;
  const targetDaysList = useMemo(
    () => (isAllDays ? allDaysList : [day]),
    [isAllDays, allDaysList, day]
  );

  const [secKey, setSecKey] = useState(initial.secKey || (allSectionsMeta[0] && allSectionsMeta[0].secKey) || "");
  const [period, setPeriod] = useState(Number(initial.period) || 1);

  const curMeta = secByKey.get(secKey) || allSectionsMeta[0];
  const existingEntry = useMemo(() => {
    for (const d of targetDaysList) {
      const e = (routine.entries || {})[cellSlotKey(d, secKey, period)];
      if (e) return e;
    }
    return null;
  }, [routine.entries, targetDaysList, secKey, period]);

  const [span, setSpan] = useState(() => (existingEntry ? existingEntry.span : 1));
  const [items, setItems] = useState(() =>
    existingEntry && existingEntry.items && existingEntry.items.length
      ? existingEntry.items.map(it => ({ ...it }))
      : [{
          subject: "",
          teacherId: initial.presetTeacherId || "",
          studentCount: 0
        }]
  );
  const [isCommon, setIsCommon] = useState(() => Boolean(existingEntry && existingEntry.commonId));
  const [commonTargets, setCommonTargets] = useState(() => {
    if (existingEntry && existingEntry.commonTargets && existingEntry.commonTargets.length) {
      return Array.from(new Set([secKey, ...existingEntry.commonTargets]));
    }
    return [secKey];
  });
  const [showOtherClassesInCommon, setShowOtherClassesInCommon] = useState(() => {
    if (!existingEntry || !existingEntry.commonTargets) return false;
    const baseCls = curMeta ? curMeta.clsName : "";
    return existingEntry.commonTargets.some(tk => {
      const m = secByKey.get(tk);
      return m && m.clsName !== baseCls;
    });
  });
  const [room, setRoom] = useState(() => (existingEntry && existingEntry.room) || (curMeta && curMeta.room) || "");
  const [note, setNote] = useState(() => (existingEntry && existingEntry.note) || "");
  const [adminApproveStreak, setAdminApproveStreak] = useState(() => Boolean(existingEntry && existingEntry.adminApprovedStreak));
  const [formErr, setFormErr] = useState("");

  // Sync form state when picking a different cell inside the "+ রুটিনে ক্লাস দিন" modal flow
  const reloadCellIfChanged = (nDay, nSecKey, nPeriod, preserveFilled = false) => {
    const checkDays = nDay === ALL_DAYS_VAL ? allDaysList : [nDay];
    let nxt = null;
    for (const d of checkDays) {
      const e = (routine.entries || {})[cellSlotKey(d, nSecKey, nPeriod)];
      if (e) { nxt = e; break; }
    }
    const meta = secByKey.get(nSecKey);
    const hasTypedContent = preserveFilled && items.some(it => String(it.subject || "").trim() || String(it.teacherId || "").trim());
    if (hasTypedContent) {
      setFormErr("");
      return;
    }
    if (nxt) {
      setSpan(nxt.span || 1);
      setItems((nxt.items || []).map(it => ({ ...it })));
      setIsCommon(Boolean(nxt.commonId));
      setCommonTargets(Array.from(new Set([nSecKey, ...(nxt.commonTargets || [])])));
      setRoom(nxt.room || (meta && meta.room) || "");
      setNote(nxt.note || "");
      setAdminApproveStreak(Boolean(nxt.adminApprovedStreak));
    } else {
      setSpan(1);
      setItems([{
        subject: "",
        teacherId: initial.presetTeacherId || "",
        studentCount: 0
      }]);
      setIsCommon(false);
      setCommonTargets([nSecKey]);
      setRoom((meta && meta.room) || "");
      setNote("");
      setAdminApproveStreak(false);
    }
    setFormErr("");
  };

  const maxSpanHere = useMemo(() => maxSpanFromPeriod(timeline, period), [timeline, period]);
  const effectiveSpan = Math.min(Math.max(1, span), maxSpanHere);

  const sectionSubjectNames = useMemo(() => {
    if (!curMeta) return allSubjectNames;
    const secSubs = normalizeSectionSubjects(curMeta.clsObj, curMeta.secObj, []).map(s => s.name);
    return Array.from(new Set([...secSubs, ...allSubjectNames]));
  }, [curMeta, allSubjectNames, normalizeSectionSubjects]);

  const commonCandidateSections = useMemo(() => {
    if (showOtherClassesInCommon || !curMeta) return allSectionsMeta;
    const sameCls = allSectionsMeta.filter(m => m.clsName === curMeta.clsName);
    return sameCls.length ? sameCls : allSectionsMeta;
  }, [allSectionsMeta, curMeta, showOtherClassesInCommon]);

  const totalSplitStudents = items.reduce((sum, it) => sum + (Number(it.studentCount) || 0), 0);
  const sectionCap = curMeta ? curMeta.capacity || 30 : 30;

  const divideEvenly = () => {
    const count = Math.max(1, items.length);
    const total = sectionCap || 30;
    const base = Math.floor(total / count);
    const rem = total - base * count;
    setItems(prev => prev.map((it, idx) => ({ ...it, studentCount: base + (idx < rem ? 1 : 0) })));
  };

  const toggleCommonTarget = targetSecKey => {
    if (targetSecKey === secKey) return;
    setCommonTargets(prev =>
      prev.includes(targetSecKey)
        ? prev.filter(x => x !== targetSecKey)
        : [...prev, targetSecKey]
    );
  };

  const selectAllSameClass = () => {
    const keys = (allSectionsMeta.filter(m => curMeta && m.clsName === curMeta.clsName).map(m => m.secKey));
    setCommonTargets(Array.from(new Set([secKey, ...keys])));
  };

  const activeCommonTargets = useMemo(
    () => (isCommon ? Array.from(new Set([secKey, ...commonTargets])) : [secKey]),
    [isCommon, secKey, commonTargets]
  );

  const checkTeacherMultiDayFree = teacherId => {
    if (!teacherId) return { free: true, busyAt: [] };
    const busyAll = [];
    for (const d of targetDaysList) {
      const dayExisting = (routine.entries || {})[cellSlotKey(d, secKey, period)];
      const st = slotFreeStatusForTeacher(
        routine.entries,
        d,
        period,
        effectiveSpan,
        teacherId,
        secKey,
        dayExisting ? dayExisting.commonId : "",
        timeline
      );
      if (!st.free) {
        st.busyAt.forEach(b => busyAll.push(isAllDays ? `${tDay(d, lang)}: ${b}` : b));
      }
    }
    return { free: busyAll.length === 0, busyAt: Array.from(new Set(busyAll)) };
  };

  const checkTeacherMultiDayStreak = teacherId => {
    if (!teacherId) return { violates: false, streakPeriods: [], violateDays: [] };
    let worstPeriods = [];
    const violateDays = [];
    for (const d of targetDaysList) {
      const res = checkTeacherStreakIfAssigned({
        entries: routine.entries || {},
        timeline,
        allSectionKeys,
        day: d,
        secKey,
        period,
        span: effectiveSpan,
        teacherId,
        commonTargets: activeCommonTargets
      });
      if (res.violates) {
        violateDays.push(d);
        if (res.streakPeriods.length > worstPeriods.length) worstPeriods = res.streakPeriods;
      }
    }
    return {
      violates: violateDays.length > 0,
      streakPeriods: worstPeriods,
      violateDays
    };
  };

  const itemStreakChecks = useMemo(
    () => items.map(it => checkTeacherMultiDayStreak(it.teacherId)),
    [items, routine.entries, timeline, allSectionKeys, targetDaysList, secKey, period, effectiveSpan, activeCommonTargets]
  );

  const violatingEntries = useMemo(() => {
    const out = [];
    items.forEach((it, idx) => {
      const res = itemStreakChecks[idx];
      if (it.teacherId && res && res.violates) {
        const t = teachers.find(x => x.id === it.teacherId);
        out.push({
          idx,
          teacherId: it.teacherId,
          teacherName: t ? t.name : it.teacherId,
          subject: it.subject,
          streakPeriods: res.streakPeriods,
          violateDays: res.violateDays || []
        });
      }
    });
    return out;
  }, [items, itemStreakChecks, teachers]);

  const maxViolatingLen = violatingEntries.reduce(
    (mx, v) => Math.max(mx, v.streakPeriods.length),
    0
  );

  const pickSafeAlternateTeacher = rowIdx => {
    const row = items[rowIdx];
    if (!row) return;
    const isSafe = t => {
      if (t.id === row.teacherId) return false;
      const st = checkTeacherMultiDayFree(t.id);
      if (!st.free) return false;
      const sk = checkTeacherMultiDayStreak(t.id);
      return !sk.violates;
    };

    const match =
      (row.subject &&
        curMeta &&
        teachers.find(t => isSafe(t) && teacherCoversClassSubject(t, curMeta.clsName, row.subject))) ||
      (row.subject &&
        teachers.find(
          t =>
            isSafe(t) &&
            teacherCoversSubject &&
            teacherCoversSubject(t, row.subject) &&
            curMeta &&
            (t.teachingClasses || []).includes(curMeta.clsName)
        )) ||
      (row.subject &&
        teachers.find(t => isSafe(t) && teacherCoversSubject && teacherCoversSubject(t, row.subject))) ||
      teachers.find(t => isSafe(t) && curMeta && (t.teachingClasses || []).includes(curMeta.clsName)) ||
      teachers.find(isSafe);

    if (!match) {
      setFormErr(L(
        "এই পিরিয়ডে বিরতি/সংঘর্ষ ছাড়া কোনো বিকল্প শিক্ষক ফাঁকা পাওয়া যায়নি। চাইলে অন্য পিরিয়ড বেছে নিন বা অ্যাডমিন অনুমোদন ব্যবহার করুন।",
        "No conflict-free alternative teacher is available for this period. Try another period or use Admin approval."
      ));
      return;
    }

    setItems(prev => prev.map((x, i) => (i === rowIdx ? { ...x, teacherId: match.id } : x)));
    setFormErr("");
  };

  const handleSubmit = e => {
    e.preventDefault();
    const cleaned = items
      .map(it => ({
        subject: String(it.subject || "").trim(),
        teacherId: String(it.teacherId || "").trim(),
        studentCount: Math.max(0, Math.round(Number(it.studentCount) || 0))
      }))
      .filter(it => it.subject || it.teacherId);

    if (cleaned.length === 0) {
      setFormErr(L("কমপক্ষে একটি বিষয় বা শিক্ষক নির্বাচন করুন।", "Please select at least one subject or teacher."));
      return;
    }

    if (violatingEntries.length > 0) {
      if (!canApproveConsecutive) {
        setFormErr(L(
          "একজন শিক্ষকের বিরতি/টিফিন ছাড়া পর পর ৩টি ক্লাস থাকতে পারবে না। অন্য নিরাপদ শিক্ষক নির্বাচন করুন অথবা অ্যাডমিনের অনুমোদন নিন।",
          "A teacher cannot have 3 consecutive classes without a break/tiffin. Choose a safe teacher or request Admin approval."
        ));
        return;
      }
      if (!adminApproveStreak) {
        setFormErr(L(
          "টানা ৩+ ক্লাসের শর্ত ভঙ্গ হয়েছে — অন্য নিরাপদ শিক্ষক বসান অথবা নিচের 'অ্যাডমিন অনুমোদন' চেকবক্সে টিক দিন।",
          "3+ consecutive period limit exceeded — assign an alternate teacher or check 'Admin Approval' below."
        ));
        return;
      }
    }

    const finalCommonId = isCommon && activeCommonTargets.length > 1
      ? (existingEntry && existingEntry.commonId ? existingEntry.commonId : `cmn-${Date.now().toString(36)}`)
      : "";

    onSave({
      day: targetDaysList[0],
      days: targetDaysList,
      isAllDays,
      allDaysRangeLabel,
      secKey,
      period,
      span: effectiveSpan,
      items: cleaned,
      commonId: finalCommonId,
      commonTargets: finalCommonId ? activeCommonTargets : [],
      oldCommonId: existingEntry ? existingEntry.commonId : "",
      room: room.trim() || (curMeta && curMeta.room) || "",
      note: note.trim(),
      adminApprovedStreak: violatingEntries.length > 0 && canApproveConsecutive && adminApproveStreak,
      approvedStreakLimit:
        violatingEntries.length > 0 && canApproveConsecutive && adminApproveStreak
          ? Math.max(3, maxViolatingLen)
          : 0
    });
  };

  const periodOptions = timeline.filter(s => s.type === "period");
  const mergedRange = mergedPeriodTimeRangeBn(timeline, period, effectiveSpan);

  return (
    <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="modal xl" onSubmit={handleSubmit}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
          <div>
            <h2 style={{ marginBottom: 4 }}>
              {existingEntry && !isAllDays
                ? L("ক্লাস পিরিয়ড সম্পাদনা", "Edit Class Period")
                : L("নতুন ক্লাস পিরিয়ড নির্ধারণ", "Assign Class Period")}
            </h2>
            <p className="sub" style={{ marginBottom: 10 }}>
              {curMeta ? `${tClass(curMeta.clsName, lang)} (${tSection(curMeta.secName, lang)})` : ""} · {isAllDays ? `${allDaysRangeLabel} (${L("সকল দিন", "All Days")})` : tDay(day, lang)} · {ordinalPeriodBn(period, lang)} {L("পিরিয়ড", "Period")}
              {effectiveSpan > 1 ? L(` থেকে ${ordinalPeriodBn(period + effectiveSpan - 1, lang)} পিরিয়ড`, ` to ${ordinalPeriodBn(period + effectiveSpan - 1, lang)} Period`) : ""}
              {mergedRange ? ` (${mergedRange})` : ""}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {existingEntry && !isAllDays && (
              <EditHistoryBadge
                collectionKey="routineEntries"
                recordId={cellSlotKey(day, secKey, period)}
                label={`${curMeta ? `${tClass(curMeta.clsName, lang)} (${tSection(curMeta.secName, lang)}) · ` : ""}${tDay(day, lang)}`}
              />
            )}
            {existingEntry && canDelete && (
              <button
                type="button"
                className="mini-btn red"
                onClick={() => onDelete({ day: targetDaysList[0], days: targetDaysList, secKey, period, oldCommonId: existingEntry.commonId || "" })}
              >
                {isAllDays ? L("সব দিনের এই ক্লাস মুছুন", "Delete for All Days") : L("এই ক্লাস মুছুন", "Delete Slot")}
              </button>
            )}
          </div>
        </div>

        {/* অবস্থান ও পিরিয়ড মার্জ (Multi-period span) */}
        <div className="routine-modal-box">
          <div className="routine-modal-grid4">
            <div>
              <label>{L("বার / দিন", "Day")}</label>
              <select
                value={day}
                onChange={e => {
                  const v = e.target.value;
                  setDay(v);
                  reloadCellIfChanged(v, secKey, period, v === ALL_DAYS_VAL);
                }}
              >
                {allDaysList.map(d => <option key={d} value={d}>{tDay(d, lang)}</option>)}
                {allDaysList.length > 1 && (
                  <option value={ALL_DAYS_VAL}>{allDaysRangeLabel} ({L("সব দিন", "All Days")})</option>
                )}
              </select>
            </div>
            <div>
              <label>{L("শ্রেণি ও শাখা", "Class & Section")}</label>
              <select
                value={secKey}
                onChange={e => {
                  const v = e.target.value;
                  setSecKey(v);
                  reloadCellIfChanged(day, v, period, false);
                }}
              >
                {allSectionsMeta.map(m => (
                  <option key={m.secKey} value={m.secKey}>
                    {tClass(m.clsName, lang)} — {tSection(m.secName, lang)} ({L("রুম", "Room")} {toBnStr(m.room, lang)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>{L("শুরুর পিরিয়ড", "Start Period")}</label>
              <select
                value={period}
                onChange={e => {
                  const v = Number(e.target.value) || 1;
                  setPeriod(v);
                  reloadCellIfChanged(day, secKey, v);
                }}
              >
                {periodOptions.map(p => (
                  <option key={p.period} value={p.period}>
                    {ordinalPeriodBn(p.period, lang)} ({p.timeBn})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>{L("পিরিয়ড মার্জ (একাধিক ঘণ্টা)", "Merge Periods")}</label>
              <select
                value={effectiveSpan}
                onChange={e => setSpan(Number(e.target.value) || 1)}
              >
                {Array.from({ length: maxSpanHere }, (_, idx) => idx + 1).map(sp => (
                  <option key={sp} value={sp}>
                    {sp === 1
                      ? L("১ পিরিয়ড (স্বাভাবিক)", "1 Period (Standard)")
                      : L(
                          `${toBnStr(sp, lang)} পিরিয়ড একত্রে মার্জ (${mergedPeriodTimeRangeBn(timeline, period, sp)})`,
                          `Merge ${sp} Periods (${mergedPeriodTimeRangeBn(timeline, period, sp)})`
                        )}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {maxSpanHere === 1 && (
            <p style={{ fontSize: "12px", color: "var(--muted)", margin: "6px 0 0" }}>
              {L("এই পিরিয়ডের ঠিক পরেই বিরতি থাকায় বা দিনের শেষ পিরিয়ড হওয়ায় পরের পিরিয়ডের সাথে মার্জ করা যাবে না।", "Cannot merge further because a break follows immediately or this is the last period.")}
            </p>
          )}
        </div>

        {/* একই পিরিয়ডে বিষয় ও শিক্ষক (এবং বিভক্ত / স্প্লিট গ্রুপ) */}
        <div className="routine-modal-box">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <div>
              <b style={{ fontSize: "14px", color: "var(--ink)" }}>
                {L("বিষয়, শিক্ষক ও শিক্ষার্থী গ্রুপ", "Subject, Teacher & Student Group")} ({items.length > 1 ? L("একই পিরিয়ডে বিভক্ত / মার্জড ক্লাস", "Split / Parallel Groups") : L("একক ক্লাস", "Single Class")})
              </b>
              <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                {L('যেমন: ৮ম শ্রেণির ৩০ জনের ১০ জন গান, ১০ জন আবৃত্তি ও ১০ জন গেমস ক্লাসে আলাদা শিক্ষকের কাছে গেলে "+ আরও বিষয়/গ্রুপ যোগ করুন" চাপুন।', 'Example: If a class splits into Music, Recitation, and Games groups with separate teachers, click "+ Add Subject/Group".')}
              </div>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {items.length > 1 && (
                <button type="button" className="mini-btn" onClick={divideEvenly}>
                  {L(`সমান ভাগে ভাগ করুন (${toBnStr(sectionCap, lang)} জন)`, `Split Evenly (${toBnStr(sectionCap, lang)})`)}
                </button>
              )}
              <button
                type="button"
                className="mini-btn"
                style={{ background: "var(--brand)", color: "#fff", borderColor: "var(--brand)" }}
                onClick={() => setItems(prev => [...prev, { subject: "", teacherId: "", studentCount: 0 }])}
              >
                {L("+ আরও বিষয়/গ্রুপ যোগ করুন", "+ Add Subject/Group")}
              </button>
            </div>
          </div>

          <div style={{ display: "grid", gap: 8 }}>
            {items.map((it, idx) => {
              const teacherStatus = checkTeacherMultiDayFree(it.teacherId);
              const curStreak = itemStreakChecks[idx] || { violates: false, streakPeriods: [], violateDays: [] };
              return (
                <div key={idx} className="routine-split-row">
                  <div>
                    <label>{items.length > 1 ? L(`বিষয় / অ্যাকটিভিটিস #${toBnStr(idx + 1, lang)}`, `Subject / Activity #${idx + 1}`) : L("বিষয় *", "Subject *")}</label>
                    <input
                      list="routine-subject-dl"
                      value={it.subject}
                      onChange={e => setItems(prev => prev.map((x, i) => i === idx ? { ...x, subject: e.target.value } : x))}
                      placeholder={L("বিষয়ের নাম লিখুন বা বাছাই করুন…", "Type or choose subject…")}
                    />
                  </div>
                  <div>
                    <label>{L("শিক্ষক (ফাঁকা ও টানা ক্লাসের শর্ত সহ)", "Teacher (with availability & streak checks)")}</label>
                    <select
                      value={it.teacherId}
                      onChange={e => setItems(prev => prev.map((x, i) => i === idx ? { ...x, teacherId: e.target.value } : x))}
                    >
                      <option value="">{L("— শিক্ষক নির্বাচন করুন —", "— Select Teacher —")}</option>
                      {teachers
                        .slice()
                        .sort((a, b) => {
                          const aClsSub = curMeta && it.subject && teacherCoversClassSubject(a, curMeta.clsName, it.subject) ? 2 : 0;
                          const bClsSub = curMeta && it.subject && teacherCoversClassSubject(b, curMeta.clsName, it.subject) ? 2 : 0;
                          if (bClsSub !== aClsSub) return bClsSub - aClsSub;
                          const aCls = curMeta && (a.teachingClasses || []).includes(curMeta.clsName) ? 1 : 0;
                          const bCls = curMeta && (b.teachingClasses || []).includes(curMeta.clsName) ? 1 : 0;
                          return bCls - aCls;
                        })
                        .map(t => {
                          const st = checkTeacherMultiDayFree(t.id);
                          const sk = checkTeacherMultiDayStreak(t.id);
                          const hasExactAlloc = curMeta && it.subject && teacherCoversClassSubject(t, curMeta.clsName, it.subject);
                          const tagLabel = !st.free
                            ? L(`⚠ ব্যস্ত: ${st.busyAt[0]}`, `⚠ Busy: ${st.busyAt[0]}`)
                            : sk.violates
                              ? L(`⚠ টানা ${toBnStr(sk.streakPeriods.length, lang)} ক্লাস হবে`, `⚠ ${sk.streakPeriods.length} consecutive classes`)
                              : hasExactAlloc
                                ? L("★ শ্রেণি+বিষয় নির্ধারিত ও ফাঁকা", "★ Assigned & Free")
                                : L("✓ নিরাপদ ও ফাঁকা", "✓ Safe & Free");
                          return (
                            <option key={t.id} value={t.id}>
                              {t.name} ({tSubject(t.subject, lang)}) — {tagLabel}
                            </option>
                          );
                        })}
                    </select>
                    {it.teacherId && !teacherStatus.free && (
                      <div style={{ fontSize: "11.5px", color: "var(--danger)", fontWeight: 700, marginTop: 3 }}>
                        {L("সংঘর্ষ:", "Conflict:")} {L(`এই শিক্ষক এই সময়ে ${teacherStatus.busyAt.join(", ")} ক্লাসে নির্ধারিত আছেন।`, `This teacher is already scheduled at ${teacherStatus.busyAt.join(", ")}.`)}
                      </div>
                    )}
                    {it.teacherId && curStreak.violates && (
                      <div style={{ fontSize: "11.5px", color: "#b45309", fontWeight: 700, marginTop: 3, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <span>
                          {L(
                            `সতর্কতা${curStreak.violateDays && curStreak.violateDays.length && isAllDays ? ` (${curStreak.violateDays.join(", ")})` : ""}: বিরতি/টিফিন ছাড়া টানা ${toBnStr(curStreak.streakPeriods.length, lang)} ক্লাস (${curStreak.streakPeriods.map(pNum => ordinalPeriodBn(pNum, lang)).join(", ")} পিরিয়ড)।`,
                            `Warning${curStreak.violateDays && curStreak.violateDays.length && isAllDays ? ` (${curStreak.violateDays.map(d => tDay(d, lang)).join(", ")})` : ""}: ${curStreak.streakPeriods.length} consecutive periods without break (${curStreak.streakPeriods.map(pNum => ordinalPeriodBn(pNum, lang)).join(", ")}).`
                          )}
                        </span>
                        <button
                          type="button"
                          className="mini-btn"
                          style={{ minHeight: 24, padding: "2px 8px", fontSize: "11.5px", background: "var(--brand-soft)", color: "var(--brand-dark)", borderColor: "var(--brand)" }}
                          onClick={() => pickSafeAlternateTeacher(idx)}
                        >
                          {L("অন্য নিরাপদ শিক্ষক বসান", "Assign Safe Teacher")}
                        </button>
                      </div>
                    )}
                  </div>
                  {items.length > 1 && (
                    <div>
                      <label>{L("শিক্ষার্থী সংখ্যা", "Students")}</label>
                      <input
                        type="number"
                        min="0"
                        max="300"
                        value={it.studentCount || ""}
                        onChange={e => setItems(prev => prev.map((x, i) => i === idx ? { ...x, studentCount: Number(e.target.value) || 0 } : x))}
                        placeholder="10"
                      />
                    </div>
                  )}
                  <div style={{ display: "flex", alignItems: "flex-end" }}>
                    {items.length > 1 && (
                      <button
                        type="button"
                        className="mini-btn red"
                        onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))}
                      >
                        {L("বাদ দিন", "Remove")}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <datalist id="routine-subject-dl">
            {sectionSubjectNames.map(nm => <option key={nm} value={nm} />)}
          </datalist>

          {items.length > 1 && (
            <div style={{ marginTop: 8, fontSize: "12.5px", color: "var(--ink2)", display: "flex", gap: 14, flexWrap: "wrap" }}>
              <span>{L("শাখার আসন/শিক্ষার্থী:", "Section Capacity:")} <b className="tabular-nums">{toBnStr(sectionCap, lang)} {L("জন", "")}</b></span>
              <span>{L("বিভক্ত গ্রুপে মোট:", "Split Group Total:")} <b className="tabular-nums" style={{ color: totalSplitStudents === sectionCap ? "var(--brand)" : "var(--ink)" }}>{toBnStr(totalSplitStudents, lang)} {L("জন", "")}</b></span>
            </div>
          )}
        </div>

        {/* কমন / সম্মিলিত ক্লাস (Common Class across sections/groups) */}
        <div className="routine-modal-box">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, margin: 0, cursor: "pointer", fontWeight: 700, color: "var(--ink)" }}>
              <input
                type="checkbox"
                checked={isCommon}
                onChange={e => {
                  const checked = e.target.checked;
                  setIsCommon(checked);
                  if (checked && commonTargets.length <= 1) {
                    const sameClsKeys = allSectionsMeta.filter(m => curMeta && m.clsName === curMeta.clsName).map(m => m.secKey);
                    setCommonTargets(Array.from(new Set([secKey, ...sameClsKeys])));
                  }
                }}
              />
              {L("কমন ক্লাস (একই সময়ে ও একই শিক্ষকে একাধিক শাখা / গ্রুপ একত্রে ক্লাস করবে)", "Common Class (combine multiple sections/groups with same teacher)")}
            </label>
            {isCommon && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button type="button" className="mini-btn" onClick={selectAllSameClass}>
                  {curMeta ? L(`${curMeta.clsName}-এর সব শাখা`, `All sections of ${tClass(curMeta.clsName, lang)}`) : L("সব শাখা", "All Sections")}
                </button>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => setShowOtherClassesInCommon(v => !v)}
                >
                  {showOtherClassesInCommon ? L("শুধু এই শ্রেণির শাখা দেখুন", "Show only this class") : L("অন্য শ্রেণির শাখাও দেখান", "Show other classes too")}
                </button>
              </div>
            )}
          </div>
          {isCommon && (
            <div style={{ marginTop: 10 }}>
              <p style={{ fontSize: "12px", color: "var(--muted)", margin: "0 0 8px" }}>
                {L("উদাহরণ: নবম শ্রেণির সাইন্স, ইকমার্স ও মানবিক — তিনটি গ্রুপের বাংলা ক্লাস ১ম ঘণ্টায় একই শিক্ষক একসাথে নিবেন। যুক্ত শাখাগুলো সিলেক্ট করুন:", "Example: Science, Commerce & Humanities groups taking Bangla together in 1st period. Select sections to combine:")}
              </p>
              <div className="class-chip-grid">
                {commonCandidateSections.map(m => {
                  const active = m.secKey === secKey || commonTargets.includes(m.secKey);
                  return (
                    <button
                      key={m.secKey}
                      type="button"
                      className={`class-chip-btn ${active ? "on" : ""}`}
                      onClick={() => toggleCommonTarget(m.secKey)}
                    >
                      {tClass(m.clsName, lang)} ({tSection(m.secName, lang)}){m.secKey === secKey ? L(" · মূল", " · Main") : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="form-grid" style={{ marginTop: 8 }}>
          <div>
            <label>{L("রুম / স্থান", "Room / Location")}</label>
            <input value={room} onChange={e => setRoom(e.target.value)} placeholder={L("যেমন: ১০১, কমন হল বা খেলার মাঠ", "e.g. 101, Common Hall, or Field")} />
          </div>
          <div>
            <label>{L("মন্তব্য / নির্দেশনা (ঐচ্ছিক)", "Note / Instructions (Optional)")}</label>
            <input value={note} onChange={e => setNote(e.target.value)} placeholder={L("যেমন: যৌথ ক্লাস / ল্যাব / স্পোর্টস", "e.g. Combined / Lab / Sports")} />
          </div>
        </div>

        {violatingEntries.length > 0 && (
          <div className="routine-streak-banner" style={{ marginTop: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
              <div>
                <b>{L("টানা ২ ক্লাস সীমা সতর্কতা:", "Consecutive Class Limit Warning:")}</b>{" "}
                {violatingEntries.map((v, i) => (
                  <span key={i}>
                    {i > 0 ? " · " : ""}
                    <b>{v.teacherName}</b> — {L(
                      `বিরতি ছাড়া টানা ${toBnStr(v.streakPeriods.length, lang)}টি ক্লাস (${v.streakPeriods.map(pNum => ordinalPeriodBn(pNum, lang)).join(", ")})`,
                      `${v.streakPeriods.length} consecutive periods without break (${v.streakPeriods.map(pNum => ordinalPeriodBn(pNum, lang)).join(", ")})`
                    )}
                  </span>
                ))}
                <div style={{ fontSize: "12px", marginTop: 4 }}>
                  {L(
                    "নিয়ম অনুযায়ী দুই ক্লাসের পর কমপক্ষে ১টি ফাঁকা পিরিয়ড বা বিরতি/টিফিন থাকতে হবে। নতুবা কেবল অ্যাডমিনের অনুমতিক্রমেই টানা ৩+ ক্লাস দেওয়া যাবে।",
                    "Policy requires a break or free period after 2 consecutive classes unless approved by Admin."
                  )}
                </div>
              </div>
              {violatingEntries.length === 1 && (
                <button
                  type="button"
                  className="mini-btn"
                  style={{ background: "var(--brand)", color: "#fff", borderColor: "var(--brand)" }}
                  onClick={() => pickSafeAlternateTeacher(violatingEntries[0].idx)}
                >
                  {L("অন্য নিরাপদ শিক্ষকের সাথে সমন্বয়", "Auto-Swap Safe Teacher")}
                </button>
              )}
            </div>

            {canApproveConsecutive ? (
              <label style={{ display: "inline-flex", alignItems: "center", gap: 8, marginTop: 8, marginBottom: 0, cursor: "pointer", fontWeight: 700 }}>
                <input
                  type="checkbox"
                  checked={adminApproveStreak}
                  onChange={e => setAdminApproveStreak(e.target.checked)}
                />
                {L(
                  `অ্যাডমিন অনুমোদন: বিশেষ প্রয়োজনে বিরতি ছাড়া টানা ${toBnStr(maxViolatingLen, lang)} ক্লাস অনুমোদন করছি`,
                  `Admin Approval: Allow ${maxViolatingLen} consecutive periods without break`
                )}
              </label>
            ) : (
              <div style={{ marginTop: 6, fontSize: "12px", fontWeight: 700, color: "var(--danger)" }}>
                {L(
                  "বিশেষ দ্রষ্টব্য: টানা ৩+ ক্লাস সেট করতে মাস্টার অ্যাডমিনের অনুমোদন প্রয়োজন। অনুগ্রহ করে নিরাপদ শিক্ষক বেছে নিন।",
                  "Note: Master Admin approval is required for 3+ consecutive periods. Please pick another available teacher."
                )}
              </div>
            )}
          </div>
        )}

        {formErr && (
          <div style={{ marginTop: 10, padding: "8px 10px", borderRadius: 8, background: "var(--danger-soft)", color: "var(--danger)", fontSize: "13px", fontWeight: 700 }}>
            {formErr}
          </div>
        )}

        <div style={{ display: "flex", gap: 9, marginTop: 16, flexWrap: "wrap" }}>
          <button type="submit" className="btn btn-brand" style={{ flex: 1 }}>
            {L("রুটিন স্লট সংরক্ষণ করুন", "Save Routine Slot")}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {L("বাতিল", "Cancel")}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function RoutineModule({
  data,
  setData,
  isStudent,
  canEdit = true,
  canDelete = true,
  canApproveConsecutive = false,
  settings,
  activeYear = "2026",
  allSchoolSubjectNames,
  normalizeClassSections,
  normalizeSectionSubjects,
  normalizeTeacherRecord,
  teacherCoversSubject,
  onAssignClassTeacher,
  onNewTeacher,
  onEditTeacher,
  onOpenTeacherProfile,
  onDeleteTeacher,
  toast
}) {
  const allowEdit = !isStudent && canEdit;
  const allowDelete = !isStudent && canDelete;
  const { lang, L } = useLang();
  const routine = useMemo(() => normalizeRoutineState(data && data.routine), [data]);
  const cfg = routine.config;
  const timeline = useMemo(() => buildRoutineTimeline(cfg, lang), [cfg, lang]);
  const allTeachers = useMemo(
    () => (data.teachers || []).map(t => normalizeTeacherRecord(t, !isStudent)),
    [data.teachers, isStudent, normalizeTeacherRecord]
  );
  const excludedTeacherIdSet = useMemo(
    () => new Set(routine.excludedTeacherIds || []),
    [routine.excludedTeacherIds]
  );
  const teachers = useMemo(
    () => allTeachers.filter(t => !excludedTeacherIdSet.has(t.id)),
    [allTeachers, excludedTeacherIdSet]
  );
  const teacherById = useMemo(() => new Map(allTeachers.map(t => [t.id, t])), [allTeachers]);

  const schoolClasses = useMemo(
    () => (data.classes || []).filter(c => c && !c.hidden && !(Array.isArray(c.sectionDetails) && c.sectionDetails.length > 0 && c.sectionDetails.every(s => s && s.hidden))),
    [data.classes]
  );
  const allSchoolClassNames = useMemo(() => schoolClasses.map(c => c.name), [schoolClasses]);
  const isAllClassesSelected = cfg.selectedClasses === null;
  const selectedClassSet = useMemo(() => {
    if (cfg.selectedClasses === null) return new Set(allSchoolClassNames);
    const valid = new Set(allSchoolClassNames);
    return new Set(cfg.selectedClasses.filter(n => valid.has(n)));
  }, [cfg.selectedClasses, allSchoolClassNames]);
  const selectedClassesList = useMemo(
    () => schoolClasses.filter(c => selectedClassSet.has(c.name)),
    [schoolClasses, selectedClassSet]
  );

  const fullSchoolSectionsMeta = useMemo(() => {
    const out = [];
    schoolClasses.forEach(c => {
      normalizeClassSections(c).forEach(sec => {
        out.push({
          clsObj: c,
          secObj: sec,
          clsName: c.name,
          secName: sec.name,
          secKey: secSlotKey(c.name, sec.name),
          room: sec.room || "—",
          capacity: Number(sec.capacity) || 35
        });
      });
    });
    return out;
  }, [schoolClasses, normalizeClassSections]);

  const allSectionsMeta = useMemo(
    () => fullSchoolSectionsMeta.filter(m => selectedClassSet.has(m.clsName)),
    [fullSchoolSectionsMeta, selectedClassSet]
  );

  const allSectionKeys = useMemo(() => allSectionsMeta.map(s => s.secKey), [allSectionsMeta]);
  const activeSecKeySet = useMemo(() => new Set(allSectionKeys), [allSectionKeys]);
  const secMetaByKey = useMemo(() => new Map(allSectionsMeta.map(s => [s.secKey, s])), [allSectionsMeta]);
  const teacherShortCodeMap = useMemo(() => buildTeacherShortCodeMap(allTeachers), [allTeachers]);
  const classSectionCounts = useMemo(() => {
    const m = {};
    allSectionsMeta.forEach(s => {
      m[s.clsName] = (m[s.clsName] || 0) + 1;
    });
    return m;
  }, [allSectionsMeta]);

  const clashMap = useMemo(
    () => findTeacherClashes(routine, timeline, allSectionKeys),
    [routine, timeline, allSectionKeys]
  );
  const clashKeys = useMemo(() => Object.keys(clashMap), [clashMap]);

  const streakInfo = useMemo(
    () => getConsecutiveStreakMap(routine, timeline, allSectionKeys),
    [routine, timeline, allSectionKeys]
  );
  const allStreakRuns = useMemo(() => Object.values(streakInfo.violations).flat(), [streakInfo]);
  const unapprovedStreakRuns = useMemo(() => allStreakRuns.filter(r => !r.approved), [allStreakRuns]);
  const approvedStreakRuns = useMemo(() => allStreakRuns.filter(r => r.approved), [allStreakRuns]);
  const cellStreakStatus = streakInfo.cellStreakStatus;

  const teacherStats = useMemo(
    () => computeTeacherWeeklyStats(routine, timeline, teachers, allSectionsMeta),
    [routine, timeline, teachers, allSectionsMeta]
  );

  // View controls
  const [activeTab, setActiveTab] = useState("master"); // master | teacher | class
  const [masterLayout, setMasterLayout] = useState("summary"); // summary (PDF format) | detailed
  const routineTabsRef = useElasticIndicator(activeTab);
  const masterLayoutTabsRef = useElasticIndicator(`${masterLayout}|${activeTab}`);
  const [showClassSelector, setShowClassSelector] = useState(true);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [showPeriodDurations, setShowPeriodDurations] = useState(false);
  const [showTeacherPanel, setShowTeacherPanel] = useState(true);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Filters per view
  const [masterDayFilter, setMasterDayFilter] = useState("সব");
  const [masterClsFilter, setMasterClsFilter] = useState("সব");
  const [selectedTeacherId, setSelectedTeacherId] = useState("সব");
  const [teacherRoutineQ, setTeacherRoutineQ] = useState("");
  const [selectedClassSecKey, setSelectedClassSecKey] = useState("সব");

  // Teacher workload panel inline controls
  const [workloadQ, setWorkloadQ] = useState("");
  const [subAddForTeacherId, setSubAddForTeacherId] = useState(null);
  const [subAddInput, setSubAddInput] = useState("");
  const [editCodeForTeacherId, setEditCodeForTeacherId] = useState(null);
  const [editCodeInput, setEditCodeInput] = useState("");
  const [confirmActionKey, setConfirmActionKey] = useState(null); // `clear:${tid}` | `del:${tid}`
  const [classAssignModal, setClassAssignModal] = useState(null); // { teacherId, focusClassName? }
  const [addRoutineTeacherOpen, setAddRoutineTeacherOpen] = useState(false);

  // Slot Editor modal state
  const [slotModal, setSlotModal] = useState(null);

  useEffect(() => {
    const cleanPrint = () => document.body.classList.remove("printing-routine");
    window.addEventListener("afterprint", cleanPrint);
    return () => window.removeEventListener("afterprint", cleanPrint);
  }, []);

  const updateRoutine = updater => {
    if (!allowEdit && !allowDelete) return;
    setData(prev => {
      const cur = normalizeRoutineState(prev.routine);
      const next = typeof updater === "function" ? updater(cur) : updater;
      return { ...prev, routine: normalizeRoutineState(next) };
    });
  };

  const updateConfig = patchCfg => {
    if (!allowEdit) return;
    updateRoutine(prev => ({
      ...prev,
      config: normalizeRoutineConfig({ ...prev.config, ...patchCfg })
    }));
  };

  const handleSetBreakCount = count => {
    const n = Math.min(4, Math.max(0, Number(count) || 0));
    const cur = [...cfg.breaks];
    const next = [];
    for (let i = 0; i < n; i++) {
      if (cur[i]) {
        next.push(cur[i]);
      } else {
        const defaultAfter = Math.min(Math.max(1, cfg.periodsPerDay - 1), (i + 1) * 2);
        next.push({
          id: `brk-${Date.now().toString(36)}-${i + 1}`,
          afterPeriod: defaultAfter,
          duration: i === 1 ? 30 : 10,
          label: i === 1 ? "টিফিন বিরতি" : `বিরতি ${toBnStr(i + 1, "bn")}`
        });
      }
    }
    updateConfig({ breaks: next });
  };

  const handleBreakChange = (idx, field, val) => {
    const next = cfg.breaks.map((b, i) => (i === idx ? { ...b, [field]: val } : b));
    updateConfig({ breaks: next });
  };

  const handleToggleDay = d => {
    const exists = cfg.days.includes(d);
    if (exists && cfg.days.length <= 1) {
      toast(L("কমপক্ষে ১টি কার্যদিবস নির্বাচন থাকতে হবে", "At least 1 working day must remain selected"), true);
      return;
    }
    const nextDays = exists ? cfg.days.filter(x => x !== d) : ROUTINE_ALL_DAYS.filter(x => x === d || cfg.days.includes(x));
    updateConfig({ days: nextDays });
  };

  const toggleRoutineClass = clsName => {
    const currentlySelected = selectedClassSet.has(clsName);
    const nextList = currentlySelected
      ? allSchoolClassNames.filter(n => n !== clsName && selectedClassSet.has(n))
      : allSchoolClassNames.filter(n => n === clsName || selectedClassSet.has(n));
    const nextValue = nextList.length === allSchoolClassNames.length ? null : nextList;
    updateConfig({ selectedClasses: nextValue });
  };

  const selectAllRoutineClasses = () => {
    updateConfig({ selectedClasses: null });
    toast(L("সকল শ্রেণি রুটিনের জন্য নির্বাচন করা হয়েছে", "All classes selected for the routine"));
  };

  const clearAllRoutineClasses = () => {
    updateConfig({ selectedClasses: [] });
    toast(L("শ্রেণি নির্বাচন খালি করা হয়েছে — যে শ্রেণিগুলোর রুটিন তৈরি করবেন তা সিলেক্ট করুন", "Class selection cleared — select the classes you want to schedule"));
  };

  const runSmartGenerate = () => {
    if (!allowEdit) return;
    if (selectedClassesList.length === 0) {
      setShowClassSelector(true);
      toast(L("রুটিন তৈরির আগে অনুগ্রহ করে কমপক্ষে ১টি শ্রেণি সিলেক্ট করুন", "Please select at least 1 class before generating the routine"), true);
      return;
    }
    const generated = generateSmartMasterRoutine({
      classes: selectedClassesList,
      teachers,
      subjects: data.subjects || [],
      config: cfg,
      normalizeClassSections,
      normalizeSectionSubjects,
      normalizeTeacherRecord,
      teacherCoversSubject
    });
    const postCheck = getConsecutiveStreakMap(generated, timeline, allSectionKeys);
    const unapprovedLeft = Object.values(postCheck.violations).flat().filter(r => !r.approved).length;
    updateRoutine({ ...generated, excludedTeacherIds: routine.excludedTeacherIds || [] });
    const clsNamesText = selectedClassesList.map(c => tClass(c.name, lang)).join(", ");
    if (unapprovedLeft > 0) {
      toast(L(
        `রুটিন তৈরি হয়েছে — তবে শিক্ষক সংকটের কারণে ${toBnStr(unapprovedLeft, lang)}টি ক্ষেত্রে টানা ৩+ ক্লাস সতর্কতা রয়েছে (অ্যাডমিন অনুমোদন প্রয়োজন)।`,
        `Routine generated — ${unapprovedLeft} case(s) have 3+ consecutive periods due to teacher shortage (Admin approval required).`
      ), true);
    } else if (!isAllClassesSelected) {
      toast(L(
        `নির্বাচিত ${toBnStr(selectedClassesList.length, lang)}টি শ্রেণির (${clsNamesText}) জন্য মাস্টার, শিক্ষক ও শ্রেণি ভিত্তিক রুটিন তৈরি হয়েছে!`,
        `Master, Teacher-wise & Class-wise routine generated for ${selectedClassesList.length} selected class(es) (${clsNamesText})!`
      ));
    } else {
      toast(L(
        "টানা ২ ক্লাসের সীমা ও বিরতি শর্ত মেনে মাস্টার, শিক্ষক ও শ্রেণি ভিত্তিক রুটিন তৈরি হয়েছে!",
        "Master, Teacher-wise & Class-wise routine generated honoring max-2 streak & break rules!"
      ));
    }
  };

  const runAutoCoordinateStreaks = () => {
    if (!allowEdit) return;
    const { routine: nextRoutine, fixedCount } = autoCoordinateRoutineViolations({
      routine,
      timeline,
      allSectionsMeta,
      teachers,
      normalizeTeacherRecord,
      teacherCoversSubject
    });
    updateRoutine({ ...nextRoutine, excludedTeacherIds: routine.excludedTeacherIds || [] });
    if (fixedCount > 0) {
      toast(L(
        `অন্য শিক্ষকদের সাথে অটো-সমন্বয় করে ${toBnStr(fixedCount, lang)}টি টানা ৩+ ক্লাস সমস্যার সমাধান হয়েছে!`,
        `Resolved ${fixedCount} consecutive-period streak(s) by auto-coordinating teachers!`
      ));
    } else {
      toast(L(
        "অটো-সমন্বয়ের মতো কোনো নিরাপদ বিকল্প শিক্ষক ফাঁকা পাওয়া যায়নি — চাইলে অ্যাডমিন অনুমোদন দিতে পারেন।",
        "No conflict-free alternative teacher found — you may grant Admin approval if needed."
      ), true);
    }
  };

  const approveStreakRun = run => {
    if (!canApproveConsecutive) {
      toast(L("টানা ৩+ ক্লাস অনুমোদনের অনুমতি কেবল অ্যাডমিনের আছে", "Only Admin can approve 3+ consecutive classes"), true);
      return;
    }
    const targetOwnerKey = run.ownerKeys[run.ownerKeys.length - 1];
    if (!targetOwnerKey) return;
    updateRoutine(prev => {
      const e = prev.entries[targetOwnerKey];
      if (!e) return prev;
      return {
        ...prev,
        entries: {
          ...prev.entries,
          [targetOwnerKey]: {
            ...e,
            adminApprovedStreak: true,
            approvedStreakLimit: Math.max(3, run.periods.length)
          }
        }
      };
    });
    const t = teacherById.get(run.teacherId);
    toast(L(
      `${t ? t.name : "শিক্ষক"}-এর ${run.day}-এর টানা ${toBnStr(run.periods.length, lang)} ক্লাস অ্যাডমিন কর্তৃক অনুমোদিত হয়েছে`,
      `Admin approved ${run.periods.length} consecutive classes on ${tDay(run.day, lang)} for ${t ? t.name : "Teacher"}`
    ));
  };

  const revokeStreakApproval = run => {
    if (!canApproveConsecutive) return;
    updateRoutine(prev => {
      const nextEntries = { ...prev.entries };
      run.ownerKeys.forEach(ok => {
        if (nextEntries[ok] && nextEntries[ok].adminApprovedStreak) {
          nextEntries[ok] = { ...nextEntries[ok], adminApprovedStreak: false, approvedStreakLimit: 0 };
        }
      });
      return { ...prev, entries: nextEntries };
    });
    toast(L("টানা ৩+ ক্লাসের অ্যাডমিন অনুমোদন প্রত্যাহার করা হয়েছে", "Admin approval for 3+ consecutive classes revoked"));
  };

  const runClearAllEntries = () => {
    if (!allowDelete) return;
    updateRoutine(prev => ({ ...prev, entries: {} }));
    setConfirmClearAll(false);
    toast(L("রুটিনের সকল পিরিয়ড খালি করা হয়েছে", "All routine slots cleared"));
  };

  const saveRoutineSlot = payload => {
    if (!allowEdit) return;
    const daysToSave = Array.isArray(payload.days) && payload.days.length ? payload.days : [payload.day];
    updateRoutine(prev => {
      const nextEntries = { ...prev.entries };

      daysToSave.forEach((targetDay, dIdx) => {
        // ১. পুরনো কমন-ক্লাসের যেসব শাখা আন-চেক করা হয়েছে সেগুলো পরিষ্কার করি
        if (payload.oldCommonId) {
          const targetSet = new Set(payload.commonTargets || []);
          Object.keys(nextEntries).forEach(k => {
            const e = nextEntries[k];
            if (!e || e.commonId !== payload.oldCommonId) return;
            const [kDay, kSec, kP] = k.split("|");
            if (kDay === targetDay && (Number(kP) !== payload.period || !targetSet.has(kSec))) {
              delete nextEntries[k];
            }
          });
        }

        const targets = payload.commonTargets && payload.commonTargets.length
          ? payload.commonTargets
          : [payload.secKey];
        const dayCommonId = payload.commonId
          ? (daysToSave.length > 1 ? `${payload.commonId}-d${dIdx}` : payload.commonId)
          : "";

        targets.forEach(tSecKey => {
          for (let prevP = 1; prevP < payload.period; prevP++) {
            const pk = cellSlotKey(targetDay, tSecKey, prevP);
            const pe = nextEntries[pk];
            if (pe && prevP + (pe.span || 1) - 1 >= payload.period) {
              nextEntries[pk] = { ...pe, span: payload.period - prevP };
            }
          }
          for (let offset = 1; offset < payload.span; offset++) {
            delete nextEntries[cellSlotKey(targetDay, tSecKey, payload.period + offset)];
          }
          const meta = secMetaByKey.get(tSecKey);
          nextEntries[cellSlotKey(targetDay, tSecKey, payload.period)] = {
            span: payload.span,
            items: payload.items,
            commonId: dayCommonId,
            commonTargets: dayCommonId ? targets : [],
            room: payload.room || (meta && meta.room) || "",
            note: payload.note || "",
            adminApprovedStreak: Boolean(payload.adminApprovedStreak),
            approvedStreakLimit: payload.adminApprovedStreak ? Number(payload.approvedStreakLimit) || 3 : 0
          };
        });
      });

      return { ...prev, entries: nextEntries };
    });

    setSlotModal(null);
    if (daysToSave.length > 1) {
      toast(L(
        `${payload.allDaysRangeLabel || "সব দিন"} (${toBnStr(daysToSave.length, lang)} দিন)-এর রুটিন স্লট সংরক্ষিত হয়েছে!`,
        `Saved routine slot for ${payload.allDaysRangeLabel || "All days"} (${daysToSave.length} days)!`
      ));
    } else {
      toast(
        payload.commonId
          ? L(`${toBnStr(payload.commonTargets.length, lang)}টি শাখায় কমন ক্লাস সংরক্ষিত হয়েছে`, `Common class saved across ${payload.commonTargets.length} sections`)
          : payload.span > 1
            ? L(`${toBnStr(payload.span, lang)} পিরিয়ড মার্জ করে সংরক্ষিত হয়েছে`, `${payload.span} merged periods saved`)
            : L("রুটিন পিরিয়ড সংরক্ষিত হয়েছে", "Routine period saved")
      );
    }
  };

  const deleteRoutineSlot = ({ day, days, secKey, period, oldCommonId }) => {
    if (!allowDelete) return;
    const daysToDelete = Array.isArray(days) && days.length ? days : [day];
    updateRoutine(prev => {
      const nextEntries = { ...prev.entries };
      daysToDelete.forEach(targetDay => {
        if (oldCommonId && daysToDelete.length === 1) {
          Object.keys(nextEntries).forEach(k => {
            const e = nextEntries[k];
            if (e && e.commonId === oldCommonId) delete nextEntries[k];
          });
        }
        const entryAt = nextEntries[cellSlotKey(targetDay, secKey, period)];
        if (entryAt && entryAt.commonId) {
          const cid = entryAt.commonId;
          Object.keys(nextEntries).forEach(k => {
            const e = nextEntries[k];
            if (e && e.commonId === cid) delete nextEntries[k];
          });
        }
        delete nextEntries[cellSlotKey(targetDay, secKey, period)];
      });
      return { ...prev, entries: nextEntries };
    });
    setSlotModal(null);
    toast(daysToDelete.length > 1
      ? L("সকল দিনের এই রুটিন স্লট মুছে ফেলা হয়েছে", "Slot deleted for all days")
      : L("রুটিন স্লট মুছে ফেলা হয়েছে", "Routine slot deleted")
    );
  };

  const clearTeacherFromRoutine = teacherId => {
    if (!allowDelete) return;
    updateRoutine(prev => {
      const nextEntries = {};
      Object.entries(prev.entries || {}).forEach(([k, e]) => {
        if (!e) return;
        const remain = (e.items || []).filter(it => it.teacherId !== teacherId);
        if (remain.length > 0) nextEntries[k] = { ...e, items: remain };
      });
      return { ...prev, entries: nextEntries };
    });
    setConfirmActionKey(null);
    toast(L("উক্ত শিক্ষকের সকল বরাদ্দকৃত ক্লাস রুটিন থেকে খালি করা হয়েছে", "Cleared all scheduled periods for this teacher"));
  };

  const removeTeacherFromRoutineList = teacherId => {
    if (!allowDelete) return;
    const tObj = teacherById.get(teacherId);
    updateRoutine(prev => {
      const nextEntries = {};
      Object.entries(prev.entries || {}).forEach(([k, e]) => {
        if (!e) return;
        const remain = (e.items || []).filter(it => it.teacherId !== teacherId);
        if (remain.length > 0) nextEntries[k] = { ...e, items: remain };
      });
      const prevEx = Array.isArray(prev.excludedTeacherIds) ? prev.excludedTeacherIds : [];
      const nextEx = prevEx.includes(teacherId) ? prevEx : [...prevEx, teacherId];
      return { ...prev, entries: nextEntries, excludedTeacherIds: nextEx };
    });
    setConfirmActionKey(null);
    if (selectedTeacherId === teacherId) setSelectedTeacherId("সব");
    toast(L(
      `${tObj ? tObj.name : "শিক্ষক"}-কে রুটিন তালিকা থেকে রিমুভ করা হয়েছে (ওয়েবসাইটের “শিক্ষক” তালিকায় অক্ষত রয়েছে)`,
      `${tObj ? tObj.name : "Teacher"} removed from routine list (main teacher roster unchanged)`
    ));
  };

  const handleAddTeacherToRoutine = payload => {
    if (!allowEdit) return;
    const tObj = teacherById.get(payload.teacherId);
    updateRoutine(prev => ({
      ...prev,
      excludedTeacherIds: (prev.excludedTeacherIds || []).filter(id => id !== payload.teacherId)
    }));
    setData(prev => ({
      ...prev,
      teachers: (prev.teachers || []).map(rawT => {
        if (rawT.id !== payload.teacherId) return rawT;
        const t = normalizeTeacherRecord(rawT, true);
        return {
          ...t,
          shortCode: payload.shortCode,
          subject: payload.subject,
          additionalSubjects: payload.additionalSubjects,
          teachingClasses: payload.teachingClasses
        };
      })
    }));
    if (onAssignClassTeacher && tObj) {
      if (payload.classTeacherClass) {
        onAssignClassTeacher(payload.teacherId, payload.classTeacherClass, payload.classTeacherSection || "ক");
      } else if (tObj.classTeacherClass) {
        onAssignClassTeacher("", tObj.classTeacherClass, tObj.classTeacherSection || "ক");
      }
    }
    setAddRoutineTeacherOpen(false);
    toast(L(`${tObj ? tObj.name : "শিক্ষক"}-কে রুটিনের শিক্ষক তালিকায় যুক্ত করা হয়েছে!`, `${tObj ? tObj.name : "Teacher"} added to routine!`));
  };

  const addSubjectToTeacherInline = (teacherId, rawSub) => {
    if (!allowEdit) return;
    const sub = String(rawSub || "").trim();
    if (!sub) return;
    setData(prev => ({
      ...prev,
      teachers: (prev.teachers || []).map(rawT => {
        if (rawT.id !== teacherId) return rawT;
        const t = normalizeTeacherRecord(rawT, true);
        if (t.subject === sub || (t.additionalSubjects || []).includes(sub)) return t;
        return { ...t, additionalSubjects: [...(t.additionalSubjects || []), sub] };
      })
    }));
    setSubAddInput("");
    setSubAddForTeacherId(null);
    toast(L(`শিক্ষকের বিষয়ে "${sub}" যুক্ত হয়েছে`, `Added "${tSubject(sub, lang)}" to teacher subjects`));
  };

  const removeExtraSubjectFromTeacher = (teacherId, subName) => {
    if (!allowDelete) return;
    setData(prev => ({
      ...prev,
      teachers: (prev.teachers || []).map(rawT => {
        if (rawT.id !== teacherId) return rawT;
        const t = normalizeTeacherRecord(rawT, true);
        return {
          ...t,
          additionalSubjects: (t.additionalSubjects || []).filter(s => s !== subName)
        };
      })
    }));
    toast(L(`"${subName}" বিষয় তালিকা থেকে সরানো হয়েছে`, `Removed "${tSubject(subName, lang)}" from teacher subjects`));
  };

  const saveTeacherShortCodeInline = (teacherId, rawCode) => {
    if (!allowEdit) return;
    const clean = String(rawCode || "").trim().slice(0, 12);
    setData(prev => ({
      ...prev,
      teachers: (prev.teachers || []).map(rawT => {
        if (rawT.id !== teacherId) return rawT;
        const t = normalizeTeacherRecord(rawT, true);
        return { ...t, shortCode: clean };
      })
    }));
    setEditCodeForTeacherId(null);
    setEditCodeInput("");
    toast(clean
      ? L(`শিক্ষকের শর্ট কোড "${clean}" সংরক্ষিত হয়েছে`, `Teacher short code "${clean}" saved`)
      : L("শিক্ষকের স্বয়ংক্রিয় শর্ট কোড চালু হয়েছে", "Auto short code enabled for teacher")
    );
  };

  const saveTeacherClassAssignments = ({ teacherId, teachingClasses, assignments }) => {
    if (!allowEdit) return;
    setData(prev => ({
      ...prev,
      teachers: (prev.teachers || []).map(rawT => {
        if (rawT.id !== teacherId) return rawT;
        const t = normalizeTeacherRecord(rawT, true);
        const allAssignedSubs = Array.from(
          new Set(assignments.flatMap(a => a.subjects || []).filter(s => s && s !== t.subject))
        );
        const nextAdditional = Array.from(new Set([...(t.additionalSubjects || []), ...allAssignedSubs]));
        return {
          ...t,
          teachingClasses,
          teachingAssignments: assignments,
          additionalSubjects: nextAdditional
        };
      })
    }));
    setClassAssignModal(null);
    toast(L(
      `শিক্ষকের বরাদ্দকৃত শ্রেণি (${toBnStr(teachingClasses.length, lang)}টি) ও বিষয় সংরক্ষিত হয়েছে`,
      `Saved ${teachingClasses.length} assigned class(es) & subjects`
    ));
  };

  const triggerPrintRoutine = () => {
    document.body.classList.add("printing-routine");
    setTimeout(() => window.print(), 60);
  };

  const downloadRoutineHtml = () => {
    const area = document.querySelector(".routine-print-area");
    if (!area) return;
    const yrDisp = fmtYear(activeYear, lang);
    const titleLabel =
      activeTab === "master"
        ? L(`মাস্টার ক্লাস রুটিন (${yrDisp})`, `Master Class Routine (${yrDisp})`)
        : activeTab === "teacher"
          ? L(`শিক্ষক ভিত্তিক ক্লাস রুটিন (${yrDisp})`, `Teacher-wise Class Routine (${yrDisp})`)
          : L(`শ্রেণি ভিত্তিক ক্লাস রুটিন (${yrDisp})`, `Class-wise Routine (${yrDisp})`);
    const isSummaryMaster = activeTab === "master" && masterLayout === "summary";
    const schoolTitle = lang === "en" && settings && settings.nameEn ? settings.nameEn : ((settings && settings.name) || L("স্কুল", "School"));
    const bodyHtml = translateHtmlFragment(area.innerHTML, lang);
    const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(schoolTitle)} — ${escapeHtml(titleLabel)}</title>
<link href="https://fonts.maateen.me/solaiman-lipi/font.css" rel="stylesheet" />
<link href="https://fonts.maateen.me/kalpurush/font.css" rel="stylesheet" />
<style>
  @page{size:${isSummaryMaster ? "A4 landscape" : "auto"};margin:7mm}
  *{box-sizing:border-box}
  body{font-family:'SutonnyOMJ','SolaimanLipi','Kalpurush','Noto Serif Bengali',sans-serif;color:#111;margin:14px;background:#fff}
  h1,h2,h3{margin:0 0 4px;color:#111;font-weight:700}
  .meta{color:#4b5563;font-size:12px;margin-bottom:10px}
  .card-block{border:1px solid #cbd5e1;border-radius:8px;padding:10px;margin-bottom:14px;page-break-inside:avoid}
  table{width:100%;border-collapse:collapse;font-size:11px;margin-top:6px}
  th,td{border:1px solid #64748b;padding:4px 5px;vertical-align:top;text-align:left}
  th{background:#f1f5f9;font-weight:700;text-align:center}
  .routine-sum-sheet-head{text-align:center;margin-bottom:8px}
  .routine-sum-sheet-head .inst{font-size:12px;font-weight:600;color:#334155}
  .routine-sum-sheet-head h2{font-size:20px;margin:2px 0 0;font-weight:700}
  .routine-summary-table{border:2px solid #0f172a;table-layout:auto}
  .routine-summary-table th,.routine-summary-table td{border:1px solid #94a3b8;padding:2px 3px}
  .routine-summary-table .day-end{border-right:2px solid #0f172a!important}
  .routine-sum-day-th{font-size:13px;background:#f8fafc;border-bottom:1px solid #0f172a!important}
  .routine-sum-p-th div{font-size:11px;font-weight:700}
  .routine-sum-p-th small,.routine-sum-brk-th small{display:block;font-size:8.5px;line-height:1.15;color:#334155}
  .routine-sum-brk-th{background:#fef3c7!important;width:24px}
  .routine-sum-brk-td{background:#fffbeb;vertical-align:middle!important;text-align:center!important;width:24px;padding:2px!important}
  .routine-sum-brk-rot{writing-mode:vertical-rl;transform:rotate(180deg);font-weight:700;font-size:11px;color:#0f172a;white-space:nowrap;margin:0 auto}
  .routine-sum-cls-td{font-weight:700;font-size:12px;vertical-align:middle!important;background:#f8fafc;min-width:74px;white-space:nowrap}
  .routine-sum-cell{height:46px;min-width:46px;vertical-align:middle!important}
  .routine-sum-cell-box{display:flex;flex-direction:column;justify-content:space-between;min-height:42px;text-align:center}
  .routine-sum-sub{font-size:10px;line-height:1.15;font-weight:600;margin:auto 0;word-break:break-word}
  .routine-sum-tcode{font-size:9.5px;font-weight:700;text-align:right;color:#0f172a;line-height:1.1;margin-top:2px}
  .routine-sum-legend{margin-top:8px;font-size:10.5px;color:#334155;line-height:1.5}
  .routine-sum-footer{display:flex;justify-content:space-between;margin-top:6px;font-size:10px;color:#475569}
  .no-print,button,select,input{display:none!important}
  @media print{body{margin:0}}
</style>
</head>
<body>
  ${isSummaryMaster ? "" : `<h1>${escapeHtml(schoolTitle)}</h1><div class="meta">${escapeHtml((settings && settings.address) || "")} · ${escapeHtml(titleLabel)}</div>`}
  ${bodyHtml}
</body>
</html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `class-routine-${activeTab}-${activeYear}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(L(`${titleLabel} ডাউনলোড হয়েছে`, `${titleLabel} downloaded`));
  };

  // Filtered collections for views
  const visibleDays = useMemo(
    () => (masterDayFilter === "সব" ? cfg.days : cfg.days.filter(d => d === masterDayFilter)),
    [cfg.days, masterDayFilter]
  );

  const effectiveMasterClsFilter =
    masterClsFilter === "সব" || selectedClassSet.has(masterClsFilter) ? masterClsFilter : "সব";

  const visibleMasterSections = useMemo(
    () => (effectiveMasterClsFilter === "সব" ? allSectionsMeta : allSectionsMeta.filter(m => m.clsName === effectiveMasterClsFilter)),
    [allSectionsMeta, effectiveMasterClsFilter]
  );

  const visibleTeachersForRoutine = useMemo(() => {
    const q = teacherRoutineQ.trim().toLowerCase();
    return teachers.filter(t => {
      if (selectedTeacherId !== "সব" && t.id !== selectedTeacherId) return false;
      if (!q) return true;
      return (
        (t.name || "").toLowerCase().includes(q) ||
        (t.subject || "").toLowerCase().includes(q) ||
        (t.phone || "").includes(q) ||
        (t.classTeacherClass || "").toLowerCase().includes(q)
      );
    });
  }, [teachers, selectedTeacherId, teacherRoutineQ]);

  const effectiveSelectedClassSecKey =
    selectedClassSecKey === "সব" || activeSecKeySet.has(selectedClassSecKey) ? selectedClassSecKey : "সব";

  const visibleClassSectionsForView = useMemo(
    () => (effectiveSelectedClassSecKey === "সব" ? allSectionsMeta : allSectionsMeta.filter(m => m.secKey === effectiveSelectedClassSecKey)),
    [allSectionsMeta, effectiveSelectedClassSecKey]
  );

  const filteredWorkloadTeachers = useMemo(() => {
    const q = workloadQ.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(t =>
      (t.name || "").toLowerCase().includes(q) ||
      (t.subject || "").toLowerCase().includes(q) ||
      (t.additionalSubjects || []).some(s => s.toLowerCase().includes(q)) ||
      (t.phone || "").includes(q) ||
      (t.classTeacherClass || "").toLowerCase().includes(q)
    );
  }, [teachers, workloadQ]);

  const totalScheduledSlots = useMemo(
    () => Object.keys(routine.entries || {}).filter(k => activeSecKeySet.has(k.split("|")[1])).length,
    [routine.entries, activeSecKeySet]
  );
  const startTimeFormatted = formatMinutes12hBn(parseTimeMinutes(cfg.startTime));
  const lastSlot = timeline[timeline.length - 1];
  const endTimeFormatted = lastSlot ? formatMinutes12hBn(lastSlot.endMin) : "";

  return (
    <div className="routine-root">
      <div className="routine-header">
        <div>
          <h1 style={{ marginBottom: 4 }}>
            {L("মাস্টার ক্লাস রুটিন", "Master Class Routine")}
            <span className="pill pill-brand tabular-nums" style={{ marginLeft: 10, fontSize: 12, verticalAlign: "middle" }}>
              {fmtYear(activeYear, lang)}
            </span>
          </h1>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <EditHistoryBadge
            collectionKey="routineConfig"
            recordId="routine_config"
            label={L("রুটিন সময় ও বিরতি সেটিংস", "Routine Schedule Config")}
            compact={false}
          />
          <button type="button" className="btn btn-ghost btn-sm" onClick={downloadRoutineHtml}>
            {L("HTML ডাউনলোড", "Download HTML")}
          </button>
          <button type="button" className="btn btn-brand btn-sm" onClick={triggerPrintRoutine}>
            {L("প্রিন্ট / PDF", "Print / PDF")}
          </button>
        </div>
      </div>

      {/* KPI Strip — Tabular Numerals */}
      <div className="routine-kpis">
        <div className="routine-kpi">
          <b className="tabular-nums">{toBnStr(allSectionsMeta.length, lang)}</b>
          <span>{L("মোট শ্রেণি-শাখা", "Total Class-Sections")}</span>
        </div>
        <div className="routine-kpi">
          <b className="tabular-nums">{toBnStr(cfg.periodsPerDay, lang)} × {toBnStr(cfg.breaks.length, lang)}</b>
          <span>{L("দৈনিক পিরিয়ড ও বিরতি", "Daily Periods & Breaks")} ({startTimeFormatted}–{endTimeFormatted})</span>
        </div>
        <div className="routine-kpi">
          <b className="tabular-nums">{toBnStr(totalScheduledSlots, lang)}</b>
          <span>{L("নির্ধারিত সাপ্তাহিক পিরিয়ড", "Scheduled Weekly Periods")}</span>
        </div>
        <div className={`routine-kpi ${clashKeys.length > 0 ? "danger" : "ok"}`}>
          <b className="tabular-nums">{toBnStr(clashKeys.length, lang)}{L("টি", "")}</b>
          <span>{clashKeys.length === 0 ? L("শিক্ষক সংঘর্ষ মুক্ত", "Zero Teacher Conflicts") : L("শিক্ষক সময় সংঘর্ষ — ঠিক করুন", "Teacher Time Conflicts — Fix")}</span>
        </div>
        <div className={`routine-kpi ${unapprovedStreakRuns.length > 0 ? "danger" : "ok"}`}>
          <b className="tabular-nums">
            {unapprovedStreakRuns.length > 0
              ? `${toBnStr(unapprovedStreakRuns.length, lang)}${L("টি", "")}`
              : approvedStreakRuns.length > 0
                ? `${toBnStr(approvedStreakRuns.length, lang)}${L("টি অনুমোদিত", " Approved")}`
                : toBnStr(0, lang) + L("টি", "")}
          </b>
          <span>
            {unapprovedStreakRuns.length > 0
              ? L("টানা ৩+ ক্লাস — সমন্বয় / অনুমোদন দিন", "3+ Consecutive — Coordinate / Approve")
              : L("সর্বোচ্চ ২ টানা ক্লাস শর্ত সুরক্ষিত", "Max-2 Consecutive Rule Met")}
          </span>
        </div>
      </div>

      {/* Segmented Navigation Tabs (৩ ধরনের রুটিন) + Builder Controls */}
      <div className="routine-nav-bar">
        <div className="routine-tabs" ref={routineTabsRef} role="tablist" aria-label={L("রুটিনের ধরন", "Routine View Type")}>
          {[
            { id: "master", label: L("১. মাস্টার রুটিন", "1. Master Routine") },
            { id: "class", label: L("২. শ্রেণি ভিত্তিক রুটিন", "2. Class-wise Routine") },
            { id: "teacher", label: L("৩. শিক্ষক ভিত্তিক রুটিন", "3. Teacher-wise Routine") }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`routine-tab-btn ${activeTab === tab.id ? "on" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {allowEdit && (
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap", alignItems: "center" }}>
            <button
              type="button"
              className="btn btn-accent btn-sm"
              onClick={runSmartGenerate}
              title={L("নির্বাচিত শ্রেণি, শিক্ষক ও বরাদ্দকৃত বিষয় অনুযায়ী স্বয়ংক্রিয়ভাবে রুটিন তৈরি করুন", "Auto-generate routine from selected classes, teachers & subjects")}
            >
              {isAllClassesSelected || selectedClassesList.length === schoolClasses.length
                ? L("⚡ জেনারেট", "⚡ Generate")
                : L(`⚡ জেনারেট (${toBnStr(selectedClassesList.length, lang)} শ্রেণি)`, `⚡ Generate (${selectedClassesList.length} Classes)`)}
            </button>
            <button
              type="button"
              className={`mini-btn ${showClassSelector ? "active-chip" : ""}`}
              onClick={() => setShowClassSelector(v => !v)}
            >
              {showClassSelector ? "▾" : "▸"} {L("শ্রেণি নির্বাচন", "Select Classes")} ({toBnStr(selectedClassesList.length, lang)}/{toBnStr(schoolClasses.length, lang)})
            </button>
            <button
              type="button"
              className={`mini-btn ${showCustomizer ? "active-chip" : ""}`}
              onClick={() => setShowCustomizer(v => !v)}
            >
              {showCustomizer ? "▾" : "▸"} {L("সময় ও বিরতি কাস্টোমাইজ", "Time & Break Settings")}
            </button>
            <button
              type="button"
              className={`mini-btn ${showTeacherPanel ? "active-chip" : ""}`}
              onClick={() => setShowTeacherPanel(v => !v)}
            >
              {showTeacherPanel ? "▾" : "▸"} {L("শিক্ষক ও সাপ্তাহিক ক্লাস", "Teachers & Weekly Load")}
            </button>
            <button
              type="button"
              className="btn btn-brand btn-sm"
              onClick={() => {
                if (!allSectionsMeta[0]) {
                  setShowClassSelector(true);
                  toast(L("প্রথমে উপরের তালিকা থেকে কমপক্ষে ১টি শ্রেণি সিলেক্ট করুন", "Please select at least 1 class above first"), true);
                  return;
                }
                setSlotModal({
                  day: cfg.days[0] || "রবিবার",
                  secKey: allSectionsMeta[0].secKey,
                  period: 1
                });
              }}
            >
              {L("+ নতুন ক্লাস যোগ", "+ Add Class Slot")}
            </button>
          </div>
        )}
      </div>

      {/* ০. মাস্টার রুটিনের জন্য শ্রেণি নির্বাচন প্যানেল */}
      {allowEdit && showClassSelector && (
        <section className="card routine-panel" aria-label={L("রুটিনের জন্য শ্রেণি নির্বাচন", "Select Classes for Routine")} style={{ padding: "12px 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "15px" }}>
                {L("রুটিনের জন্য শ্রেণি নির্বাচন", "Select Classes for Routine")}{" "}
                <span className={`pill tabular-nums ${selectedClassesList.length > 0 ? "pill-ok" : "pill-warn"}`} style={{ marginLeft: 6 }}>
                  {toBnStr(selectedClassesList.length, lang)} / {toBnStr(schoolClasses.length, lang)} {L("নির্বাচিত", "Selected")}
                </span>
              </h3>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              <button
                type="button"
                className="mini-btn"
                onClick={selectAllRoutineClasses}
                disabled={selectedClassesList.length === schoolClasses.length}
              >
                {L("✓ সব শ্রেণি সিলেক্ট", "✓ Select All")}
              </button>
              <button
                type="button"
                className="mini-btn"
                onClick={clearAllRoutineClasses}
                disabled={selectedClassesList.length === 0}
              >
                {L("✕ সব বাতিল", "✕ Clear All")}
              </button>
              <button
                type="button"
                className="btn btn-accent btn-sm"
                onClick={runSmartGenerate}
                disabled={selectedClassesList.length === 0}
              >
                {L("⚡ নির্বাচিত শ্রেণির রুটিন তৈরি", "⚡ Generate Selected")}
              </button>
            </div>
          </div>

          <div style={{ display: "flex", gap: 7, flexWrap: "wrap", alignItems: "center" }}>
            {schoolClasses.map(c => {
              const active = selectedClassSet.has(c.name);
              const secCnt = normalizeClassSections(c).length;
              return (
                <button
                  key={c.id || c.name}
                  type="button"
                  className={`class-chip-btn ${active ? "on" : ""}`}
                  onClick={() => toggleRoutineClass(c.name)}
                  aria-pressed={active}
                >
                  {active ? "✓ " : ""}{tClass(c.name, lang)}
                  {secCnt > 1 ? ` (${toBnStr(secCnt, lang)} ${L("শাখা", "sec")})` : ""}
                </button>
              );
            })}
          </div>

          {selectedClassesList.length === 0 && (
            <div className="note-box" style={{ marginTop: 10, marginBottom: 0, borderColor: "var(--danger)", color: "var(--danger)", background: "#fff5f5" }}>
              {L(
                "কোনো শ্রেণি নির্বাচিত নেই — রুটিন তৈরি বা দেখতে উপরের তালিকা থেকে কমপক্ষে ১টি শ্রেণি সিলেক্ট করুন।",
                "No classes selected — please choose at least 1 class above to view or build the routine."
              )}
            </div>
          )}
        </section>
      )}

      {/* ১. সময়সূচী ও বিরতি কাস্টোমাইজার প্যানেল */}
      {allowEdit && showCustomizer && (
        <section className="card routine-panel" aria-label={L("ক্লাস সময় ও বিরতি কাস্টোমাইজ", "Customize Periods & Breaks")}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
            <div>
              <h3 style={{ margin: 0 }}>{L("সময়, পিরিয়ড ও বিরতি", "Schedule, Periods & Breaks")}</h3>
            </div>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap", alignItems: "center" }}>
              <EditHistoryBadge
                collectionKey="routineConfig"
                recordId="routine_config"
                label={L("রুটিন সময় ও বিরতি সেটিংস", "Routine Schedule Config")}
              />
              <button
                type="button"
                className="btn btn-accent btn-sm"
                onClick={runSmartGenerate}
              >
                {L("⚡ জেনারেট (এই সময়সূচীতে)", "⚡ Generate with This Schedule")}
              </button>

              {allowDelete && (confirmClearAll ? (
                <span style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
                  <button type="button" className="mini-btn red" onClick={runClearAllEntries}>{L("সব মুছুন নিশ্চিত", "Confirm Clear All")}</button>
                  <button type="button" className="mini-btn" onClick={() => setConfirmClearAll(false)}>{L("না", "No")}</button>
                </span>
              ) : (
                <button type="button" className="mini-btn red" onClick={() => setConfirmClearAll(true)}>
                  {L("সব ক্লাস খালি করুন", "Clear All Slots")}
                </button>
              ))}
            </div>
          </div>

          <div className="routine-customizer-grid">
            <div>
              <label>{L("ক্লাস শুরুর সময়", "Start Time")} ({startTimeFormatted})</label>
              <input
                type="time"
                value={cfg.startTime}
                onChange={e => updateConfig({ startTime: e.target.value || "09:00" })}
              />
            </div>
            <div>
              <label>{L("দিনে মোট ক্লাস (পিরিয়ড)", "Periods Per Day")}</label>
              <select
                value={cfg.periodsPerDay}
                onChange={e => updateConfig({ periodsPerDay: Number(e.target.value) })}
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map(n => (
                  <option key={n} value={n}>{toBnStr(n, lang)}{L("টি পিরিয়ড", " Periods")}</option>
                ))}
              </select>
            </div>
            <div>
              <label>{L("প্রতি ক্লাসের সময় (মিনিট)", "Period Duration (min)")}</label>
              <input
                type="number"
                min="15"
                max="180"
                step="5"
                value={cfg.periodDuration}
                onChange={e => updateConfig({ periodDuration: Number(e.target.value) || 45 })}
              />
            </div>
            <div>
              <label>{L("দিনে বিরতির সংখ্যা", "Breaks Per Day")}</label>
              <select
                value={cfg.breaks.length}
                onChange={e => handleSetBreakCount(Number(e.target.value))}
              >
                {[0, 1, 2, 3, 4].map(n => (
                  <option key={n} value={n}>{n === 0 ? L("কোনো বিরতি নেই", "No Breaks") : `${toBnStr(n, lang)}${L("টি বিরতি", " Break(s)")}`}</option>
                ))}
              </select>
            </div>
          </div>

          {/* কার্যদিবস নির্বাচন */}
          <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink)" }}>{L("সাপ্তাহিক কার্যদিবস:", "Weekly Working Days:")}</span>
            {ROUTINE_ALL_DAYS.map(d => {
              const active = cfg.days.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  className={`class-chip-btn ${active ? "on" : ""}`}
                  onClick={() => handleToggleDay(d)}
                >
                  {tDay(d, lang)}
                </button>
              );
            })}
            <button
              type="button"
              className="mini-btn"
              style={{ marginLeft: "auto" }}
              onClick={() => setShowPeriodDurations(v => !v)}
            >
              {showPeriodDurations ? "▾ " : "▸ "}
              {L("প্রতিটি পিরিয়ডের আলাদা মিনিট (ঐচ্ছিক)", "Per-Period Minutes (Optional)")}
            </button>
          </div>

          {showPeriodDurations && (
            <div className="routine-per-period-grid">
              {Array.from({ length: cfg.periodsPerDay }, (_, i) => i + 1).map(p => (
                <div key={p}>
                  <label>{ordinalPeriodBn(p, lang)} ({L("মি.", "min")})</label>
                  <input
                    type="number"
                    min="15"
                    max="180"
                    placeholder={String(cfg.periodDuration)}
                    value={cfg.periodDurations[p] || ""}
                    onChange={e => {
                      const val = Number(e.target.value);
                      const nextDurs = { ...cfg.periodDurations };
                      if (val >= 15 && val <= 180) nextDurs[p] = Math.round(val);
                      else delete nextDurs[p];
                      updateConfig({ periodDurations: nextDurs });
                    }}
                  />
                </div>
              ))}
            </div>
          )}

          {/* প্রতিটি বিরতির কনফিগারেশন */}
          {cfg.breaks.length > 0 && (
            <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
              <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--ink)" }}>{L("বিরতির বিস্তারিত সময়সূচী:", "Break Details:")}</div>
              {cfg.breaks.map((brk, idx) => (
                <div key={brk.id || idx} className="routine-break-row">
                  <div>
                    <label>{L(`বিরতি #${toBnStr(idx + 1, lang)}-এর নাম`, `Break #${idx + 1} Label`)}</label>
                    <input
                      value={brk.label}
                      onChange={e => handleBreakChange(idx, "label", e.target.value)}
                      placeholder={L("যেমন: টিফিন বিরতি", "e.g. Tiffin Break")}
                    />
                  </div>
                  <div>
                    <label>{L("কোন পিরিয়ডের পর হবে?", "After Which Period?")}</label>
                    <select
                      value={brk.afterPeriod}
                      onChange={e => handleBreakChange(idx, "afterPeriod", Number(e.target.value))}
                    >
                      {Array.from({ length: Math.max(1, cfg.periodsPerDay - 1) }, (_, i) => i + 1).map(p => (
                        <option key={p} value={p}>{ordinalPeriodBn(p, lang)} {L("পিরিয়ডের পর", "After Period")}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label>{L("বিরতির দৈর্ঘ্য (মিনিট)", "Break Duration (min)")}</label>
                    <input
                      type="number"
                      min="5"
                      max="120"
                      step="5"
                      value={brk.duration}
                      onChange={e => handleBreakChange(idx, "duration", Number(e.target.value) || 15)}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* লাইভ সময়সূচী প্রিভিউ */}
          <div className="routine-timeline-strip" aria-label={L("দৈনিক সময়সূচী প্রিভিউ", "Daily Timeline Preview")}>
            {timeline.map((slot, i) => (
              <div key={i} className={`routine-tl-slot ${slot.type === "break" ? "is-break" : ""}`}>
                <b>{slot.type === "break" ? tBreakLabel(slot.label, lang) : slot.shortLabel + L(" পিরিয়ড", " Period")}</b>
                <span className="tabular-nums">{slot.timeBn}</span>
                <small className="tabular-nums">{toBnStr(slot.duration, lang)} {L("মি.", "min")}</small>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* সংঘর্ষ সতর্কতা তালিকা (যদি থাকে) */}
      {clashKeys.length > 0 && (
        <div className="routine-clash-banner">
          <b>{L(`সময় সংঘর্ষ সনাক্ত হয়েছে (${toBnStr(clashKeys.length, lang)}টি):`, `Time Conflicts Detected (${clashKeys.length}):`)}</b>{" "}
          {clashKeys.slice(0, 6).map((ck, i) => {
            const [d, tid, pStr] = ck.split("|");
            const t = teacherById.get(tid);
            return (
              <span key={ck}>
                {i > 0 ? " · " : ""}
                <b>{t ? t.name : tid}</b> ({tDay(d, lang)}, {ordinalPeriodBn(Number(pStr), lang)} {L("পিরিয়ড", "Period")} → {clashMap[ck].map(s => s.replace("::", " ")).join(L(" ও ", " & "))})
              </span>
            );
          })}
          {clashKeys.length > 6 ? L(` এবং আরও ${toBnStr(clashKeys.length - 6, lang)}টি`, ` and ${clashKeys.length - 6} more`) : ""}
        </div>
      )}

      {/* টানা ৩+ ক্লাস সতর্কতা ও অটো-সমন্বয় / অ্যাডমিন অনুমোদন ব্যানার */}
      {unapprovedStreakRuns.length > 0 && (
        <div className="routine-streak-banner">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
            <div>
              <b>{L(`টানা ৩+ ক্লাস সীমা সতর্কতা (${toBnStr(unapprovedStreakRuns.length, lang)}টি):`, `3+ Consecutive Periods Warning (${unapprovedStreakRuns.length}):`)}</b>{" "}
              {L(
                "একজন শিক্ষকের বিরতি/টিফিন ছাড়া পর পর ৩টি ক্লাস থাকতে পারবে না — দুই ক্লাসের পর কমপক্ষে ১টি পিরিয়ড বা টিফিন থাকতে হবে।",
                "A teacher cannot take 3 consecutive classes without a break or free period."
              )}
            </div>
            {allowEdit && (
              <button
                type="button"
                className="btn btn-brand btn-sm"
                onClick={runAutoCoordinateStreaks}
              >
                {L("অন্য শিক্ষকের সাথে অটো-সমন্বয় করুন", "Auto-Coordinate Teachers")}
              </button>
            )}
          </div>
          <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
            {unapprovedStreakRuns.map((run, idx) => {
              const t = teacherById.get(run.teacherId);
              return (
                <div key={`${run.day}|${run.teacherId}|${idx}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "6px 10px", borderRadius: 8, background: "rgba(255,255,255,.55)", border: "1px solid rgba(217,119,6,.3)" }}>
                  <span style={{ fontSize: "12.5px" }}>
                    <b>{t ? t.name : run.teacherId}</b> · {tDay(run.day, lang)} · {L("বিরতিহীন", "Non-stop")}{" "}
                    <b className="tabular-nums">{toBnStr(run.periods.length, lang)} {L("ক্লাস", "classes")}</b> (
                    {run.periods.map(pNum => ordinalPeriodBn(pNum, lang)).join(", ")})
                  </span>
                  {allowEdit && canApproveConsecutive && (
                    <button
                      type="button"
                      className="mini-btn"
                      style={{ minHeight: 30, background: "var(--accent)", color: "#fff", borderColor: "var(--accent)" }}
                      onClick={() => approveStreakRun(run)}
                    >
                      {L("অ্যাডমিন অনুমোদন দিন", "Admin Approve")}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {approvedStreakRuns.length > 0 && unapprovedStreakRuns.length === 0 && (
        <div className="routine-streak-banner approved">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span>
              <b>{L(`অ্যাডমিন অনুমোদিত ব্যতিক্রম (${toBnStr(approvedStreakRuns.length, lang)}টি):`, `Admin Approved Exceptions (${approvedStreakRuns.length}):`)}</b>{" "}
              {approvedStreakRuns.map((r, idx) => {
                const t = teacherById.get(r.teacherId);
                return `${idx > 0 ? ", " : ""}${t ? t.name : r.teacherId} (${tDay(r.day, lang)}: ${r.periods.map(pN => ordinalPeriodBn(pN, lang)).join("+")})`;
              }).join("")}
            </span>
            {allowEdit && canApproveConsecutive && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {approvedStreakRuns.map((r, idx) => {
                  const t = teacherById.get(r.teacherId);
                  return (
                    <button
                      key={`rev-${idx}`}
                      type="button"
                      className="mini-btn"
                      style={{ minHeight: 28, fontSize: "12px" }}
                      onClick={() => revokeStreakApproval(r)}
                    >
                      {L("অনুমোদন প্রত্যাহার", "Revoke")} ({t ? t.name : ""})
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ২. শিক্ষক তালিকা, বরাদ্দকৃত বিষয় ও পুরো সপ্তাহে মোট ক্লাস সংখ্যা প্যানেল */}
      {allowEdit && showTeacherPanel && (
        <section className="card routine-panel" aria-label={L("শিক্ষক, বরাদ্দকৃত বিষয় ও সাপ্তাহিক ক্লাস সংখ্যা", "Teachers, Subjects & Weekly Load")}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
            <div>
              <h3 style={{ margin: 0 }}>{L("শিক্ষক তালিকা, বরাদ্দকৃত বিষয় ও পুরো সপ্তাহে মোট ক্লাসের সংখ্যা", "Teachers, Assigned Subjects & Weekly Periods")}</h3>
              <p style={{ margin: "2px 0 0", fontSize: "12.5px", color: "var(--muted)" }}>
                {L(
                  "রুটিন তৈরির সময় থেকেই প্রতিটি শিক্ষকের শ্রেণি শিক্ষক দায়িত্ব, বরাদ্দকৃত শ্রেণি, বিষয় ও সাপ্তাহিক ক্লাস সংখ্যা দেখা, যোগ ও রুটিন থেকে রিমুভ করা যাবে (ওয়েবসাইটের মূল “শিক্ষক” তালিকা থেকে কখনোই ডিলিট হবে না)।",
                  "View/edit each teacher's class-teacher role, assigned classes, subjects and weekly periods — removing here only hides them from the routine list."
                )}
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <input
                type="search"
                style={{ width: 230, minHeight: 36 }}
                placeholder={L("শিক্ষক, বিষয় বা মোবাইল খুঁজুন…", "Search teacher, subject or phone…")}
                value={workloadQ}
                onChange={e => setWorkloadQ(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-brand btn-sm"
                onClick={() => setAddRoutineTeacherOpen(true)}
              >
                {L("+ নতুন শিক্ষক যোগ", "+ Add Teacher")}
              </button>
            </div>
          </div>

          <div className="table-wrap" style={{ maxHeight: 410, overflowY: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>{L("শিক্ষক ও মোবাইল", "Teacher & Phone")}</th>
                  <th>{L("শ্রেণি শিক্ষক", "Class Teacher")}</th>
                  <th>{L("বরাদ্দকৃত শ্রেণি", "Assigned Classes")}</th>
                  <th>{L("বরাদ্দকৃত বিষয়সমূহ", "Assigned Subjects")}</th>
                  <th style={{ textAlign: "center" }}>{L("সাপ্তাহিক মোট ক্লাস", "Weekly Classes")}</th>
                  <th style={{ textAlign: "right" }}>{L("কার্যক্রম", "Actions")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredWorkloadTeachers.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", color: "var(--muted)", padding: 18 }}>
                      {L("কোনো শিক্ষক পাওয়া যায়নি।", "No teachers found.")}
                    </td>
                  </tr>
                )}
                {filteredWorkloadTeachers.map(t => {
                  const st = teacherStats[t.id] || { weeklyPeriods: 0, commonPeriods: 0, splitPeriods: 0, classesUsed: new Set() };
                  const extraSubs = (t.additionalSubjects || []).filter(s => s && s !== t.subject);
                  const isAddingSub = subAddForTeacherId === t.id;
                  const delConfirm = confirmActionKey === `del:${t.id}`;
                  const clrConfirm = confirmActionKey === `clear:${t.id}`;
                  const schoolClsNames = schoolClasses.map(c => c.name);
                  const perClassMap = getTeacherClassAssignmentsMap(t, schoolClsNames);
                  const assignedClasses = Array.isArray(t.teachingClasses) ? t.teachingClasses : [];
                  const perClassEntries = Array.from(perClassMap.entries()).filter(([, info]) => info.subjects.length > 0);

                  return (
                    <tr key={t.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          {t.photo
                            ? <img src={t.photo} alt={t.name} className="stu-ava-sm" style={{ borderRadius: "50%" }} />
                            : <span className="stu-ava-sm" style={{ borderRadius: "50%" }}>{(t.name || "T").trim().charAt(0)}</span>}
                          <div>
                            <button
                              type="button"
                              onClick={() => onOpenTeacherProfile && onOpenTeacherProfile(t.id)}
                              style={{ background: "none", border: "none", padding: 0, fontWeight: 700, color: "var(--brand)", textAlign: "left", fontSize: "13.5px" }}
                              title={L("শিক্ষকের পূর্ণ প্রোফাইল দেখুন", "View full teacher profile")}
                            >
                              {t.name}
                            </button>
                            <div className="tabular-nums" style={{ fontSize: "12px", color: "var(--muted)", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
                              <span>{toBnStr(t.teacherCode, lang)} · {toBnStr(t.phone || L("মোবাইল নেই", "No phone"), lang)}</span>
                              <span>·</span>
                              {editCodeForTeacherId === t.id ? (
                                <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                                  <input
                                    style={{ width: 76, minHeight: 24, padding: "1px 5px", fontSize: "11.5px" }}
                                    value={editCodeInput}
                                    maxLength={12}
                                    onChange={e => setEditCodeInput(e.target.value)}
                                    placeholder="LR / AK"
                                    autoFocus
                                  />
                                  <button type="button" className="mini-btn" style={{ minHeight: 24, padding: "1px 6px", fontSize: "11px" }} onClick={() => saveTeacherShortCodeInline(t.id, editCodeInput)}>
                                    {L("সেভ", "Save")}
                                  </button>
                                  <button type="button" className="mini-btn" style={{ minHeight: 24, padding: "1px 6px", fontSize: "11px" }} onClick={() => setEditCodeForTeacherId(null)}>
                                    ×
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => { setEditCodeForTeacherId(t.id); setEditCodeInput(t.shortCode || teacherShortCodeMap.get(t.id) || ""); }}
                                  style={{ background: "none", border: "none", padding: 0, fontSize: "11.5px", fontWeight: 700, color: "var(--brand)", textDecoration: "underline dotted" }}
                                  title={L("মাস্টার রুটিনে দেখানো শিক্ষকের শর্ট কোড পরিবর্তন করুন", "Change teacher short code shown in routine")}
                                >
                                  {L("কোড:", "Code:")} {teacherShortCodeMap.get(t.id) || "—"}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <select
                          className="sec-ct-select"
                          aria-label={L(`${t.name}-এর শ্রেণি শিক্ষক দায়িত্ব`, `Class teacher assignment for ${t.name}`)}
                          value={t.classTeacherClass ? secSlotKey(t.classTeacherClass, t.classTeacherSection || "ক") : ""}
                          onChange={e => {
                            const v = e.target.value;
                            if (!v) {
                              if (t.classTeacherClass && onAssignClassTeacher) {
                                onAssignClassTeacher("", t.classTeacherClass, t.classTeacherSection || "ক");
                              }
                              return;
                            }
                            const [clsN, secN] = v.split("::");
                            if (onAssignClassTeacher) onAssignClassTeacher(t.id, clsN, secN || "ক");
                          }}
                        >
                          <option value="">{L("— শ্রেণি শিক্ষক নন —", "— None —")}</option>
                          {fullSchoolSectionsMeta.map(m => (
                            <option key={m.secKey} value={m.secKey}>
                              {tClass(m.clsName, lang)} ({tSection(m.secName, lang)})
                            </option>
                          ))}
                        </select>
                      </td>

                      <td>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center", minWidth: 165 }}>
                          {assignedClasses.map(clsName => {
                            const clsAssign = perClassMap.get(clsName);
                            const subCount = clsAssign ? clsAssign.subjects.length : 0;
                            return (
                              <button
                                key={clsName}
                                type="button"
                                className={`mini-btn tabular-nums ${subCount > 0 ? "active-chip" : ""}`}
                                style={{ padding: "2px 7px", fontSize: "11.5px" }}
                                title={L(`${clsName} শ্রেণির জন্য বিষয় বরাদ্দ করুন`, `Assign subjects for ${tClass(clsName, lang)}`)}
                                onClick={() => setClassAssignModal({ teacherId: t.id, focusClassName: clsName })}
                              >
                                {tClass(clsName, lang)}{subCount > 0 ? ` (${toBnStr(subCount, lang)})` : ""}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            className="mini-btn"
                            style={{ padding: "2px 7px", fontSize: "11.5px", borderStyle: "dashed", borderColor: "var(--brand)", color: "var(--brand)" }}
                            onClick={() => setClassAssignModal({ teacherId: t.id, focusClassName: assignedClasses[0] || "" })}
                          >
                            {L("+ শ্রেণি ও বিষয়", "+ Class & Subject")}
                          </button>
                        </div>
                      </td>

                      <td>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
                          <span className="sub-badge">{tSubject(t.subject, lang)}</span>
                          {extraSubs.map(es => (
                            <span key={es} className="sub-badge warn" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                              {tSubject(es, lang)}
                              {allowDelete && (
                                <button
                                  type="button"
                                  aria-label={L(`${es} বিষয় সরান`, `Remove ${tSubject(es, lang)}`)}
                                  onClick={() => removeExtraSubjectFromTeacher(t.id, es)}
                                  style={{ background: "none", border: "none", padding: 0, fontWeight: 700, color: "inherit", lineHeight: 1 }}
                                >
                                  ×
                                </button>
                              )}
                            </span>
                          ))}
                          {isAddingSub ? (
                            <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                              <input
                                list="routine-all-sub-dl"
                                style={{ width: 145, minHeight: 28, padding: "2px 6px", fontSize: "12px" }}
                                value={subAddInput}
                                onChange={e => setSubAddInput(e.target.value)}
                                placeholder={L("বিষয়ের নাম…", "Subject name…")}
                                autoFocus
                              />
                              <button type="button" className="mini-btn" style={{ background: "var(--brand)", color: "#fff" }} onClick={() => addSubjectToTeacherInline(t.id, subAddInput)}>
                                {L("যুক্ত", "Add")}
                              </button>
                              <button type="button" className="mini-btn" onClick={() => { setSubAddForTeacherId(null); setSubAddInput(""); }}>
                                {L("বাতিল", "Cancel")}
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="mini-btn"
                              onClick={() => { setSubAddForTeacherId(t.id); setSubAddInput(""); }}
                            >
                              {L("+ বিষয়", "+ Subject")}
                            </button>
                          )}
                        </div>
                        {perClassEntries.length > 0 && (
                          <div style={{ marginTop: 4, fontSize: "11.5px", color: "var(--muted)", lineHeight: 1.4 }}>
                            {perClassEntries.slice(0, 3).map(([clsN, info], i) => (
                              <span key={clsN}>
                                {i > 0 ? " · " : ""}
                                <b style={{ color: "var(--ink2)" }}>{tClass(clsN, lang)}:</b> {info.subjects.map(sb => tSubject(sb, lang)).join(", ")}
                              </span>
                            ))}
                            {perClassEntries.length > 3 ? L(` (+${toBnStr(perClassEntries.length - 3, lang)} শ্রেণি)`, ` (+${perClassEntries.length - 3} more)`) : ""}
                          </div>
                        )}
                      </td>

                      <td style={{ textAlign: "center" }}>
                        <div className="tabular-nums" style={{ fontSize: "16px", fontWeight: 800, color: st.weeklyPeriods > 0 ? "var(--brand)" : "var(--muted)" }}>
                          {toBnStr(st.weeklyPeriods, lang)}{L("টি ক্লাস", " classes")}
                        </div>
                        {(st.commonPeriods > 0 || st.splitPeriods > 0 || st.classesUsed.size > 0) && (
                          <div style={{ fontSize: "11.5px", color: "var(--muted)" }}>
                            {st.classesUsed.size > 0 ? Array.from(st.classesUsed).slice(0, 3).map(cn => tClass(cn, lang)).join(", ") : ""}
                            {st.commonPeriods > 0 ? ` · ${L("কমন", "Common")} ${toBnStr(st.commonPeriods, lang)}` : ""}
                            {st.splitPeriods > 0 ? ` · ${L("বিভক্ত", "Split")} ${toBnStr(st.splitPeriods, lang)}` : ""}
                          </div>
                        )}
                      </td>

                      <td>
                        <div style={{ display: "flex", gap: 4, justifyContent: "flex-end", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="mini-btn"
                            style={{ background: "var(--brand-soft)", color: "var(--brand)", borderColor: "var(--brand)" }}
                            onClick={() => {
                              if (!allSectionsMeta[0]) {
                                setShowClassSelector(true);
                                toast(L("প্রথমে কমপক্ষে ১টি শ্রেণি সিলেক্ট করুন", "Please select at least 1 class first"), true);
                                return;
                              }
                              setSlotModal({
                                day: cfg.days[0] || "রবিবার",
                                secKey: allSectionsMeta[0].secKey,
                                period: 1,
                                presetTeacherId: t.id
                              });
                            }}
                          >
                            {L("+ ক্লাস দিন", "+ Assign Slot")}
                          </button>
                          <button
                            type="button"
                            className="mini-btn"
                            onClick={() => {
                              setSelectedTeacherId(t.id);
                              setActiveTab("teacher");
                            }}
                          >
                            {L("রুটিন দেখুন", "View Routine")}
                          </button>
                          {onEditTeacher && (
                            <button type="button" className="mini-btn" onClick={() => onEditTeacher(t)}>
                              {L("সম্পাদনা", "Edit")}
                            </button>
                          )}
                          {allowDelete && st.weeklyPeriods > 0 && (
                            clrConfirm ? (
                              <button type="button" className="mini-btn red" onClick={() => clearTeacherFromRoutine(t.id)}>
                                {L("খালি নিশ্চিত?", "Confirm Clear?")}
                              </button>
                            ) : (
                              <button type="button" className="mini-btn" onClick={() => setConfirmActionKey(`clear:${t.id}`)}>
                                {L("ক্লাস খালি", "Clear Load")}
                              </button>
                            )
                          )}
                          {allowDelete && (delConfirm ? (
                            <span style={{ display: "inline-flex", gap: 4 }}>
                              <button
                                type="button"
                                className="mini-btn red"
                                onClick={() => removeTeacherFromRoutineList(t.id)}
                                title={L("শুধুমাত্র রুটিন তালিকা থেকে রিমুভ করুন (মূল শিক্ষক তালিকা থেকে মুছবে না)", "Remove from routine list only")}
                              >
                                {L("রিমুভ নিশ্চিত?", "Confirm?")}
                              </button>
                              <button type="button" className="mini-btn" onClick={() => setConfirmActionKey(null)}>
                                {L("না", "No")}
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="mini-btn red"
                              onClick={() => setConfirmActionKey(`del:${t.id}`)}
                              title={L("শুধুমাত্র রুটিন তালিকা থেকে রিমুভ করুন (ওয়েবসাইটের মূল শিক্ষক তালিকা থেকে মুছবে না)", "Remove from routine list only")}
                            >
                              {L("রিমুভ", "Remove")}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <datalist id="routine-all-sub-dl">
            {allSchoolSubjectNames.map(nm => <option key={nm} value={nm} />)}
          </datalist>
        </section>
      )}

      {/* ==================== ভিউ ১: মাস্টার ক্লাস রুটিন ==================== */}
      {activeTab === "master" && (
        <div>
          <div className="toolbar no-print">
            <div className="routine-tabs" ref={masterLayoutTabsRef} role="group" aria-label={L("মাস্টার রুটিন ফরমেট", "Master Routine Format")}>
              <button
                type="button"
                className={`routine-tab-btn ${masterLayout === "summary" ? "on" : ""}`}
                onClick={() => setMasterLayout("summary")}
              >
                {L("মাস্টার শীট (PDF ফরমেট)", "Summary Sheet (Print)")}
              </button>
              <button
                type="button"
                className={`routine-tab-btn ${masterLayout === "detailed" ? "on" : ""}`}
                onClick={() => setMasterLayout("detailed")}
              >
                {L("দিনভিত্তিক বিস্তারিত", "Day-by-Day Detailed")}
              </button>
            </div>
            <select style={{ maxWidth: 180 }} value={masterDayFilter} onChange={e => setMasterDayFilter(e.target.value)}>
              <option value="সব">{L(`সকল দিন (${toBnStr(cfg.days.length, lang)} দিন)`, `All Days (${cfg.days.length})`)}</option>
              {cfg.days.map(d => <option key={d} value={d}>{tDay(d, lang)}</option>)}
            </select>
            <select style={{ maxWidth: 195 }} value={effectiveMasterClsFilter} onChange={e => setMasterClsFilter(e.target.value)}>
              <option value="সব">{L(`নির্বাচিত শ্রেণি ও শাখা (${toBnStr(selectedClassesList.length, lang)}টি)`, `Selected Classes (${selectedClassesList.length})`)}</option>
              {selectedClassesList.map(c => <option key={c.id} value={c.name}>{tClass(c.name, lang)}</option>)}
            </select>
            <span className="sp"></span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveTab("class")}>
              🎓 {L("ক্লাস ওয়াইজ (শ্রেণি ভিত্তিক) রুটিন দেখুন →", "View Class-wise Routine →")}
            </button>
            <span style={{ fontSize: "12.5px", color: "var(--muted)" }}>
              {!allowEdit
                ? L("শ্রেণি, বার ও পিরিয়ড অনুযায়ী মাস্টার ক্লাস রুটিন", "Master class routine by class, day and period")
                : L("যেকোনো ঘরে ক্লিক করে বিষয়, শিক্ষক, স্প্লিট গ্রুপ বা কমন ক্লাস সম্পাদনা করুন", "Click any cell to edit subject, teacher, split group or common class")}
            </span>
          </div>

          <div className="routine-print-area">
            {masterLayout === "summary" ? (
              <div className="card card-block routine-summary-card">
                <div className="routine-sum-sheet-head">
                  <div className="inst">
                    {(lang === "en" && settings && settings.nameEn ? settings.nameEn : ((settings && settings.name) || L("বিদ্যালয়", "School")))}
                    {settings && settings.address ? `, ${settings.address}` : ""} · {L(`শিক্ষাবর্ষ ${fmtYear(activeYear, lang)}`, `Academic Year ${fmtYear(activeYear, lang)}`)}
                  </div>
                  <h2>{L("মাস্টার ক্লাস রুটিন (Summary Timetable of Classes)", "Master Class Routine (Summary Timetable of Classes)")}</h2>
                </div>

                <div className="routine-summary-wrap">
                  <table className="routine-summary-table">
                    <thead>
                      <tr>
                        <th rowSpan={2} className="routine-sum-corner-th">
                          {L("শ্রেণি ও শাখা", "Class & Section")}
                        </th>
                        {visibleDays.map(day => (
                          <th
                            key={`sum-d-${day}`}
                            colSpan={timeline.length}
                            className="routine-sum-day-th day-end"
                          >
                            {tDay(day, lang)}
                          </th>
                        ))}
                      </tr>
                      <tr>
                        {visibleDays.map(day =>
                          timeline.map((slot, sIdx) => {
                            const isDayEnd = sIdx === timeline.length - 1;
                            if (slot.type === "break") {
                              return (
                                <th
                                  key={`sum-bh-${day}-${sIdx}`}
                                  className={`routine-sum-brk-th ${isDayEnd ? "day-end" : ""}`}
                                >
                                  <div>{L("বিরতি", "Break")}</div>
                                  <small className="tabular-nums">{formatMinutes12hBn(slot.startMin)}</small>
                                  <small className="tabular-nums">{formatMinutes12hBn(slot.endMin)}</small>
                                </th>
                              );
                            }
                            return (
                              <th
                                key={`sum-ph-${day}-${slot.period}`}
                                className={`routine-sum-p-th ${isDayEnd ? "day-end" : ""}`}
                              >
                                <div className="tabular-nums">{toBnStr(slot.period, lang)}</div>
                                <small className="tabular-nums">{formatMinutes12hBn(slot.startMin)}</small>
                                <small className="tabular-nums">{formatMinutes12hBn(slot.endMin)}</small>
                              </th>
                            );
                          })
                        )}
                      </tr>
                    </thead>

                    <tbody>
                      {visibleMasterSections.length === 0 && (
                        <tr>
                          <td colSpan={1 + visibleDays.length * timeline.length} style={{ textAlign: "center", padding: 24, color: "var(--muted)" }}>
                            {L("রুটিন দেখার বা তৈরি করার জন্য উপরে কমপক্ষে ১টি শ্রেণি সিলেক্ট করুন।", "Please select at least 1 class above to view or generate the routine.")}
                          </td>
                        </tr>
                      )}
                      {visibleMasterSections.map((secMeta, rowIdx) => {
                        const ctTeacher = allTeachers.find(
                          t => t.classTeacherClass === secMeta.clsName && (t.classTeacherSection || "ক") === secMeta.secName
                        );
                        const hasMultiSec = (classSectionCounts[secMeta.clsName] || 1) > 1;
                        const rowLabel = hasMultiSec
                          ? `${tClass(secMeta.clsName, lang)} (${tSection(secMeta.secName, lang)})`
                          : tClass(secMeta.clsName, lang);

                        return (
                          <tr key={`sum-r-${secMeta.secKey}`}>
                            <td
                              className="routine-sum-cls-td"
                              title={`${L("রুম", "Room")}: ${toBnStr(secMeta.room, lang)} · ${L("শ্রেণি শিক্ষক", "Class Teacher")}: ${ctTeacher ? `${ctTeacher.name} (${toBnStr(ctTeacher.phone || "—", lang)})` : L("নির্ধারিত নয়", "Unassigned")}`}
                            >
                              <div>{rowLabel}</div>
                              {!hasMultiSec && secMeta.secName && secMeta.secName !== "ক" && (
                                <small style={{ fontSize: "10.5px", color: "var(--muted)", fontWeight: 500 }}>
                                  {tSection(secMeta.secName, lang)}
                                </small>
                              )}
                            </td>

                            {visibleDays.map(day => {
                              const { coveredBy, effectiveSpan } = getCoveredPeriodsForRow(routine.entries, day, secMeta.secKey, timeline);

                              return timeline.map((slot, sIdx) => {
                                const isLastSlotInDay = sIdx === timeline.length - 1;
                                if (slot.type === "break") {
                                  if (rowIdx === 0) {
                                    return (
                                      <td
                                        key={`sum-b-${day}-${sIdx}`}
                                        rowSpan={visibleMasterSections.length}
                                        className={`routine-sum-brk-td ${isLastSlotInDay ? "day-end" : ""}`}
                                      >
                                        <div className="routine-sum-brk-rot">
                                          {tBreakLabel(slot.label, lang)} ({toBnStr(slot.duration, lang)} {L("মিনিট", "min")})
                                        </div>
                                      </td>
                                    );
                                  }
                                  return null;
                                }

                                const p = slot.period;
                                if (coveredBy[p]) return null;

                                const entry = (routine.entries || {})[cellSlotKey(day, secMeta.secKey, p)];
                                const cellSpan = entry ? effectiveSpan[p] || 1 : 1;
                                const spanEndIdx = sIdx + cellSpan - 1;
                                const isSpanDayEnd = spanEndIdx >= timeline.length - 1;
                                const ownerKey = cellSlotKey(day, secMeta.secKey, p);
                                const streakSt = entry ? cellStreakStatus[ownerKey] : null;

                                let cellHasClash = false;
                                if (entry) {
                                  for (let k = 0; k < cellSpan; k++) {
                                    for (const it of entry.items) {
                                      if (it.teacherId && clashMap[`${day}|${it.teacherId}|${p + k}`]) {
                                        cellHasClash = true;
                                      }
                                    }
                                  }
                                }

                                const isSplit = entry && entry.items.length > 1;
                                const isCommon = entry && Boolean(entry.commonId);
                                const isMerged = cellSpan > 1;

                                const subjectText = entry
                                  ? entry.items.map(it => tSubject(it.subject, lang) || "—").join(" / ")
                                  : "";
                                const teacherCodesText = entry
                                  ? entry.items
                                      .map(it => {
                                        if (!it.teacherId) return "—";
                                        return teacherShortCodeMap.get(it.teacherId) || "—";
                                      })
                                      .join(" / ")
                                  : "";

                                const tooltipText = entry
                                  ? [
                                      `${tClass(secMeta.clsName, lang)} (${tSection(secMeta.secName, lang)}) · ${tDay(day, lang)} · ${ordinalPeriodBn(p, lang)}${isMerged ? `–${ordinalPeriodBn(p + cellSpan - 1, lang)}` : ""}`,
                                      ...entry.items.map(it => {
                                        const tr = teacherById.get(it.teacherId);
                                        const code = tr ? (teacherShortCodeMap.get(tr.id) || "") : "";
                                        return `${tSubject(it.subject, lang) || "—"} — ${tr ? `${tr.name} [${code}] (${toBnStr(tr.phone || "—", lang)})` : L("শিক্ষক নির্ধারিত নয়", "Unassigned")}${isSplit && it.studentCount ? ` (${toBnStr(it.studentCount, lang)} ${L("জন", "students")})` : ""}`;
                                      }),
                                      isCommon ? L("কমন / সম্মিলিত ক্লাস", "Common / Combined Class") : "",
                                      cellHasClash ? L("⚠ শিক্ষকের সময় সংঘর্ষ!", "⚠ Teacher Time Conflict!") : "",
                                      streakSt === "unapproved" ? L("⚠ বিরতি ছাড়া টানা ৩+ ক্লাস!", "⚠ 3+ Consecutive Periods!") : "",
                                      streakSt === "approved" ? L("অ্যাডমিন অনুমোদিত টানা ৩+ ক্লাস", "Admin Approved 3+ Consecutive") : ""
                                    ]
                                      .filter(Boolean)
                                      .join("\n")
                                  : `${tClass(secMeta.clsName, lang)} (${tSection(secMeta.secName, lang)}) · ${tDay(day, lang)} · ${ordinalPeriodBn(p, lang)} ${L("পিরিয়ড", "Period")}${!allowEdit ? "" : L(" (ক্লিক করে ক্লাস যোগ করুন)", " (Click to assign)")}`;

                                return (
                                  <td
                                    key={`sum-c-${day}-${p}`}
                                    colSpan={cellSpan}
                                    title={tooltipText}
                                    className={[
                                      "routine-sum-cell",
                                      allowEdit ? "editable" : "",
                                      !entry ? "empty-cell" : "",
                                      isCommon ? "common" : "",
                                      isMerged ? "merged" : "",
                                      isSplit ? "split" : "",
                                      cellHasClash ? "clash" : "",
                                      streakSt === "unapproved" ? "streak-warn" : "",
                                      streakSt === "approved" ? "streak-approved" : "",
                                      isSpanDayEnd ? "day-end" : ""
                                    ]
                                      .filter(Boolean)
                                      .join(" ")}
                                    onClick={() => {
                                      if (allowEdit) setSlotModal({ day, secKey: secMeta.secKey, period: p });
                                    }}
                                  >
                                    {!entry ? (
                                      <span className="routine-sum-empty">{!allowEdit ? "" : "+"}</span>
                                    ) : (
                                      <div className="routine-sum-cell-box">
                                        {(isCommon || isMerged || cellHasClash || streakSt) && (
                                          <div className="routine-sum-badges">
                                            {isCommon && <span className="sum-mark common">{L("কমন", "Cmn")}</span>}
                                            {isMerged && <span className="sum-mark merged">{toBnStr(cellSpan, lang)}{L("পি.", "P")}</span>}
                                            {cellHasClash && <span className="sum-mark clash">!</span>}
                                            {streakSt === "unapproved" && <span className="sum-mark warn">{toBnStr(3, lang)}+</span>}
                                          </div>
                                        )}
                                        <div className="routine-sum-sub">{subjectText}</div>
                                        <div className="routine-sum-tcode">{teacherCodesText}</div>
                                      </div>
                                    )}
                                  </td>
                                );
                              });
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* শিক্ষক শর্ট কোড পরিচিতি (Legend) */}
                {teachers.length > 0 && (
                  <div className="routine-sum-legend">
                    <b>{L("শিক্ষক শর্ট কোড পরিচিতি:", "Teacher Short Codes:")}</b>{" "}
                    {teachers.map((t, idx) => (
                      <span key={t.id}>
                        {idx > 0 ? " · " : ""}
                        <b>{teacherShortCodeMap.get(t.id)}</b> = {t.name} ({tSubject(t.subject, lang)}{t.phone && t.phone !== "—" ? `, ${toBnStr(t.phone, lang)}` : ""})
                      </span>
                    ))}
                  </div>
                )}

                <div className="routine-sum-footer tabular-nums">
                  <span>{L("রুটিন তৈরি:", "Generated:")} {new Date().toLocaleDateString(lang === "en" ? "en-GB" : "bn-BD")} · {L(`শিক্ষাবর্ষ ${fmtYear(activeYear, lang)}`, `Year ${fmtYear(activeYear, lang)}`)}</span>
                  <span>{(lang === "en" && settings && settings.nameEn ? settings.nameEn : ((settings && settings.name) || L("স্কুল ম্যানেজমেন্ট", "School Management")))} · {L("ক্লাস রুটিন", "Class Routine")}</span>
                </div>
              </div>
            ) : (
              visibleDays.map(day => (
                <div className="card card-block" key={day} style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
                    <h3 style={{ margin: 0 }}>{tDay(day, lang)} — {L("মাস্টার ক্লাস রুটিন", "Master Class Routine")}</h3>
                    <span style={{ fontSize: "12.5px", color: "var(--muted)" }}>
                      {L("শুরু:", "Start:")} {startTimeFormatted} · {L(`মোট ${toBnStr(cfg.periodsPerDay, lang)} পিরিয়ড`, `${cfg.periodsPerDay} Periods`)}
                    </span>
                  </div>
                  <div className="table-wrap">
                    <table className="routine-table">
                      <thead>
                        <tr>
                          <th style={{ minWidth: 155, textAlign: "left" }}>{L("শ্রেণি ও শাখা", "Class & Section")}</th>
                          {timeline.map((slot, idx) =>
                            slot.type === "break" ? (
                              <th key={`b-${idx}`} className="routine-break-th">
                                <div>{tBreakLabel(slot.label, lang)}</div>
                                <small className="tabular-nums">{slot.timeBn}</small>
                              </th>
                            ) : (
                              <th key={`p-${slot.period}`}>
                                <div>{slot.shortLabel} {L("পিরিয়ড", "Period")}</div>
                                <small className="tabular-nums">{slot.timeBn}</small>
                              </th>
                            )
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {visibleMasterSections.length === 0 && (
                          <tr>
                            <td colSpan={1 + timeline.length} style={{ textAlign: "center", padding: 24, color: "var(--muted)" }}>
                              {L("রুটিন দেখার বা তৈরি করার জন্য উপরে কমপক্ষে ১টি শ্রেণি সিলেক্ট করুন।", "Select at least 1 class above to view or create the routine.")}
                            </td>
                          </tr>
                        )}
                        {visibleMasterSections.map((secMeta, rowIdx) => {
                          const ctTeacher = allTeachers.find(
                            t => t.classTeacherClass === secMeta.clsName && (t.classTeacherSection || "ক") === secMeta.secName
                          );
                          const { coveredBy, effectiveSpan } = getCoveredPeriodsForRow(routine.entries, day, secMeta.secKey, timeline);

                          return (
                            <tr key={secMeta.secKey}>
                              <td className="routine-sec-td">
                                <div style={{ fontWeight: 700, color: "var(--ink)" }}>
                                  {tClass(secMeta.clsName, lang)} ({tSection(secMeta.secName, lang)})
                                </div>
                                <div style={{ fontSize: "11.5px", color: "var(--muted)" }}>
                                  {L("রুম:", "Room:")} {toBnStr(secMeta.room, lang)} · {L("আসন", "Seats")} {toBnStr(secMeta.capacity, lang)}
                                </div>
                                {ctTeacher && (
                                  <div style={{ fontSize: "11px", color: "var(--brand-dark)", fontWeight: 600, marginTop: 2 }}>
                                    {L("শ্রেণি শিক্ষক:", "Class Teacher:")} {ctTeacher.name}
                                  </div>
                                )}
                              </td>

                              {timeline.map((slot, sIdx) => {
                                if (slot.type === "break") {
                                  if (rowIdx === 0) {
                                    return (
                                      <td
                                        key={`brk-${sIdx}`}
                                        rowSpan={visibleMasterSections.length}
                                        className="routine-break-td"
                                      >
                                        <div className="routine-break-vertical">
                                          <b>{tBreakLabel(slot.label, lang)}</b>
                                          <span className="tabular-nums">{toBnStr(slot.duration, lang)} {L("মি.", "m")}</span>
                                        </div>
                                      </td>
                                    );
                                  }
                                  return null;
                                }

                                const p = slot.period;
                                if (coveredBy[p]) return null;

                                const entry = (routine.entries || {})[cellSlotKey(day, secMeta.secKey, p)];
                                const cellSpan = entry ? effectiveSpan[p] || 1 : 1;
                                const ownerKey = cellSlotKey(day, secMeta.secKey, p);
                                const streakSt = entry ? cellStreakStatus[ownerKey] : null;

                                // Check if any item in this cell has a teacher clash within p..p+cellSpan-1
                                let cellHasClash = false;
                                if (entry) {
                                  for (let k = 0; k < cellSpan; k++) {
                                    for (const it of entry.items) {
                                      if (it.teacherId && clashMap[`${day}|${it.teacherId}|${p + k}`]) {
                                        cellHasClash = true;
                                      }
                                    }
                                  }
                                }

                                const isSplit = entry && entry.items.length > 1;
                                const isCommon = entry && Boolean(entry.commonId);
                                const isMerged = cellSpan > 1;
                                const commonLabels = isCommon
                                  ? (entry.commonTargets || []).map(tk => {
                                      const m = secMetaByKey.get(tk);
                                      return m ? tSection(m.secName, lang) : tk;
                                    })
                                  : [];

                                return (
                                  <td
                                    key={`p-${p}`}
                                    colSpan={cellSpan}
                                    className={[
                                      "routine-cell",
                                      allowEdit ? "editable" : "",
                                      !entry ? "empty-cell" : "",
                                      isSplit ? "split" : "",
                                      isCommon ? "common" : "",
                                      isMerged ? "merged" : "",
                                      cellHasClash ? "clash" : "",
                                      streakSt === "unapproved" ? "streak-warn" : "",
                                      streakSt === "approved" ? "streak-approved" : ""
                                    ].filter(Boolean).join(" ")}
                                    onClick={() => {
                                      if (allowEdit) setSlotModal({ day, secKey: secMeta.secKey, period: p });
                                    }}
                                  >
                                    {!entry ? (
                                      <span className="routine-empty-hint">{!allowEdit ? "—" : L("+ যুক্ত করুন", "+ Add")}</span>
                                    ) : (
                                      <div className="routine-cell-inner">
                                        <div className="routine-cell-tags">
                                          {isCommon && (
                                            <span className="routine-tag common">
                                              {L("কমন:", "Common:")} {commonLabels.join(" + ")}
                                            </span>
                                          )}
                                          {isMerged && (
                                            <span className="routine-tag merged">
                                              {L(`${toBnStr(cellSpan, lang)} পিরিয়ড মার্জ`, `${cellSpan}P Merged`)} ({mergedPeriodTimeRangeBn(timeline, p, cellSpan)})
                                            </span>
                                          )}
                                          {isSplit && (
                                            <span className="routine-tag split">{L(`বিভক্ত (${toBnStr(entry.items.length, lang)} গ্রুপ)`, `Split (${entry.items.length})`)}</span>
                                          )}
                                          {cellHasClash && <span className="routine-tag clash">{L("সংঘর্ষ!", "Conflict!")}</span>}
                                          {streakSt === "unapproved" && <span className="routine-tag streak-warn">{L("টানা ৩+ ক্লাস!", "3+ Streak!")}</span>}
                                          {streakSt === "approved" && <span className="routine-tag streak-approved">{L("অ্যাডমিন অনুমোদিত (৩+)", "Admin Approved")}</span>}
                                        </div>

                                        <div className="routine-items-list">
                                          {entry.items.map((it, iIdx) => {
                                            const t = teacherById.get(it.teacherId);
                                            return (
                                              <div key={iIdx} className="routine-item-line">
                                                <b>
                                                  {tSubject(it.subject, lang) || "—"}
                                                  {isSplit && it.studentCount > 0 ? ` (${toBnStr(it.studentCount, lang)} ${L("জন", "")})` : ""}
                                                </b>
                                                <span>{t ? `${t.name} (${teacherShortCodeMap.get(t.id) || ""})` : L("শিক্ষক নির্ধারিত নয়", "Unassigned")}</span>
                                              </div>
                                            );
                                          })}
                                        </div>

                                        {entry.room && entry.room !== secMeta.room && (
                                          <div style={{ fontSize: "10.5px", color: "var(--muted)", marginTop: 2 }}>
                                            {L("স্থান:", "Room:")} {toBnStr(entry.room, lang)}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ==================== ভিউ ২: শিক্ষক ভিত্তিক রুটিন (অটো তৈরি) ==================== */}
      {activeTab === "teacher" && (
        <div>
          <div className="toolbar no-print">
            <select style={{ maxWidth: 260 }} value={selectedTeacherId} onChange={e => setSelectedTeacherId(e.target.value)}>
              <option value="সব">{L(`সকল শিক্ষক (${toBnStr(teachers.length, lang)} জন)`, `All Teachers (${teachers.length})`)}</option>
              {teachers.map(t => (
                <option key={t.id} value={t.id}>
                  {t.name} ({tSubject(t.subject, lang)}) — {toBnStr(t.phone, lang)}
                </option>
              ))}
            </select>
            <input
              type="search"
              placeholder={L("শিক্ষকের নাম, বিষয় বা মোবাইল খুঁজুন…", "Search teacher name, subject or phone…")}
              value={teacherRoutineQ}
              onChange={e => setTeacherRoutineQ(e.target.value)}
            />
          </div>

          <div className="routine-print-area">
            {visibleTeachersForRoutine.length === 0 && (
              <div className="card empty"><b>{L("কোনো শিক্ষক পাওয়া যায়নি", "No Teachers Found")}</b>{L("অনুসন্ধান পরিবর্তন করুন।", "Try adjusting your search.")}</div>
            )}
            {visibleTeachersForRoutine.map(t => {
              const st = teacherStats[t.id] || { weeklyPeriods: 0, commonPeriods: 0, splitPeriods: 0, subjectsUsed: new Set() };
              const ctDuty = t.classTeacherClass
                ? `${tClass(t.classTeacherClass, lang)} (${tSection(t.classTeacherSection || "ক", lang)})`
                : L("শ্রেণি শিক্ষক নির্ধারিত নয়", "Not Assigned");

              return (
                <div className="card card-block" key={t.id} style={{ marginBottom: 16 }}>
                  <div className="routine-profile-bar">
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      {t.photo
                        ? <img src={t.photo} alt={t.name} className="stu-ava-sm" style={{ width: 46, height: 46, borderRadius: "50%" }} />
                        : <div className="stu-ava-sm" style={{ width: 46, height: 46, borderRadius: "50%", fontSize: 18 }}>{(t.name || "T").trim().charAt(0)}</div>}
                      <div>
                        <h3 style={{ margin: 0, fontSize: 17 }}>
                          {t.name}{" "}
                          <span style={{ fontSize: "13px", fontWeight: 500, color: "var(--muted)" }}>
                            ({tDesignation(t.designation, lang)} · {toBnStr(t.teacherCode, lang)})
                          </span>
                        </h3>
                        <div className="tabular-nums" style={{ fontSize: "13px", color: "var(--ink2)", marginTop: 2, display: "flex", gap: 12, flexWrap: "wrap" }}>
                          <span><b>{L("মোবাইল:", "Phone:")}</b> {toBnStr(t.phone || "—", lang)}</span>
                          <span>
                            <b>{L("শ্রেণি শিক্ষক:", "Class Teacher:")}</b>{" "}
                            <b style={{ color: t.classTeacherClass ? "var(--brand-dark)" : "var(--muted)" }}>{ctDuty}</b>
                          </span>
                          <span><b>{L("বিষয়:", "Subjects:")}</b> {[t.subject, ...(t.additionalSubjects || [])].filter(Boolean).map(sb => tSubject(sb, lang)).join(", ")}</span>
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <span className="sub-badge tabular-nums">
                        {L("সাপ্তাহিক মোট ক্লাস:", "Weekly Classes:")} {toBnStr(st.weeklyPeriods, lang)}{L("টি", "")}
                      </span>
                      {allowEdit && (
                        <button
                          type="button"
                          className="mini-btn no-print"
                          onClick={() => {
                            if (!allSectionsMeta[0]) {
                              setShowClassSelector(true);
                              toast(L("প্রথমে কমপক্ষে ১টি শ্রেণি সিলেক্ট করুন", "Select at least 1 class first"), true);
                              return;
                            }
                            setSlotModal({
                              day: cfg.days[0] || "রবিবার",
                              secKey: allSectionsMeta[0].secKey,
                              period: 1,
                              presetTeacherId: t.id
                            });
                          }}
                        >
                          {L("+ ক্লাস যুক্ত করুন", "+ Assign Class")}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="table-wrap">
                    <table className="routine-table">
                      <thead>
                        <tr>
                          <th style={{ width: 115, textAlign: "left" }}>{L("বার", "Day")}</th>
                          {timeline.map((slot, idx) =>
                            slot.type === "break" ? (
                              <th key={`tb-${idx}`} className="routine-break-th">
                                <div>{tBreakLabel(slot.label, lang)}</div>
                                <small className="tabular-nums">{slot.timeBn}</small>
                              </th>
                            ) : (
                              <th key={`tp-${slot.period}`}>
                                <div>{slot.shortLabel} {L("পিরিয়ড", "Period")}</div>
                                <small className="tabular-nums">{slot.timeBn}</small>
                              </th>
                            )
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {cfg.days.map((day, dIdx) => {
                          const { startBlocks, coveredPeriods } = deriveTeacherDayRow(routine, timeline, t.id, day, allSectionsMeta);
                          return (
                            <tr key={day}>
                              <td><b>{tDay(day, lang)}</b></td>
                              {timeline.map((slot, sIdx) => {
                                if (slot.type === "break") {
                                  if (dIdx === 0) {
                                    return (
                                      <td key={`tbrk-${sIdx}`} rowSpan={cfg.days.length} className="routine-break-td">
                                        <div className="routine-break-vertical">
                                          <b>{tBreakLabel(slot.label, lang)}</b>
                                          <span className="tabular-nums">{toBnStr(slot.duration, lang)} {L("মি.", "m")}</span>
                                        </div>
                                      </td>
                                    );
                                  }
                                  return null;
                                }

                                const p = slot.period;
                                if (coveredPeriods.has(p)) return null;
                                const cell = startBlocks[p];
                                if (!cell) {
                                  return (
                                    <td key={`tp-${p}`} className="routine-cell empty-cell">
                                      <span className="routine-empty-hint">{L("ফাঁকা", "Free")}</span>
                                    </td>
                                  );
                                }

                                const dayTeacherRuns = streakInfo.violations[`${day}|${t.id}`] || [];
                                const matchingRun = dayTeacherRuns.find(r =>
                                  r.periods.some(rp => rp >= p && rp < p + cell.span)
                                );
                                const tStreakSt = matchingRun ? (matchingRun.approved ? "approved" : "unapproved") : null;

                                return (
                                  <td
                                    key={`tp-${p}`}
                                    colSpan={cell.span}
                                    className={[
                                      "routine-cell",
                                      cell.span > 1 ? "merged" : "",
                                      cell.hasClash ? "clash" : "",
                                      cell.blocks.some(b => b.commonId) ? "common" : "",
                                      tStreakSt === "unapproved" ? "streak-warn" : "",
                                      tStreakSt === "approved" ? "streak-approved" : ""
                                    ].filter(Boolean).join(" ")}
                                  >
                                    <div className="routine-cell-inner">
                                      {(cell.span > 1 || tStreakSt) && (
                                        <div className="routine-cell-tags">
                                          {cell.span > 1 && <span className="routine-tag merged">{L(`${toBnStr(cell.span, lang)} পিরিয়ড মার্জ`, `${cell.span}P Merged`)}</span>}
                                          {tStreakSt === "unapproved" && <span className="routine-tag streak-warn">{L("টানা ৩+ ক্লাস!", "3+ Streak!")}</span>}
                                          {tStreakSt === "approved" && <span className="routine-tag streak-approved">{L("অ্যাডমিন অনুমোদিত", "Admin Approved")}</span>}
                                        </div>
                                      )}
                                      {cell.blocks.map((blk, bIdx) => {
                                        const firstSec = blk.sections[0];
                                        const secListText = blk.sections.length > 1
                                          ? `${tClass(firstSec.clsName, lang)} (${blk.sections.map(s => tSection(s.secName, lang)).join(" + ")})`
                                          : `${tClass(firstSec.clsName, lang)} (${tSection(firstSec.secName, lang)})`;
                                        return (
                                          <div
                                            key={bIdx}
                                            className={`routine-item-line ${allowEdit ? "clickable-line" : ""}`}
                                            onClick={() => {
                                              if (allowEdit && firstSec) {
                                                setSlotModal({ day, secKey: firstSec.secKey, period: p });
                                              }
                                            }}
                                          >
                                            <b>
                                              {secListText}
                                              {blk.commonId ? L(" · কমন", " · Common") : ""}
                                            </b>
                                            <span>
                                              {tSubject(blk.subject, lang)}
                                              {blk.isSplit && blk.studentCount > 0 ? ` (${toBnStr(blk.studentCount, lang)} ${L("জন", "")})` : ""}
                                            </span>
                                            <small style={{ color: "var(--muted)", fontSize: "11px" }}>{L("রুম:", "Room:")} {toBnStr(blk.room, lang)}</small>
                                          </div>
                                        );
                                      })}
                                      {cell.hasClash && <span className="routine-tag clash">{L("সংঘর্ষ!", "Conflict!")}</span>}
                                    </div>
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== ভিউ ২: শ্রেণি ভিত্তিক রুটিন (মাস্টার থেকে অটো তৈরি) ==================== */}
      {activeTab === "class" && (
        <div>
          <div className="toolbar no-print">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveTab("master")}>
              ← {L("১. মাস্টার রুটিন সম্পাদনা", "1. Edit Master Routine")}
            </button>
            <select style={{ maxWidth: 260 }} value={effectiveSelectedClassSecKey} onChange={e => setSelectedClassSecKey(e.target.value)}>
              <option value="সব">{L(`নির্বাচিত শ্রেণি ও শাখা (${toBnStr(allSectionsMeta.length, lang)}টি)`, `Selected Class-Sections (${allSectionsMeta.length})`)}</option>
              {allSectionsMeta.map(m => (
                <option key={m.secKey} value={m.secKey}>
                  {tClass(m.clsName, lang)} — {tSection(m.secName, lang)} ({L("রুম", "Room")} {toBnStr(m.room, lang)})
                </option>
              ))}
            </select>
            <span className="sp" />
            <span style={{ fontSize: 12.5, color: "var(--muted)" }}>
              {L("মাস্টার ক্লাস রুটিন থেকে স্বয়ংক্রিয়ভাবে তৈরি", "Auto-generated from Master Class Routine")}
            </span>
          </div>

          {totalScheduledSlots === 0 && allowEdit && (
            <div className="card no-print" style={{ marginBottom: 14, border: "1.5px solid var(--accent)", background: "#fffbeb" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <b style={{ color: "#92400e", display: "block", marginBottom: 2 }}>
                    {L("প্রথমে মাস্টার রুটিন তৈরি করুন", "Build the Master Routine First")}
                  </b>
                  <span style={{ fontSize: 13, color: "#78350f" }}>
                    {L(
                      "মাস্টার রুটিনে এখনো কোনো ক্লাস পিরিয়ড যুক্ত হয়নি। প্রথমে ১. মাস্টার রুটিন তৈরি করলে সেখান থেকে এই শ্রেণি ভিত্তিক রুটিন স্বয়ংক্রিয়ভাবে তৈরি হবে।",
                      "No periods are scheduled in Master Routine yet. Create or auto-generate the Master Routine first to populate Class-wise routines."
                    )}
                  </span>
                </div>
                <button type="button" className="btn btn-brand btn-sm" onClick={() => setActiveTab("master")}>
                  ← {L("১. মাস্টার রুটিনে যান", "Go to 1. Master Routine")}
                </button>
              </div>
            </div>
          )}

          <div className="routine-print-area">
            {visibleClassSectionsForView.length === 0 && (
              <div className="card empty">
                <b>{L("কোনো শ্রেণি নির্বাচিত নেই", "No Classes Selected")}</b>
                {L("উপরের “রুটিনের জন্য শ্রেণি নির্বাচন” অংশ থেকে কমপক্ষে ১টি শ্রেণি সিলেক্ট করুন।", "Select at least 1 class from the selector above.")}
              </div>
            )}
            {visibleClassSectionsForView.map(secMeta => {
              const ctTeacher = allTeachers.find(
                t => t.classTeacherClass === secMeta.clsName && (t.classTeacherSection || "ক") === secMeta.secName
              );

              return (
                <div className="card card-block" key={secMeta.secKey} style={{ marginBottom: 16 }}>
                  <div className="routine-profile-bar">
                    <div>
                      <h3 style={{ margin: 0, fontSize: 17 }}>
                        {L("শ্রেণি:", "Class:")} {tClass(secMeta.clsName, lang)} — {L("শাখা/বিভাগ:", "Section:")} {tSection(secMeta.secName, lang)}
                      </h3>
                      <div className="tabular-nums" style={{ fontSize: "13px", color: "var(--ink2)", marginTop: 3, display: "flex", gap: 14, flexWrap: "wrap" }}>
                        <span><b>{L("রুম নং:", "Room No:")}</b> {toBnStr(secMeta.room, lang)}</span>
                        <span><b>{L("আসন সংখ্যা:", "Capacity:")}</b> {toBnStr(secMeta.capacity, lang)} {L("জন", "")}</span>
                        <span>
                          <b>{L("শ্রেণি শিক্ষক:", "Class Teacher:")}</b>{" "}
                          {ctTeacher
                            ? <b style={{ color: "var(--brand)" }}>{ctTeacher.name} ({L("মোবাইল:", "Phone:")} {toBnStr(ctTeacher.phone || "—", lang)})</b>
                            : <span style={{ color: "var(--muted)" }}>{L("নির্ধারিত নয়", "Unassigned")}</span>}
                        </span>
                      </div>
                    </div>
                    {allowEdit && (
                      <div className="no-print" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <select
                          className="sec-ct-select"
                          aria-label={L(`${secMeta.clsName} ${secMeta.secName}-এর শ্রেণি শিক্ষক পরিবর্তন`, `Change class teacher for ${tClass(secMeta.clsName, lang)} ${tSection(secMeta.secName, lang)}`)}
                          value={ctTeacher ? ctTeacher.id : ""}
                          onChange={e => onAssignClassTeacher && onAssignClassTeacher(e.target.value, secMeta.clsName, secMeta.secName)}
                        >
                          <option value="">{L("— শ্রেণি শিক্ষক পরিবর্তন —", "— Change Class Teacher —")}</option>
                          {allTeachers.map(t => (
                            <option key={t.id} value={t.id}>{t.name} ({toBnStr(t.phone, lang)})</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="table-wrap">
                    <table className="routine-table">
                      <thead>
                        <tr>
                          <th style={{ width: 115, textAlign: "left" }}>{L("বার", "Day")}</th>
                          {timeline.map((slot, idx) =>
                            slot.type === "break" ? (
                              <th key={`cb-${idx}`} className="routine-break-th">
                                <div>{tBreakLabel(slot.label, lang)}</div>
                                <small className="tabular-nums">{slot.timeBn}</small>
                              </th>
                            ) : (
                              <th key={`cp-${slot.period}`}>
                                <div>{slot.shortLabel} {L("পিরিয়ড", "Period")}</div>
                                <small className="tabular-nums">{slot.timeBn}</small>
                              </th>
                            )
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {cfg.days.map((day, dIdx) => {
                          const { coveredBy, effectiveSpan } = getCoveredPeriodsForRow(routine.entries, day, secMeta.secKey, timeline);
                          return (
                            <tr key={day}>
                              <td><b>{tDay(day, lang)}</b></td>
                              {timeline.map((slot, sIdx) => {
                                if (slot.type === "break") {
                                  if (dIdx === 0) {
                                    return (
                                      <td key={`cbrk-${sIdx}`} rowSpan={cfg.days.length} className="routine-break-td">
                                        <div className="routine-break-vertical">
                                          <b>{tBreakLabel(slot.label, lang)}</b>
                                          <span className="tabular-nums">{toBnStr(slot.duration, lang)} {L("মি.", "m")}</span>
                                        </div>
                                      </td>
                                    );
                                  }
                                  return null;
                                }

                                const p = slot.period;
                                if (coveredBy[p]) return null;
                                const entry = (routine.entries || {})[cellSlotKey(day, secMeta.secKey, p)];
                                const cellSpan = entry ? effectiveSpan[p] || 1 : 1;
                                const ownerKey = cellSlotKey(day, secMeta.secKey, p);
                                const cStreakSt = entry ? cellStreakStatus[ownerKey] : null;
                                const isSplit = entry && entry.items.length > 1;
                                const isCommon = entry && Boolean(entry.commonId);
                                const commonLabels = isCommon
                                  ? (entry.commonTargets || []).map(tk => {
                                      const m = secMetaByKey.get(tk);
                                      return m ? tSection(m.secName, lang) : tk;
                                    })
                                  : [];

                                return (
                                  <td
                                    key={`cp-${p}`}
                                    colSpan={cellSpan}
                                    className={[
                                      "routine-cell",
                                      allowEdit ? "editable" : "",
                                      !entry ? "empty-cell" : "",
                                      isSplit ? "split" : "",
                                      isCommon ? "common" : "",
                                      cellSpan > 1 ? "merged" : "",
                                      cStreakSt === "unapproved" ? "streak-warn" : "",
                                      cStreakSt === "approved" ? "streak-approved" : ""
                                    ].filter(Boolean).join(" ")}
                                    onClick={() => {
                                      if (allowEdit) setSlotModal({ day, secKey: secMeta.secKey, period: p });
                                    }}
                                  >
                                    {!entry ? (
                                      <span className="routine-empty-hint">{!allowEdit ? "—" : L("+ যুক্ত", "+ Add")}</span>
                                    ) : (
                                      <div className="routine-cell-inner">
                                        {(isCommon || cellSpan > 1 || isSplit || cStreakSt) && (
                                          <div className="routine-cell-tags">
                                            {isCommon && <span className="routine-tag common">{L("কমন:", "Common:")} {commonLabels.join(" + ")}</span>}
                                            {cellSpan > 1 && <span className="routine-tag merged">{L(`${toBnStr(cellSpan, lang)} পিরিয়ড একত্রে`, `${cellSpan}P Merged`)}</span>}
                                            {isSplit && <span className="routine-tag split">{L("বিভক্ত ক্লাস", "Split Class")}</span>}
                                            {cStreakSt === "unapproved" && <span className="routine-tag streak-warn">{L("টানা ৩+ ক্লাস!", "3+ Streak!")}</span>}
                                            {cStreakSt === "approved" && <span className="routine-tag streak-approved">{L("অ্যাডমিন অনুমোদিত", "Admin Approved")}</span>}
                                          </div>
                                        )}
                                        <div className="routine-items-list">
                                          {entry.items.map((it, iIdx) => {
                                            const t = teacherById.get(it.teacherId);
                                            return (
                                              <div key={iIdx} className="routine-item-line">
                                                <b>
                                                  {tSubject(it.subject, lang) || "—"}
                                                  {isSplit && it.studentCount > 0 ? ` (${toBnStr(it.studentCount, lang)} ${L("জন", "")})` : ""}
                                                </b>
                                                <span>{t ? t.name : "—"}</span>
                                                {t && t.phone && <small className="tabular-nums" style={{ color: "var(--muted)", fontSize: "11px" }}>{toBnStr(t.phone, lang)}</small>}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {slotModal && allowEdit && (
        <RoutineSlotModal
          initial={slotModal}
          routine={routine}
          timeline={timeline}
          allSectionsMeta={allSectionsMeta}
          allSectionKeys={allSectionKeys}
          teachers={teachers}
          allSubjectNames={allSchoolSubjectNames}
          normalizeSectionSubjects={normalizeSectionSubjects}
          teacherCoversSubject={teacherCoversSubject}
          canApproveConsecutive={canApproveConsecutive}
          canDelete={allowDelete}
          onSave={saveRoutineSlot}
          onDelete={deleteRoutineSlot}
          onClose={() => setSlotModal(null)}
        />
      )}

      {classAssignModal && teacherById.get(classAssignModal.teacherId) && (
        <ClassSubjectAssignModal
          teacher={teacherById.get(classAssignModal.teacherId)}
          classes={schoolClasses}
          allSchoolSubjectNames={allSchoolSubjectNames}
          normalizeClassSections={normalizeClassSections}
          normalizeSectionSubjects={normalizeSectionSubjects}
          initialFocusClass={classAssignModal.focusClassName}
          weeklyPeriods={(teacherStats[classAssignModal.teacherId] || { weeklyPeriods: 0 }).weeklyPeriods}
          onSave={saveTeacherClassAssignments}
          onClose={() => setClassAssignModal(null)}
        />
      )}

      {addRoutineTeacherOpen && (
        <AddRoutineTeacherModal
          allTeachers={allTeachers}
          excludedIds={routine.excludedTeacherIds || []}
          classes={schoolClasses}
          allSchoolSubjectNames={allSchoolSubjectNames}
          normalizeClassSections={normalizeClassSections}
          onSave={handleAddTeacherToRoutine}
          onClose={() => setAddRoutineTeacherOpen(false)}
        />
      )}
    </div>
  );
}

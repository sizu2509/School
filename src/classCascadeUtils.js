import { DEFAULT_ACTIVE_YEAR, normalizeYearId } from "./i18n.js";

function cleanStr(v) {
  return String(v ?? "").trim().replace(/\s+/g, " ");
}

function defaultSectionsForName(clsName) {
  const c = cleanStr(clsName);
  if (["নবম", "দশম", "একাদশ", "দ্বাদশ"].includes(c)) {
    return ["সাইন্স", "ইকমার্স", "মানবিক"];
  }
  return ["ক", "খ", "গ"];
}

function getSectionsArray(clsObj) {
  if (!clsObj) return [];
  if (Array.isArray(clsObj.sectionDetails)) {
    return clsObj.sectionDetails.map(s => ({ ...s }));
  }
  const names = cleanStr(clsObj.sections || defaultSectionsForName(clsObj.name).join(", "))
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);
  const rooms = cleanStr(clsObj.room || "").split(",").map(s => s.trim()).filter(Boolean);
  const count = names.length || 1;
  const perCap = Math.round((Number(clsObj.capacity) || 0) / count);
  return names.map((nm, idx) => ({
    name: nm,
    room: rooms[idx] || rooms[0] || "—",
    capacity: perCap,
  }));
}

function rebuildClassFromSections(clsObj, nextSectionDetails, nextBoardBooks, nextExtraActivities) {
  const details = (nextSectionDetails || []).map(s => ({
    ...s,
    name: cleanStr(s.name),
    room: cleanStr(s.room || "—") || "—",
    capacity: Number(s.capacity) || 0,
  })).filter(s => s.name);
  const books = Array.isArray(nextBoardBooks) ? nextBoardBooks : (Array.isArray(clsObj.boardBooks) ? clsObj.boardBooks : []);
  const acts = Array.isArray(nextExtraActivities) ? nextExtraActivities : (Array.isArray(clsObj.extraActivities) ? clsObj.extraActivities : []);
  return {
    ...clsObj,
    sectionDetails: details,
    sections: details.map(s => s.name).join(", "),
    room: details.map(s => s.room).join(", "),
    capacity: details.reduce((sum, s) => sum + (Number(s.capacity) || 0), 0),
    boardBooks: books,
    extraActivities: acts,
  };
}

function admRecordYear(a, fallbackYear) {
  if (a && a.year) return normalizeYearId(a.year);
  if (a && a.date && /^\d{4}/.test(String(a.date))) return normalizeYearId(String(a.date).slice(0, 4));
  return normalizeYearId(fallbackYear || DEFAULT_ACTIVE_YEAR);
}

function feePaymentRecordYear(p) {
  const raw =
    (p && p.year) ||
    (p && p.paymentDate && /^\d{4}/.test(String(p.paymentDate)) ? String(p.paymentDate).slice(0, 4) : "") ||
    (p && p.submittedAt && /^\d{4}/.test(String(p.submittedAt)) ? String(p.submittedAt).slice(0, 4) : "");
  return raw ? normalizeYearId(raw) : DEFAULT_ACTIVE_YEAR;
}

function splitCommaTokens(raw) {
  return String(raw || "")
    .split(/[,;\n]+/)
    .map(s => s.trim())
    .filter(Boolean);
}

function parseAttKey(attKey) {
  const idx = String(attKey || "").indexOf("|");
  if (idx <= 0) return null;
  return {
    date: attKey.slice(0, idx),
    cls: attKey.slice(idx + 1),
  };
}

function parseRoutineKey(slotKey) {
  const parts = String(slotKey || "").split("|");
  if (parts.length < 3) return null;
  const secKey = parts[1] || "";
  const sep = secKey.indexOf("::");
  return {
    day: parts[0],
    secKey,
    cls: sep >= 0 ? secKey.slice(0, sep).trim() : "",
    sec: sep >= 0 ? secKey.slice(sep + 2).trim() : "",
    period: parts[2],
  };
}

function stripSubjectFromBucket(bucket, subName) {
  if (!bucket || typeof bucket !== "object" || Array.isArray(bucket)) return { next: null, removed: false };
  let removed = false;
  const next = { ...bucket };
  if (Object.prototype.hasOwnProperty.call(next, subName)) {
    delete next[subName];
    removed = true;
  }
  if (next.__subMax && typeof next.__subMax === "object" && Object.prototype.hasOwnProperty.call(next.__subMax, subName)) {
    const sm = { ...next.__subMax };
    delete sm[subName];
    next.__subMax = sm;
    removed = true;
  }
  if (next.__parts && typeof next.__parts === "object" && Object.prototype.hasOwnProperty.call(next.__parts, subName)) {
    const pm = { ...next.__parts };
    delete pm[subName];
    next.__parts = pm;
    removed = true;
  }
  const hasAnySub = Object.keys(next).some(k => !k.startsWith("__"));
  return {
    next: hasAnySub ? next : null,
    removed,
  };
}

function removeSubjectFromStudentResultRow(row, legacyCtRow, subName) {
  let removed = false;
  const nextRow = row && typeof row === "object" ? { ...row } : null;
  let finalRow = null;
  if (nextRow) {
    if (Object.prototype.hasOwnProperty.call(nextRow, subName)) {
      delete nextRow[subName];
      removed = true;
    }
    if (nextRow.__subMax && typeof nextRow.__subMax === "object" && Object.prototype.hasOwnProperty.call(nextRow.__subMax, subName)) {
      const sm = { ...nextRow.__subMax };
      delete sm[subName];
      nextRow.__subMax = sm;
      removed = true;
    }
    if (nextRow.__parts && typeof nextRow.__parts === "object" && Object.prototype.hasOwnProperty.call(nextRow.__parts, subName)) {
      const pm = { ...nextRow.__parts };
      delete pm[subName];
      nextRow.__parts = pm;
      removed = true;
    }
    for (const bucketKey of ["__halfyearly", "__annual", "__ct"]) {
      if (nextRow[bucketKey] && typeof nextRow[bucketKey] === "object") {
        const res = stripSubjectFromBucket(nextRow[bucketKey], subName);
        if (res.removed) removed = true;
        if (res.next) nextRow[bucketKey] = res.next;
        else delete nextRow[bucketKey];
      }
    }
    if (nextRow.__cts && typeof nextRow.__cts === "object") {
      const nextCts = { ...nextRow.__cts };
      let ctsChanged = false;
      for (const [noKey, ctBucket] of Object.entries(nextCts)) {
        const res = stripSubjectFromBucket(ctBucket, subName);
        if (res.removed) {
          removed = true;
          ctsChanged = true;
        }
        if (res.next) nextCts[noKey] = res.next;
        else delete nextCts[noKey];
      }
      if (Object.keys(nextCts).length > 0) {
        if (ctsChanged) nextRow.__cts = nextCts;
      } else {
        delete nextRow.__cts;
      }
    }
    const hasTopSubs = Object.keys(nextRow).some(k => !k.startsWith("__"));
    const hasAnything = Boolean(
      hasTopSubs ||
      nextRow.__halfyearly ||
      nextRow.__annual ||
      nextRow.__ct ||
      (nextRow.__cts && Object.keys(nextRow.__cts).length > 0)
    );
    finalRow = hasAnything ? nextRow : null;
  }

  let finalLegacyCt = null;
  if (legacyCtRow && typeof legacyCtRow === "object") {
    const res = stripSubjectFromBucket(legacyCtRow, subName);
    if (res.removed) removed = true;
    finalLegacyCt = res.next;
  }

  return { removed, finalRow, finalLegacyCt };
}

function cleanClassFromTeachers(teachers, clsName) {
  let affected = 0;
  const nextTeachers = (Array.isArray(teachers) ? teachers : []).map(t => {
    if (!t || typeof t !== "object") return t;
    let changed = false;
    const next = { ...t };
    if (cleanStr(next.classTeacherClass) === clsName) {
      next.classTeacherClass = "";
      next.classTeacherSection = "";
      changed = true;
    }
    if (Array.isArray(next.teachingClasses) && next.teachingClasses.includes(clsName)) {
      next.teachingClasses = next.teachingClasses.filter(x => x !== clsName);
      changed = true;
    }
    if (Array.isArray(next.teachingAssignments)) {
      const nextAssign = [];
      for (const a of next.teachingAssignments) {
        if (!a) continue;
        const rawCls = cleanStr(a.cls);
        if (rawCls === clsName) {
          changed = true;
          continue;
        }
        if (rawCls.includes(",")) {
          const parts = splitCommaTokens(rawCls);
          if (parts.includes(clsName)) {
            changed = true;
            const rem = parts.filter(p => p !== clsName);
            if (rem.length > 0) nextAssign.push({ ...a, cls: rem.join(", ") });
            continue;
          }
        }
        nextAssign.push(a);
      }
      if (changed) next.teachingAssignments = nextAssign;
    }
    if (changed) affected += 1;
    return changed ? next : t;
  });
  return { nextTeachers, affected };
}

function cleanSectionFromTeachers(teachers, clsName, secName) {
  let affected = 0;
  const nextTeachers = (Array.isArray(teachers) ? teachers : []).map(t => {
    if (!t || typeof t !== "object") return t;
    let changed = false;
    const next = { ...t };
    if (cleanStr(next.classTeacherClass) === clsName && cleanStr(next.classTeacherSection || "ক") === secName) {
      next.classTeacherClass = "";
      next.classTeacherSection = "";
      changed = true;
    }
    if (Array.isArray(next.teachingAssignments)) {
      const nextAssign = [];
      for (const a of next.teachingAssignments) {
        if (!a) continue;
        const aCls = cleanStr(a.cls);
        const aSec = cleanStr(a.section || "সব শাখা");
        if (aCls === clsName && aSec && aSec !== "সব শাখা" && aSec !== "সব বিভাগ") {
          const secParts = splitCommaTokens(aSec);
          if (secParts.includes(secName)) {
            changed = true;
            const remSecs = secParts.filter(s => s !== secName);
            if (remSecs.length > 0) {
              nextAssign.push({ ...a, section: remSecs.join(", ") });
            }
            continue;
          }
        }
        nextAssign.push(a);
      }
      if (changed) next.teachingAssignments = nextAssign;
    }
    if (changed) affected += 1;
    return changed ? next : t;
  });
  return { nextTeachers, affected };
}

function cleanSubjectFromTeachers(teachers, subName, clsScope, secScope, stillExistsAnywhere) {
  let affected = 0;
  const lowSub = cleanStr(subName).toLowerCase();
  const nextTeachers = (Array.isArray(teachers) ? teachers : []).map(t => {
    if (!t || typeof t !== "object") return t;
    let changed = false;
    const next = { ...t };
    if (Array.isArray(next.teachingAssignments)) {
      const nextAssign = [];
      for (const a of next.teachingAssignments) {
        if (!a) continue;
        const aCls = cleanStr(a.cls);
        const aSec = cleanStr(a.section || "সব শাখা");
        const clsMatches =
          clsScope === "সব শ্রেণি" ||
          aCls === clsScope ||
          splitCommaTokens(aCls).includes(clsScope);
        const secMatches =
          secScope === "সব শাখা" ||
          aSec === secScope ||
          aSec === "সব শাখা" ||
          aSec === "সব বিভাগ" ||
          splitCommaTokens(aSec).includes(secScope);
        if (clsMatches && secMatches) {
          const subsList = Array.isArray(a.subjects) ? a.subjects : splitCommaTokens(a.subject);
          const filtered = subsList.filter(s => cleanStr(s).toLowerCase() !== lowSub);
          if (filtered.length !== subsList.length) {
            changed = true;
            if (filtered.length > 0) {
              nextAssign.push({
                ...a,
                subject: filtered.join(", "),
                ...(Array.isArray(a.subjects) ? { subjects: filtered } : {}),
              });
            }
            continue;
          }
        }
        nextAssign.push(a);
      }
      if (changed) next.teachingAssignments = nextAssign;
    }
    if (!stillExistsAnywhere) {
      if (Array.isArray(next.additionalSubjects)) {
        const nextAdd = next.additionalSubjects.filter(s => cleanStr(s).toLowerCase() !== lowSub);
        if (nextAdd.length !== next.additionalSubjects.length) {
          next.additionalSubjects = nextAdd;
          changed = true;
        }
      }
      if (cleanStr(next.subject).toLowerCase() === lowSub) {
        const fallback = (Array.isArray(next.additionalSubjects) && next.additionalSubjects[0]) || "সাধারণ";
        if (next.subject !== fallback) {
          next.subject = fallback;
          changed = true;
        }
      }
    }
    if (changed) affected += 1;
    return changed ? next : t;
  });
  return { nextTeachers, affected };
}

function cleanRoutineForClass(routine, clsName) {
  if (!routine || typeof routine !== "object") return { nextRoutine: routine, removedSlots: 0 };
  const prevEntries = routine.entries && typeof routine.entries === "object" ? routine.entries : {};
  const nextEntries = {};
  let removedSlots = 0;
  let changed = false;
  const prefix = clsName + "::";

  for (const [k, entry] of Object.entries(prevEntries)) {
    const parsed = parseRoutineKey(k);
    if (parsed && parsed.cls === clsName) {
      removedSlots += 1;
      changed = true;
      continue;
    }
    if (entry && Array.isArray(entry.commonTargets) && entry.commonTargets.some(t => cleanStr(t).startsWith(prefix))) {
      changed = true;
      nextEntries[k] = {
        ...entry,
        commonTargets: entry.commonTargets.filter(t => !cleanStr(t).startsWith(prefix)),
      };
    } else {
      nextEntries[k] = entry;
    }
  }

  let nextConfig = routine.config;
  if (routine.config && Array.isArray(routine.config.selectedClasses) && routine.config.selectedClasses.includes(clsName)) {
    changed = true;
    nextConfig = {
      ...routine.config,
      selectedClasses: routine.config.selectedClasses.filter(c => c !== clsName),
    };
  }

  return {
    nextRoutine: changed ? { ...routine, config: nextConfig, entries: nextEntries } : routine,
    removedSlots,
  };
}

function cleanRoutineForSection(routine, clsName, secName) {
  if (!routine || typeof routine !== "object") return { nextRoutine: routine, removedSlots: 0 };
  const prevEntries = routine.entries && typeof routine.entries === "object" ? routine.entries : {};
  const nextEntries = {};
  const targetSecKey = `${clsName}::${secName}`;
  let removedSlots = 0;
  let changed = false;

  for (const [k, entry] of Object.entries(prevEntries)) {
    const parsed = parseRoutineKey(k);
    if (parsed && parsed.secKey === targetSecKey) {
      removedSlots += 1;
      changed = true;
      continue;
    }
    if (entry && Array.isArray(entry.commonTargets) && entry.commonTargets.includes(targetSecKey)) {
      changed = true;
      nextEntries[k] = {
        ...entry,
        commonTargets: entry.commonTargets.filter(t => t !== targetSecKey),
      };
    } else {
      nextEntries[k] = entry;
    }
  }

  return {
    nextRoutine: changed ? { ...routine, entries: nextEntries } : routine,
    removedSlots,
  };
}

function cleanRoutineForSubject(routine, subName, clsScope, secScope) {
  if (!routine || typeof routine !== "object") return { nextRoutine: routine, removedItems: 0 };
  const prevEntries = routine.entries && typeof routine.entries === "object" ? routine.entries : {};
  const nextEntries = {};
  const lowSub = cleanStr(subName).toLowerCase();
  let removedItems = 0;
  let changed = false;

  for (const [k, entry] of Object.entries(prevEntries)) {
    const parsed = parseRoutineKey(k);
    const clsMatches = parsed && (clsScope === "সব শ্রেণি" || parsed.cls === clsScope);
    const secMatches = parsed && (secScope === "সব শাখা" || parsed.sec === secScope);
    if (clsMatches && secMatches && entry && Array.isArray(entry.items)) {
      const keptItems = entry.items.filter(it => {
        if (it && cleanStr(it.subject).toLowerCase() === lowSub) {
          removedItems += 1;
          changed = true;
          return false;
        }
        return true;
      });
      if (keptItems.length === 0 && entry.items.length > 0) {
        continue;
      }
      if (keptItems.length !== entry.items.length) {
        nextEntries[k] = { ...entry, items: keptItems };
        continue;
      }
    }
    nextEntries[k] = entry;
  }

  return {
    nextRoutine: changed ? { ...routine, entries: nextEntries } : routine,
    removedItems,
  };
}

function cleanExamSeatPlansForYear(settings, activeYear, predicate) {
  const yr = normalizeYearId(activeYear || DEFAULT_ACTIVE_YEAR);
  const store = settings && settings.examSeatPlans;
  if (!store || typeof store !== "object" || !Array.isArray(store.plans)) {
    return { nextExamSeatPlans: store, removedRoutineRows: 0, removedSeatRows: 0, changed: false };
  }
  let removedRoutineRows = 0;
  let removedSeatRows = 0;
  let changed = false;

  const nextPlans = store.plans.map(plan => {
    if (!plan || typeof plan !== "object") return plan;
    const planYr = normalizeYearId(plan.year || yr);
    if (planYr !== yr) return plan; // Strict year isolation: never touch plans of other years!

    const prevRt = Array.isArray(plan.routineItems) ? plan.routineItems : [];
    const nextRt = prevRt.filter(r => {
      if (predicate.shouldRemoveRoutineRow && predicate.shouldRemoveRoutineRow(r)) {
        removedRoutineRows += 1;
        changed = true;
        return false;
      }
      return true;
    });

    const prevSeats = Array.isArray(plan.seatAllocations) ? plan.seatAllocations : [];
    const nextSeats = prevSeats.filter(a => {
      if (predicate.shouldRemoveSeatRow && predicate.shouldRemoveSeatRow(a)) {
        removedSeatRows += 1;
        changed = true;
        return false;
      }
      return true;
    });

    if (nextRt.length === prevRt.length && nextSeats.length === prevSeats.length) return plan;
    return {
      ...plan,
      routineItems: nextRt,
      seatAllocations: nextSeats,
      updatedAt: new Date().toISOString(),
    };
  });

  return {
    nextExamSeatPlans: changed ? { ...store, plans: nextPlans } : store,
    removedRoutineRows,
    removedSeatRows,
    changed,
  };
}

/**
 * শ্রেণি ডিলিট করলে শুধুমাত্র activeYear-এ সেই শ্রেণির যাবতীয় সম্পর্কিত তথ্য (শাখা, বিষয়, শিক্ষার্থী, ফি, হাজিরা, ফলাফল, ভর্তি, রুটিন, সিট প্ল্যান, প্রশ্নব্যাংক, বাড়ির কাজ, শিক্ষক অ্যাসাইনমেন্ট) রিমুভ করে।
 * অন্যান্য সালের (যেমন ২০২৬) কোনো তথ্য পরিবর্তন করে না।
 */
export function cascadeDeleteClassInYear(prevData, { classId, className, activeYear }) {
  const yr = normalizeYearId(activeYear || prevData?.activeYear || DEFAULT_ACTIVE_YEAR);
  const clsName = cleanStr(className);
  const prevClasses = Array.isArray(prevData?.classes) ? prevData.classes : [];
  const targetCls = prevClasses.find(c => (classId && c.id === classId) || (clsName && cleanStr(c.name) === clsName));
  const effClsName = cleanStr((targetCls && targetCls.name) || clsName);

  const nextClasses = prevClasses.filter(c => !(c.id === (targetCls?.id || classId) || (effClsName && cleanStr(c.name) === effClsName)));

  const nextSubjects = [];
  let removedSubjectsCount = 0;
  for (const sb of (Array.isArray(prevData?.subjects) ? prevData.subjects : [])) {
    if (!sb) continue;
    const sbCls = cleanStr(sb.classes);
    if (sbCls === effClsName) {
      removedSubjectsCount += 1;
      continue;
    }
    if (sbCls.includes(",")) {
      const parts = splitCommaTokens(sbCls);
      if (parts.includes(effClsName)) {
        const rem = parts.filter(p => p !== effClsName);
        if (rem.length === 0) {
          removedSubjectsCount += 1;
          continue;
        }
        nextSubjects.push({ ...sb, classes: rem.join(", ") });
        continue;
      }
    }
    nextSubjects.push(sb);
  }

  const removedStudentIds = new Set();
  const nextStudents = [];
  for (const s of (Array.isArray(prevData?.students) ? prevData.students : [])) {
    if (s && cleanStr(s.cls) === effClsName) {
      if (s.id) removedStudentIds.add(String(s.id));
    } else if (s) {
      nextStudents.push(s);
    }
  }

  const nextStudentCosts = (Array.isArray(prevData?.studentCosts) ? prevData.studentCosts : []).filter(
    c => !removedStudentIds.has(String(c?.studentId || ""))
  );
  const nextPaymentHistory = (Array.isArray(prevData?.paymentHistory) ? prevData.paymentHistory : []).filter(
    p => !removedStudentIds.has(String(p?.studentId || ""))
  );
  const nextLoans = (Array.isArray(prevData?.loans) ? prevData.loans : []).filter(
    l => !removedStudentIds.has(String(l?.studentId || ""))
  );

  // Attendance & Times
  const prevAtt = prevData?.attendance && typeof prevData.attendance === "object" ? prevData.attendance : {};
  const nextAttendance = {};
  let removedAttDays = 0;
  for (const [k, stuMap] of Object.entries(prevAtt)) {
    const parsed = parseAttKey(k);
    if (parsed && cleanStr(parsed.cls) === effClsName) {
      removedAttDays += 1;
      continue;
    }
    if (stuMap && typeof stuMap === "object" && removedStudentIds.size > 0) {
      const filteredMap = {};
      let mapChanged = false;
      for (const [sid, val] of Object.entries(stuMap)) {
        if (removedStudentIds.has(String(sid))) {
          mapChanged = true;
        } else {
          filteredMap[sid] = val;
        }
      }
      if (Object.keys(filteredMap).length > 0) {
        nextAttendance[k] = mapChanged ? filteredMap : stuMap;
      } else {
        removedAttDays += 1;
      }
    } else {
      nextAttendance[k] = stuMap;
    }
  }

  const prevTimes = prevData?.attendanceTimes && typeof prevData.attendanceTimes === "object" ? prevData.attendanceTimes : {};
  const nextAttendanceTimes = {};
  for (const [tk, tv] of Object.entries(prevTimes)) {
    const sep = tk.indexOf("|");
    const sid = sep >= 0 ? tk.slice(sep + 1) : "";
    if (!removedStudentIds.has(sid)) {
      nextAttendanceTimes[tk] = tv;
    }
  }
  const prevLeaves = prevData?.attendanceLeaveTimes && typeof prevData.attendanceLeaveTimes === "object" ? prevData.attendanceLeaveTimes : {};
  const nextAttendanceLeaveTimes = {};
  for (const [tk, tv] of Object.entries(prevLeaves)) {
    const sep = tk.indexOf("|");
    const sid = sep >= 0 ? tk.slice(sep + 1) : "";
    if (!removedStudentIds.has(sid)) {
      nextAttendanceLeaveTimes[tk] = tv;
    }
  }

  // Results
  const prevRes = prevData?.results && typeof prevData.results === "object" ? prevData.results : {};
  const nextResults = {};
  let removedResultsCount = 0;
  for (const [rk, rv] of Object.entries(prevRes)) {
    const cleanSid = rk.startsWith("ct|") ? rk.slice(3) : rk;
    if (removedStudentIds.has(cleanSid)) {
      if (!rk.startsWith("ct|")) removedResultsCount += 1;
      continue;
    }
    nextResults[rk] = rv;
  }

  // Admissions (STRICT YEAR GUARD: only activeYear!)
  let removedAdmissionsCount = 0;
  const nextAdmissions = (Array.isArray(prevData?.admissions) ? prevData.admissions : []).filter(a => {
    if (!a) return false;
    if (admRecordYear(a, yr) !== yr) return true;
    const matchCls = cleanStr(a.cls) === effClsName;
    const matchLinkedStu = a.linkedStudentId && removedStudentIds.has(String(a.linkedStudentId));
    if (matchCls || matchLinkedStu) {
      removedAdmissionsCount += 1;
      return false;
    }
    return true;
  });

  // Student Fee Payments (STRICT YEAR GUARD: only activeYear!)
  const nextStudentFeePayments = (Array.isArray(prevData?.studentFeePayments) ? prevData.studentFeePayments : []).filter(p => {
    if (!p) return false;
    if (feePaymentRecordYear(p) !== yr) return true;
    if (removedStudentIds.has(String(p.studentId || "")) || cleanStr(p.cls) === effClsName) {
      return false;
    }
    return true;
  });

  // Teachers
  const { nextTeachers, affected: affectedTeachersCount } = cleanClassFromTeachers(prevData?.teachers, effClsName);

  // Routine
  const { nextRoutine, removedSlots: removedRoutineSlots } = cleanRoutineForClass(prevData?.routine, effClsName);

  // Homework (STRICT YEAR GUARD: only activeYear!)
  let removedHomeworkCount = 0;
  const nextHomework = (Array.isArray(prevData?.homework) ? prevData.homework : []).filter(hw => {
    if (!hw) return false;
    const hwYr = normalizeYearId(hw.year || yr);
    if (hwYr !== yr) return true;
    if (cleanStr(hw.cls) === effClsName) {
      removedHomeworkCount += 1;
      return false;
    }
    return true;
  });

  // Question Bank (STRICT YEAR GUARD: only activeYear!)
  let removedQbCount = 0;
  const nextQuestionBank = (Array.isArray(prevData?.questionBank) ? prevData.questionBank : []).filter(q => {
    if (!q) return false;
    const qYr = normalizeYearId(q.year || yr);
    if (qYr !== yr) return true;
    if (cleanStr(q.cls) === effClsName) {
      removedQbCount += 1;
      return false;
    }
    return true;
  });

  // Exam Seat Plans (STRICT YEAR GUARD) & Exam Subject Schemas
  let nextSettings = prevData?.settings || {};
  const seatClean = cleanExamSeatPlansForYear(nextSettings, yr, {
    shouldRemoveRoutineRow: r => cleanStr(r?.cls) === effClsName,
    shouldRemoveSeatRow: a => cleanStr(a?.cls) === effClsName || removedStudentIds.has(String(a?.studentId || "")),
  });
  let settingsChanged = seatClean.changed;
  if (seatClean.changed) {
    nextSettings = { ...nextSettings, examSeatPlans: seatClean.nextExamSeatPlans };
  }
  if (nextSettings.examSubjectSchemas && typeof nextSettings.examSubjectSchemas === "object") {
    const nextSchemas = {};
    let schemasChanged = false;
    for (const [sk, sv] of Object.entries(nextSettings.examSubjectSchemas)) {
      if (sk.includes(`|${effClsName}|`)) {
        schemasChanged = true;
      } else {
        nextSchemas[sk] = sv;
      }
    }
    if (schemasChanged) {
      nextSettings = { ...nextSettings, examSubjectSchemas: nextSchemas };
      settingsChanged = true;
    }
  }

  return {
    patchData: {
      classes: nextClasses,
      subjects: nextSubjects,
      students: nextStudents,
      studentCosts: nextStudentCosts,
      paymentHistory: nextPaymentHistory,
      loans: nextLoans,
      attendance: nextAttendance,
      attendanceTimes: nextAttendanceTimes,
      attendanceLeaveTimes: nextAttendanceLeaveTimes,
      results: nextResults,
      admissions: nextAdmissions,
      studentFeePayments: nextStudentFeePayments,
      teachers: nextTeachers,
      routine: nextRoutine,
      homework: nextHomework,
      questionBank: nextQuestionBank,
      ...(settingsChanged ? { settings: nextSettings } : {}),
      ...(yr === "2026" ? { seed2026Done: true, _userModified2026: true } : {}),
    },
    stats: {
      year: yr,
      className: effClsName,
      sectionsCount: getSectionsArray(targetCls).length,
      studentsCount: removedStudentIds.size,
      subjectsCount: removedSubjectsCount,
      admissionsCount: removedAdmissionsCount,
      teachersCount: affectedTeachersCount,
      routineSlotsCount: removedRoutineSlots,
      seatPlanCount: seatClean.removedRoutineRows + seatClean.removedSeatRows,
      homeworkCount: removedHomeworkCount,
      questionBankCount: removedQbCount,
      resultsCount: removedResultsCount,
      attendanceCount: removedAttDays,
    },
  };
}

/**
 * কোনো শ্রেণির একটি শাখা (যেমন ২০২৭ সালে প্লে শ্রেণির গ শাখা) ডিলিট করলে শুধুমাত্র activeYear-এর ঐ শ্রেণি+শাখার সকল সম্পর্কিত তথ্য মুছে ফেলবে; ২০২৬ বা অন্য সালের কোনো তথ্য স্পর্শ করবে না।
 */
export function cascadeDeleteSectionInYear(prevData, { classId, className, sectionName, activeYear }) {
  const yr = normalizeYearId(activeYear || prevData?.activeYear || DEFAULT_ACTIVE_YEAR);
  const clsName = cleanStr(className);
  const secName = cleanStr(sectionName);
  const prevClasses = Array.isArray(prevData?.classes) ? prevData.classes : [];
  const targetCls = prevClasses.find(c => (classId && c.id === classId) || (clsName && cleanStr(c.name) === clsName));
  const effClsName = cleanStr((targetCls && targetCls.name) || clsName);

  let remainingSecCount = 0;
  const nextClasses = prevClasses.map(c => {
    if (c.id !== (targetCls?.id || classId) && cleanStr(c.name) !== effClsName) return c;
    const secs = getSectionsArray(c);
    const nextSecs = secs.filter(s => cleanStr(s.name) !== secName);
    remainingSecCount = nextSecs.length;
    return rebuildClassFromSections(c, nextSecs);
  });

  let removedSubjectsCount = 0;
  const nextSubjects = (Array.isArray(prevData?.subjects) ? prevData.subjects : []).filter(sb => {
    if (!sb) return false;
    const matchCls = cleanStr(sb.classes) === effClsName;
    const sbSec = cleanStr(sb.section || "সব শাখা");
    if (matchCls && sbSec && sbSec !== "সব শাখা" && sbSec === secName) {
      removedSubjectsCount += 1;
      return false;
    }
    return true;
  });

  const removedStudentIds = new Set();
  const nextStudents = [];
  for (const s of (Array.isArray(prevData?.students) ? prevData.students : [])) {
    if (s && cleanStr(s.cls) === effClsName && cleanStr(s.section || "ক") === secName) {
      if (s.id) removedStudentIds.add(String(s.id));
    } else if (s) {
      nextStudents.push(s);
    }
  }

  const nextStudentCosts = (Array.isArray(prevData?.studentCosts) ? prevData.studentCosts : []).filter(
    c => !removedStudentIds.has(String(c?.studentId || ""))
  );
  const nextPaymentHistory = (Array.isArray(prevData?.paymentHistory) ? prevData.paymentHistory : []).filter(
    p => !removedStudentIds.has(String(p?.studentId || ""))
  );
  const nextLoans = (Array.isArray(prevData?.loans) ? prevData.loans : []).filter(
    l => !removedStudentIds.has(String(l?.studentId || ""))
  );

  // Attendance & Times
  const prevAtt = prevData?.attendance && typeof prevData.attendance === "object" ? prevData.attendance : {};
  const nextAttendance = {};
  let removedAttEntries = 0;
  for (const [k, stuMap] of Object.entries(prevAtt)) {
    if (stuMap && typeof stuMap === "object" && removedStudentIds.size > 0) {
      const filteredMap = {};
      let mapChanged = false;
      for (const [sid, val] of Object.entries(stuMap)) {
        if (removedStudentIds.has(String(sid))) {
          mapChanged = true;
          removedAttEntries += 1;
        } else {
          filteredMap[sid] = val;
        }
      }
      if (Object.keys(filteredMap).length > 0) {
        nextAttendance[k] = mapChanged ? filteredMap : stuMap;
      }
    } else {
      nextAttendance[k] = stuMap;
    }
  }

  const prevTimes = prevData?.attendanceTimes && typeof prevData.attendanceTimes === "object" ? prevData.attendanceTimes : {};
  const nextAttendanceTimes = {};
  for (const [tk, tv] of Object.entries(prevTimes)) {
    const sep = tk.indexOf("|");
    const sid = sep >= 0 ? tk.slice(sep + 1) : "";
    if (!removedStudentIds.has(sid)) {
      nextAttendanceTimes[tk] = tv;
    }
  }
  const prevLeaves = prevData?.attendanceLeaveTimes && typeof prevData.attendanceLeaveTimes === "object" ? prevData.attendanceLeaveTimes : {};
  const nextAttendanceLeaveTimes = {};
  for (const [tk, tv] of Object.entries(prevLeaves)) {
    const sep = tk.indexOf("|");
    const sid = sep >= 0 ? tk.slice(sep + 1) : "";
    if (!removedStudentIds.has(sid)) {
      nextAttendanceLeaveTimes[tk] = tv;
    }
  }

  // Results
  const prevRes = prevData?.results && typeof prevData.results === "object" ? prevData.results : {};
  const nextResults = {};
  let removedResultsCount = 0;
  for (const [rk, rv] of Object.entries(prevRes)) {
    const cleanSid = rk.startsWith("ct|") ? rk.slice(3) : rk;
    if (removedStudentIds.has(cleanSid)) {
      if (!rk.startsWith("ct|")) removedResultsCount += 1;
      continue;
    }
    nextResults[rk] = rv;
  }

  // Admissions (STRICT YEAR GUARD)
  let removedAdmissionsCount = 0;
  const nextAdmissions = (Array.isArray(prevData?.admissions) ? prevData.admissions : []).filter(a => {
    if (!a) return false;
    if (admRecordYear(a, yr) !== yr) return true;
    const matchSec = cleanStr(a.cls) === effClsName && cleanStr(a.section || "ক") === secName;
    const matchLinked = a.linkedStudentId && removedStudentIds.has(String(a.linkedStudentId));
    if (matchSec || matchLinked) {
      removedAdmissionsCount += 1;
      return false;
    }
    return true;
  });

  // Student Fee Payments (STRICT YEAR GUARD)
  const nextStudentFeePayments = (Array.isArray(prevData?.studentFeePayments) ? prevData.studentFeePayments : []).filter(p => {
    if (!p) return false;
    if (feePaymentRecordYear(p) !== yr) return true;
    const matchSec = cleanStr(p.cls) === effClsName && cleanStr(p.section || "ক") === secName;
    if (removedStudentIds.has(String(p.studentId || "")) || matchSec) {
      return false;
    }
    return true;
  });

  // Teachers
  const { nextTeachers, affected: affectedTeachersCount } = cleanSectionFromTeachers(prevData?.teachers, effClsName, secName);

  // Routine
  const { nextRoutine, removedSlots: removedRoutineSlots } = cleanRoutineForSection(prevData?.routine, effClsName, secName);

  // Homework (STRICT YEAR GUARD)
  let removedHomeworkCount = 0;
  const nextHomework = (Array.isArray(prevData?.homework) ? prevData.homework : []).filter(hw => {
    if (!hw) return false;
    if (normalizeYearId(hw.year || yr) !== yr) return true;
    if (cleanStr(hw.cls) === effClsName && cleanStr(hw.section || "ক") === secName) {
      removedHomeworkCount += 1;
      return false;
    }
    return true;
  });

  // Question Bank (if no sections remain in this class for activeYear)
  let removedQbCount = 0;
  const prevQuestionBank = Array.isArray(prevData?.questionBank) ? prevData.questionBank : [];
  const nextQuestionBank =
    remainingSecCount === 0
      ? prevQuestionBank.filter(q => {
          if (!q) return false;
          if (normalizeYearId(q.year || yr) !== yr) return true;
          if (cleanStr(q.cls) === effClsName) {
            removedQbCount += 1;
            return false;
          }
          return true;
        })
      : prevQuestionBank;

  // Exam Seat Plans (STRICT YEAR GUARD) & examSubjectSchemas
  let nextSettings = prevData?.settings || {};
  const seatClean = cleanExamSeatPlansForYear(nextSettings, yr, {
    shouldRemoveRoutineRow: r => {
      if (cleanStr(r?.cls) !== effClsName) return false;
      const rSec = cleanStr(r?.section || "সব শাখা");
      if (rSec === secName) return true;
      if (rSec === "সব শাখা" && remainingSecCount === 0) return true;
      return false;
    },
    shouldRemoveSeatRow: a =>
      (cleanStr(a?.cls) === effClsName && cleanStr(a?.section || "ক") === secName) ||
      removedStudentIds.has(String(a?.studentId || "")),
  });
  let settingsChanged = seatClean.changed;
  if (seatClean.changed) {
    nextSettings = { ...nextSettings, examSeatPlans: seatClean.nextExamSeatPlans };
  }
  if (remainingSecCount === 0 && nextSettings.examSubjectSchemas && typeof nextSettings.examSubjectSchemas === "object") {
    const nextSchemas = {};
    let schemasChanged = false;
    for (const [sk, sv] of Object.entries(nextSettings.examSubjectSchemas)) {
      if (sk.includes(`|${effClsName}|`)) {
        schemasChanged = true;
      } else {
        nextSchemas[sk] = sv;
      }
    }
    if (schemasChanged) {
      nextSettings = { ...nextSettings, examSubjectSchemas: nextSchemas };
      settingsChanged = true;
    }
  }

  return {
    patchData: {
      classes: nextClasses,
      subjects: nextSubjects,
      students: nextStudents,
      studentCosts: nextStudentCosts,
      paymentHistory: nextPaymentHistory,
      loans: nextLoans,
      attendance: nextAttendance,
      attendanceTimes: nextAttendanceTimes,
      attendanceLeaveTimes: nextAttendanceLeaveTimes,
      results: nextResults,
      admissions: nextAdmissions,
      studentFeePayments: nextStudentFeePayments,
      teachers: nextTeachers,
      routine: nextRoutine,
      homework: nextHomework,
      ...(remainingSecCount === 0 ? { questionBank: nextQuestionBank } : {}),
      ...(settingsChanged ? { settings: nextSettings } : {}),
      ...(yr === "2026" ? { seed2026Done: true, _userModified2026: true } : {}),
    },
    stats: {
      year: yr,
      className: effClsName,
      sectionName: secName,
      studentsCount: removedStudentIds.size,
      subjectsCount: removedSubjectsCount,
      admissionsCount: removedAdmissionsCount,
      teachersCount: affectedTeachersCount,
      routineSlotsCount: removedRoutineSlots,
      seatPlanCount: seatClean.removedRoutineRows + seatClean.removedSeatRows,
      homeworkCount: removedHomeworkCount,
      resultsCount: removedResultsCount,
      attendanceCount: removedAttEntries,
    },
  };
}

/**
 * কোনো বিষয়/বোর্ড বই/এক্সট্রা অ্যাকটিভিটি ডিলিট করলে শুধুমাত্র activeYear-এর নির্ধারিত শ্রেণি ও শাখা থেকে ঐ বিষয়ের সকল সম্পর্কিত তথ্য (ফলাফল, রুটিন, পরীক্ষার রুটিন, বাড়ির কাজ, প্রশ্নব্যাংক, শিক্ষক অ্যাসাইনমেন্ট) রিমুভ করে।
 */
export function cascadeDeleteSubjectInYear(prevData, {
  subjectId = "",
  subjectName = "",
  clsScope = "সব শ্রেণি",
  secScope = "সব শাখা",
  groupScope = "",
  activeYear,
  fromSectionOnly = false,
  explicitSectionSubjects = null,
}) {
  const yr = normalizeYearId(activeYear || prevData?.activeYear || DEFAULT_ACTIVE_YEAR);
  const subName = cleanStr(subjectName);
  const lowSub = subName.toLowerCase();
  const targetCls = cleanStr(clsScope || "সব শ্রেণি") || "সব শ্রেণি";
  const targetSec = cleanStr(secScope || "সব শাখা") || "সব শাখা";
  const targetGroup = cleanStr(groupScope);

  const prevSubjects = Array.isArray(prevData?.subjects) ? prevData.subjects : [];
  const nextSubjects = prevSubjects.filter(sb => {
    if (!sb) return false;
    if (fromSectionOnly) {
      if (subjectId && sb.id === subjectId && cleanStr(sb.classes) === targetCls && cleanStr(sb.section) === targetSec) {
        return false;
      }
      if (
        cleanStr(sb.name).toLowerCase() === lowSub &&
        cleanStr(sb.classes) === targetCls &&
        cleanStr(sb.section) === targetSec
      ) {
        return false;
      }
      return true;
    }
    if (subjectId && sb.id === subjectId) return false;
    if (!subjectId && cleanStr(sb.name).toLowerCase() === lowSub && cleanStr(sb.classes || "সব শ্রেণি") === targetCls && cleanStr(sb.section || "সব শাখা") === targetSec) {
      return false;
    }
    return true;
  });

  const prevClasses = Array.isArray(prevData?.classes) ? prevData.classes : [];
  const nextClasses = prevClasses.map(c => {
    if (targetCls !== "সব শ্রেণি" && cleanStr(c.name) !== targetCls) return c;
    let books = Array.isArray(c.boardBooks) ? [...c.boardBooks] : [];
    let acts = Array.isArray(c.extraActivities) ? [...c.extraActivities] : [];
    if (!fromSectionOnly && targetSec === "সব শাখা") {
      books = books.filter(b => {
        const bTitle = cleanStr(typeof b === "string" ? b : b?.title).toLowerCase();
        const bGroup = cleanStr(typeof b === "string" ? "সাধারণ" : (b?.group || "সাধারণ"));
        return !(bTitle === lowSub && (!targetGroup || bGroup === targetGroup));
      });
      if (!targetGroup || targetGroup === "এক্সট্রা অ্যাকটিভিটিস") {
        acts = acts.filter(a => cleanStr(a).toLowerCase() !== lowSub);
      }
    }
    const nextSecs = getSectionsArray(c).map(sec => {
      if (fromSectionOnly && Array.isArray(explicitSectionSubjects) && cleanStr(sec.name) === targetSec) {
        return { ...sec, subjects: explicitSectionSubjects };
      }
      if (!Array.isArray(sec.subjects)) return sec;
      if (targetSec !== "সব শাখা" && cleanStr(sec.name) !== targetSec) return sec;
      return {
        ...sec,
        subjects: sec.subjects.filter(item => {
          if (!item) return false;
          if (subjectId && item.id === subjectId) return false;
          const sameName = cleanStr(item.name || item.title).toLowerCase() === lowSub;
          if (sameName && (!targetGroup || cleanStr(item.group || "সাধারণ") === targetGroup)) {
            return false;
          }
          return true;
        }),
      };
    });
    return rebuildClassFromSections(c, nextSecs, books, acts);
  });

  // Check if the same subject name still remains anywhere in curYr after removal
  const stillExistsAnywhere = (() => {
    if (nextSubjects.some(sb => sb && cleanStr(sb.name).toLowerCase() === lowSub)) return true;
    for (const c of nextClasses) {
      if (Array.isArray(c.boardBooks) && c.boardBooks.some(b => cleanStr(typeof b === "string" ? b : b?.title).toLowerCase() === lowSub)) {
        return true;
      }
      if (Array.isArray(c.extraActivities) && c.extraActivities.some(a => cleanStr(a).toLowerCase() === lowSub)) {
        return true;
      }
      for (const sec of getSectionsArray(c)) {
        if (Array.isArray(sec.subjects) && sec.subjects.some(it => cleanStr(it?.name || it?.title).toLowerCase() === lowSub)) {
          return true;
        }
      }
    }
    return false;
  })();

  const stillExistsInClass = clsName => {
    if (nextSubjects.some(sb => sb && (cleanStr(sb.classes) === clsName || cleanStr(sb.classes) === "সব শ্রেণি") && cleanStr(sb.name).toLowerCase() === lowSub)) {
      return true;
    }
    const clsObj = nextClasses.find(c => cleanStr(c.name) === clsName);
    if (!clsObj) return false;
    if (Array.isArray(clsObj.boardBooks) && clsObj.boardBooks.some(b => cleanStr(typeof b === "string" ? b : b?.title).toLowerCase() === lowSub)) {
      return true;
    }
    if (Array.isArray(clsObj.extraActivities) && clsObj.extraActivities.some(a => cleanStr(a).toLowerCase() === lowSub)) {
      return true;
    }
    return getSectionsArray(clsObj).some(sec =>
      Array.isArray(sec.subjects) && sec.subjects.some(it => cleanStr(it?.name || it?.title).toLowerCase() === lowSub)
    );
  };

  // Matched active-year students -> clean marks for `subName`
  const prevStudents = Array.isArray(prevData?.students) ? prevData.students : [];
  const matchedStuIds = new Set();
  for (const s of prevStudents) {
    if (!s || !s.id) continue;
    const sCls = cleanStr(s.cls);
    const sSec = cleanStr(s.section || "ক");
    const clsMatch = targetCls === "সব শ্রেণি" || sCls === targetCls;
    const secMatch = targetSec === "সব শাখা" || sSec === targetSec;
    if (clsMatch && secMatch) matchedStuIds.add(String(s.id));
  }

  const prevRes = prevData?.results && typeof prevData.results === "object" ? prevData.results : {};
  const nextResults = { ...prevRes };
  let removedResultsCount = 0;
  let resultsChanged = false;
  for (const sid of matchedStuIds) {
    const row = nextResults[sid];
    const legacyCtKey = "ct|" + sid;
    const legacyCt = nextResults[legacyCtKey];
    if (!row && !legacyCt) continue;
    const { removed, finalRow, finalLegacyCt } = removeSubjectFromStudentResultRow(row, legacyCt, subName);
    if (removed) {
      removedResultsCount += 1;
      resultsChanged = true;
      if (finalRow) nextResults[sid] = finalRow;
      else delete nextResults[sid];
      if (finalLegacyCt) nextResults[legacyCtKey] = finalLegacyCt;
      else delete nextResults[legacyCtKey];
    }
  }

  // Routine
  const { nextRoutine, removedItems: removedRoutineItems } = cleanRoutineForSubject(prevData?.routine, subName, targetCls, targetSec);

  // Teachers
  const { nextTeachers, affected: affectedTeachersCount } = cleanSubjectFromTeachers(
    prevData?.teachers,
    subName,
    targetCls,
    targetSec,
    stillExistsAnywhere
  );

  // Homework (STRICT YEAR GUARD)
  let removedHomeworkCount = 0;
  const nextHomework = (Array.isArray(prevData?.homework) ? prevData.homework : []).filter(hw => {
    if (!hw) return false;
    if (normalizeYearId(hw.year || yr) !== yr) return true;
    if (cleanStr(hw.subject).toLowerCase() !== lowSub) return true;
    const hwCls = cleanStr(hw.cls);
    const hwSec = cleanStr(hw.section || "ক");
    const clsMatch = targetCls === "সব শ্রেণি" || hwCls === targetCls;
    const secMatch = targetSec === "সব শাখা" || hwSec === targetSec;
    if (clsMatch && secMatch) {
      removedHomeworkCount += 1;
      return false;
    }
    return true;
  });

  // Question Bank (STRICT YEAR GUARD — per class, remove when removed for whole class or no longer in class)
  let removedQbCount = 0;
  const nextQuestionBank = (Array.isArray(prevData?.questionBank) ? prevData.questionBank : []).filter(q => {
    if (!q) return false;
    if (normalizeYearId(q.year || yr) !== yr) return true;
    if (cleanStr(q.subject).toLowerCase() !== lowSub) return true;
    const qCls = cleanStr(q.cls);
    const clsMatch = targetCls === "সব শ্রেণি" || qCls === targetCls;
    if (!clsMatch) return true;
    if (targetSec === "সব শাখা" || !stillExistsInClass(qCls)) {
      removedQbCount += 1;
      return false;
    }
    return true;
  });

  // Exam Seat Plans (STRICT YEAR GUARD) & examSubjectSchemas
  let nextSettings = prevData?.settings || {};
  const seatClean = cleanExamSeatPlansForYear(nextSettings, yr, {
    shouldRemoveRoutineRow: r => {
      if (cleanStr(r?.subject).toLowerCase() !== lowSub) return false;
      const rCls = cleanStr(r?.cls);
      const rSec = cleanStr(r?.section || "সব শাখা");
      const clsMatch = targetCls === "সব শ্রেণি" || rCls === targetCls;
      const secMatch = targetSec === "সব শাখা" || rSec === targetSec;
      return clsMatch && secMatch;
    },
  });
  let settingsChanged = seatClean.changed;
  if (seatClean.changed) {
    nextSettings = { ...nextSettings, examSeatPlans: seatClean.nextExamSeatPlans };
  }
  if (targetSec === "সব শাখা" && nextSettings.examSubjectSchemas && typeof nextSettings.examSubjectSchemas === "object") {
    const nextSchemas = {};
    let schemasChanged = false;
    for (const [sk, sv] of Object.entries(nextSettings.examSubjectSchemas)) {
      const parts = sk.split("|");
      const skCls = parts[1] || "";
      const skSub = parts.slice(2).join("|");
      const clsMatch = targetCls === "সব শ্রেণি" || skCls === targetCls;
      if (clsMatch && cleanStr(skSub).toLowerCase() === lowSub) {
        schemasChanged = true;
      } else {
        nextSchemas[sk] = sv;
      }
    }
    if (schemasChanged) {
      nextSettings = { ...nextSettings, examSubjectSchemas: nextSchemas };
      settingsChanged = true;
    }
  }

  return {
    patchData: {
      subjects: nextSubjects,
      classes: nextClasses,
      ...(resultsChanged ? { results: nextResults } : {}),
      routine: nextRoutine,
      teachers: nextTeachers,
      homework: nextHomework,
      questionBank: nextQuestionBank,
      ...(settingsChanged ? { settings: nextSettings } : {}),
      ...(yr === "2026" ? { seed2026Done: true, _userModified2026: true } : {}),
    },
    stats: {
      year: yr,
      subjectName: subName,
      clsScope: targetCls,
      secScope: targetSec,
      resultsCount: removedResultsCount,
      routineSlotsCount: removedRoutineItems,
      teachersCount: affectedTeachersCount,
      homeworkCount: removedHomeworkCount,
      questionBankCount: removedQbCount,
      seatPlanCount: seatClean.removedRoutineRows,
    },
  };
}

/**
 * ClassForm / SectionForm থেকে শাখা বা শ্রেণির নাম পরিবর্তন (rename) হলে শুধুমাত্র activeYear-এ সকল সম্পর্কিত রেফারেন্স সিঙ্ক করে।
 */
export function cascadeRenameSectionInYear(prevData, { className, oldSectionName, newSectionName, activeYear }) {
  const yr = normalizeYearId(activeYear || prevData?.activeYear || DEFAULT_ACTIVE_YEAR);
  const clsName = cleanStr(className);
  const oldSec = cleanStr(oldSectionName);
  const newSec = cleanStr(newSectionName);
  if (!clsName || !oldSec || !newSec || oldSec === newSec) return {};

  const nextSubjects = (Array.isArray(prevData?.subjects) ? prevData.subjects : []).map(sb =>
    sb && cleanStr(sb.classes) === clsName && cleanStr(sb.section) === oldSec
      ? { ...sb, section: newSec }
      : sb
  );

  const nextStudents = (Array.isArray(prevData?.students) ? prevData.students : []).map(s =>
    s && cleanStr(s.cls) === clsName && cleanStr(s.section || "ক") === oldSec
      ? { ...s, section: newSec }
      : s
  );

  const nextAdmissions = (Array.isArray(prevData?.admissions) ? prevData.admissions : []).map(a => {
    if (!a || admRecordYear(a, yr) !== yr) return a;
    if (cleanStr(a.cls) === clsName && cleanStr(a.section || "ক") === oldSec) {
      return { ...a, section: newSec };
    }
    return a;
  });

  const nextStudentFeePayments = (Array.isArray(prevData?.studentFeePayments) ? prevData.studentFeePayments : []).map(p => {
    if (!p || feePaymentRecordYear(p) !== yr) return p;
    if (cleanStr(p.cls) === clsName && cleanStr(p.section || "ক") === oldSec) {
      return { ...p, section: newSec };
    }
    return p;
  });

  const nextTeachers = (Array.isArray(prevData?.teachers) ? prevData.teachers : []).map(t => {
    if (!t || typeof t !== "object") return t;
    let changed = false;
    const next = { ...t };
    if (cleanStr(next.classTeacherClass) === clsName && cleanStr(next.classTeacherSection || "ক") === oldSec) {
      next.classTeacherSection = newSec;
      changed = true;
    }
    if (Array.isArray(next.teachingAssignments)) {
      next.teachingAssignments = next.teachingAssignments.map(a => {
        if (!a || cleanStr(a.cls) !== clsName) return a;
        const aSec = cleanStr(a.section);
        if (aSec === oldSec) {
          changed = true;
          return { ...a, section: newSec };
        }
        const parts = splitCommaTokens(aSec);
        if (parts.includes(oldSec)) {
          changed = true;
          return { ...a, section: parts.map(p => (p === oldSec ? newSec : p)).join(", ") };
        }
        return a;
      });
    }
    return changed ? next : t;
  });

  let nextRoutine = prevData?.routine;
  if (nextRoutine && nextRoutine.entries && typeof nextRoutine.entries === "object") {
    const oldTarget = `${clsName}::${oldSec}`;
    const newTarget = `${clsName}::${newSec}`;
    const nextEntries = {};
    let changed = false;
    for (const [k, entry] of Object.entries(nextRoutine.entries)) {
      const parsed = parseRoutineKey(k);
      let nextKey = k;
      let nextEntry = entry;
      if (parsed && parsed.secKey === oldTarget) {
        nextKey = `${parsed.day}|${newTarget}|${parsed.period}`;
        changed = true;
      }
      if (nextEntry && Array.isArray(nextEntry.commonTargets) && nextEntry.commonTargets.includes(oldTarget)) {
        nextEntry = {
          ...nextEntry,
          commonTargets: nextEntry.commonTargets.map(t => (t === oldTarget ? newTarget : t)),
        };
        changed = true;
      }
      nextEntries[nextKey] = nextEntry;
    }
    if (changed) nextRoutine = { ...nextRoutine, entries: nextEntries };
  }

  const nextHomework = (Array.isArray(prevData?.homework) ? prevData.homework : []).map(hw => {
    if (!hw || normalizeYearId(hw.year || yr) !== yr) return hw;
    if (cleanStr(hw.cls) === clsName && cleanStr(hw.section || "ক") === oldSec) {
      return { ...hw, section: newSec };
    }
    return hw;
  });

  let nextSettings = prevData?.settings || {};
  const seatStore = nextSettings.examSeatPlans;
  if (seatStore && Array.isArray(seatStore.plans)) {
    let seatChanged = false;
    const nextPlans = seatStore.plans.map(plan => {
      if (!plan || normalizeYearId(plan.year || yr) !== yr) return plan;
      let pChanged = false;
      const nextRt = (plan.routineItems || []).map(r => {
        if (cleanStr(r?.cls) === clsName && cleanStr(r?.section) === oldSec) {
          pChanged = true;
          return { ...r, section: newSec };
        }
        return r;
      });
      const nextSeats = (plan.seatAllocations || []).map(a => {
        if (cleanStr(a?.cls) === clsName && cleanStr(a?.section || "ক") === oldSec) {
          pChanged = true;
          return { ...a, section: newSec };
        }
        return a;
      });
      if (!pChanged) return plan;
      seatChanged = true;
      return { ...plan, routineItems: nextRt, seatAllocations: nextSeats, updatedAt: new Date().toISOString() };
    });
    if (seatChanged) {
      nextSettings = { ...nextSettings, examSeatPlans: { ...seatStore, plans: nextPlans } };
    }
  }

  return {
    subjects: nextSubjects,
    students: nextStudents,
    admissions: nextAdmissions,
    studentFeePayments: nextStudentFeePayments,
    teachers: nextTeachers,
    routine: nextRoutine,
    homework: nextHomework,
    settings: nextSettings,
  };
}

export function cascadeRenameClassInYear(prevData, { oldClassName, newClassName, activeYear }) {
  const yr = normalizeYearId(activeYear || prevData?.activeYear || DEFAULT_ACTIVE_YEAR);
  const oldCls = cleanStr(oldClassName);
  const newCls = cleanStr(newClassName);
  if (!oldCls || !newCls || oldCls === newCls) return {};

  const nextSubjects = (Array.isArray(prevData?.subjects) ? prevData.subjects : []).map(sb => {
    if (!sb) return sb;
    const sbCls = cleanStr(sb.classes);
    if (sbCls === oldCls) return { ...sb, classes: newCls };
    if (sbCls.includes(",")) {
      const parts = splitCommaTokens(sbCls);
      if (parts.includes(oldCls)) {
        return { ...sb, classes: parts.map(p => (p === oldCls ? newCls : p)).join(", ") };
      }
    }
    return sb;
  });

  const nextStudents = (Array.isArray(prevData?.students) ? prevData.students : []).map(s =>
    s && cleanStr(s.cls) === oldCls ? { ...s, cls: newCls } : s
  );

  const prevAtt = prevData?.attendance && typeof prevData.attendance === "object" ? prevData.attendance : {};
  const nextAttendance = {};
  for (const [k, v] of Object.entries(prevAtt)) {
    const parsed = parseAttKey(k);
    if (parsed && cleanStr(parsed.cls) === oldCls) {
      nextAttendance[`${parsed.date}|${newCls}`] = v;
    } else {
      nextAttendance[k] = v;
    }
  }

  const nextAdmissions = (Array.isArray(prevData?.admissions) ? prevData.admissions : []).map(a =>
    a && admRecordYear(a, yr) === yr && cleanStr(a.cls) === oldCls ? { ...a, cls: newCls } : a
  );

  const nextStudentFeePayments = (Array.isArray(prevData?.studentFeePayments) ? prevData.studentFeePayments : []).map(p =>
    p && feePaymentRecordYear(p) === yr && cleanStr(p.cls) === oldCls ? { ...p, cls: newCls } : p
  );

  const nextTeachers = (Array.isArray(prevData?.teachers) ? prevData.teachers : []).map(t => {
    if (!t || typeof t !== "object") return t;
    let changed = false;
    const next = { ...t };
    if (cleanStr(next.classTeacherClass) === oldCls) {
      next.classTeacherClass = newCls;
      changed = true;
    }
    if (Array.isArray(next.teachingClasses) && next.teachingClasses.includes(oldCls)) {
      next.teachingClasses = next.teachingClasses.map(c => (c === oldCls ? newCls : c));
      changed = true;
    }
    if (Array.isArray(next.teachingAssignments)) {
      next.teachingAssignments = next.teachingAssignments.map(a => {
        if (!a) return a;
        const aCls = cleanStr(a.cls);
        if (aCls === oldCls) {
          changed = true;
          return { ...a, cls: newCls };
        }
        if (aCls.includes(",")) {
          const parts = splitCommaTokens(aCls);
          if (parts.includes(oldCls)) {
            changed = true;
            return { ...a, cls: parts.map(p => (p === oldCls ? newCls : p)).join(", ") };
          }
        }
        return a;
      });
    }
    return changed ? next : t;
  });

  let nextRoutine = prevData?.routine;
  if (nextRoutine && nextRoutine.entries && typeof nextRoutine.entries === "object") {
    const oldPrefix = oldCls + "::";
    const newPrefix = newCls + "::";
    const nextEntries = {};
    let changed = false;
    for (const [k, entry] of Object.entries(nextRoutine.entries)) {
      const parsed = parseRoutineKey(k);
      let nextKey = k;
      let nextEntry = entry;
      if (parsed && parsed.cls === oldCls) {
        nextKey = `${parsed.day}|${newCls}::${parsed.sec}|${parsed.period}`;
        changed = true;
      }
      if (nextEntry && Array.isArray(nextEntry.commonTargets) && nextEntry.commonTargets.some(t => cleanStr(t).startsWith(oldPrefix))) {
        nextEntry = {
          ...nextEntry,
          commonTargets: nextEntry.commonTargets.map(t =>
            cleanStr(t).startsWith(oldPrefix) ? newPrefix + cleanStr(t).slice(oldPrefix.length) : t
          ),
        };
        changed = true;
      }
      nextEntries[nextKey] = nextEntry;
    }
    let nextCfg = nextRoutine.config;
    if (nextCfg && Array.isArray(nextCfg.selectedClasses) && nextCfg.selectedClasses.includes(oldCls)) {
      nextCfg = {
        ...nextCfg,
        selectedClasses: nextCfg.selectedClasses.map(c => (c === oldCls ? newCls : c)),
      };
      changed = true;
    }
    if (changed) nextRoutine = { ...nextRoutine, config: nextCfg, entries: nextEntries };
  }

  const nextHomework = (Array.isArray(prevData?.homework) ? prevData.homework : []).map(hw =>
    hw && normalizeYearId(hw.year || yr) === yr && cleanStr(hw.cls) === oldCls ? { ...hw, cls: newCls } : hw
  );

  const nextQuestionBank = (Array.isArray(prevData?.questionBank) ? prevData.questionBank : []).map(q =>
    q && normalizeYearId(q.year || yr) === yr && cleanStr(q.cls) === oldCls ? { ...q, cls: newCls } : q
  );

  let nextSettings = prevData?.settings || {};
  const seatStore = nextSettings.examSeatPlans;
  if (seatStore && Array.isArray(seatStore.plans)) {
    let seatChanged = false;
    const nextPlans = seatStore.plans.map(plan => {
      if (!plan || normalizeYearId(plan.year || yr) !== yr) return plan;
      let pChanged = false;
      const nextRt = (plan.routineItems || []).map(r => {
        if (cleanStr(r?.cls) === oldCls) {
          pChanged = true;
          return { ...r, cls: newCls };
        }
        return r;
      });
      const nextSeats = (plan.seatAllocations || []).map(a => {
        if (cleanStr(a?.cls) === oldCls) {
          pChanged = true;
          return { ...a, cls: newCls };
        }
        return a;
      });
      if (!pChanged) return plan;
      seatChanged = true;
      return { ...plan, routineItems: nextRt, seatAllocations: nextSeats, updatedAt: new Date().toISOString() };
    });
    if (seatChanged) {
      nextSettings = { ...nextSettings, examSeatPlans: { ...seatStore, plans: nextPlans } };
    }
  }
  if (nextSettings.examSubjectSchemas && typeof nextSettings.examSubjectSchemas === "object") {
    const nextSchemas = {};
    let schemasChanged = false;
    for (const [sk, sv] of Object.entries(nextSettings.examSubjectSchemas)) {
      const parts = sk.split("|");
      if (parts.length >= 3 && parts[1] === oldCls) {
        parts[1] = newCls;
        nextSchemas[parts.join("|")] = sv;
        schemasChanged = true;
      } else {
        nextSchemas[sk] = sv;
      }
    }
    if (schemasChanged) {
      nextSettings = { ...nextSettings, examSubjectSchemas: nextSchemas };
    }
  }

  return {
    subjects: nextSubjects,
    students: nextStudents,
    attendance: nextAttendance,
    admissions: nextAdmissions,
    studentFeePayments: nextStudentFeePayments,
    teachers: nextTeachers,
    routine: nextRoutine,
    homework: nextHomework,
    questionBank: nextQuestionBank,
    settings: nextSettings,
  };
}

/**
 * অ্যাকাডেমিক হাইড / আনহাইড হেল্পারসমূহ:
 * হাইড করা শ্রেণি বা নির্দিষ্ট শাখা শুধুমাত্র অ্যাকাডেমিক অপশন (ড্যাশবোর্ড অ্যাকাডেমিক, শিক্ষার্থী, ভর্তি, হাজিরা, ফলাফল, রুটিন, সিট প্ল্যান, বাড়ির কাজ, প্রশ্নব্যাংক, ল্যান্ডিং পেজ) থেকে লুকানো থাকে,
 * কিন্তু "Classes & Subjects" (দেখানোর/হাইড টগলের জন্য) ও সকল আর্থিক/অফিস কার্যক্রম ("Office Activities", ফি, ব্যয়, অ্যাকাউন্টস ইত্যাদি)-এ সম্পূর্ণ বিদ্যমান থাকে।
 */
export function isClassHidden(clsObj) {
  return Boolean(clsObj && clsObj.hidden);
}

export function isSectionHidden(secObj) {
  return Boolean(secObj && secObj.hidden);
}

export function getHiddenClassNameSet(classes) {
  const set = new Set();
  for (const c of (Array.isArray(classes) ? classes : [])) {
    if (!c || !cleanStr(c.name)) continue;
    const allSecsHidden = Array.isArray(c.sectionDetails) && c.sectionDetails.length > 0 && c.sectionDetails.every(s => s && s.hidden);
    if (c.hidden || allSecsHidden) {
      set.add(cleanStr(c.name));
    }
  }
  return set;
}

export function getHiddenSectionKeySet(classes) {
  const set = new Set();
  for (const c of (Array.isArray(classes) ? classes : [])) {
    const cn = cleanStr(c && c.name);
    if (!cn) continue;
    const secs = getSectionsArray(c);
    for (const s of secs) {
      const sn = cleanStr(s && s.name);
      if (!sn) continue;
      if (c.hidden || (s && s.hidden)) {
        set.add(`${cn}::${sn}`);
      }
    }
  }
  return set;
}

export function isAcademicRecordHidden(hiddenClassSet, hiddenSectionSet, clsName, secName) {
  const cn = cleanStr(clsName);
  if (!cn) return false;
  if (hiddenClassSet && hiddenClassSet.has(cn)) return true;
  const sn = cleanStr(secName);
  if (sn && sn !== "সব শাখা" && sn !== "সব বিভাগ" && sn !== "সব" && hiddenSectionSet && hiddenSectionSet.has(`${cn}::${sn}`)) {
    return true;
  }
  return false;
}

export function filterVisibleAcademicClasses(classes) {
  return (Array.isArray(classes) ? classes : []).filter(c => {
    if (!c || c.hidden) return false;
    if (Array.isArray(c.sectionDetails) && c.sectionDetails.length > 0 && c.sectionDetails.every(s => s && s.hidden)) {
      return false;
    }
    return true;
  });
}

export function filterVisibleAcademicStudents(students, classes) {
  const hiddenClsSet = getHiddenClassNameSet(classes);
  const hiddenSecSet = getHiddenSectionKeySet(classes);
  if (hiddenClsSet.size === 0 && hiddenSecSet.size === 0) return Array.isArray(students) ? students : [];
  return (Array.isArray(students) ? students : []).filter(
    s => s && !isAcademicRecordHidden(hiddenClsSet, hiddenSecSet, s.cls, s.section || "ক")
  );
}

export function toggleClassHiddenInClasses(classes, classId) {
  let toggledClass = null;
  const nextClasses = (Array.isArray(classes) ? classes : []).map(c => {
    if (!c || c.id !== classId) return c;
    toggledClass = { ...c, hidden: !c.hidden };
    return toggledClass;
  });
  return { nextClasses, toggledClass };
}

export function toggleSectionHiddenInClasses(classes, classId, secIdxOrName) {
  let toggledClass = null;
  let toggledSection = null;
  let nextHidden = false;
  const nextClasses = (Array.isArray(classes) ? classes : []).map(c => {
    if (!c || c.id !== classId) return c;
    const secs = getSectionsArray(c);
    const targetIdx = typeof secIdxOrName === "number"
      ? secIdxOrName
      : secs.findIndex(s => cleanStr(s && s.name) === cleanStr(secIdxOrName));
    if (targetIdx < 0 || targetIdx >= secs.length) return c;
    const nextSecs = secs.map((s, i) => {
      if (i !== targetIdx) return s;
      nextHidden = !Boolean(s && s.hidden);
      const copy = { ...s };
      if (nextHidden) {
        copy.hidden = true;
      } else {
        delete copy.hidden;
      }
      toggledSection = copy;
      return copy;
    });
    toggledClass = rebuildClassFromSections(c, nextSecs);
    return toggledClass;
  });
  return { nextClasses, toggledClass, toggledSection, nextHidden };
}

function isResultKeyForStudentSet(rk, stuIdSet) {
  if (!rk || stuIdSet.size === 0) return false;
  if (stuIdSet.has(rk)) return true;
  if (rk.startsWith("ct|") && stuIdSet.has(rk.slice(3))) return true;
  for (const suffix of ["_halfyearly", "_annual", "_ct"]) {
    if (rk.endsWith(suffix) && stuIdSet.has(rk.slice(0, -suffix.length))) return true;
  }
  return false;
}

export function cascadeDeleteStudentRecordsInYear(prevData, { studentIds = [], admissionIds = [], activeYear } = {}) {
  const yr = normalizeYearId(activeYear || prevData?.activeYear || DEFAULT_ACTIVE_YEAR);
  const stuIdSet = new Set((Array.isArray(studentIds) ? studentIds : []).filter(Boolean).map(String));
  const admIdSet = new Set((Array.isArray(admissionIds) ? admissionIds : []).filter(Boolean).map(String));

  // If admissions are deleted and have linkedStudentId, include them too
  for (const a of (Array.isArray(prevData?.admissions) ? prevData.admissions : [])) {
    if (!a) continue;
    if (admRecordYear(a, yr) !== yr) continue;
    if (admIdSet.has(String(a.id || "")) && a.linkedStudentId) {
      stuIdSet.add(String(a.linkedStudentId));
    }
  }
  // If students are deleted and have admissionId, include their admission record in activeYear
  for (const s of (Array.isArray(prevData?.students) ? prevData.students : [])) {
    if (!s) continue;
    if (stuIdSet.has(String(s.id || "")) && s.admissionId) {
      admIdSet.add(String(s.admissionId));
    }
  }

  const nextStudents = (Array.isArray(prevData?.students) ? prevData.students : []).filter(
    s => s && !stuIdSet.has(String(s.id || ""))
  );
  const nextStudentCosts = (Array.isArray(prevData?.studentCosts) ? prevData.studentCosts : []).filter(
    c => !stuIdSet.has(String(c?.studentId || ""))
  );
  const nextPaymentHistory = (Array.isArray(prevData?.paymentHistory) ? prevData.paymentHistory : []).filter(
    p => !stuIdSet.has(String(p?.studentId || ""))
  );
  const nextLoans = (Array.isArray(prevData?.loans) ? prevData.loans : []).filter(
    l => !stuIdSet.has(String(l?.studentId || ""))
  );

  const prevAtt = prevData?.attendance && typeof prevData.attendance === "object" ? prevData.attendance : {};
  const nextAttendance = {};
  for (const [k, stuMap] of Object.entries(prevAtt)) {
    if (stuMap && typeof stuMap === "object" && stuIdSet.size > 0) {
      const filteredMap = {};
      let mapChanged = false;
      for (const [sid, val] of Object.entries(stuMap)) {
        if (stuIdSet.has(String(sid))) {
          mapChanged = true;
        } else {
          filteredMap[sid] = val;
        }
      }
      if (Object.keys(filteredMap).length > 0) {
        nextAttendance[k] = mapChanged ? filteredMap : stuMap;
      }
    } else {
      nextAttendance[k] = stuMap;
    }
  }

  const prevTimes = prevData?.attendanceTimes && typeof prevData.attendanceTimes === "object" ? prevData.attendanceTimes : {};
  const nextAttendanceTimes = {};
  for (const [tk, tv] of Object.entries(prevTimes)) {
    const sep = tk.indexOf("|");
    const sid = sep >= 0 ? tk.slice(sep + 1) : "";
    if (!stuIdSet.has(String(sid))) {
      nextAttendanceTimes[tk] = tv;
    }
  }
  const prevLeaves = prevData?.attendanceLeaveTimes && typeof prevData.attendanceLeaveTimes === "object" ? prevData.attendanceLeaveTimes : {};
  const nextAttendanceLeaveTimes = {};
  for (const [tk, tv] of Object.entries(prevLeaves)) {
    const sep = tk.indexOf("|");
    const sid = sep >= 0 ? tk.slice(sep + 1) : "";
    if (!stuIdSet.has(String(sid))) {
      nextAttendanceLeaveTimes[tk] = tv;
    }
  }

  const prevRes = prevData?.results && typeof prevData.results === "object" ? prevData.results : {};
  const nextResults = {};
  for (const [rk, rv] of Object.entries(prevRes)) {
    if (!isResultKeyForStudentSet(rk, stuIdSet)) {
      nextResults[rk] = rv;
    }
  }

  const nextAdmissions = (Array.isArray(prevData?.admissions) ? prevData.admissions : []).filter(a => {
    if (!a) return false;
    if (admRecordYear(a, yr) !== yr) return true;
    if (admIdSet.has(String(a.id || ""))) return false;
    if (a.linkedStudentId && stuIdSet.has(String(a.linkedStudentId))) return false;
    return true;
  });

  const nextStudentFeePayments = (Array.isArray(prevData?.studentFeePayments) ? prevData.studentFeePayments : []).filter(p => {
    if (!p) return false;
    if (feePaymentRecordYear(p) !== yr) return true;
    return !stuIdSet.has(String(p.studentId || ""));
  });

  let nextSettings = prevData?.settings || {};
  const seatClean = cleanExamSeatPlansForYear(nextSettings, yr, {
    shouldRemoveSeatRow: a => stuIdSet.has(String(a?.studentId || "")),
  });
  if (seatClean.changed) {
    nextSettings = { ...nextSettings, examSeatPlans: seatClean.nextExamSeatPlans };
  }

  return {
    patchData: {
      students: nextStudents,
      studentCosts: nextStudentCosts,
      paymentHistory: nextPaymentHistory,
      loans: nextLoans,
      attendance: nextAttendance,
      attendanceTimes: nextAttendanceTimes,
      attendanceLeaveTimes: nextAttendanceLeaveTimes,
      results: nextResults,
      admissions: nextAdmissions,
      studentFeePayments: nextStudentFeePayments,
      ...(seatClean.changed ? { settings: nextSettings } : {}),
      ...(yr === "2026" ? { seed2026Done: true, _userModified2026: true } : {}),
    },
    removedStudentIds: Array.from(stuIdSet),
    removedAdmissionIds: Array.from(admIdSet),
  };
}

function renameSubjectInBucket(bucket, oldName, newName) {
  if (!bucket || typeof bucket !== "object" || Array.isArray(bucket)) return { next: bucket, changed: false };
  let changed = false;
  const next = { ...bucket };
  if (Object.prototype.hasOwnProperty.call(next, oldName)) {
    if (!Object.prototype.hasOwnProperty.call(next, newName)) {
      next[newName] = next[oldName];
    }
    delete next[oldName];
    changed = true;
  }
  if (next.__subMax && typeof next.__subMax === "object" && Object.prototype.hasOwnProperty.call(next.__subMax, oldName)) {
    const sm = { ...next.__subMax };
    if (!Object.prototype.hasOwnProperty.call(sm, newName)) sm[newName] = sm[oldName];
    delete sm[oldName];
    next.__subMax = sm;
    changed = true;
  }
  if (next.__parts && typeof next.__parts === "object" && Object.prototype.hasOwnProperty.call(next.__parts, oldName)) {
    const pm = { ...next.__parts };
    if (!Object.prototype.hasOwnProperty.call(pm, newName)) pm[newName] = pm[oldName];
    delete pm[oldName];
    next.__parts = pm;
    changed = true;
  }
  return { next: changed ? next : bucket, changed };
}

export function cascadeRenameSubjectInYear(prevData, { oldName, newName, clsScope = "সব শ্রেণি", secScope = "সব শাখা", activeYear } = {}) {
  const yr = normalizeYearId(activeYear || prevData?.activeYear || DEFAULT_ACTIVE_YEAR);
  const oldSub = cleanStr(oldName);
  const newSub = cleanStr(newName);
  if (!oldSub || !newSub || oldSub === newSub) return {};
  const lowOld = oldSub.toLowerCase();
  const targetCls = cleanStr(clsScope || "সব শ্রেণি") || "সব শ্রেণি";
  const targetSec = cleanStr(secScope || "সব শাখা") || "সব শাখা";

  const matchedStuIds = new Set();
  for (const s of (Array.isArray(prevData?.students) ? prevData.students : [])) {
    if (!s || !s.id) continue;
    const clsMatch = targetCls === "সব শ্রেণি" || cleanStr(s.cls) === targetCls;
    const secMatch = targetSec === "সব শাখা" || cleanStr(s.section || "ক") === targetSec;
    if (clsMatch && secMatch) matchedStuIds.add(String(s.id));
  }

  const prevRes = prevData?.results && typeof prevData.results === "object" ? prevData.results : {};
  const nextResults = { ...prevRes };
  let resultsChanged = false;
  for (const sid of matchedStuIds) {
    for (const rk of [sid, "ct|" + sid]) {
      const row = nextResults[rk];
      if (!row || typeof row !== "object") continue;
      let rowChanged = false;
      const rTop = renameSubjectInBucket(row, oldSub, newSub);
      let nextRow = rTop.next;
      if (rTop.changed) rowChanged = true;
      for (const bk of ["__halfyearly", "__annual", "__ct"]) {
        if (nextRow[bk] && typeof nextRow[bk] === "object") {
          const br = renameSubjectInBucket(nextRow[bk], oldSub, newSub);
          if (br.changed) {
            if (!rowChanged) nextRow = { ...nextRow };
            nextRow[bk] = br.next;
            rowChanged = true;
          }
        }
      }
      if (nextRow.__cts && typeof nextRow.__cts === "object") {
        const nextCts = { ...nextRow.__cts };
        let ctsChanged = false;
        for (const [nk, cb] of Object.entries(nextCts)) {
          const cr = renameSubjectInBucket(cb, oldSub, newSub);
          if (cr.changed) {
            nextCts[nk] = cr.next;
            ctsChanged = true;
          }
        }
        if (ctsChanged) {
          if (!rowChanged) nextRow = { ...nextRow };
          nextRow.__cts = nextCts;
          rowChanged = true;
        }
      }
      if (rowChanged) {
        nextResults[rk] = nextRow;
        resultsChanged = true;
      }
    }
  }

  let nextRoutine = prevData?.routine;
  if (nextRoutine && nextRoutine.entries && typeof nextRoutine.entries === "object") {
    const nextEntries = {};
    let changed = false;
    for (const [k, entry] of Object.entries(nextRoutine.entries)) {
      const parsed = parseRoutineKey(k);
      const clsMatch = parsed && (targetCls === "সব শ্রেণি" || parsed.cls === targetCls);
      const secMatch = parsed && (targetSec === "সব শাখা" || parsed.sec === targetSec);
      if (clsMatch && secMatch && entry && Array.isArray(entry.items)) {
        let itemChanged = false;
        const nextItems = entry.items.map(it => {
          if (it && cleanStr(it.subject).toLowerCase() === lowOld) {
            itemChanged = true;
            return { ...it, subject: newSub };
          }
          return it;
        });
        if (itemChanged) {
          changed = true;
          nextEntries[k] = { ...entry, items: nextItems };
          continue;
        }
      }
      nextEntries[k] = entry;
    }
    if (changed) nextRoutine = { ...nextRoutine, entries: nextEntries };
  }

  const nextTeachers = (Array.isArray(prevData?.teachers) ? prevData.teachers : []).map(t => {
    if (!t || typeof t !== "object") return t;
    let changed = false;
    const next = { ...t };
    if (cleanStr(next.subject).toLowerCase() === lowOld) {
      next.subject = newSub;
      changed = true;
    }
    if (Array.isArray(next.additionalSubjects) && next.additionalSubjects.some(s => cleanStr(s).toLowerCase() === lowOld)) {
      next.additionalSubjects = Array.from(new Set(next.additionalSubjects.map(s => (cleanStr(s).toLowerCase() === lowOld ? newSub : s))));
      changed = true;
    }
    if (Array.isArray(next.teachingAssignments)) {
      next.teachingAssignments = next.teachingAssignments.map(a => {
        if (!a) return a;
        const aCls = cleanStr(a.cls);
        const aSec = cleanStr(a.section || "সব শাখা");
        const clsMatch = targetCls === "সব শ্রেণি" || aCls === targetCls || splitCommaTokens(aCls).includes(targetCls);
        const secMatch = targetSec === "সব শাখা" || aSec === targetSec || aSec === "সব শাখা" || aSec === "সব বিভাগ" || splitCommaTokens(aSec).includes(targetSec);
        if (!clsMatch || !secMatch) return a;
        const subsList = Array.isArray(a.subjects) ? a.subjects : splitCommaTokens(a.subject);
        if (!subsList.some(s => cleanStr(s).toLowerCase() === lowOld)) return a;
        changed = true;
        const renamed = Array.from(new Set(subsList.map(s => (cleanStr(s).toLowerCase() === lowOld ? newSub : s))));
        return {
          ...a,
          subject: renamed.join(", "),
          ...(Array.isArray(a.subjects) ? { subjects: renamed } : {}),
        };
      });
    }
    return changed ? next : t;
  });

  const nextHomework = (Array.isArray(prevData?.homework) ? prevData.homework : []).map(hw => {
    if (!hw || normalizeYearId(hw.year || yr) !== yr) return hw;
    if (cleanStr(hw.subject).toLowerCase() !== lowOld) return hw;
    const clsMatch = targetCls === "সব শ্রেণি" || cleanStr(hw.cls) === targetCls;
    const secMatch = targetSec === "সব শাখা" || cleanStr(hw.section || "ক") === targetSec;
    return clsMatch && secMatch ? { ...hw, subject: newSub } : hw;
  });

  const nextQuestionBank = (Array.isArray(prevData?.questionBank) ? prevData.questionBank : []).map(q => {
    if (!q || normalizeYearId(q.year || yr) !== yr) return q;
    if (cleanStr(q.subject).toLowerCase() !== lowOld) return q;
    const clsMatch = targetCls === "সব শ্রেণি" || cleanStr(q.cls) === targetCls;
    return clsMatch ? { ...q, subject: newSub } : q;
  });

  let nextSettings = prevData?.settings || {};
  const seatStore = nextSettings.examSeatPlans;
  if (seatStore && Array.isArray(seatStore.plans)) {
    let seatChanged = false;
    const nextPlans = seatStore.plans.map(plan => {
      if (!plan || normalizeYearId(plan.year || yr) !== yr) return plan;
      let pChanged = false;
      const nextRt = (plan.routineItems || []).map(r => {
        if (!r || cleanStr(r.subject).toLowerCase() !== lowOld) return r;
        const clsMatch = targetCls === "সব শ্রেণি" || cleanStr(r.cls) === targetCls;
        const secMatch = targetSec === "সব শাখা" || cleanStr(r.section || "সব শাখা") === targetSec;
        if (clsMatch && secMatch) {
          pChanged = true;
          return { ...r, subject: newSub };
        }
        return r;
      });
      if (!pChanged) return plan;
      seatChanged = true;
      return { ...plan, routineItems: nextRt, updatedAt: new Date().toISOString() };
    });
    if (seatChanged) {
      nextSettings = { ...nextSettings, examSeatPlans: { ...seatStore, plans: nextPlans } };
    }
  }

  return {
    ...(resultsChanged ? { results: nextResults } : {}),
    routine: nextRoutine,
    teachers: nextTeachers,
    homework: nextHomework,
    questionBank: nextQuestionBank,
    settings: nextSettings,
  };
}

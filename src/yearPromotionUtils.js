export function normalizeAsciiYear(raw) {
  const ascii = String(raw || "")
    .replace(/[০-৯]/g, ch => "0123456789"["০১২৩৪৫৬৭৮৯".indexOf(ch)])
    .trim();
  if (!/^\d{4}$/.test(ascii)) return "";
  const num = Number(ascii);
  if (num < 2000 || num > 2100) return "";
  return ascii;
}

export function resolveTargetYearInput(selectValue, customInput) {
  if (selectValue === "__CUSTOM__") {
    return normalizeAsciiYear(customInput);
  }
  return normalizeAsciiYear(selectValue);
}

export function suggestNextClass(currentClass, classList = []) {
  const list = Array.isArray(classList) ? classList.filter(Boolean) : [];
  if (list.length === 0) return currentClass || "";
  const idx = list.indexOf(currentClass);
  if (idx >= 0 && idx < list.length - 1) return list[idx + 1];
  return currentClass || list[0] || "";
}

export function suggestNextYear(curYr, availableYears = []) {
  const curNum = Number(normalizeAsciiYear(curYr) || 2026);
  const target = String(curNum + 1);
  if (Array.isArray(availableYears) && availableYears.includes(target)) return target;
  return target;
}

export function ensureClassAndSectionInList(classesArr, clsName, secName, uidFn) {
  const cleanCls = String(clsName || "").trim();
  const cleanSec = String(secName || "ক").trim() || "ক";
  const base = Array.isArray(classesArr) ? classesArr.map(c => ({ ...c })) : [];
  if (!cleanCls) return base;

  const idx = base.findIndex(c => c && c.name === cleanCls);
  if (idx === -1) {
    const details = [{ name: cleanSec, room: "—", capacity: 45 }];
    base.push({
      id: typeof uidFn === "function" ? uidFn() : "cls-" + Date.now().toString(36),
      name: cleanCls,
      sectionDetails: details,
      sections: cleanSec,
      room: "—",
      capacity: 45,
      boardBooks: [],
      extraActivities: [],
    });
    return base;
  }

  const target = { ...base[idx] };
  const prevDetails = Array.isArray(target.sectionDetails)
    ? target.sectionDetails.map(s => ({ ...s }))
    : String(target.sections || "ক")
        .split(",")
        .map(s => s.trim())
        .filter(Boolean)
        .map(name => ({ name, room: "—", capacity: 45 }));

  if (!prevDetails.some(s => String(s.name || "").trim() === cleanSec)) {
    const nextDetails = [...prevDetails, { name: cleanSec, room: "—", capacity: 45 }];
    target.sectionDetails = nextDetails;
    target.sections = nextDetails.map(s => s.name).join(", ");
    target.room = nextDetails.map(s => s.room || "—").join(", ");
    target.capacity = nextDetails.reduce((sum, s) => sum + (+s.capacity || 0), 0);
    base[idx] = target;
  }
  return base;
}

function stuIdentityKey(cls, sec, name, phone) {
  return [
    String(cls || "").trim().toLowerCase(),
    String(sec || "ক").trim().toLowerCase(),
    String(name || "").trim().toLowerCase(),
    String(phone || "").trim().toLowerCase(),
  ].join("|");
}

export function promoteStudentsToSnapshot({
  sourceStudents = [],
  selectedIds = [],
  fromYear,
  targetYear,
  targetClass,
  targetSection,
  rollMode = "auto",
  targetBaseSnapshot,
  sourceAdmissions = [],
  costTypes = [],
  makeStudentCostsFn,
  costTotalsFn,
  uidFn,
  todayFn,
}) {
  const idSet = selectedIds instanceof Set ? selectedIds : new Set(selectedIds || []);
  const cleanTargetYear = normalizeAsciiYear(targetYear);
  const cleanTargetClass = String(targetClass || "").trim();
  const cleanTargetSection = String(targetSection || "ক").trim() || "ক";
  const orderList = Array.isArray(selectedIds) ? selectedIds : Array.from(idSet);
  const orderMap = new Map(orderList.map((id, idx) => [String(id), idx]));
  const selected = (Array.isArray(sourceStudents) ? sourceStudents : [])
    .filter(s => s && idSet.has(s.id))
    .slice()
    .sort((a, b) => {
      if (rollMode === "merit") {
        const ia = orderMap.has(String(a.id)) ? orderMap.get(String(a.id)) : 999999;
        const ib = orderMap.has(String(b.id)) ? orderMap.get(String(b.id)) : 999999;
        if (ia !== ib) return ia - ib;
      }
      return (Number(a.roll) || 0) - (Number(b.roll) || 0);
    });

  const targetBase = targetBaseSnapshot && typeof targetBaseSnapshot === "object" ? targetBaseSnapshot : {};
  const existingStudents = Array.isArray(targetBase.students) ? [...targetBase.students] : [];
  const existingCosts = Array.isArray(targetBase.studentCosts) ? [...targetBase.studentCosts] : [];
  const existingAdmissions = Array.isArray(targetBase.admissions) ? [...targetBase.admissions] : [];
  const effectiveCostTypes = Array.isArray(targetBase.costTypes) && targetBase.costTypes.length
    ? targetBase.costTypes
    : (Array.isArray(costTypes) ? costTypes : []);

  const seenPromotedFromIds = new Set(
    existingStudents.map(s => String(s?.promotedFromStudentId || "")).filter(Boolean)
  );
  const seenUserIds = new Set(
    existingStudents.map(s => String(s?.studentUserId || "").trim().toUpperCase()).filter(Boolean)
  );
  const seenIdentity = new Set(
    existingStudents.map(s => stuIdentityKey(s?.cls, s?.section, s?.name, s?.phone))
  );
  const seenAdmissionsPromotedFrom = new Set(
    existingAdmissions.map(a => String(a?.promotedFromAdmissionId || "")).filter(Boolean)
  );

  let nextRollCursor = existingStudents
    .filter(s => s && s.cls === cleanTargetClass && (s.section || "ক") === cleanTargetSection)
    .reduce((mx, s) => Math.max(mx, Number(s.roll) || 0), 0) + 1;

  const addedStudents = [];
  const addedCosts = [];
  const addedAdmissions = [];
  let skippedCount = 0;

  for (const stu of selected) {
    const uidKey = String(stu.studentUserId || "").trim().toUpperCase();
    const idKey = stuIdentityKey(cleanTargetClass, cleanTargetSection, stu.name, stu.phone);
    if (
      seenPromotedFromIds.has(String(stu.id)) ||
      (uidKey && seenUserIds.has(uidKey)) ||
      seenIdentity.has(idKey)
    ) {
      skippedCount += 1;
      continue;
    }

    const nid = typeof uidFn === "function" ? uidFn() : "stu-" + Date.now().toString(36) + "-" + addedStudents.length;
    const assignedRoll = rollMode === "keep" && Number(stu.roll) > 0
      ? Math.round(Number(stu.roll))
      : nextRollCursor++;

    const feeRows = typeof makeStudentCostsFn === "function"
      ? makeStudentCostsFn(nid, effectiveCostTypes, 0)
      : effectiveCostTypes.map(ct => ({
          id: nid + "-" + ct.id,
          studentId: nid,
          costTypeId: ct.id,
          name: ct.name,
          amount: Number(ct.amount) || 0,
          paid: 0,
        }));
    const tot = typeof costTotalsFn === "function"
      ? costTotalsFn(feeRows)
      : {
          total: feeRows.reduce((s, r) => s + (Number(r.amount) || 0), 0),
          paid: 0,
          due: feeRows.reduce((s, r) => s + (Number(r.amount) || 0), 0),
        };

    const dateStr = typeof todayFn === "function" ? todayFn(cleanTargetYear) : `${cleanTargetYear}-01-01`;
    const promoStamp = typeof todayFn === "function" ? todayFn(fromYear) : new Date().toISOString().slice(0, 10);

    const matchedAdm = (Array.isArray(sourceAdmissions) ? sourceAdmissions : []).find(
      a =>
        a &&
        a.status === "approved" &&
        ((stu.admissionId && a.id === stu.admissionId) ||
          (a.linkedStudentId && a.linkedStudentId === stu.id) ||
          (uidKey && String(a.studentUserId || "").trim().toUpperCase() === uidKey))
    );

    let nextAdmissionId = "";
    if (matchedAdm && !seenAdmissionsPromotedFrom.has(String(matchedAdm.id))) {
      const clonedAdmId = typeof uidFn === "function" ? uidFn() : "adm-" + nid;
      nextAdmissionId = clonedAdmId;
      seenAdmissionsPromotedFrom.add(String(matchedAdm.id));
      addedAdmissions.push({
        ...JSON.parse(JSON.stringify(matchedAdm)),
        id: clonedAdmId,
        year: cleanTargetYear,
        cls: cleanTargetClass,
        section: cleanTargetSection,
        assignedRoll,
        linkedStudentId: nid,
        status: "approved",
        approvedAt: promoStamp,
        paymentMethod: "",
        paymentAccount: "",
        paymentTxId: "",
        paymentAmount: 0,
        paymentReceiptUrl: "",
        paymentReceiptDataUrl: "",
        promotedFromAdmissionId: matchedAdm.id,
        promotedFromYear: fromYear,
        promotedFromClass: stu.cls,
        promotedFromSection: stu.section || "ক",
      });
    }

    const clonedStudent = {
      ...stu,
      id: nid,
      cls: cleanTargetClass,
      section: cleanTargetSection,
      roll: assignedRoll,
      payable: tot.total,
      paid: 0,
      due: tot.due,
      admissionDate: dateStr,
      admissionId: nextAdmissionId,
      promotedFromYear: fromYear,
      promotedFromClass: stu.cls,
      promotedFromSection: stu.section || "ক",
      promotedFromStudentId: stu.id,
      promotedAt: promoStamp,
    };

    seenPromotedFromIds.add(String(stu.id));
    if (uidKey) seenUserIds.add(uidKey);
    seenIdentity.add(idKey);
    addedStudents.push(clonedStudent);
    addedCosts.push(...feeRows);
  }

  const nextClasses = ensureClassAndSectionInList(
    targetBase.classes,
    cleanTargetClass,
    cleanTargetSection,
    uidFn
  );

  const addedStudentIds = new Set(addedStudents.map(s => String(s.id)));
  const prevTargetHistory = Array.isArray(targetBase.paymentHistory) ? targetBase.paymentHistory : [];
  const nextPaymentHistory = prevTargetHistory.filter(
    p => p && !addedStudentIds.has(String(p.studentId || ""))
  );

  const nextSnapshot = {
    ...targetBase,
    classes: nextClasses,
    students: [...existingStudents, ...addedStudents],
    studentCosts: [...existingCosts, ...addedCosts],
    admissions: [...existingAdmissions, ...addedAdmissions],
    paymentHistory: nextPaymentHistory,
    _year: cleanTargetYear,
  };

  return {
    nextSnapshot,
    promotedCount: addedStudents.length,
    skippedCount,
    addedStudents,
    addedAdmissions,
    targetYear: cleanTargetYear,
  };
}

function teacherKey(t) {
  const code = String(t?.teacherCode || "").trim().toLowerCase();
  const name = String(t?.name || "").trim().toLowerCase();
  return `${code}::${name}`;
}

export function copyTeachersToSnapshot({
  sourceTeachers = [],
  selectedIds = [],
  fromYear = "",
  targetYear,
  targetBaseSnapshot,
  normalizeTeacherFn,
  uidFn,
}) {
  const idSet = selectedIds instanceof Set ? selectedIds : new Set(selectedIds || []);
  const cleanTargetYear = normalizeAsciiYear(targetYear);
  const selected = (Array.isArray(sourceTeachers) ? sourceTeachers : []).filter(t => t && idSet.has(t.id));

  const targetBase = targetBaseSnapshot && typeof targetBaseSnapshot === "object" ? targetBaseSnapshot : {};
  const existing = Array.isArray(targetBase.teachers) ? [...targetBase.teachers] : [];
  const seenIds = new Set(existing.map(t => String(t?.id || "")).filter(Boolean));
  const seenCopiedFromIds = new Set(existing.map(t => String(t?.copiedFromTeacherId || "")).filter(Boolean));
  const seenKeys = new Set(existing.map(teacherKey));

  const added = [];
  let skippedCount = 0;

  for (const t of selected) {
    const k = teacherKey(t);
    const srcIdStr = String(t.id || "");
    if (
      (srcIdStr && (seenIds.has(srcIdStr) || seenCopiedFromIds.has(srcIdStr))) ||
      seenKeys.has(k)
    ) {
      skippedCount += 1;
      continue;
    }
    const freshId = typeof uidFn === "function"
      ? uidFn()
      : (srcIdStr ? `${srcIdStr}-${cleanTargetYear}` : `tch-${Date.now().toString(36)}-${added.length}`);
    const rawClone = {
      ...JSON.parse(JSON.stringify(t)),
      id: freshId,
      salaryHistory: [],
      copiedFromTeacherId: srcIdStr,
      copiedFromYear: fromYear || "",
    };
    const finalTeacher = typeof normalizeTeacherFn === "function"
      ? normalizeTeacherFn(rawClone, true)
      : rawClone;
    finalTeacher.salaryHistory = [];
    finalTeacher.copiedFromTeacherId = srcIdStr;
    finalTeacher.copiedFromYear = fromYear || "";
    seenIds.add(String(finalTeacher.id || ""));
    if (srcIdStr) seenCopiedFromIds.add(srcIdStr);
    seenKeys.add(k);
    added.push(finalTeacher);
  }

  return {
    nextSnapshot: {
      ...targetBase,
      teachers: [...existing, ...added],
      _year: cleanTargetYear,
    },
    copiedCount: added.length,
    skippedCount,
    targetYear: cleanTargetYear,
  };
}

function subjectKey(sb) {
  return [
    String(sb?.name || "").trim().toLowerCase(),
    String(sb?.classes || "সব শ্রেণি").trim().toLowerCase(),
    String(sb?.section || "সব শাখা").trim().toLowerCase(),
    String(sb?.group || "সাধারণ").trim().toLowerCase(),
  ].join("::");
}

export function copySubjectsToSnapshot({
  sourceSubjects = [],
  selectedIds = [],
  fromYear = "",
  targetYear,
  targetBaseSnapshot,
  uidFn,
}) {
  const idSet = selectedIds instanceof Set ? selectedIds : new Set(selectedIds || []);
  const cleanTargetYear = normalizeAsciiYear(targetYear);
  const selected = (Array.isArray(sourceSubjects) ? sourceSubjects : []).filter(sb => sb && idSet.has(sb.id));

  const targetBase = targetBaseSnapshot && typeof targetBaseSnapshot === "object" ? targetBaseSnapshot : {};
  const existingSubjects = Array.isArray(targetBase.subjects) ? [...targetBase.subjects] : [];
  const seenIds = new Set(existingSubjects.map(sb => String(sb?.id || "")).filter(Boolean));
  const seenCopiedFromIds = new Set(existingSubjects.map(sb => String(sb?.copiedFromSubjectId || "")).filter(Boolean));
  const seenKeys = new Set(existingSubjects.map(subjectKey));

  const addedSubjects = [];
  let skippedCount = 0;

  for (const sb of selected) {
    const k = subjectKey(sb);
    const srcIdStr = String(sb.id || "");
    if (
      (srcIdStr && (seenIds.has(srcIdStr) || seenCopiedFromIds.has(srcIdStr))) ||
      seenKeys.has(k)
    ) {
      skippedCount += 1;
      continue;
    }
    const freshId = typeof uidFn === "function"
      ? uidFn()
      : (srcIdStr ? `${srcIdStr}-${cleanTargetYear}` : `sub-${Date.now().toString(36)}-${addedSubjects.length}`);
    const cloned = {
      ...JSON.parse(JSON.stringify(sb)),
      id: freshId,
      copiedFromSubjectId: srcIdStr,
      copiedFromYear: fromYear || "",
    };
    seenIds.add(String(cloned.id || ""));
    if (srcIdStr) seenCopiedFromIds.add(srcIdStr);
    seenKeys.add(k);
    addedSubjects.push(cloned);
  }

  // Also sync copied subjects into target classes' sectionDetails / boardBooks / extraActivities when applicable
  let nextClasses = Array.isArray(targetBase.classes)
    ? targetBase.classes.map(c => JSON.parse(JSON.stringify(c)))
    : [];

  if (addedSubjects.length > 0 && nextClasses.length > 0) {
    nextClasses = nextClasses.map(cls => {
      const matching = addedSubjects.filter(sb => sb.classes === cls.name || sb.classes === "সব শ্রেণি");
      if (matching.length === 0) return cls;

      const nextBoardBooks = Array.isArray(cls.boardBooks) ? [...cls.boardBooks] : [];
      const nextExtraActs = Array.isArray(cls.extraActivities) ? [...cls.extraActivities] : [];
      let nextSections = Array.isArray(cls.sectionDetails) ? cls.sectionDetails.map(sec => ({ ...sec })) : [];

      for (const sb of matching) {
        const sbSec = String(sb.section || "সব শাখা").trim();
        const sbGroup = String(sb.group || "সাধারণ").trim();
        if (!sb.section || sbSec === "সব শাখা") {
          if (sbGroup === "এক্সট্রা অ্যাকটিভিটিস") {
            if (!nextExtraActs.includes(sb.name)) nextExtraActs.push(sb.name);
          } else {
            if (!nextBoardBooks.some(b => (b?.title || b) === sb.name && (b?.group || "সাধারণ") === sbGroup)) {
              nextBoardBooks.push({ title: sb.name, group: sbGroup });
            }
          }
        }
        if (nextSections.length > 0) {
          nextSections = nextSections.map(sec => {
            if (!Array.isArray(sec.subjects)) return sec;
            if (sbSec && sbSec !== "সব শাখা" && sec.name !== sbSec) return sec;
            const alreadyInSec = sec.subjects.some(
              it => it && (it.id === sb.id || (String(it.name || "").trim().toLowerCase() === sb.name.trim().toLowerCase() && (it.group || "সাধারণ") === sbGroup))
            );
            if (alreadyInSec) return sec;
            return {
              ...sec,
              subjects: [
                ...sec.subjects,
                {
                  id: sb.id,
                  name: sb.name,
                  code: sb.code || "",
                  group: sbGroup,
                  sectionOnly: Boolean(sbSec && sbSec !== "সব শাখা"),
                },
              ],
            };
          });
        }
      }

      return {
        ...cls,
        boardBooks: nextBoardBooks,
        extraActivities: nextExtraActs,
        sectionDetails: nextSections,
      };
    });
  }

  return {
    nextSnapshot: {
      ...targetBase,
      subjects: [...existingSubjects, ...addedSubjects],
      classes: nextClasses,
      _year: cleanTargetYear,
    },
    copiedCount: addedSubjects.length,
    skippedCount,
    targetYear: cleanTargetYear,
  };
}

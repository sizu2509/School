export const BD_MONTH_NAMES = [
  "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
];

export const EN_MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const MONTH_ALIASES = [
  ["জানুয়ারি", "জানুয়ারি", "জানুয়ারী", "জানুয়ারী", "january", "jan"],
  ["ফেব্রুয়ারি", "ফেব্রুয়ারি", "ফেব্রুয়ারী", "ফেব্রুয়ারী", "february", "feb"],
  ["মার্চ", "march", "mar"],
  ["এপ্রিল", "april", "apr"],
  ["মে", "may"],
  ["জুন", "june", "jun"],
  ["জুলাই", "july", "jul"],
  ["আগস্ট", "আগষ্ট", "august", "aug"],
  ["সেপ্টেম্বর", "september", "sept", "sep"],
  ["অক্টোবর", "october", "oct"],
  ["নভেম্বর", "november", "nov"],
  ["ডিসেম্বর", "december", "dec"],
];

const NON_LETTER_BOUNDARY_START = "(?<![\\u0980-\\u09FFa-zA-Z])";
const NON_LETTER_BOUNDARY_END = "(?![\\u0980-\\u09FFa-zA-Z])";

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const MONTH_MATCHERS = MONTH_ALIASES.map((aliases, idx) => ({
  idx,
  regex: new RegExp(
    `${NON_LETTER_BOUNDARY_START}(?:${aliases.map(escapeRegExp).join("|")})${NON_LETTER_BOUNDARY_END}`,
    "i"
  ),
}));

/**
 * Extracts 0-based month indices (0 = January .. 11 = December) from a single string or numeric token.
 */
export function extractMonthIndicesFromText(raw, { allowNumeric = false } = {}) {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) return [];
  const found = [];
  const seen = new Set();

  if (allowNumeric) {
    const ymMatch = s.match(/^\d{4}-(\d{1,2})$/);
    if (ymMatch) {
      const mNum = Number(ymMatch[1]);
      if (mNum >= 1 && mNum <= 12) {
        seen.add(mNum - 1);
        found.push(mNum - 1);
      }
    } else if (/^0?([1-9]|1[0-2])$/.test(s)) {
      const mNum = Number(s);
      if (mNum >= 1 && mNum <= 12) {
        seen.add(mNum - 1);
        found.push(mNum - 1);
      }
    }
  }

  for (const { idx, regex } of MONTH_MATCHERS) {
    if (regex.test(s) && !seen.has(idx)) {
      seen.add(idx);
      found.push(idx);
    }
  }
  return found;
}

/**
 * Extracts canonical Bengali month name ("জানুয়ারি".."ডিসেম্বর") if present, or "".
 */
export function normalizeSingleMonthBn(raw) {
  const list = extractMonthIndicesFromText(raw, { allowNumeric: true });
  return list.length > 0 ? BD_MONTH_NAMES[list[0]] : "";
}

/**
 * Strips any trailing "(Month)" suffix like " (ডিসেম্বর)" or " (December)" from a fee head,
 * while keeping non-month qualifiers like "(বার্ষিক)" or "(Annual)" intact.
 */
export function stripMonthSuffixFromHead(head) {
  let s = String(head == null ? "" : head).trim();
  const trailingParen = s.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (trailingParen) {
    const inner = trailingParen[2].trim();
    const parts = inner.split(/[,/+&]+/).map(p => p.trim()).filter(Boolean);
    const allPartsAreMonths =
      parts.length > 0 && parts.every(p => extractMonthIndicesFromText(p, { allowNumeric: true }).length > 0);
    if (allPartsAreMonths) {
      s = trailingParen[1].trim();
    }
  }
  return s;
}

export function formatLedgerHeadWithMonth(baseHead, month) {
  const cleanHead = stripMonthSuffixFromHead(baseHead || "মাসিক বেতন") || "মাসিক বেতন";
  const cleanMonth = String(month == null ? "" : month).trim();
  return cleanMonth ? `${cleanHead} (${cleanMonth})` : cleanHead;
}

/**
 * Extracts 0-based month indices from a payment / ledger record (`months`, `month`, `head`, `feeHead`).
 * Deliberately ignores `date`/`paymentDate` so paying in December for January never marks December paid.
 */
export function extractMonthIndicesFromPayment(item) {
  if (!item || typeof item !== "object") return [];
  const found = [];
  const seen = new Set();
  const addIndices = indices => {
    for (const idx of indices) {
      if (idx >= 0 && idx < 12 && !seen.has(idx)) {
        seen.add(idx);
        found.push(idx);
      }
    }
  };

  if (Array.isArray(item.months) && item.months.length > 0) {
    for (const m of item.months) {
      if (typeof m === "number" && Number.isFinite(m)) {
        const idx = m >= 1 && m <= 12 ? m - 1 : m;
        if (idx >= 0 && idx < 12) addIndices([idx]);
      } else {
        addIndices(extractMonthIndicesFromText(m, { allowNumeric: true }));
      }
    }
  }
  if (item.month) {
    addIndices(extractMonthIndicesFromText(item.month, { allowNumeric: true }));
  }
  if (found.length === 0) {
    if (item.head) addIndices(extractMonthIndicesFromText(item.head, { allowNumeric: false }));
    if (found.length === 0 && item.feeHead) {
      addIndices(extractMonthIndicesFromText(item.feeHead, { allowNumeric: false }));
    }
  }
  return found;
}

export function isTuitionHeadText(rawHead) {
  const clean = stripMonthSuffixFromHead(rawHead).toLowerCase();
  if (!clean) return false;
  if (clean.includes("কর্মচারী") || clean.includes("শিক্ষক") || clean.includes("ভাতা") || clean.includes("salary") || clean.includes("allowance")) {
    return false;
  }
  return (
    clean.includes("মাসিক বেতন") ||
    clean.includes("মাসিক টিউশন") ||
    clean.includes("টিউশন") ||
    clean.includes("tuition") ||
    clean.includes("tution") ||
    clean.includes("monthly fee") ||
    clean.includes("monthly tuition") ||
    clean.includes("masik beton")
  );
}

export function isTuitionCostItem(costItem) {
  if (!costItem || typeof costItem !== "object") return false;
  if (costItem.costTypeId === "ct-tuition") return true;
  return isTuitionHeadText(costItem.name || "");
}

export function isTuitionPaymentItem(item, costs = []) {
  if (!item || typeof item !== "object") return false;
  if (item.costTypeId === "ct-tuition") return true;
  if (item.costItemId && Array.isArray(costs) && costs.length > 0) {
    const matched = costs.find(c => c && c.id === item.costItemId);
    if (matched) return isTuitionCostItem(matched);
  }
  return isTuitionHeadText(item.feeHead || item.head || "");
}

export function findTargetCostIndexForPayment(curCosts, { costItemId = "", feeHead = "", costTypeId = "" } = {}) {
  const list = Array.isArray(curCosts) ? curCosts : [];
  if (!list.length) return -1;

  if (costItemId) {
    const byId = list.findIndex(c => c && c.id === costItemId);
    if (byId >= 0) return byId;
  }
  if (costTypeId) {
    const byType = list.findIndex(c => c && c.costTypeId === costTypeId);
    if (byType >= 0) return byType;
  }

  const cleanHead = stripMonthSuffixFromHead(feeHead).trim();
  const cleanHeadLower = cleanHead.toLowerCase();

  if (cleanHead) {
    const exactIdx = list.findIndex(c => c && String(c.name || "").trim().toLowerCase() === cleanHeadLower);
    if (exactIdx >= 0) return exactIdx;

    // English common aliases -> Bengali default cost head names
    const EN_HEAD_TO_ID = {
      "admission fee": "ct-admission",
      "uniform": "ct-uniform",
      "tuition fee": "ct-tuition",
      "tuition fee (annual)": "ct-tuition",
      "monthly tuition fee": "ct-tuition",
      "monthly fee": "ct-tuition",
      "exam fee": "ct-exam",
      "sports fee": "ct-sports",
      "festival fee": "ct-festival",
      "transport fee": "ct-transport",
      "library fee": "ct-library",
      "lab / computer fee": "ct-lab",
      "development fee": "ct-development",
    };
    const mappedTypeId = EN_HEAD_TO_ID[cleanHeadLower];
    if (mappedTypeId) {
      const byMapped = list.findIndex(c => c && c.costTypeId === mappedTypeId);
      if (byMapped >= 0) return byMapped;
    }

    if (isTuitionHeadText(cleanHead)) {
      const tuitionIdx = list.findIndex(c => isTuitionCostItem(c));
      if (tuitionIdx >= 0) return tuitionIdx;
    }
  }

  return -1;
}

/**
 * Applies a payment amount to a student's cost items cleanly:
 * - Specific fee heads (including "মাসিক বেতন" -> ct-tuition) apply exclusively to that matched head,
 *   never silently overflowing into unrelated heads like Admission Fee.
 * - Unspecified / "অন্যান্য বকেয়া" ("Other Dues") distributes across unpaid heads in order.
 */
export function applyPaymentToStudentCosts(
  existingCosts,
  { costItemId = "", feeHead = "", costTypeId = "", amount = 0, costTypes = [] } = {}
) {
  const sid = (existingCosts && existingCosts[0]?.studentId) || "";
  const curCosts = (Array.isArray(existingCosts) && existingCosts.length > 0
    ? existingCosts
    : (Array.isArray(costTypes) ? costTypes : []).map(t => ({
        id: `${sid}-${t.id}`,
        studentId: sid,
        costTypeId: t.id,
        name: t.name,
        amount: +t.amount || 0,
        paid: 0,
      }))
  ).map(c => ({ ...c }));

  let rem = Math.max(0, Math.round(+amount || 0));
  const allocations = [];
  const primaryIdx = findTargetCostIndexForPayment(curCosts, { costItemId, feeHead, costTypeId });
  const cleanHead = stripMonthSuffixFromHead(feeHead) || "মাসিক বেতন";

  if (primaryIdx >= 0 && rem > 0) {
    const c = curCosts[primaryIdx];
    const dueHere = Math.max(0, (+c.amount || 0) - (+c.paid || 0));
    const addWithinDue = dueHere > 0 ? Math.min(dueHere, rem) : 0;
    const extraOverDue = rem - addWithinDue;
    curCosts[primaryIdx] = {
      ...c,
      amount: (+c.amount || 0) + extraOverDue,
      paid: (+c.paid || 0) + rem,
    };
    allocations.push({ costItemId: c.id, costTypeId: c.costTypeId || "", name: c.name, amount: rem });
    rem = 0;
  } else if (rem > 0) {
    // "অন্যান্য বকেয়া" / Other Dues or unmatched head -> allocate across remaining unpaid heads
    for (let i = 0; i < curCosts.length && rem > 0; i++) {
      const c = curCosts[i];
      const dueHere = Math.max(0, (+c.amount || 0) - (+c.paid || 0));
      if (dueHere <= 0) continue;
      const addHere = Math.min(dueHere, rem);
      curCosts[i] = { ...c, paid: (+c.paid || 0) + addHere };
      allocations.push({ costItemId: c.id, costTypeId: c.costTypeId || "", name: c.name, amount: addHere });
      rem -= addHere;
    }
    if (rem > 0) {
      if (curCosts.length > 0 && isTuitionHeadText(cleanHead)) {
        curCosts.push({
          id: `${sid || "stu"}-ct-tuition`,
          studentId: sid,
          costTypeId: "ct-tuition",
          name: "টিউশন ফি (বার্ষিক)",
          amount: rem,
          paid: rem,
        });
        allocations.push({ costItemId: `${sid || "stu"}-ct-tuition`, costTypeId: "ct-tuition", name: "টিউশন ফি (বার্ষিক)", amount: rem });
      } else if (curCosts.length > 0) {
        const idx = 0;
        curCosts[idx] = {
          ...curCosts[idx],
          amount: (+curCosts[idx].amount || 0) + rem,
          paid: (+curCosts[idx].paid || 0) + rem,
        };
        allocations.push({ costItemId: curCosts[idx].id, costTypeId: curCosts[idx].costTypeId || "", name: curCosts[idx].name, amount: rem });
      } else {
        const newCostId = `${sid || "stu"}-${Date.now().toString(36)}`;
        const resolvedTypeId = isTuitionHeadText(cleanHead) ? "ct-tuition" : "custom";
        curCosts.push({
          id: newCostId,
          studentId: sid,
          costTypeId: resolvedTypeId,
          name: cleanHead,
          amount: rem,
          paid: rem,
        });
        allocations.push({ costItemId: newCostId, costTypeId: resolvedTypeId, name: cleanHead, amount: rem });
      }
      rem = 0;
    }
  }

  const matchedCost = primaryIdx >= 0 ? curCosts[primaryIdx] : (allocations[0] ? curCosts.find(c => c.id === allocations[0].costItemId) : null);
  return {
    nextCosts: curCosts,
    matchedCostItemId: matchedCost?.id || costItemId || "",
    matchedCostTypeId: matchedCost?.costTypeId || costTypeId || (isTuitionHeadText(cleanHead) ? "ct-tuition" : ""),
    allocations,
  };
}

/**
 * Repairs legacy misattributed studentCosts where an explicit "মাসিক বেতন" / tuition
 * ledger payment landed in an unrelated head (e.g. Admission Fee) before the fix.
 * Pure, conservative: never moves unlogged admission-time deposits.
 */
export function reconcileStudentCostsForLedger(costs, ledgerForStudent = []) {
  const list = (Array.isArray(costs) ? costs : []).map(c => ({ ...c }));
  const ledger = (Array.isArray(ledgerForStudent) ? ledgerForStudent : []).filter(p => p && !p.isInitial);
  if (!list.length || !ledger.length) return list;

  const tuitionIdx = list.findIndex(c => isTuitionCostItem(c));
  if (tuitionIdx < 0) return list;

  const tuitionCost = list[tuitionIdx];
  const explicitTuitionSum = ledger
    .filter(p => isTuitionPaymentItem(p, list))
    .reduce((s, p) => s + Math.max(0, +p.amount || 0), 0);

  const curTuitionPaid = Math.max(0, +tuitionCost.paid || 0);
  const tuitionCapacity = Math.max(0, (+tuitionCost.amount || 0) - curTuitionPaid);
  let missingTuition = Math.min(Math.max(0, explicitTuitionSum - curTuitionPaid), tuitionCapacity);
  if (missingTuition <= 0) return list;

  const totalCostPaid = list.reduce((s, c) => s + Math.max(0, +c.paid || 0), 0);
  const explicitTotalSum = ledger.reduce((s, p) => s + Math.max(0, +p.amount || 0), 0);
  const unloggedOpeningPaid = Math.max(0, totalCostPaid - explicitTotalSum);

  // Sum explicit ledger payments mapped to each non-tuition cost item
  const backedByIdx = new Array(list.length).fill(0);
  ledger.forEach(p => {
    if (isTuitionPaymentItem(p, list)) return;
    const idx = findTargetCostIndexForPayment(list, {
      costItemId: p.costItemId || "",
      feeHead: p.feeHead || p.head || "",
      costTypeId: p.costTypeId || "",
    });
    if (idx >= 0 && idx !== tuitionIdx) {
      backedByIdx[idx] += Math.max(0, +p.amount || 0);
    }
  });

  const unbackedByIdx = list.map((c, idx) =>
    idx === tuitionIdx ? 0 : Math.max(0, (+c.paid || 0) - backedByIdx[idx])
  );
  const totalUnbacked = unbackedByIdx.reduce((a, b) => a + b, 0);
  let movableBudget = Math.min(missingTuition, Math.max(0, totalUnbacked - unloggedOpeningPaid));
  if (movableBudget <= 0) return list;

  // Prefer moving from non-admission unbacked heads first, then ct-admission last
  const donorIndices = list
    .map((c, idx) => ({ idx, isAdm: c.costTypeId === "ct-admission" || String(c.name || "").includes("ভর্তি") }))
    .filter(x => x.idx !== tuitionIdx && unbackedByIdx[x.idx] > 0)
    .sort((a, b) => (a.isAdm === b.isAdm ? a.idx - b.idx : a.isAdm ? 1 : -1))
    .map(x => x.idx);

  let movedTotal = 0;
  for (const idx of donorIndices) {
    if (movableBudget <= 0) break;
    const take = Math.min(unbackedByIdx[idx], movableBudget);
    if (take > 0) {
      list[idx] = { ...list[idx], paid: Math.max(0, (+list[idx].paid || 0) - take) };
      movedTotal += take;
      movableBudget -= take;
    }
  }

  if (movedTotal > 0) {
    list[tuitionIdx] = { ...list[tuitionIdx], paid: curTuitionPaid + movedTotal };
  }
  return list;
}

/**
 * Reverses a payment transaction from a student's cost items (for Edit or Delete).
 */
export function reversePaymentFromStudentCosts(existingCosts, paymentItem, allLedgerForStudent = []) {
  // Reconcile first if legacy misattribution exists so deleting "মাসিক বেতন" reverses accurately
  const list = reconcileStudentCostsForLedger(existingCosts, allLedgerForStudent);
  if (!list.length || !paymentItem) return list;

  let remToReverse = Math.max(0, Math.round(+paymentItem.amount || 0));
  if (remToReverse <= 0) return list;

  if (paymentItem.isInitial) {
    const rawId = String(paymentItem.id || "");
    if (rawId.startsWith("init-") && !rawId.startsWith("init-other-")) {
      const targetCostId = rawId.slice(5);
      const idx = list.findIndex(c => c.id === targetCostId);
      if (idx >= 0) {
        const sub = Math.min(+list[idx].paid || 0, remToReverse);
        list[idx] = { ...list[idx], paid: Math.max(0, (+list[idx].paid || 0) - sub) };
        remToReverse -= sub;
      }
    }
    for (let i = 0; i < list.length && remToReverse > 0; i++) {
      const avail = Math.max(0, +list[i].paid || 0);
      if (avail <= 0) continue;
      const sub = Math.min(avail, remToReverse);
      list[i] = { ...list[i], paid: avail - sub };
      remToReverse -= sub;
    }
    return list;
  }

  if (Array.isArray(paymentItem.allocations) && paymentItem.allocations.length > 0) {
    for (const alloc of paymentItem.allocations) {
      if (remToReverse <= 0) break;
      const idx = list.findIndex(c => c.id === alloc.costItemId);
      if (idx >= 0) {
        const sub = Math.min(+list[idx].paid || 0, Math.min(remToReverse, Math.max(0, +alloc.amount || 0)));
        if (sub > 0) {
          list[idx] = { ...list[idx], paid: Math.max(0, (+list[idx].paid || 0) - sub) };
          remToReverse -= sub;
        }
      }
    }
  }

  if (remToReverse > 0) {
    const targetIdx = findTargetCostIndexForPayment(list, {
      costItemId: paymentItem.costItemId || "",
      feeHead: paymentItem.feeHead || paymentItem.head || "",
      costTypeId: paymentItem.costTypeId || "",
    });
    if (targetIdx >= 0) {
      const avail = Math.max(0, +list[targetIdx].paid || 0);
      const sub = Math.min(avail, remToReverse);
      list[targetIdx] = { ...list[targetIdx], paid: avail - sub };
      remToReverse -= sub;
    }
  }

  // Fallback for legacy un-reconciled items: subtract any remainder from items that actually hold paid balance
  if (remToReverse > 0) {
    for (let i = 0; i < list.length && remToReverse > 0; i++) {
      const avail = Math.max(0, +list[i].paid || 0);
      if (avail <= 0) continue;
      const sub = Math.min(avail, remToReverse);
      list[i] = { ...list[i], paid: avail - sub };
      remToReverse -= sub;
    }
  }

  return list;
}

/**
 * Computes per-month status ("paid" | "partial" | "due") attributing explicit
 * month-selected tuition payments directly to their chosen month(s) first,
 * then allocating any un-tagged tuition paid balance sequentially.
 */
export function computeMonthlyTuitionBreakdown({
  tuitionTotal = 0,
  tuitionPaid = 0,
  tuitionLedgerItems = [],
  formatMonthName,
}) {
  const total = Math.max(0, +tuitionTotal || 0);
  const monthlyFee = total > 0 ? Math.round(total / 12) : 0;
  const targets = BD_MONTH_NAMES.map((_, idx) =>
    idx === 11 ? Math.max(0, total - monthlyFee * 11) : monthlyFee
  );

  const monthPaid = new Array(12).fill(0);
  const sortedTuition = [...(Array.isArray(tuitionLedgerItems) ? tuitionLedgerItems : [])].sort((a, b) =>
    ((a?.date || "") + (a?.time || "")).localeCompare((b?.date || "") + (b?.time || ""))
  );

  const explicitTaggedTotal = sortedTuition.reduce((sum, item) => {
    const idxs = extractMonthIndicesFromPayment(item);
    return idxs.length > 0 ? sum + Math.max(0, +item.amount || 0) : sum;
  }, 0);

  let paidBudget = Math.max(0, +tuitionPaid || 0);
  if (total === 0 && explicitTaggedTotal > paidBudget) {
    paidBudget = explicitTaggedTotal;
  }

  let budgetLeft = paidBudget;
  for (const item of sortedTuition) {
    if (budgetLeft <= 0) break;
    const idxs = extractMonthIndicesFromPayment(item);
    if (!idxs.length) continue;

    let itemAmt = Math.min(budgetLeft, Math.max(0, +item.amount || 0));
    if (itemAmt <= 0) continue;

    if (idxs.length === 1) {
      const mIdx = idxs[0];
      if (targets[mIdx] > 0) {
        const room = Math.max(0, targets[mIdx] - monthPaid[mIdx]);
        const add = Math.min(room, itemAmt);
        monthPaid[mIdx] += add;
        budgetLeft -= add;
      } else {
        monthPaid[mIdx] += itemAmt;
        budgetLeft -= itemAmt;
      }
    } else {
      for (const mIdx of idxs) {
        if (itemAmt <= 0 || budgetLeft <= 0) break;
        if (targets[mIdx] > 0) {
          const room = Math.max(0, targets[mIdx] - monthPaid[mIdx]);
          const add = Math.min(room, itemAmt, budgetLeft);
          monthPaid[mIdx] += add;
          itemAmt -= add;
          budgetLeft -= add;
        } else {
          const share = Math.round(itemAmt / idxs.length);
          const add = Math.min(share, itemAmt, budgetLeft);
          monthPaid[mIdx] += add;
          itemAmt -= add;
          budgetLeft -= add;
        }
      }
    }
  }

  // Distribute remaining un-tagged / overflow tuition balance sequentially Jan -> Dec
  for (let idx = 0; idx < 12 && budgetLeft > 0; idx++) {
    if (targets[idx] <= 0) continue;
    const room = Math.max(0, targets[idx] - monthPaid[idx]);
    if (room <= 0) continue;
    const add = Math.min(room, budgetLeft);
    monthPaid[idx] += add;
    budgetLeft -= add;
  }

  const months = BD_MONTH_NAMES.map((mName, idx) => {
    const target = targets[idx];
    const paidHere = monthPaid[idx];
    const dueHere = Math.max(0, target - paidHere);
    const status =
      target === 0
        ? (paidHere > 0 ? "paid" : "paid")
        : dueHere <= 0
          ? "paid"
          : paidHere > 0
            ? "partial"
            : "due";
    return {
      index: idx + 1,
      name: typeof formatMonthName === "function" ? formatMonthName(idx) : mName,
      rawName: mName,
      target,
      paid: paidHere,
      due: dueHere,
      status,
    };
  });

  const paidFullMonths = months.filter(m => m.status === "paid").length;
  const partialMonths = months.filter(m => m.status === "partial").length;
  const dueMonthsCount = months.filter(m => m.due > 0).length;

  return {
    monthlyFee,
    paidFullMonths,
    partialMonths,
    dueMonthsCount,
    months,
  };
}

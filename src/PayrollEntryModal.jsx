import React, { useState, useEffect, useMemo } from "react";
import { useLang, fmtNum } from "./i18n.js";

const PCT_OPTIONS = [0, 2, 2.5, 3, 5, 7.5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 100];

const DEDUCTION_ITEMS = [
  { key: "pf", bn: "প্রভিডেন্ট ফান্ড (Provident Fund)", en: "Provident Fund (PF)" },
  { key: "gratuity", bn: "গ্র্যাচুইটি (Gratuity)", en: "Gratuity" },
];

const ALLOWANCE_ITEMS = [
  { key: "houseRent", mode: "pct", bn: "বাড়ি ভাড়া (House Rent)", en: "House Rent" },
  { key: "medical", mode: "tk", bn: "চিকিৎসা (Medical)", en: "Medical" },
  { key: "education", mode: "tk", bn: "শিক্ষা (Education)", en: "Education" },
  { key: "uniform", mode: "tk", bn: "ইউনিফর্ম (Uniform)", en: "Uniform" },
  { key: "eid", mode: "pct", bn: "ঈদ বোনাস (Eid)", en: "Eid" },
  { key: "boishakhi", mode: "pct", bn: "বৈশাখী (Boishakhi)", en: "Boishakhi" },
  { key: "others", mode: "tk", bn: "অন্যান্য (Others)", en: "Others" },
];

const roundMoney = n => Math.round((Number(n) || 0) * 100) / 100;
const formatTk = (n, lang) => {
  const num = roundMoney(n);
  const abs = Math.abs(num);
  const str = Number.isInteger(abs)
    ? abs.toLocaleString("en-IN")
    : abs.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${num < 0 ? "-" : ""}৳ ${fmtNum(str, lang)}`;
};

function PercentFieldRow({ label, pct, amount, onPctChange, lang, L, tone = "neutral" }) {
  const numPct = Number(pct) || 0;
  const isPreset = PCT_OPTIONS.includes(numPct);
  const [customMode, setCustomMode] = useState(!isPreset && numPct !== 0);

  useEffect(() => {
    if (!PCT_OPTIONS.includes(Number(pct) || 0)) {
      setCustomMode(true);
    }
  }, [pct]);

  const handleSelectChange = e => {
    const val = e.target.value;
    if (val === "custom") {
      setCustomMode(true);
      return;
    }
    setCustomMode(false);
    onPctChange(Number(val) || 0);
  };

  return (
    <div className={`pay-item-row tone-${tone}`}>
      <div className="pay-item-label">{label}</div>
      <div className="pay-item-ctrl">
        <select
          value={customMode ? "custom" : String(numPct)}
          onChange={handleSelectChange}
          aria-label={`${label} %`}
        >
          {PCT_OPTIONS.map(p => (
            <option key={p} value={String(p)}>
              {fmtNum(p, lang)}%
            </option>
          ))}
          <option value="custom">{L("কাস্টম %", "Custom %")}</option>
        </select>
        {customMode && (
          <div className="pay-custom-wrap">
            <input
              type="number"
              min="0"
              max="500"
              step="0.1"
              value={pct}
              onChange={e => onPctChange(e.target.value === "" ? 0 : Math.max(0, Number(e.target.value) || 0))}
              placeholder="%"
            />
            <span>%</span>
          </div>
        )}
      </div>
      <div className={`pay-item-amt${amount > 0 ? " has-val" : ""}`}>
        {tone === "ded" && amount > 0 ? "− " : tone === "allow" && amount > 0 ? "+ " : ""}
        {formatTk(amount, lang)}
      </div>
    </div>
  );
}

function TakaFieldRow({ label, value, onChange, lang, onLabelClick, active, extraInput }) {
  const numVal = Math.max(0, roundMoney(Number(value) || 0));
  return (
    <div className={`pay-item-wrap${extraInput ? " is-expanded" : ""}`}>
      <div className={`pay-item-row tone-allow${onLabelClick ? " is-clickable" : ""}`}>
        {onLabelClick ? (
          <button
            type="button"
            className="pay-item-label-btn"
            onClick={onLabelClick}
            aria-expanded={!!active}
          >
            <span>{label}</span>
            <small>{active ? "▾" : "+"}</small>
          </button>
        ) : (
          <div className="pay-item-label">{label}</div>
        )}
        <div className="pay-item-ctrl">
          <div className="pay-tk-wrap">
            <span>৳</span>
            <input
              type="number"
              min="0"
              step="any"
              value={value}
              onFocus={onLabelClick ? () => { if (!active) onLabelClick(); } : undefined}
              onChange={e => onChange(e.target.value)}
              placeholder="0"
              aria-label={`${label} ৳`}
            />
          </div>
        </div>
        <div className={`pay-item-amt${numVal > 0 ? " has-val" : ""}`}>
          {numVal > 0 ? "+ " : ""}
          {formatTk(numVal, lang)}
        </div>
      </div>
      {extraInput}
    </div>
  );
}

export default function PayrollEntryModal({
  employees = [],
  salaryAdvances = [],
  defaultMonth = "",
  initial = null,
  close,
  save,
  toast,
}) {
  const { lang, L } = useLang();

  const initEmpId = initial?.empId || "";
  const [empId, setEmpId] = useState(initEmpId);
  const [month, setMonth] = useState(initial?.month || defaultMonth);
  const [basicInput, setBasicInput] = useState(() => {
    if (initial) {
      if (initial.baseBasic !== undefined && initial.baseBasic !== null) return String(initial.baseBasic);
      if (initial.basic !== undefined && initial.basic !== null) return String(initial.basic);
    }
    return "";
  });

  // Basic Salary Increment (%) & Incremented Basic Salary
  const [incrementPct, setIncrementPct] = useState(() => Number(initial?.incrementPct) || 0);
  const [incCustomMode, setIncCustomMode] = useState(() => {
    const p = Number(initial?.incrementPct) || 0;
    return p !== 0 && !PCT_OPTIONS.includes(p);
  });
  const [incBasicOverride, setIncBasicOverride] = useState(() => {
    if (!initial) return "";
    const initBase = Number(initial.baseBasic ?? initial.basic) || 0;
    const initPct = Number(initial.incrementPct) || 0;
    const savedInc = Number(initial.incrementedBasic ?? initial.basic) || 0;
    const fromPct = roundMoney(initBase + (initBase * initPct) / 100);
    if (savedInc > 0 && Math.abs(savedInc - fromPct) > 0.01 && (initPct > 0 || Number(initial.incrementAmt) > 0 || savedInc !== initBase)) {
      return String(savedInc);
    }
    return "";
  });

  // Deduction percentages
  const [dedPcts, setDedPcts] = useState(() => ({
    pf: Number(initial?.deductionBreakdown?.pfPct) || 0,
    gratuity: Number(initial?.deductionBreakdown?.gratuityPct) || 0,
  }));

  // Allowance percentages (House Rent, Eid, Boishakhi)
  const [allowPcts, setAllowPcts] = useState(() => ({
    houseRent: Number(initial?.allowanceBreakdown?.houseRentPct) || 0,
    eid: Number(initial?.allowanceBreakdown?.eidPct) || 0,
    boishakhi: Number(initial?.allowanceBreakdown?.boishakhiPct) || 0,
  }));

  // Allowance direct Taka amounts (Medical, Education, Uniform, Others)
  const [allowTks, setAllowTks] = useState(() => {
    const aB = initial?.allowanceBreakdown;
    const initBasic = Number(initial?.basic) || 0;
    const pickAmt = (amtKey, pctKey) => {
      if (aB && aB[amtKey] !== undefined && aB[amtKey] !== null && Number(aB[amtKey]) > 0) {
        return String(aB[amtKey]);
      }
      if (aB && Number(aB[pctKey]) > 0 && initBasic > 0) {
        return String(roundMoney((initBasic * Number(aB[pctKey])) / 100));
      }
      return "0";
    };
    return {
      medical: pickAmt("medicalAmt", "medicalPct"),
      education: pickAmt("educationAmt", "educationPct"),
      uniform: pickAmt("uniformAmt", "uniformPct"),
      others: pickAmt("othersAmt", "othersPct"),
    };
  });
  const [othersName, setOthersName] = useState(() => String(initial?.allowanceBreakdown?.othersName || ""));
  const [othersNameOpen, setOthersNameOpen] = useState(() =>
    !!(
      initial?.allowanceBreakdown?.othersName ||
      Number(initial?.allowanceBreakdown?.othersAmt) > 0
    )
  );

  // Advance salary (flat ৳) + auto-detected history records
  const [advanceInput, setAdvanceInput] = useState(() =>
    initial?.advanceSalary ? String(initial.advanceSalary) : "0"
  );
  const [advanceManuallyEdited, setAdvanceManuallyEdited] = useState(!!initial);

  const matchingAdvances = useMemo(() => {
    if (!empId || !month) return [];
    const safeList = Array.isArray(salaryAdvances) ? salaryAdvances : [];
    const linkedIds = new Set(Array.isArray(initial?.deductedAdvanceIds) ? initial.deductedAdvanceIds.map(String) : []);
    return safeList.filter(a => {
      if (!a || String(a.empId || "") !== String(empId)) return false;
      if (String(a.month || "") !== String(month)) return false;
      if (initial?.id && (String(a.payrollId || "") === String(initial.id) || linkedIds.has(String(a.id || "")))) {
        return true;
      }
      return a.status !== "deducted";
    });
  }, [salaryAdvances, empId, month, initial]);

  const pendingAdvanceTotal = useMemo(
    () => roundMoney(matchingAdvances.reduce((sum, a) => sum + (Number(a.amount) || 0), 0)),
    [matchingAdvances]
  );

  // Automatically fill advance deduction whenever employee or month changes on a new entry
  useEffect(() => {
    if (!empId || !month) return;
    if (!initial && !advanceManuallyEdited) {
      setAdvanceInput(pendingAdvanceTotal > 0 ? String(pendingAdvanceTotal) : "0");
    }
  }, [empId, month, pendingAdvanceTotal, initial, advanceManuallyEdited]);

  // Legacy flat deduction/allowance notice if editing an older entry without breakdown
  const hasLegacyDedOnly = !!(initial && !initial.deductionBreakdown && Number(initial.deduction) > 0);
  const hasLegacyAllowOnly = !!(initial && !initial.allowanceBreakdown && Number(initial.allowance) > 0);

  useEffect(() => {
    const onKey = e => {
      if (e.key === "Escape") close?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  const selectedEmp = useMemo(
    () => employees.find(e => e.id === empId) || null,
    [employees, empId]
  );

  const baseBasic = useMemo(() => {
    if (basicInput !== "") return Math.max(0, Number(basicInput) || 0);
    return Math.max(0, Number(selectedEmp?.salary) || 0);
  }, [basicInput, selectedEmp]);

  const effectiveBasicInfo = useMemo(() => {
    if (incBasicOverride !== "") {
      const ov = Math.max(0, roundMoney(Number(incBasicOverride) || 0));
      const diff = roundMoney(ov - baseBasic);
      const amt = diff > 0 ? diff : 0;
      const pct = baseBasic > 0 && diff > 0 ? roundMoney((diff / baseBasic) * 100) : 0;
      return {
        effectiveBasic: ov,
        incrementAmt: amt,
        incrementPct: pct,
      };
    }
    const pct = Math.max(0, Number(incrementPct) || 0);
    const amt = roundMoney((baseBasic * pct) / 100);
    return {
      effectiveBasic: roundMoney(baseBasic + amt),
      incrementAmt: amt,
      incrementPct: pct,
    };
  }, [baseBasic, incrementPct, incBasicOverride]);

  const basicSalary = effectiveBasicInfo.effectiveBasic;

  const calc = useMemo(() => {
    const pfAmt = roundMoney((basicSalary * (Number(dedPcts.pf) || 0)) / 100);
    const gratuityAmt = roundMoney((basicSalary * (Number(dedPcts.gratuity) || 0)) / 100);
    const totalDedPct = roundMoney((Number(dedPcts.pf) || 0) + (Number(dedPcts.gratuity) || 0));
    const totalDeduction = roundMoney(pfAmt + gratuityAmt);
    const restOfBasic = roundMoney(basicSalary - totalDeduction);

    const houseRentAmt = roundMoney((basicSalary * (Number(allowPcts.houseRent) || 0)) / 100);
    const eidAmt = roundMoney((basicSalary * (Number(allowPcts.eid) || 0)) / 100);
    const boishakhiAmt = roundMoney((basicSalary * (Number(allowPcts.boishakhi) || 0)) / 100);

    const medicalAmt = Math.max(0, roundMoney(Number(allowTks.medical) || 0));
    const educationAmt = Math.max(0, roundMoney(Number(allowTks.education) || 0));
    const uniformAmt = Math.max(0, roundMoney(Number(allowTks.uniform) || 0));
    const othersAmt = Math.max(0, roundMoney(Number(allowTks.others) || 0));

    const allowAmts = {
      houseRent: houseRentAmt,
      medical: medicalAmt,
      education: educationAmt,
      uniform: uniformAmt,
      eid: eidAmt,
      boishakhi: boishakhiAmt,
      others: othersAmt,
    };
    const totalAllowPct = roundMoney(
      (Number(allowPcts.houseRent) || 0) +
      (Number(allowPcts.eid) || 0) +
      (Number(allowPcts.boishakhi) || 0)
    );
    const totalAllowance = roundMoney(
      Object.values(allowAmts).reduce((sum, v) => sum + (Number(v) || 0), 0)
    );

    const totalSalary = roundMoney(restOfBasic + totalAllowance);
    const advanceSalary = Math.max(0, roundMoney(Number(advanceInput) || 0));
    const restCurrentMonthSalary = roundMoney(totalSalary - advanceSalary);

    return {
      baseBasic,
      incrementPct: effectiveBasicInfo.incrementPct,
      incrementAmt: effectiveBasicInfo.incrementAmt,
      incrementedBasic: basicSalary,
      pfAmt,
      gratuityAmt,
      totalDedPct,
      totalDeduction,
      restOfBasic,
      allowAmts,
      totalAllowPct,
      totalAllowance,
      totalSalary,
      advanceSalary,
      restCurrentMonthSalary,
    };
  }, [baseBasic, effectiveBasicInfo, basicSalary, dedPcts, allowPcts, allowTks, advanceInput]);

  const handleEmpChange = e => {
    const newId = e.target.value;
    setEmpId(newId);
    if (!initial) {
      setAdvanceManuallyEdited(false);
    }
    const found = employees.find(x => x.id === newId);
    if (found && found.salary !== undefined && found.salary !== null && !initial) {
      setBasicInput(String(found.salary));
      setIncBasicOverride("");
    }
  };

  const handleIncPctSelect = e => {
    const val = e.target.value;
    if (val === "custom") {
      setIncCustomMode(true);
      return;
    }
    setIncCustomMode(false);
    setIncBasicOverride("");
    setIncrementPct(Number(val) || 0);
  };

  const handleIncPctInput = e => {
    const raw = e.target.value;
    setIncBasicOverride("");
    setIncrementPct(raw === "" ? 0 : Math.max(0, Number(raw) || 0));
  };

  const handleIncBasicChange = e => {
    const raw = e.target.value;
    setIncBasicOverride(raw);
    if (raw === "") {
      return;
    }
    const ov = Math.max(0, Number(raw) || 0);
    const diff = ov - baseBasic;
    const nextPct = baseBasic > 0 && diff > 0 ? roundMoney((diff / baseBasic) * 100) : 0;
    setIncrementPct(nextPct);
    setIncCustomMode(nextPct !== 0 && !PCT_OPTIONS.includes(nextPct));
  };

  const handleSubmit = e => {
    e.preventDefault();
    if (!empId) {
      toast?.(L("আগে কর্মী বাছুন", "Select an employee first"), true);
      return;
    }
    save?.({
      id: initial?.id || null,
      empId,
      month: month || defaultMonth,
      basic: calc.incrementedBasic,
      baseBasic: calc.baseBasic,
      incrementPct: calc.incrementPct,
      incrementAmt: calc.incrementAmt,
      incrementedBasic: calc.incrementedBasic,
      deduction: calc.totalDeduction,
      allowance: calc.totalAllowance,
      advanceSalary: calc.advanceSalary,
      restBasic: calc.restOfBasic,
      totalSalary: calc.totalSalary,
      netPay: calc.restCurrentMonthSalary,
      deductionBreakdown: {
        pfPct: Number(dedPcts.pf) || 0,
        pfAmt: calc.pfAmt,
        gratuityPct: Number(dedPcts.gratuity) || 0,
        gratuityAmt: calc.gratuityAmt,
      },
      allowanceBreakdown: {
        houseRentPct: Number(allowPcts.houseRent) || 0,
        houseRentAmt: calc.allowAmts.houseRent,
        medicalPct: 0,
        medicalAmt: calc.allowAmts.medical,
        educationPct: 0,
        educationAmt: calc.allowAmts.education,
        uniformPct: 0,
        uniformAmt: calc.allowAmts.uniform,
        eidPct: Number(allowPcts.eid) || 0,
        eidAmt: calc.allowAmts.eid,
        boishakhiPct: Number(allowPcts.boishakhi) || 0,
        boishakhiAmt: calc.allowAmts.boishakhi,
        othersPct: 0,
        othersAmt: calc.allowAmts.others,
        othersName: othersName.trim(),
      },
      deductedAdvanceIds:
        calc.advanceSalary > 0 && matchingAdvances.length > 0
          ? matchingAdvances.map(a => String(a.id))
          : Array.isArray(initial?.deductedAdvanceIds) && calc.advanceSalary > 0
            ? initial.deductedAdvanceIds.map(String)
            : [],
    });
  };

  return (
    <div
      className="modal-bg"
      onClick={e => {
        if (e.target === e.currentTarget) close?.();
      }}
    >
      <form className="modal pay-modal-wide" onSubmit={handleSubmit} role="dialog" aria-modal="true">
        <div className="pay-modal-head">
          <div>
            <h2 style={{ margin: 0 }}>
              💵 {initial ? L("বেতন এন্ট্রি সম্পাদনা", "Edit Payroll Entry") : L("বেতন এন্ট্রি", "Payroll Entry")}
            </h2>
            <p className="sub" style={{ margin: "3px 0 0", fontSize: "13px" }}>
              {L(
                "মূল বেতনের সাথে ইনক্রিমেন্ট (%) যোগ হয়ে ইনক্রিমেন্টেড মূল বেতন তৈরি হবে; কর্তন (%) ও ভাতা (%) ইনক্রিমেন্টেড মূল বেতনের ওপর হিসাব হবে।",
                "Increment (%) adds to Base Basic Salary to form Incremented Basic Salary; Deduction (%) and Allowance (%) calculate on Incremented Basic Salary."
              )}
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={close} aria-label={L("বন্ধ করুন", "Close")}>
            ✕
          </button>
        </div>

        {/* Basic Info Grid */}
        <div className="pay-top-grid pay-top-grid-2">
          <div className="field">
            <label>{L("কর্মী", "Employee")}</label>
            <select value={empId} onChange={handleEmpChange}>
              <option value="">{L("— বাছুন —", "— Select —")}</option>
              {employees.map(emp => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                  {emp.salary ? ` (${formatTk(emp.salary, lang)})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>{L("মাস", "Month")}</label>
            <input
              type="month"
              value={month}
              onChange={e => {
                setMonth(e.target.value);
                if (!initial) setAdvanceManuallyEdited(false);
              }}
            />
          </div>
        </div>

        {/* Basic Salary & Increment Box */}
        <div className="pay-basic-inc-box">
          <div className="pay-basic-inc-head">
            <span>📈 {L("মূল বেতন ও ইনক্রিমেন্ট (Basic Salary & Increment)", "Basic Salary & Increment")}</span>
            {calc.incrementAmt > 0 || calc.incrementPct > 0 ? (
              <span className="pay-sec-total is-inc">
                + {fmtNum(calc.incrementPct, lang)}% ({formatTk(calc.incrementAmt, lang)}) → {formatTk(calc.incrementedBasic, lang)}
              </span>
            ) : (
              <span className="pay-basic-inc-hint">
                {L("ইনক্রিমেন্ট % বা ইনক্রিমেন্টেড মূল বেতন সরাসরি লিখতে পারবেন", "Enter Increment % or edit Incremented Basic directly")}
              </span>
            )}
          </div>
          <div className="pay-basic-inc-grid">
            <div className="field">
              <label>
                {L("মূল বেতন (৳) — Base Basic", "Base Basic Salary (৳)")}
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={basicInput}
                onChange={e => {
                  setBasicInput(e.target.value);
                  setIncBasicOverride("");
                }}
                placeholder={selectedEmp?.salary ? String(selectedEmp.salary) : "0"}
              />
            </div>

            <div className="field">
              <label>{L("ইনক্রিমেন্ট শতাংশ (Increment %)", "Increment (%)")}</label>
              <div className="pay-inc-pct-ctrl">
                <select
                  value={incCustomMode ? "custom" : String(PCT_OPTIONS.includes(Number(calc.incrementPct) || 0) ? (Number(calc.incrementPct) || 0) : "custom")}
                  onChange={handleIncPctSelect}
                  aria-label={L("ইনক্রিমেন্ট শতাংশ", "Increment %")}
                >
                  {PCT_OPTIONS.map(p => (
                    <option key={p} value={String(p)}>
                      {fmtNum(p, lang)}%
                    </option>
                  ))}
                  <option value="custom">{L("কাস্টম %", "Custom %")}</option>
                </select>
                {incCustomMode && (
                  <div className="pay-custom-wrap">
                    <input
                      type="number"
                      min="0"
                      max="500"
                      step="0.01"
                      value={incrementPct}
                      onChange={handleIncPctInput}
                      placeholder="%"
                    />
                    <span>%</span>
                  </div>
                )}
              </div>
              <small className="pay-inc-amt-note">
                {L("ইনক্রিমেন্ট পরিমাণ:", "Increment Amount:")}{" "}
                <b style={{ color: calc.incrementAmt > 0 ? "#0369a1" : "var(--muted)" }}>
                  {calc.incrementAmt > 0 ? `+ ${formatTk(calc.incrementAmt, lang)}` : formatTk(0, lang)}
                </b>
              </small>
            </div>

            <div className="field">
              <label>{L("ইনক্রিমেন্টেড মূল বেতন (৳)", "Incremented Basic Salary (৳)")}</label>
              <input
                type="number"
                min="0"
                step="any"
                className={calc.incrementAmt > 0 ? "is-inc-active" : undefined}
                value={incBasicOverride !== "" ? incBasicOverride : (calc.incrementedBasic || "")}
                onChange={handleIncBasicChange}
                placeholder={String(calc.baseBasic || 0)}
              />
              <small className="pay-inc-amt-note">
                {L("কর্তন ও ভাতা এই বেতনের ওপর হিসাব হবে", "Deduction & Allowance use this salary")}
              </small>
            </div>
          </div>
        </div>

        {/* Deduction & Allowance Side-by-Side */}
        <div className="pay-sections-grid">
          {/* 1. Deduction (%) */}
          <div className="pay-section pay-section-ded">
            <div className="pay-section-head">
              <span>1. {L("কর্তন — Deduction (% of Inc. Basic)", "Deduction (% of Inc. Basic)")}</span>
              <span className="pay-sec-total is-ded">
                − {formatTk(calc.totalDeduction, lang)} ({fmtNum(calc.totalDedPct, lang)}%)
              </span>
            </div>
            {hasLegacyDedOnly && (
              <div className="pay-legacy-note">
                {L(
                  `পূর্ববর্তী মোট কর্তন ছিল ${formatTk(initial.deduction, lang)} — এখন শতাংশ অনুযায়ী সেট করুন।`,
                  `Previous flat deduction was ${formatTk(initial.deduction, lang)} — set percentages below.`
                )}
              </div>
            )}
            <div className="pay-items-stack">
              {DEDUCTION_ITEMS.map(item => (
                <PercentFieldRow
                  key={item.key}
                  label={lang === "en" ? item.en : item.bn}
                  pct={dedPcts[item.key]}
                  amount={item.key === "pf" ? calc.pfAmt : calc.gratuityAmt}
                  onPctChange={val => setDedPcts(prev => ({ ...prev, [item.key]: val }))}
                  lang={lang}
                  L={L}
                  tone="ded"
                />
              ))}
            </div>
            <div className="pay-subtotal-bar">
              <span>{L("অবশিষ্ট ইনক্রিমেন্টেড মূল বেতন (Inc. Basic − Deduction %):", "Rest of Incremented Basic Salary (Inc. Basic − Deduction %):")}</span>
              <b>{formatTk(calc.restOfBasic, lang)}</b>
            </div>

            {/* 3. Advance Salary */}
            <div className="pay-advance-box">
              <div className="pay-section-head" style={{ borderBottom: "none", paddingBottom: 4, marginBottom: 4 }}>
                <span>3. {L("অগ্রিম বেতন (Advance Salary)", "Advance Salary (৳)")}</span>
                <span className="pay-sec-total is-adv">
                  − {formatTk(calc.advanceSalary, lang)}
                </span>
              </div>
              {matchingAdvances.length > 0 && (
                <div className="pay-adv-history-alert">
                  <div className="pay-adv-history-head">
                    <span>
                      🕒 {L(
                        `এই মাসে অগ্রিম বেতনের ইতিহাস (${fmtNum(matchingAdvances.length, lang)}টি):`,
                        `Advance Salary History (${matchingAdvances.length}):`
                      )}
                    </span>
                    <b>{formatTk(pendingAdvanceTotal, lang)}</b>
                  </div>
                  <div className="pay-adv-history-items">
                    {matchingAdvances.map(a => (
                      <div key={a.id} className="pay-adv-history-row">
                        <span>
                          {a.date || a.month}
                          {a.note ? ` · ${a.note}` : ""}
                        </span>
                        <b>{formatTk(a.amount, lang)}</b>
                      </div>
                    ))}
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginTop: 5, fontSize: "11px" }}>
                    <span style={{ color: "#92400e", fontWeight: 600 }}>
                      {L("✓ স্বয়ংক্রিয়ভাবে কর্তনের ঘরে বসানো হয়েছে", "✓ Auto-applied to deduction")}
                    </span>
                    {Number(advanceInput) !== pendingAdvanceTotal && (
                      <button
                        type="button"
                        className="mini-btn"
                        style={{ fontSize: "10.5px", padding: "2px 6px" }}
                        onClick={() => {
                          setAdvanceInput(String(pendingAdvanceTotal));
                          setAdvanceManuallyEdited(false);
                        }}
                      >
                        ↻ {L("পুনরায় নিন", "Re-sync")}
                      </button>
                    )}
                  </div>
                </div>
              )}
              <div className="field" style={{ margin: 0 }}>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={advanceInput}
                  onChange={e => {
                    setAdvanceInput(e.target.value);
                    setAdvanceManuallyEdited(true);
                  }}
                  placeholder="0"
                />
                <small style={{ color: "var(--muted)", fontSize: "11.5px", marginTop: 4, display: "block" }}>
                  {L(
                    "কর্মী চলতি মাসে অগ্রিম নিলে তা ইতিহাস থেকে এখানে স্বয়ংক্রিয়ভাবে দেখাবে এবং মোট বেতন থেকে বাদ যাবে।",
                    "Pending advances taken by this employee in the selected month auto-fill here and deduct from Total Salary."
                  )}
                </small>
              </div>
            </div>
          </div>

          {/* 2. Allowance (% of Incremented Basic & ৳) */}
          <div className="pay-section pay-section-allow">
            <div className="pay-section-head">
              <span>2. {L("ভাতা — Allowance (% of Inc. Basic ও ৳)", "Allowance (% of Inc. Basic & ৳)")}</span>
              <span className="pay-sec-total is-allow">
                + {formatTk(calc.totalAllowance, lang)}
              </span>
            </div>
            {hasLegacyAllowOnly && (
              <div className="pay-legacy-note">
                {L(
                  `পূর্ববর্তী মোট ভাতা ছিল ${formatTk(initial.allowance, lang)} — এখন শতাংশ / টাকা অনুযায়ী সেট করুন।`,
                  `Previous flat allowance was ${formatTk(initial.allowance, lang)} — set values below.`
                )}
              </div>
            )}
            <div className="pay-items-stack">
              {ALLOWANCE_ITEMS.map(item =>
                item.mode === "tk" ? (
                  <TakaFieldRow
                    key={item.key}
                    label={
                      item.key === "others" && othersName.trim()
                        ? `${lang === "en" ? "Others" : "অন্যান্য"}: ${othersName.trim()}`
                        : lang === "en"
                          ? item.en
                          : item.bn
                    }
                    value={allowTks[item.key]}
                    onChange={val => setAllowTks(prev => ({ ...prev, [item.key]: val }))}
                    lang={lang}
                    onLabelClick={
                      item.key === "others"
                        ? () => setOthersNameOpen(prev => !prev)
                        : undefined
                    }
                    active={item.key === "others" ? othersNameOpen : false}
                    extraInput={
                      item.key === "others" && othersNameOpen ? (
                        <div className="pay-others-name-box">
                          <label>{L("খাতের নাম (Head Name)", "Allowance Head Name")}</label>
                          <input
                            type="text"
                            value={othersName}
                            onChange={e => setOthersName(e.target.value)}
                            placeholder={L("যেমন: টিফিন ভাতা / যাতায়াত / বিশেষ বোনাস", "e.g. Tiffin / Conveyance / Special Bonus")}
                          />
                        </div>
                      ) : null
                    }
                  />
                ) : (
                  <PercentFieldRow
                    key={item.key}
                    label={lang === "en" ? item.en : item.bn}
                    pct={allowPcts[item.key]}
                    amount={calc.allowAmts[item.key]}
                    onPctChange={val => setAllowPcts(prev => ({ ...prev, [item.key]: val }))}
                    lang={lang}
                    L={L}
                    tone="allow"
                  />
                )
              )}
            </div>
            <div className="pay-subtotal-bar is-allow">
              <span>{L("মোট বেতন (Rest of Inc. Basic + Allowance):", "Total Salary (Rest of Inc. Basic + Allowance):")}</span>
              <b>{formatTk(calc.totalSalary, lang)}</b>
            </div>
          </div>
        </div>

        {/* Live 2-Step Formula Salary Calculation Summary */}
        <div className="pay-formula-panel">
          <div className="pay-formula-row">
            <span className="pay-formula-badge">1</span>
            <div className="pay-summary-strip pay-summary-inline">
              <div className="pay-sum-step">
                <small>{L("মূল বেতন (Basic)", "Basic")}</small>
                <b>{formatTk(calc.baseBasic, lang)}</b>
              </div>
              <span className="pay-sum-op">+</span>
              <div className="pay-sum-step is-inc">
                <small>{L("ইনক্রিমেন্ট", "Increment")} ({fmtNum(calc.incrementPct, lang)}%)</small>
                <b>{formatTk(calc.incrementAmt, lang)}</b>
              </div>
              <span className="pay-sum-op">=</span>
              <div className="pay-sum-step is-inc-total">
                <small>{L("ইনক্রিমেন্টেড মূল বেতন", "Incremented Basic Salary")}</small>
                <b>{formatTk(calc.incrementedBasic, lang)}</b>
              </div>
              <span className="pay-sum-op">−</span>
              <div className="pay-sum-step is-ded">
                <small>{L("কর্তন", "Deduction")} ({fmtNum(calc.totalDedPct, lang)}%)</small>
                <b>{formatTk(calc.totalDeduction, lang)}</b>
              </div>
              <span className="pay-sum-op">=</span>
              <div className="pay-sum-step is-rest-inc">
                <small>{L("অবশিষ্ট ইনক্রিমেন্টেড মূল বেতন", "Rest of Incremented Basic Salary")}</small>
                <b>{formatTk(calc.restOfBasic, lang)}</b>
              </div>
            </div>
          </div>

          <div className="pay-formula-row">
            <span className="pay-formula-badge is-step2">2</span>
            <div className="pay-summary-strip pay-summary-inline">
              <div className="pay-sum-step is-rest-inc">
                <small>{L("অবশিষ্ট ইনক্রিমেন্টেড মূল", "Rest of Incremented Basic Salary")}</small>
                <b>{formatTk(calc.restOfBasic, lang)}</b>
              </div>
              <span className="pay-sum-op">+</span>
              <div className="pay-sum-step is-allow">
                <small>{L("ভাতা (ইনক্রি. মূলের ওপর)", "Allowance (% of Inc. Basic + ৳)")}</small>
                <b>{formatTk(calc.totalAllowance, lang)}</b>
              </div>
              <span className="pay-sum-op">=</span>
              <div className="pay-sum-step">
                <small>{L("মোট বেতন (Total Salary)", "Total Salary")}</small>
                <b>{formatTk(calc.totalSalary, lang)}</b>
              </div>
              <span className="pay-sum-op">−</span>
              <div className="pay-sum-step is-adv">
                <small>{L("অগ্রিম বেতন (Advance)", "Advance Salary")}</small>
                <b>{formatTk(calc.advanceSalary, lang)}</b>
              </div>
              <span className="pay-sum-op">=</span>
              <div className="pay-sum-step is-net">
                <small>{L("চলতি মাসের অবশিষ্ট বেতন", "Rest of Current Month's Salary")}</small>
                <b>{formatTk(calc.restCurrentMonthSalary, lang)}</b>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="pay-modal-actions">
          <button type="submit" className="btn btn-brand" style={{ flex: 1 }}>
            {initial ? L("আপডেট করুন", "Update Payroll") : L("সংরক্ষণ করুন", "Save")}
          </button>
          <button type="button" className="btn btn-ghost" onClick={close}>
            {L("বাতিল", "Cancel")}
          </button>
        </div>
      </form>
    </div>
  );
}

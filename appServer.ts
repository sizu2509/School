import express from "express";
import type { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

import {
  loadDotEnvFile,
  getSupabaseConfig,
  getSupabaseStatus,
  loadPublicSnapshot,
  loadFullSnapshot,
  syncSlicesToSupabase,
  createPublicAdmissionInSupabase,
  uploadMediaToSupabase,
  addMediaLinkToSupabase,
  deleteMediaFromSupabase,
  registerSseClient,
  loadMasterAuthFromSupabase,
  saveMasterAuthToSupabase,
  deleteMasterAuthFromSupabase,
  loadDeveloperAuthFromSupabase,
  saveDeveloperAuthToSupabase,
  loadSessionSecretFromSupabase,
  saveSessionSecretToSupabase,
  loadStudentAuthMapFromSupabase,
  saveStudentAuthMapToSupabase,
  loadAdmissionByIdFromSupabase,
  loadStudentFeePaymentsFromSupabase,
  saveStudentFeePaymentsToSupabase,
  uploadFeeReceiptImageToSupabase,
  enrichPaymentHistoryWithReceipts,
  loadStudentScopedBundleFromSupabase,
  loadRecruitmentApplicationsFromSupabase,
  saveRecruitmentApplicationsToSupabase,
  uploadRecruitmentAssetToSupabase,
  deleteRecruitmentStorageFilesFromSupabase,
  loadStaffAccountsFromSupabase,
  saveStaffAccountsToSupabase,
  uploadStaffAccountPhotoToSupabase,
  deleteStaffAccountPhotoFromSupabase,
  DEV_SETTING_KEYS,
  DEFAULT_DEV_PROFILE,
  sanitizeDeveloperProfile,
  loadDeveloperProfileFromSupabase,
  saveDeveloperProfileToSupabase,
  LEADERSHIP_PROFILE_KEYS,
  DEFAULT_LEADERSHIP_PROFILES,
  sanitizeLeadershipProfiles,
  loadLeadershipProfilesFromSupabase,
  saveLeadershipProfilesToSupabase,
  SITE_BRANDING_KEYS,
  DEFAULT_SITE_BRANDING,
  sanitizeSiteBranding,
  loadSiteBrandingFromSupabase,
  saveSiteBrandingToSupabase,
  uploadFaviconToSupabase,
  deleteDeveloperAuthFromSupabase,
  loadCredentialVaultFromSupabase,
  saveCredentialVaultToSupabase,
  renameStudentUserIdInSupabase,
  broadcastSchoolUpdate,
  registerPublicCacheInvalidator,
  sanitizePublicYearState,
  ensure2026TenFullInfoSeedInSupabase,
  type SiteBillingControl,
  DEFAULT_SITE_BILLING_CONTROL,
  sanitizeSiteBillingControl,
  loadSiteBillingControlFromSupabase,
  saveSiteBillingControlToSupabase,
  type AuditLogEntry,
  sanitizeAuditLogEntry,
  sanitizeAuditLogs,
  loadAuditLogsFromSupabase,
  saveAuditLogsToSupabase,
  type LiveChatConfig,
  type LiveChatMessage,
  type LiveChatThread,
  type LiveChatStore,
  DEFAULT_LIVE_CHAT_CONFIG,
  sanitizeLiveChatConfig,
  sanitizeLiveChatStore,
  loadLiveChatStoreFromSupabase,
  saveLiveChatStoreToSupabase,
  type StudentAuthEntry,
  type StudentFeePaymentEntry,
  type RecruitmentEducationItem,
  type RecruitmentExperienceItem,
  type RecruitmentApplicationEntry,
  type StaffAuthAccount,
  type StaffPermissionLevel,
  type CredentialVaultData,
} from "./supabaseSync.ts";
import {
  DEFAULT_TENANT_ID,
  normalizeTenantId,
  isValidCustomTenantId,
  isDefaultTenant,
  sanitizePublicTenantSummary,
  loadTenantRegistry,
  saveTenantRegistry,
  findTenantEntry,
  createEmptyTenantData,
  loadTenantData,
  saveTenantData,
  loadTenantStaffAccounts,
  saveTenantStaffAccounts,
  loadTenantStudentAuthMap,
  saveTenantStudentAuthMap,
  loadTenantLiveChatStore,
  saveTenantLiveChatStore,
  loadTenantAuditLogs,
  saveTenantAuditLogs,
  deleteTenantStorage,
  renameTenantStorage,
  applyTenantSyncChanges,
  buildPublicTenantSnapshot,
  computeTenantStats,
  buildSanitizedBackupPayload,
  type TenantRegistryEntry,
  type PublicTenantSummary,
} from "./tenantStore.ts";
import {
  buildTenFullInfoStudentsData,
  yearSnapshotNeeds2026TenFullInfoSeed,
} from "./src/studentSeedUtils.js";

loadDotEnvFile(path.resolve(process.cwd(), ".env"));

const ALL_MODULES = [
  "dashboard",
  "students",
  "teachers",
  "classes",
  "attendance",
  "results",
  "exam-seat-plan",
  "question-bank",
  "fees",
  "notices",
  "circulars",
  "homework",
  "routine",
  "library",
  "transport",
  "admissions",
  "recruitment",
  "media",
  "achievements",
  "employees",
  "staff-ids",
  "departments",
  "office-attendance",
  "leaves",
  "payroll",
  "tasks",
  "expenses",
  "student-costs",
  "financial-accounts",
  "office-docs",
  "live-chat",
  "multi-client",
  "audit-logs",
  "settings",
];

const STAFF_ASSIGNABLE_MODULES = ALL_MODULES.filter(
  (m) => m !== "staff-ids" && m !== "audit-logs" && m !== "multi-client"
);
const STAFF_ASSIGNABLE_SET = new Set(STAFF_ASSIGNABLE_MODULES);
const VALID_PERM_LEVELS = new Set<StaffPermissionLevel>([
  "view",
  "view_edit",
  "view_edit_delete",
]);

const DASHBOARD_WIDGET_IDS = [
  "stu",
  "tch",
  "col",
  "due",
  "cls",
  "emp",
  "sub",
  "adm",
  "lib",
  "exp",
  "trn",
  "chart_class",
  "gauge_fee",
  "gauge_att",
  "shortcuts",
];
const DASHBOARD_WIDGET_SET = new Set(DASHBOARD_WIDGET_IDS);

function sanitizeDashboardWidgets(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const id = String(item || "").trim();
    if (DASHBOARD_WIDGET_SET.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

function buildRestrictedDashboardCounts(
  u: AuthUser,
  source: {
    employees?: unknown;
    admissions?: unknown;
    expenses?: unknown;
  }
): Record<string, number> | undefined {
  if (!u || u.role === "student" || u.via !== "staff") return undefined;
  if (!u.modulePermissions || !u.modulePermissions.dashboard) return undefined;
  const widgetSet = Array.isArray(u.dashboardWidgets) ? new Set(u.dashboardWidgets) : null;
  if (!widgetSet) return undefined;
  const counts: Record<string, number> = {};
  if (widgetSet.has("emp")) {
    counts.employeeCount = Array.isArray(source.employees) ? source.employees.length : 0;
  }
  if (widgetSet.has("adm")) {
    const adms = Array.isArray(source.admissions) ? (source.admissions as Record<string, unknown>[]) : [];
    counts.pendingAdmissionsCount = adms.filter((a) => a && a.status === "pending").length;
  }
  if (widgetSet.has("exp")) {
    const exps = Array.isArray(source.expenses) ? (source.expenses as Record<string, unknown>[]) : [];
    counts.officeExpTotal = exps.reduce((sum, e) => sum + (Number(e?.amount) || 0), 0);
  }
  return Object.keys(counts).length > 0 ? counts : undefined;
}

function sanitizeModulePermissions(raw: unknown): Record<string, StaffPermissionLevel> {
  const out: Record<string, StaffPermissionLevel> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const mod = String(k || "").trim();
    if (!STAFF_ASSIGNABLE_SET.has(mod)) continue;
    const lvl = String(v || "").trim() as StaffPermissionLevel;
    if (VALID_PERM_LEVELS.has(lvl)) {
      out[mod] = lvl;
    }
  }
  return out;
}

const STUDENT_MODULES = [
  "dashboard",
  "notices",
  "circulars",
  "homework",
  "routine",
  "results",
  "library",
  "transport",
  "achievements",
];

const MASTER_ADMIN_EMAIL = (
  process.env.MASTER_ADMIN_EMAIL || "sizu111@gmail.com"
)
  .trim()
  .toLowerCase();

const AUTH_DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), ".school-management-data")
  : path.resolve(process.cwd(), ".data");
const AUTH_STORE_FILE = path.join(AUTH_DATA_DIR, "master-auth.json");
const DEVELOPER_AUTH_FILE = path.join(AUTH_DATA_DIR, "developer-auth.json");
const STUDENT_AUTH_FILE = path.join(AUTH_DATA_DIR, "student-auth.json");
const STUDENT_FEE_PAYMENTS_FILE = path.join(AUTH_DATA_DIR, "student-fee-payments.json");
const RECRUITMENT_FILE = path.join(AUTH_DATA_DIR, "recruitment-applications.json");
const STAFF_AUTH_FILE = path.join(AUTH_DATA_DIR, "staff-auth.json");
const LOCAL_ADMISSIONS_FILE = path.join(AUTH_DATA_DIR, "local-admissions.json");
const DEVELOPER_PROFILE_FILE = path.join(AUTH_DATA_DIR, "developer-profile.json");
const LEADERSHIP_PROFILES_FILE = path.join(AUTH_DATA_DIR, "leadership-profiles.json");
const SITE_BRANDING_FILE = path.join(AUTH_DATA_DIR, "site-branding.json");
const CREDENTIAL_VAULT_FILE = path.join(AUTH_DATA_DIR, "credential-vault.json");
const SITE_BILLING_CONTROL_FILE = path.join(AUTH_DATA_DIR, "site-billing-control.json");
const AUDIT_LOGS_FILE = path.join(AUTH_DATA_DIR, "audit-logs.json");
const STAFF_ARCHIVE_FILE = path.join(AUTH_DATA_DIR, "staff-recycle-archive.json");
const LIVE_CHAT_FILE = path.join(AUTH_DATA_DIR, "live-chat.json");

interface ClaimedMaster {
  email: string;
  salt: string;
  hash: string;
}

interface PersistedAuthStore {
  email?: string;
  salt?: string;
  hash?: string;
  sessionSecret?: string;
  updatedAt?: string;
}

function readAuthStore(): PersistedAuthStore {
  try {
    if (!fs.existsSync(AUTH_STORE_FILE)) return {};
    const raw = fs.readFileSync(AUTH_STORE_FILE, "utf8");
    const parsed = JSON.parse(raw) as PersistedAuthStore;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeAuthStore(store: PersistedAuthStore): void {
  fs.mkdirSync(AUTH_DATA_DIR, { recursive: true });
  fs.writeFileSync(AUTH_STORE_FILE, JSON.stringify(store, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as T;
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonFile(filePath: string, data: unknown): void {
  try {
    fs.mkdirSync(AUTH_DATA_DIR, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), {
      encoding: "utf8",
      mode: 0o600,
    });
  } catch {
    // Ignore read-only filesystem errors on serverless platforms
  }
}

const initialStore = readAuthStore();
let cachedSessionSecret =
  (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : "") ||
  (typeof initialStore.sessionSecret === "string" && initialStore.sessionSecret.length >= 32
    ? initialStore.sessionSecret
    : "");
let sessionSecretPromise: Promise<string> | null = null;

async function resolveSessionSecret(): Promise<string> {
  if (cachedSessionSecret && cachedSessionSecret.length >= 16) {
    return cachedSessionSecret;
  }
  if (sessionSecretPromise) return sessionSecretPromise;

  sessionSecretPromise = (async () => {
    try {
      const store = readAuthStore();
      if (typeof store.sessionSecret === "string" && store.sessionSecret.length >= 32) {
        cachedSessionSecret = store.sessionSecret;
        return cachedSessionSecret;
      }

      if (getSupabaseConfig().configured) {
        const fromDb = await loadSessionSecretFromSupabase();
        if (fromDb && fromDb.length >= 32) {
          cachedSessionSecret = fromDb;
          try {
            writeAuthStore({
              ...store,
              sessionSecret: fromDb,
              updatedAt: new Date().toISOString(),
            });
          } catch {
            // Ignore read-only FS
          }
          return cachedSessionSecret;
        }
      }

      const generated = crypto.randomBytes(32).toString("hex");
      cachedSessionSecret = generated;
      try {
        writeAuthStore({
          ...store,
          sessionSecret: generated,
          updatedAt: new Date().toISOString(),
        });
      } catch {
        // Ignore read-only FS
      }
      if (getSupabaseConfig().configured) {
        await saveSessionSecretToSupabase(generated);
      }
      return cachedSessionSecret;
    } finally {
      sessionSecretPromise = null;
    }
  })();

  return sessionSecretPromise;
}

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

interface AuthUser {
  id: string;
  role: "master" | "developer" | "admin" | "student";
  year?: string;
  name?: string;
  designation?: string;
  phone?: string;
  photoUrl?: string;
  admissionId?: string;
  linkedStudentId?: string;
  cls?: string;
  section?: string;
  isSuper: boolean;
  isMasterAdmin: boolean;
  allowedModules: string[];
  modulePermissions?: Record<string, StaffPermissionLevel>;
  dashboardWidgets?: string[];
  via: string;
  tenantId?: string;
  tenantName?: string;
  isPlatformOwner?: boolean;
}

interface TokenPayload extends AuthUser {
  jti: string;
  iat: number;
  exp: number;
}

interface AuthedRequest extends Request {
  authUser?: TokenPayload;
}

let claimedMaster: ClaimedMaster | null =
  typeof initialStore.email === "string" &&
  initialStore.email.trim().includes("@") &&
  typeof initialStore.salt === "string" &&
  typeof initialStore.hash === "string" &&
  initialStore.salt &&
  initialStore.hash
    ? {
        email: initialStore.email.trim().toLowerCase(),
        salt: initialStore.salt,
        hash: initialStore.hash,
      }
    : null;
const revokedTokens = new Set<string>();
const revokedStaffBefore = new Map<string, number>();
let revokedMasterBefore = 0;
let revokedDeveloperBefore = 0;

function getEnvMasterPassword(): string {
  return (process.env.MASTER_ADMIN_PASSWORD || "").trim();
}

function getEnvDeveloperEmail(): string {
  return (process.env.DEVELOPER_EMAIL || "").trim().toLowerCase();
}

function getEnvDeveloperPassword(): string {
  return (process.env.DEVELOPER_PASSWORD || "").trim();
}

const initialDevStore = readJsonFile<Partial<ClaimedMaster>>(DEVELOPER_AUTH_FILE, {});
let claimedDeveloper: ClaimedMaster | null =
  typeof initialDevStore.email === "string" &&
  initialDevStore.email.trim() &&
  typeof initialDevStore.salt === "string" &&
  typeof initialDevStore.hash === "string" &&
  initialDevStore.salt &&
  initialDevStore.hash
    ? {
        email: initialDevStore.email.trim().toLowerCase(),
        salt: initialDevStore.salt,
        hash: initialDevStore.hash,
      }
    : null;
let developerSetupInFlight = false;

async function resolveClaimedDeveloper(): Promise<ClaimedMaster | null> {
  const envEmail = getEnvDeveloperEmail();
  if (claimedDeveloper && (!envEmail || claimedDeveloper.email === envEmail)) {
    return claimedDeveloper;
  }

  const store = readJsonFile<Partial<ClaimedMaster>>(DEVELOPER_AUTH_FILE, {});
  if (
    typeof store.email === "string" &&
    store.email.trim() &&
    typeof store.salt === "string" &&
    typeof store.hash === "string" &&
    store.salt &&
    store.hash
  ) {
    const cleanEmail = store.email.trim().toLowerCase();
    if (!envEmail || cleanEmail === envEmail) {
      claimedDeveloper = {
        email: cleanEmail,
        salt: store.salt,
        hash: store.hash,
      };
      return claimedDeveloper;
    }
  }

  const fromDb = await loadDeveloperAuthFromSupabase(envEmail);
  if (fromDb) {
    claimedDeveloper = fromDb;
    writeJsonFile(DEVELOPER_AUTH_FILE, {
      email: fromDb.email,
      salt: fromDb.salt,
      hash: fromDb.hash,
      updatedAt: new Date().toISOString(),
    });
    return claimedDeveloper;
  }

  return null;
}

async function resolveClaimedMaster(): Promise<ClaimedMaster | null> {
  if (claimedMaster) return claimedMaster;

  const store = readAuthStore();
  if (
    typeof store.email === "string" &&
    store.email.trim().includes("@") &&
    typeof store.salt === "string" &&
    typeof store.hash === "string" &&
    store.salt &&
    store.hash
  ) {
    claimedMaster = {
      email: store.email.trim().toLowerCase(),
      salt: store.salt,
      hash: store.hash,
    };
    return claimedMaster;
  }

  const fromDb = await loadMasterAuthFromSupabase("");
  if (fromDb) {
    claimedMaster = fromDb;
    const secret = await resolveSessionSecret();
    try {
      writeAuthStore({
        email: fromDb.email,
        salt: fromDb.salt,
        hash: fromDb.hash,
        sessionSecret: secret,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      // Ignore read-only filesystem errors on serverless platforms (e.g. Vercel)
    }
    return claimedMaster;
  }

  return null;
}

async function resolveActiveMasterEmail(): Promise<string> {
  const m = await resolveClaimedMaster();
  return m?.email || MASTER_ADMIN_EMAIL;
}

async function resolveCredentialVault(): Promise<CredentialVaultData> {
  const localVault = readJsonFile<CredentialVaultData>(CREDENTIAL_VAULT_FILE, {});
  if (getSupabaseConfig().configured) {
    const dbVault = await loadCredentialVaultFromSupabase();
    if (dbVault && (dbVault.masterEncPassword || dbVault.developerEncPassword)) {
      const merged: CredentialVaultData = {
        masterEncPassword: dbVault.masterEncPassword || localVault.masterEncPassword || "",
        developerEncPassword: dbVault.developerEncPassword || localVault.developerEncPassword || "",
        updatedAt: dbVault.updatedAt || localVault.updatedAt || "",
      };
      writeJsonFile(CREDENTIAL_VAULT_FILE, merged);
      return merged;
    }
  }
  return localVault || {};
}

async function updateCredentialVault(patch: Partial<CredentialVaultData>): Promise<void> {
  const current = await resolveCredentialVault();
  const next: CredentialVaultData = {
    masterEncPassword:
      patch.masterEncPassword !== undefined ? patch.masterEncPassword : current.masterEncPassword || "",
    developerEncPassword:
      patch.developerEncPassword !== undefined ? patch.developerEncPassword : current.developerEncPassword || "",
    updatedAt: new Date().toISOString(),
  };
  writeJsonFile(CREDENTIAL_VAULT_FILE, next);
  if (getSupabaseConfig().configured) {
    await saveCredentialVaultToSupabase(next);
  }
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

function hashPasswordAsync(password: string): Promise<{ salt: string; hash: string }> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString("hex");
    crypto.scrypt(password, salt, 64, (err, derived) => {
      if (err) return reject(err);
      resolve({ salt, hash: derived.toString("hex") });
    });
  });
}

function getStudentCredCipherKey(secret: string): Buffer {
  return crypto.createHash("sha256").update("stu-cred:" + secret, "utf8").digest();
}

function encryptStudentPassword(plain: string, secret: string): string {
  const clean = String(plain || "");
  if (!clean) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getStudentCredCipherKey(secret), iv);
  const encrypted = Buffer.concat([cipher.update(clean, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

function decryptStudentPassword(encStr: string | undefined, secret: string): string {
  if (!encStr || typeof encStr !== "string") return "";
  try {
    const parts = encStr.split(":");
    if (parts.length !== 3) return "";
    const [ivHex, tagHex, dataHex] = parts;
    const iv = Buffer.from(ivHex, "hex");
    const tag = Buffer.from(tagHex, "hex");
    const data = Buffer.from(dataHex, "hex");
    if (iv.length !== 12 || tag.length !== 16 || data.length === 0) return "";
    const decipher = crypto.createDecipheriv("aes-256-gcm", getStudentCredCipherKey(secret), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

function verifyScryptPassword(
  password: string,
  salt: string,
  expectedHashHex: string
): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHashHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyConstantTimeString(candidate: string, expected: string): boolean {
  const a = crypto.createHash("sha256").update(candidate, "utf8").digest();
  const b = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

const CLS_CODE_MAP: Record<string, string> = {
  "প্লে": "PL",
  "নার্সারি": "NR",
  "কেজি": "KG",
  "প্রথম": "01",
  "দ্বিতীয়": "02",
  "তৃতীয়": "03",
  "চতুর্থ": "04",
  "পঞ্চম": "05",
  "ষষ্ঠ": "06",
  "সপ্তম": "07",
  "অষ্টম": "08",
  "নবম": "09",
  "দশম": "10",
};

const SEC_CODE_MAP: Record<string, string> = {
  "ক": "A",
  "খ": "B",
  "গ": "C",
  "ঘ": "D",
  "ঙ": "E",
  "বিজ্ঞান": "SCI",
  "মানবিক": "HUM",
  "ব্যবসায় শিক্ষা": "BUS",
};

function normalizeAsciiYearServer(y: string): string {
  const bnDigits = "০১২৩৪৫৬৭৮৯";
  return String(y || "2026")
    .replace(/[০-৯]/g, (ch) => String(bnDigits.indexOf(ch)))
    .replace(/\D/g, "")
    .slice(0, 4) || "2026";
}

function generateUniqueStudentUserId(
  requestedId: string,
  year: string,
  cls: string,
  section: string,
  existingMap: Record<string, StudentAuthEntry>
): string {
  const cleanReq = requestedId
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");
  if (cleanReq && !existingMap[cleanReq]) {
    return cleanReq;
  }
  const yrShort = normalizeAsciiYearServer(year).slice(-2);
  const clsCode = CLS_CODE_MAP[cls.trim()] || cls.trim().replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 3) || "ST";
  const secCode = SEC_CODE_MAP[section.trim()] || section.trim().replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 3) || "A";
  for (let i = 0; i < 30; i++) {
    const rnd = String(1000 + crypto.randomInt(0, 9000));
    const candidate = `${yrShort}-${clsCode}${secCode}-${rnd}`;
    if (!existingMap[candidate]) return candidate;
  }
  return `${yrShort}-${clsCode}${secCode}-${crypto.randomUUID().slice(0, 5).toUpperCase()}`;
}

async function resolveStudentAuthMap(): Promise<Record<string, StudentAuthEntry>> {
  const localMap = readJsonFile<Record<string, StudentAuthEntry>>(STUDENT_AUTH_FILE, {});
  if (getSupabaseConfig().configured) {
    const dbMap = await loadStudentAuthMapFromSupabase();
    return { ...localMap, ...dbMap };
  }
  return localMap;
}

async function persistStudentAuthMap(authMap: Record<string, StudentAuthEntry>): Promise<void> {
  writeJsonFile(STUDENT_AUTH_FILE, authMap);
  if (getSupabaseConfig().configured) {
    await saveStudentAuthMapToSupabase(authMap);
  }
}

let seededStudentAuthPromise: Promise<void> | null = null;

export async function ensureSeededStudentAuthEntriesOnce(seedSource?: {
  admissions?: unknown;
  students?: unknown;
  yearState?: unknown;
}): Promise<void> {
  if (seededStudentAuthPromise) {
    await seededStudentAuthPromise;
    return;
  }

  seededStudentAuthPromise = (async () => {
    try {
      const localStore = readLocalSchoolStore();
      const rawAdms = Array.isArray(seedSource?.admissions)
        ? (seedSource!.admissions as Record<string, unknown>[])
        : localStore.admissions;
      const rawStus = Array.isArray(seedSource?.students)
        ? (seedSource!.students as Record<string, unknown>[])
        : localStore.students;
      const rawYs =
        seedSource?.yearState && typeof seedSource.yearState === "object"
          ? (seedSource.yearState as Record<string, unknown>)
          : localStore.yearState && typeof localStore.yearState === "object"
          ? (localStore.yearState as Record<string, unknown>)
          : {};
      const yearSnaps =
        rawYs.yearSnapshots && typeof rawYs.yearSnapshots === "object"
          ? (rawYs.yearSnapshots as Record<string, Record<string, unknown>>)
          : {};

      const candidateByUid = new Map<
        string,
        {
          userId: string;
          admissionId: string;
          linkedStudentId: string;
          name: string;
          cls: string;
          section: string;
          year: string;
        }
      >();

      const collectList = (list: unknown, fallbackYear: string) => {
        if (!Array.isArray(list)) return;
        for (const item of list as Record<string, unknown>[]) {
          if (!item || typeof item !== "object") continue;
          const suid = String(item.studentUserId || "").trim().toUpperCase();
          if (!suid) continue;
          const isStu = item.roll !== undefined && item.admissionId !== undefined;
          const prev = candidateByUid.get(suid);
          const admissionId = String(
            isStu ? item.admissionId || "" : item.id || prev?.admissionId || ""
          );
          const linkedStudentId = String(
            isStu ? item.id || "" : item.linkedStudentId || prev?.linkedStudentId || ""
          );
          candidateByUid.set(suid, {
            userId: suid,
            admissionId: admissionId || prev?.admissionId || "",
            linkedStudentId: linkedStudentId || prev?.linkedStudentId || "",
            name: String(item.name || prev?.name || ""),
            cls: String(item.cls || prev?.cls || ""),
            section: String(item.section || prev?.section || "ক"),
            year: String(item.year || prev?.year || fallbackYear),
          });
        }
      };

      collectList(rawAdms, "2026");
      collectList(rawStus, "2026");
      for (const [yrKey, snapObj] of Object.entries(yearSnaps)) {
        if (!snapObj || typeof snapObj !== "object") continue;
        collectList(snapObj.admissions, yrKey);
        collectList(snapObj.students, yrKey);
      }

      if (candidateByUid.size === 0) return;

      const authMap = await resolveStudentAuthMap();
      const missing: Array<{
        userId: string;
        admissionId: string;
        linkedStudentId: string;
        name: string;
        cls: string;
        section: string;
        year: string;
        password: string;
      }> = [];

      for (const rec of candidateByUid.values()) {
        if (!authMap[rec.userId]) {
          const tail = rec.userId.split("-").pop() || "1001";
          missing.push({ ...rec, password: `stu${tail}` });
        }
      }

      if (missing.length === 0) return;

      const nowIso = new Date().toISOString();
      const sessionSecret = await resolveSessionSecret();
      const BATCH_SIZE = 16;
      for (let i = 0; i < missing.length; i += BATCH_SIZE) {
        const chunk = missing.slice(i, i + BATCH_SIZE);
        const hashedChunk = await Promise.all(
          chunk.map(async (m) => {
            const { salt, hash } = await hashPasswordAsync(m.password);
            return {
              userId: m.userId,
              salt,
              hash,
              encPassword: encryptStudentPassword(m.password, sessionSecret),
              admissionId: m.admissionId,
              linkedStudentId: m.linkedStudentId,
              name: m.name,
              cls: m.cls,
              section: m.section,
              year: m.year,
              createdAt: nowIso,
            } as StudentAuthEntry;
          })
        );
        for (const entry of hashedChunk) {
          authMap[entry.userId] = entry;
        }
      }

      await persistStudentAuthMap(authMap);
    } catch {
      // Allow retry if transient error occurred
    } finally {
      seededStudentAuthPromise = null;
    }
  })();

  await seededStudentAuthPromise;
}

function buildAdminStudentPasswordsMap(
  authMap: Record<string, StudentAuthEntry>,
  secret: string
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [uid, entry] of Object.entries(authMap)) {
    if (!entry || typeof entry.encPassword !== "string" || !entry.encPassword) continue;
    const dec = decryptStudentPassword(entry.encPassword, secret);
    if (dec) {
      out[uid.trim().toUpperCase()] = dec;
    }
  }
  return out;
}

interface LocalSchoolStore {
  settings?: Record<string, unknown>;
  classes?: Record<string, unknown>[];
  subjects?: Record<string, unknown>[];
  teachers?: Record<string, unknown>[];
  notices?: Record<string, unknown>[];
  books?: Record<string, unknown>[];
  routes?: Record<string, unknown>[];
  costTypes?: Record<string, unknown>[];
  admissions: Record<string, unknown>[];
  students: Record<string, unknown>[];
  studentCosts: Record<string, unknown>[];
  paymentHistory: Record<string, unknown>[];
  financialAccounts?: Record<string, unknown>[];
  attendance?: Record<string, unknown>;
  attendanceTimes?: Record<string, unknown>;
  attendanceLeaveTimes?: Record<string, unknown>;
  results: Record<string, unknown>;
  loans?: Record<string, unknown>[];
  departments?: Record<string, unknown>[];
  employees?: Record<string, unknown>[];
  officeAttendance?: Record<string, unknown>;
  officeAttendanceTimes?: Record<string, unknown>;
  officeAttendanceLeaveTimes?: Record<string, unknown>;
  leaves?: Record<string, unknown>[];
  payroll?: Record<string, unknown>[];
  salaryAdvances?: Record<string, unknown>[];
  tasks?: Record<string, unknown>[];
  expenses?: Record<string, unknown>[];
  officeDocs?: Record<string, unknown>[];
  media?: Record<string, unknown>[];
  routine?: Record<string, unknown>;
  homework?: Record<string, unknown>[];
  questionBank?: Record<string, unknown>[];
  circulars?: Record<string, unknown>[];
  achievements?: Record<string, unknown>[];
  yearState?: Record<string, unknown>;
  seed2026Done?: boolean;
}

function readLocalSchoolStore(): LocalSchoolStore {
  return readJsonFile<LocalSchoolStore>(LOCAL_ADMISSIONS_FILE, {
    settings: {},
    admissions: [],
    students: [],
    studentCosts: [],
    paymentHistory: [],
    financialAccounts: [],
    results: {},
  });
}

function writeLocalSchoolStore(store: LocalSchoolStore): void {
  writeJsonFile(LOCAL_ADMISSIONS_FILE, store);
}

let server2026SeedDone = false;
let server2026SeedPromise: Promise<void> | null = null;

async function ensureServer2026StudentsSeededOnce(): Promise<void> {
  if (server2026SeedDone) return;
  if (server2026SeedPromise) {
    await server2026SeedPromise;
    return;
  }

  server2026SeedPromise = (async () => {
    try {
      const sbCfg = getSupabaseConfig();
      if (sbCfg.configured) {
        const seedRes = await ensure2026TenFullInfoSeedInSupabase();
        if (!seedRes.ok) {
          return;
        }
        const localStore = readLocalSchoolStore();
        const localYs =
          localStore.yearState && typeof localStore.yearState === "object"
            ? (localStore.yearState as Record<string, unknown>)
            : {};
        const localActiveYr = String(localYs.activeYear || "2026").trim() || "2026";
        const localSnaps =
          localYs.yearSnapshots && typeof localYs.yearSnapshots === "object"
            ? (localYs.yearSnapshots as Record<string, Record<string, unknown>>)
            : {};
        const local2026Students = Array.isArray(localSnaps["2026"]?.students)
          ? (localSnaps["2026"].students as unknown[])
          : [];

        if (seedRes.seeded && seedRes.yearState) {
          const ys = seedRes.yearState;
          const activeYr = String(ys.activeYear || "2026").trim() || "2026";
          const nextAdms = Array.isArray(seedRes.admissions) ? seedRes.admissions : [];
          const nextAdmIds = new Set(nextAdms.map((a) => String(a.id || "")));
          const otherAdms = localStore.admissions.filter((a) => {
            const yr = String(a.year || "2026");
            return yr !== "2026" && !nextAdmIds.has(String(a.id || ""));
          });
          localStore.admissions = [...otherAdms, ...nextAdms];
          localStore.yearState = ys;
          if (activeYr === "2026") {
            if (Array.isArray(seedRes.students)) localStore.students = seedRes.students;
            if (Array.isArray(seedRes.studentCosts)) localStore.studentCosts = seedRes.studentCosts;
            if (Array.isArray(seedRes.paymentHistory)) localStore.paymentHistory = seedRes.paymentHistory;
          }
          writeLocalSchoolStore(localStore);
          server2026SeedDone = true;
          return;
        }

        if (
          seedRes.alreadySeeded &&
          ((localActiveYr === "2026" && localStore.students.length === 0) || local2026Students.length === 0)
        ) {
          const snap = await loadFullSnapshot(true);
          if (snap.ok && snap.data) {
            const d = snap.data as Record<string, unknown>;
            if (Array.isArray(d.admissions)) localStore.admissions = d.admissions as Record<string, unknown>[];
            if (Array.isArray(d.students)) localStore.students = d.students as Record<string, unknown>[];
            if (Array.isArray(d.studentCosts)) localStore.studentCosts = d.studentCosts as Record<string, unknown>[];
            if (Array.isArray(d.paymentHistory)) localStore.paymentHistory = d.paymentHistory as Record<string, unknown>[];
            if (d.yearState && typeof d.yearState === "object") {
              localStore.yearState = d.yearState as Record<string, unknown>;
            }
            writeLocalSchoolStore(localStore);
          }
        }
        server2026SeedDone = true;
        return;
      }

      // Offline / local fallback mode without Supabase
      const localStore = readLocalSchoolStore();
      const ys =
        localStore.yearState && typeof localStore.yearState === "object"
          ? ({ ...localStore.yearState } as Record<string, unknown>)
          : {};
      const activeYr = String(ys.activeYear || "2026").trim() || "2026";
      const availYears = Array.isArray(ys.availableYears)
        ? (ys.availableYears as string[])
        : ["2024", "2025", "2026", "2027", "2028"];
      const prevSnaps =
        ys.yearSnapshots && typeof ys.yearSnapshots === "object"
          ? ({ ...(ys.yearSnapshots as Record<string, Record<string, unknown>>) })
          : {};
      const base2026Snap =
        prevSnaps["2026"] && typeof prevSnaps["2026"] === "object"
          ? { ...prevSnaps["2026"] }
          : {};

      if (localStore.seed2026Done || base2026Snap.seed2026Done === true || base2026Snap._userModified2026 === true) {
        server2026SeedDone = true;
        return;
      }

      let clsList = Array.isArray(base2026Snap.classes) ? base2026Snap.classes : [];
      let costTypeList = Array.isArray(base2026Snap.costTypes) ? base2026Snap.costTypes : [];
      if (!clsList.length) {
        for (const snapVal of Object.values(prevSnaps)) {
          if (snapVal && Array.isArray(snapVal.classes) && snapVal.classes.length) {
            clsList = snapVal.classes;
            if (!costTypeList.length && Array.isArray(snapVal.costTypes)) {
              costTypeList = snapVal.costTypes;
            }
            break;
          }
        }
      }

      if (clsList.length) {
        const existing2026Students =
          Array.isArray(base2026Snap.students) && base2026Snap.students.length
            ? base2026Snap.students
            : activeYr === "2026"
            ? localStore.students
            : [];
        const existing2026Admissions =
          Array.isArray(base2026Snap.admissions) && base2026Snap.admissions.length
            ? base2026Snap.admissions
            : localStore.admissions.filter((a) => !a.year || String(a.year) === "2026");
        const existing2026Costs =
          Array.isArray(base2026Snap.studentCosts) && base2026Snap.studentCosts.length
            ? base2026Snap.studentCosts
            : activeYr === "2026"
            ? localStore.studentCosts
            : [];
        const existing2026History =
          Array.isArray(base2026Snap.paymentHistory) && base2026Snap.paymentHistory.length
            ? base2026Snap.paymentHistory
            : activeYr === "2026"
            ? localStore.paymentHistory
            : [];

        const needsSeed = Boolean(
          yearSnapshotNeeds2026TenFullInfoSeed(
            {
              classes: clsList,
              students: existing2026Students,
              admissions: existing2026Admissions,
              seed2026Done: Boolean(base2026Snap.seed2026Done),
              _userModified2026: Boolean(base2026Snap._userModified2026),
            },
            clsList
          )
        );
        if (needsSeed) {
          const upgraded = buildTenFullInfoStudentsData({
            classes: clsList,
            costTypes: costTypeList,
            existingStudents: existing2026Students,
            existingAdmissions: existing2026Admissions,
            existingStudentCosts: existing2026Costs,
            existingPaymentHistory: existing2026History,
            targetYear: "2026",
            perSectionTarget: 10,
            useCapacity: false,
            preserveOnlyComplete: true,
          }) as {
            students: Record<string, unknown>[];
            admissions: Record<string, unknown>[];
            studentCosts: Record<string, unknown>[];
            paymentHistory: Record<string, unknown>[];
          };
          prevSnaps["2026"] = {
            ...base2026Snap,
            classes: clsList,
            costTypes: costTypeList,
            students: upgraded.students,
            admissions: upgraded.admissions,
            studentCosts: upgraded.studentCosts,
            paymentHistory: upgraded.paymentHistory,
            seed2026Done: true,
          };
          localStore.yearState = {
            activeYear: activeYr,
            availableYears: availYears.includes("2026") ? availYears : ["2026", ...availYears],
            yearSnapshots: prevSnaps,
          };
          const otherAdms = localStore.admissions.filter(
            (a) => a.year && String(a.year) !== "2026"
          );
          localStore.admissions = [...otherAdms, ...upgraded.admissions];
          if (activeYr === "2026") {
            localStore.students = upgraded.students;
            localStore.studentCosts = upgraded.studentCosts;
            localStore.paymentHistory = upgraded.paymentHistory;
          }
          localStore.seed2026Done = true;
          writeLocalSchoolStore(localStore);
        } else {
          localStore.seed2026Done = true;
          writeLocalSchoolStore(localStore);
        }
      }
      server2026SeedDone = true;
    } catch {
      // Allow retry on subsequent call if unexpected transient error occurred
    } finally {
      server2026SeedPromise = null;
    }
  })();

  await server2026SeedPromise;
}

async function resolveStudentFeePayments(): Promise<StudentFeePaymentEntry[]> {
  const localList = readJsonFile<StudentFeePaymentEntry[]>(STUDENT_FEE_PAYMENTS_FILE, []);
  if (getSupabaseConfig().configured) {
    const dbList = await loadStudentFeePaymentsFromSupabase();
    if (dbList.length > 0) return dbList;
  }
  return Array.isArray(localList) ? localList : [];
}

async function persistStudentFeePayments(list: StudentFeePaymentEntry[]): Promise<void> {
  writeJsonFile(STUDENT_FEE_PAYMENTS_FILE, list);
  if (getSupabaseConfig().configured) {
    await saveStudentFeePaymentsToSupabase(list);
  }
}

async function resolveRecruitmentApplications(): Promise<RecruitmentApplicationEntry[]> {
  const localList = readJsonFile<RecruitmentApplicationEntry[]>(RECRUITMENT_FILE, []);
  if (getSupabaseConfig().configured) {
    const dbList = await loadRecruitmentApplicationsFromSupabase();
    if (dbList.length > 0) return dbList;
  }
  return Array.isArray(localList) ? localList : [];
}

async function persistRecruitmentApplications(list: RecruitmentApplicationEntry[]): Promise<void> {
  writeJsonFile(RECRUITMENT_FILE, list);
  if (getSupabaseConfig().configured) {
    await saveRecruitmentApplicationsToSupabase(list);
  }
}

interface StoredDeveloperProfileFile {
  configured?: boolean;
  updatedAt?: string;
  profile?: Record<string, string>;
}

async function resolveDeveloperProfile(): Promise<Record<string, string> | null> {
  if (getSupabaseConfig().configured) {
    const dbProfile = await loadDeveloperProfileFromSupabase();
    if (dbProfile) {
      try {
        writeJsonFile(DEVELOPER_PROFILE_FILE, {
          configured: true,
          updatedAt: new Date().toISOString(),
          profile: dbProfile,
        });
      } catch {
        // Ignore read-only FS
      }
      return dbProfile;
    }
  }
  const localFile = readJsonFile<StoredDeveloperProfileFile>(DEVELOPER_PROFILE_FILE, {});
  if (localFile && localFile.configured && localFile.profile && typeof localFile.profile === "object") {
    return sanitizeDeveloperProfile(localFile.profile, DEFAULT_DEV_PROFILE);
  }
  return null;
}

async function persistDeveloperProfile(profileInput: Record<string, string>): Promise<Record<string, string>> {
  const cleanProfile = sanitizeDeveloperProfile(profileInput, DEFAULT_DEV_PROFILE);
  const now = new Date().toISOString();
  try {
    writeJsonFile(DEVELOPER_PROFILE_FILE, {
      configured: true,
      updatedAt: now,
      profile: cleanProfile,
    });
  } catch {
    // Ignore read-only FS
  }
  try {
    const localStore = readLocalSchoolStore();
    if (localStore.yearState && typeof localStore.yearState === "object") {
      const ys = { ...localStore.yearState };
      if (ys.yearSnapshots && typeof ys.yearSnapshots === "object" && !Array.isArray(ys.yearSnapshots)) {
        const nextSnaps: Record<string, unknown> = { ...(ys.yearSnapshots as Record<string, unknown>) };
        for (const [yr, snap] of Object.entries(nextSnaps)) {
          if (snap && typeof snap === "object" && !Array.isArray(snap)) {
            const sr = snap as Record<string, unknown>;
            const prevSet = sr.settings && typeof sr.settings === "object" && !Array.isArray(sr.settings)
              ? (sr.settings as Record<string, unknown>)
              : {};
            nextSnaps[yr] = { ...sr, settings: { ...prevSet, ...cleanProfile } };
          }
        }
        ys.yearSnapshots = nextSnaps;
        localStore.yearState = ys;
        writeLocalSchoolStore(localStore);
      }
    }
  } catch {
    // Non-fatal
  }
  if (getSupabaseConfig().configured) {
    await saveDeveloperProfileToSupabase(cleanProfile);
  }
  broadcastSchoolUpdate("developer-profile", ["settings"]);
  return cleanProfile;
}

function mergeDeveloperProfileIntoSettings(
  settingsObj: unknown,
  devProfile: Record<string, string> | null
): Record<string, unknown> | unknown {
  if (!devProfile) return settingsObj;
  const base =
    settingsObj && typeof settingsObj === "object" && !Array.isArray(settingsObj)
      ? (settingsObj as Record<string, unknown>)
      : {};
  return { ...base, ...devProfile };
}

interface StoredLeadershipProfilesFile {
  configured?: boolean;
  updatedAt?: string;
  profiles?: Record<string, string>;
}

async function resolveLeadershipProfiles(): Promise<Record<string, string> | null> {
  if (getSupabaseConfig().configured) {
    const dbProfiles = await loadLeadershipProfilesFromSupabase();
    if (dbProfiles) {
      try {
        writeJsonFile(LEADERSHIP_PROFILES_FILE, {
          configured: true,
          updatedAt: new Date().toISOString(),
          profiles: dbProfiles,
        });
      } catch {
        // Ignore read-only FS
      }
      return dbProfiles;
    }
  }
  const localFile = readJsonFile<StoredLeadershipProfilesFile>(LEADERSHIP_PROFILES_FILE, {});
  if (localFile && localFile.configured && localFile.profiles && typeof localFile.profiles === "object") {
    return sanitizeLeadershipProfiles(localFile.profiles, DEFAULT_LEADERSHIP_PROFILES);
  }
  return null;
}

async function persistLeadershipProfiles(
  profilesInput: Record<string, unknown>,
  fallbackBase?: Record<string, string> | null
): Promise<Record<string, string>> {
  const cleanProfiles = sanitizeLeadershipProfiles(profilesInput, fallbackBase || DEFAULT_LEADERSHIP_PROFILES);
  for (const photoKey of ["founderPhoto", "principalPhoto", "vicePrincipalPhoto"] as const) {
    if (cleanProfiles[photoKey] && cleanProfiles[photoKey].startsWith("data:image/")) {
      try {
        const uploaded = await uploadStaffAccountPhotoToSupabase(cleanProfiles[photoKey]);
        if (uploaded.url) cleanProfiles[photoKey] = uploaded.url;
      } catch {
        // Keep inline base64 fallback if storage upload unavailable
      }
    }
  }
  const now = new Date().toISOString();
  try {
    writeJsonFile(LEADERSHIP_PROFILES_FILE, {
      configured: true,
      updatedAt: now,
      profiles: cleanProfiles,
    });
  } catch {
    // Ignore read-only FS
  }
  try {
    const localStore = readLocalSchoolStore();
    localStore.settings = {
      ...(localStore.settings && typeof localStore.settings === "object" ? localStore.settings : {}),
      ...cleanProfiles,
    };
    if (localStore.yearState && typeof localStore.yearState === "object") {
      const ys = { ...localStore.yearState };
      if (ys.yearSnapshots && typeof ys.yearSnapshots === "object" && !Array.isArray(ys.yearSnapshots)) {
        const nextSnaps: Record<string, unknown> = { ...(ys.yearSnapshots as Record<string, unknown>) };
        for (const [yr, snap] of Object.entries(nextSnaps)) {
          if (snap && typeof snap === "object" && !Array.isArray(snap)) {
            const sr = snap as Record<string, unknown>;
            const prevSet =
              sr.settings && typeof sr.settings === "object" && !Array.isArray(sr.settings)
                ? (sr.settings as Record<string, unknown>)
                : {};
            nextSnaps[yr] = { ...sr, settings: { ...prevSet, ...cleanProfiles } };
          }
        }
        ys.yearSnapshots = nextSnaps;
        localStore.yearState = ys;
      }
    }
    writeLocalSchoolStore(localStore);
  } catch {
    // Non-fatal
  }
  if (getSupabaseConfig().configured) {
    await saveLeadershipProfilesToSupabase(cleanProfiles);
  }
  return cleanProfiles;
}

function mergeLeadershipIntoSettings(
  settingsObj: unknown,
  leadershipProfiles: Record<string, string> | null
): Record<string, unknown> | unknown {
  if (!leadershipProfiles) return settingsObj;
  const base =
    settingsObj && typeof settingsObj === "object" && !Array.isArray(settingsObj)
      ? (settingsObj as Record<string, unknown>)
      : {};
  return { ...base, ...leadershipProfiles };
}

interface StoredSiteBrandingFile {
  configured?: boolean;
  updatedAt?: string;
  branding?: Record<string, string>;
}

async function resolveSiteBranding(): Promise<Record<string, string> | null> {
  if (getSupabaseConfig().configured) {
    const dbBrand = await loadSiteBrandingFromSupabase();
    if (dbBrand) {
      try {
        writeJsonFile(SITE_BRANDING_FILE, {
          configured: true,
          updatedAt: new Date().toISOString(),
          branding: dbBrand,
        });
      } catch {
        // Ignore read-only FS
      }
      return dbBrand;
    }
  }
  const localFile = readJsonFile<StoredSiteBrandingFile>(SITE_BRANDING_FILE, {});
  if (localFile && localFile.configured && localFile.branding && typeof localFile.branding === "object") {
    return sanitizeSiteBranding(localFile.branding, DEFAULT_SITE_BRANDING);
  }
  return null;
}

async function persistSiteBranding(
  brandingInput: Record<string, unknown>,
  fallbackBase?: Record<string, string> | null
): Promise<Record<string, string>> {
  const clean = sanitizeSiteBranding(brandingInput, fallbackBase || DEFAULT_SITE_BRANDING);
  if (clean.faviconUrl && clean.faviconUrl.startsWith("data:image/")) {
    try {
      const uploaded = await uploadFaviconToSupabase(clean.faviconUrl);
      if (uploaded.url) clean.faviconUrl = uploaded.url;
    } catch {
      // Keep sanitized data URL fallback
    }
  }
  if (clean.headerLogo && clean.headerLogo.startsWith("data:image/")) {
    try {
      const uploaded = await uploadFaviconToSupabase(clean.headerLogo);
      if (uploaded.url) clean.headerLogo = uploaded.url;
    } catch {
      // Keep sanitized data URL fallback
    }
  }
  const now = new Date().toISOString();
  try {
    writeJsonFile(SITE_BRANDING_FILE, {
      configured: true,
      updatedAt: now,
      branding: clean,
    });
  } catch {
    // Ignore read-only FS
  }
  try {
    const localStore = readLocalSchoolStore();
    localStore.settings = {
      ...(localStore.settings && typeof localStore.settings === "object" ? localStore.settings : {}),
      ...clean,
    };
    if (localStore.yearState && typeof localStore.yearState === "object") {
      const ys = { ...localStore.yearState };
      if (ys.yearSnapshots && typeof ys.yearSnapshots === "object" && !Array.isArray(ys.yearSnapshots)) {
        const nextSnaps: Record<string, unknown> = { ...(ys.yearSnapshots as Record<string, unknown>) };
        for (const [yr, snap] of Object.entries(nextSnaps)) {
          if (snap && typeof snap === "object" && !Array.isArray(snap)) {
            const sr = snap as Record<string, unknown>;
            const prevSet =
              sr.settings && typeof sr.settings === "object" && !Array.isArray(sr.settings)
                ? (sr.settings as Record<string, unknown>)
                : {};
            nextSnaps[yr] = { ...sr, settings: { ...prevSet, ...clean } };
          }
        }
        ys.yearSnapshots = nextSnaps;
        localStore.yearState = ys;
      }
    }
    writeLocalSchoolStore(localStore);
  } catch {
    // Non-fatal
  }
  if (getSupabaseConfig().configured) {
    await saveSiteBrandingToSupabase(clean);
  }
  broadcastSchoolUpdate("site-branding", ["settings"]);
  return clean;
}

function mergeSiteBrandingIntoSettings(
  settingsObj: unknown,
  branding: Record<string, string> | null
): Record<string, unknown> | unknown {
  if (!branding) return settingsObj;
  const base =
    settingsObj && typeof settingsObj === "object" && !Array.isArray(settingsObj)
      ? (settingsObj as Record<string, unknown>)
      : {};
  return { ...base, ...branding };
}

function findUnauthorizedDevKeyChange(
  settingsCandidate: unknown,
  baselineDev: Record<string, string>
): string | null {
  if (!settingsCandidate || typeof settingsCandidate !== "object" || Array.isArray(settingsCandidate)) {
    return null;
  }
  const s = settingsCandidate as Record<string, unknown>;
  for (const k of DEV_SETTING_KEYS) {
    if (!(k in s)) continue;
    const incomingVal = typeof s[k] === "string" ? s[k].trim() : String(s[k] ?? "").trim();
    const expectedVal = String(baselineDev[k] ?? "").trim();
    if (incomingVal !== expectedVal) {
      return k;
    }
  }
  return null;
}

function enforceDevProfileOnYearState(
  ysRaw: unknown,
  devProfile: Record<string, string> | null
): Record<string, unknown> | unknown {
  if (!devProfile || !ysRaw || typeof ysRaw !== "object" || Array.isArray(ysRaw)) return ysRaw;
  const ys = { ...(ysRaw as Record<string, unknown>) };
  if (ys.yearSnapshots && typeof ys.yearSnapshots === "object" && !Array.isArray(ys.yearSnapshots)) {
    const nextSnaps: Record<string, unknown> = { ...(ys.yearSnapshots as Record<string, unknown>) };
    for (const [yr, snap] of Object.entries(nextSnaps)) {
      if (snap && typeof snap === "object" && !Array.isArray(snap)) {
        const sr = snap as Record<string, unknown>;
        if (sr.settings && typeof sr.settings === "object") {
          nextSnaps[yr] = {
            ...sr,
            settings: mergeDeveloperProfileIntoSettings(sr.settings, devProfile),
          };
        }
      }
    }
    ys.yearSnapshots = nextSnaps;
  }
  return ys;
}

function isMasterAdminUser(u: AuthUser | undefined): boolean {
  return Boolean(
    u &&
      u.role !== "student" &&
      (u.isMasterAdmin || u.role === "master" || u.role === "developer")
  );
}

function getStaffModulePerm(
  u: AuthUser | undefined,
  modId: string
): StaffPermissionLevel | null {
  if (!u || u.role === "student") return null;
  if (isMasterAdminUser(u)) return "view_edit_delete";
  if (u.via === "staff") {
    const p = u.modulePermissions && u.modulePermissions[modId];
    return p && VALID_PERM_LEVELS.has(p) ? p : null;
  }
  return Array.isArray(u.allowedModules) && u.allowedModules.includes(modId)
    ? "view_edit_delete"
    : null;
}

function canViewAnyModule(u: AuthUser | undefined, mods: string[]): boolean {
  if (!u || u.role === "student") return false;
  if (isMasterAdminUser(u)) return true;
  return mods.some((m) => Boolean(getStaffModulePerm(u, m)));
}

function canEditAnyModule(u: AuthUser | undefined, mods: string[]): boolean {
  if (!u || u.role === "student") return false;
  if (isMasterAdminUser(u)) return true;
  return mods.some((m) => {
    const p = getStaffModulePerm(u, m);
    return p === "view_edit" || p === "view_edit_delete";
  });
}

function canDeleteAnyModule(u: AuthUser | undefined, mods: string[]): boolean {
  if (!u || u.role === "student") return false;
  if (isMasterAdminUser(u)) return true;
  return mods.some((m) => getStaffModulePerm(u, m) === "view_edit_delete");
}

const SYNC_SLICE_TO_MODULES: Record<string, string[]> = {
  settings: ["settings"],
  costTypes: ["student-costs", "fees", "settings"],
  classes: ["classes"],
  subjects: ["classes", "routine"],
  students: ["students", "admissions", "fees", "student-costs"],
  studentCosts: ["student-costs", "students", "fees", "admissions"],
  paymentHistory: ["fees", "students", "student-costs"],
  studentFeePayments: ["fees", "students", "student-costs"],
  teachers: ["teachers", "routine", "recruitment"],
  notices: ["notices"],
  circulars: ["circulars"],
  homework: ["homework"],
  achievements: ["achievements"],
  questionBank: ["question-bank"],
  routine: ["routine"],
  examSeatPlans: ["exam-seat-plan"],
  books: ["library"],
  loans: ["library"],
  routes: ["transport"],
  media: ["media"],
  attendance: ["attendance"],
  attendanceTimes: ["attendance"],
  attendanceLeaveTimes: ["attendance"],
  results: ["results"],
  admissions: ["admissions", "students"],
  recruitmentApplications: ["recruitment"],
  departments: ["departments"],
  employees: ["employees", "recruitment"],
  officeAttendance: ["office-attendance"],
  officeAttendanceTimes: ["office-attendance"],
  officeAttendanceLeaveTimes: ["office-attendance"],
  leaves: ["leaves"],
  payroll: ["payroll"],
  salaryAdvances: ["payroll"],
  tasks: ["tasks"],
  expenses: ["expenses"],
  financialAccounts: ["financial-accounts"],
  officeDocs: ["office-docs"],
  yearState: ["settings", "students", "classes", "teachers", "results", "fees", "admissions"],
};

function computeStaffAllowedSyncSlices(u: AuthUser): {
  allowedEditSlices: Set<string>;
  allowedDeleteSlices: Set<string>;
} {
  const allowedEditSlices = new Set<string>();
  const allowedDeleteSlices = new Set<string>();
  for (const [sliceKey, mods] of Object.entries(SYNC_SLICE_TO_MODULES)) {
    if (canEditAnyModule(u, mods)) allowedEditSlices.add(sliceKey);
    if (canDeleteAnyModule(u, mods)) allowedDeleteSlices.add(sliceKey);
  }
  return { allowedEditSlices, allowedDeleteSlices };
}

function scrubSettingsForRestricted(settingsRaw: unknown): unknown {
  if (!settingsRaw || typeof settingsRaw !== "object" || Array.isArray(settingsRaw)) {
    return settingsRaw;
  }
  const s = { ...(settingsRaw as Record<string, unknown>) };
  if ("yearSnapshots" in s) delete s.yearSnapshots;
  return s;
}

function filterYearStateForUser(yearStateRaw: unknown, u: AuthUser): unknown {
  if (!yearStateRaw || typeof yearStateRaw !== "object" || Array.isArray(yearStateRaw)) {
    return yearStateRaw;
  }
  if (isMasterAdminUser(u)) return yearStateRaw;
  const ys = { ...(yearStateRaw as Record<string, unknown>) };
  const rawSnaps =
    ys.yearSnapshots && typeof ys.yearSnapshots === "object" && !Array.isArray(ys.yearSnapshots)
      ? (ys.yearSnapshots as Record<string, unknown>)
      : null;
  if (!rawSnaps) return ys;

  if (u.role === "student") {
    ys.yearSnapshots = {};
    return ys;
  }

  const allowStudents = canViewAnyModule(u, [
    "students",
    "attendance",
    "results",
    "exam-seat-plan",
    "fees",
    "library",
    "transport",
    "student-costs",
    "financial-accounts",
    "dashboard",
  ]);
  const allowFeesAndCosts = canViewAnyModule(u, ["students", "fees", "student-costs", "financial-accounts", "dashboard"]);
  const allowAdmissions = canViewAnyModule(u, ["admissions", "students"]);
  const allowEmployees = canViewAnyModule(u, [
    "employees",
    "office-attendance",
    "leaves",
    "payroll",
    "tasks",
    "recruitment",
    "financial-accounts",
  ]);
  const allowLoans = canViewAnyModule(u, ["library"]);
  const allowAttendance = canViewAnyModule(u, ["attendance", "dashboard"]);
  const allowResults = canViewAnyModule(u, ["results", "dashboard"]);
  const allowDepartments = canViewAnyModule(u, ["departments", "employees"]);
  const allowOfficeAtt = canViewAnyModule(u, ["office-attendance"]);
  const allowLeaves = canViewAnyModule(u, ["leaves"]);
  const allowPayroll = canViewAnyModule(u, ["payroll", "financial-accounts"]);
  const allowTasks = canViewAnyModule(u, ["tasks"]);
  const allowExpenses = canViewAnyModule(u, ["expenses", "financial-accounts", "dashboard"]);
  const allowFinancialAccounts = canViewAnyModule(u, ["financial-accounts"]);
  const allowOfficeDocs = canViewAnyModule(u, ["office-docs"]);

  const filteredSnaps: Record<string, unknown> = {};
  for (const [yrKey, yrVal] of Object.entries(rawSnaps)) {
    if (!yrVal || typeof yrVal !== "object" || Array.isArray(yrVal)) {
      filteredSnaps[yrKey] = yrVal;
      continue;
    }
    const snap = { ...(yrVal as Record<string, unknown>) };
    if (!allowStudents) snap.students = [];
    if (!allowFeesAndCosts) {
      snap.studentCosts = [];
      snap.paymentHistory = [];
    }
    if (!allowAdmissions) snap.admissions = [];
    if (!allowLoans) snap.loans = [];
    if (!allowAttendance) {
      snap.attendance = {};
      snap.attendanceTimes = {};
      snap.attendanceLeaveTimes = {};
    }
    if (!allowResults) snap.results = {};
    if (!allowDepartments) snap.departments = [];
    if (!allowEmployees) snap.employees = [];
    if (!allowOfficeAtt) {
      snap.officeAttendance = {};
      snap.officeAttendanceTimes = {};
      snap.officeAttendanceLeaveTimes = {};
    }
    if (!allowLeaves) snap.leaves = [];
    if (!allowPayroll) {
      snap.payroll = [];
      snap.salaryAdvances = [];
    }
    if (!allowTasks) snap.tasks = [];
    if (!allowExpenses) snap.expenses = [];
    if (!allowFinancialAccounts) snap.financialAccounts = [];
    if (!allowOfficeDocs) snap.officeDocs = [];
    if (snap.settings) snap.settings = scrubSettingsForRestricted(snap.settings);
    filteredSnaps[yrKey] = snap;
  }
  ys.yearSnapshots = filteredSnaps;
  return ys;
}

function canManageRecruitment(u: AuthUser | undefined): boolean {
  return canViewAnyModule(u, ["recruitment"]);
}

function normalizeStaffEmail(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase().slice(0, 160) : "";
}

function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function safeStaffPhotoInput(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) {
    try {
      const parsed = new URL(s);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString().slice(0, 1500) : "";
    } catch {
      return "";
    }
  }
  if (/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\r\n]+$/i.test(s)) {
    return s;
  }
  return "";
}

function sanitizeStaffAccount(acc: StaffAuthAccount) {
  return {
    id: acc.id,
    name: acc.name,
    designation: acc.designation,
    email: acc.email,
    phone: acc.phone,
    photoUrl: acc.photoUrl || "",
    active: acc.active !== false,
    modulePermissions: sanitizeModulePermissions(acc.modulePermissions),
    ...(Array.isArray(acc.dashboardWidgets)
      ? { dashboardWidgets: sanitizeDashboardWidgets(acc.dashboardWidgets) || [] }
      : {}),
    createdAt: acc.createdAt,
    updatedAt: acc.updatedAt,
  };
}

function sanitizeStaffAccountForCaller(
  acc: StaffAuthAccount,
  caller: AuthUser | null | undefined,
  sessionSecret: string
) {
  const base = sanitizeStaffAccount(acc);
  if (caller && isMasterAdminUser(caller) && sessionSecret) {
    return {
      ...base,
      passwordPlain: decryptStudentPassword(acc.encPassword, sessionSecret),
    };
  }
  return base;
}

async function resolveStaffAccounts(): Promise<StaffAuthAccount[]> {
  const localList = readJsonFile<StaffAuthAccount[]>(STAFF_AUTH_FILE, []);
  const safeLocal = Array.isArray(localList) ? localList : [];
  if (getSupabaseConfig().configured) {
    const dbRes = await loadStaffAccountsFromSupabase();
    if (dbRes.ok && dbRes.found) {
      return dbRes.accounts;
    }
  }
  return safeLocal;
}

async function persistStaffAccounts(list: StaffAuthAccount[]): Promise<boolean> {
  let savedLocal = false;
  try {
    writeJsonFile(STAFF_AUTH_FILE, list);
    savedLocal = true;
  } catch {
    savedLocal = false;
  }
  let savedDb = false;
  if (getSupabaseConfig().configured) {
    savedDb = await saveStaffAccountsToSupabase(list);
  }
  return savedLocal || savedDb;
}

function safeRecruitmentUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      return u.protocol === "https:" || u.protocol === "http:" ? u.toString().slice(0, 1500) : "";
    } catch {
      return "";
    }
  }
  if (/^data:(?:image\/(?:jpeg|jpg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=\r\n]+$/i.test(s)) {
    return s;
  }
  return "";
}

function collectRecruitmentStoragePaths(app: RecruitmentApplicationEntry): string[] {
  const paths: string[] = [];
  if (app.photoStoragePath) paths.push(app.photoStoragePath);
  if (app.signatureStoragePath) paths.push(app.signatureStoragePath);
  if (Array.isArray(app.educations)) {
    for (const ed of app.educations) {
      if (ed?.certificateStoragePath) paths.push(ed.certificateStoragePath);
    }
  }
  return Array.from(new Set(paths.filter(Boolean)));
}

function signToken(user: AuthUser, secret: string): string {
  const revokedBefore =
    user.via === "staff"
      ? revokedStaffBefore.get(String(user.id || "").trim().toLowerCase()) || 0
      : user.role === "master"
      ? revokedMasterBefore
      : user.role === "developer"
      ? revokedDeveloperBefore
      : 0;
  const now = Math.max(Date.now(), revokedBefore + 1);
  const payload: TokenPayload = {
    ...user,
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyToken(token: string, secret: string): TokenPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as TokenPayload;
    if (!parsed || typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      return null;
    }
    if (!parsed.jti || revokedTokens.has(parsed.jti)) {
      return null;
    }
    if (parsed.via === "staff") {
      const staffEmail = String(parsed.id || "").trim().toLowerCase();
      const revokedAt = revokedStaffBefore.get(staffEmail);
      const issuedAt = typeof parsed.iat === "number" ? parsed.iat : 0;
      if (revokedAt && issuedAt <= revokedAt) {
        return null;
      }
    }
    if (parsed.role === "master" && revokedMasterBefore && Number(parsed.iat || 0) <= revokedMasterBefore) {
      return null;
    }
    if (parsed.role === "developer" && revokedDeveloperBefore && Number(parsed.iat || 0) <= revokedDeveloperBefore) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return "";
  return header.slice(7).trim();
}

async function resolveSiteBillingControl(): Promise<SiteBillingControl> {
  if (getSupabaseConfig().configured) {
    const dbCtrl = await loadSiteBillingControlFromSupabase();
    if (dbCtrl) {
      try {
        writeJsonFile(SITE_BILLING_CONTROL_FILE, dbCtrl);
      } catch {
        // Ignore read-only FS
      }
      return dbCtrl;
    }
  }
  const localCtrl = readJsonFile<Partial<SiteBillingControl>>(
    SITE_BILLING_CONTROL_FILE,
    DEFAULT_SITE_BILLING_CONTROL
  );
  return sanitizeSiteBillingControl(localCtrl, DEFAULT_SITE_BILLING_CONTROL);
}

async function persistSiteBillingControl(
  input: Partial<SiteBillingControl>,
  actorId = ""
): Promise<SiteBillingControl> {
  const current = await resolveSiteBillingControl();
  const next: SiteBillingControl = sanitizeSiteBillingControl(
    {
      ...current,
      ...input,
      updatedAt: new Date().toISOString(),
      updatedBy: actorId || current.updatedBy || "",
    },
    current
  );
  writeJsonFile(SITE_BILLING_CONTROL_FILE, next);
  if (getSupabaseConfig().configured) {
    await saveSiteBillingControlToSupabase(next);
  }
  broadcastSchoolUpdate("site-billing-control", ["settings"]);
  return next;
}

let auditLogWriteQueue: Promise<unknown> = Promise.resolve();
let auditLogsCache: { logs: AuditLogEntry[]; loadedAt: number } | null = null;
const AUDIT_LOGS_CACHE_TTL_MS = 15000;

function queueAuditMutation<T>(fn: () => Promise<T>): Promise<T> {
  const next = auditLogWriteQueue.catch(() => undefined).then(fn);
  auditLogWriteQueue = next.catch(() => undefined);
  return next;
}

async function resolveAuditLogs(forceRemote = false): Promise<AuditLogEntry[]> {
  if (
    !forceRemote &&
    auditLogsCache &&
    Date.now() - auditLogsCache.loadedAt < AUDIT_LOGS_CACHE_TTL_MS
  ) {
    return auditLogsCache.logs;
  }
  if (getSupabaseConfig().configured) {
    const dbLogs = await loadAuditLogsFromSupabase();
    if (Array.isArray(dbLogs)) {
      auditLogsCache = { logs: dbLogs, loadedAt: Date.now() };
      writeJsonFile(AUDIT_LOGS_FILE, { logs: dbLogs, updatedAt: new Date().toISOString() });
      return dbLogs;
    }
  }
  const localObj = readJsonFile<{ logs?: unknown[] }>(AUDIT_LOGS_FILE, { logs: [] });
  const localLogs = sanitizeAuditLogs(localObj?.logs);
  auditLogsCache = { logs: localLogs, loadedAt: Date.now() };
  return localLogs;
}

async function persistAuditLogs(
  logs: AuditLogEntry[],
  alreadySanitized = false
): Promise<AuditLogEntry[]> {
  const clean = (alreadySanitized ? logs : sanitizeAuditLogs(logs)).slice(0, 1200);
  auditLogsCache = { logs: clean, loadedAt: Date.now() };
  writeJsonFile(AUDIT_LOGS_FILE, { logs: clean, updatedAt: new Date().toISOString() });
  if (getSupabaseConfig().configured) {
    await saveAuditLogsToSupabase(clean, undefined, true);
  }
  return clean;
}

function readStaffArchiveMap(): Record<string, StaffAuthAccount> {
  return readJsonFile<Record<string, StaffAuthAccount>>(STAFF_ARCHIVE_FILE, {});
}

function writeStaffArchiveMap(map: Record<string, StaffAuthAccount>): void {
  writeJsonFile(STAFF_ARCHIVE_FILE, map);
}

async function getOptionalAuthUser(req: Request): Promise<TokenPayload | null> {
  const token = extractBearerToken(req);
  if (!token) return null;
  const secret = await resolveSessionSecret();
  return verifyToken(token, secret);
}

async function rejectIfSiteLocked(
  req: Request,
  res: Response,
  existingUser?: TokenPayload | null
): Promise<boolean> {
  const ctrl = await resolveSiteBillingControl();
  if (!ctrl.finalLock) return false;
  const u = existingUser !== undefined ? existingUser : await getOptionalAuthUser(req);
  if (u && u.role === "developer") return false;
  res.status(403).json({
    ok: false,
    error: "SITE_LOCKED",
    message:
      "মাসিক মেইনটেইনেস বিল পরিশোধ করুন — বর্তমানে ওয়েবসাইটে নতুন তথ্য ইনপুট ও পরিবর্তন সাময়িকভাবে বন্ধ রয়েছে।",
  });
  return true;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  const secret = await resolveSessionSecret();
  const payload = verifyToken(token, secret);
  if (!payload) {
    return res.status(401).json({
      error: "UNAUTHORIZED",
      message: "অনুগ্রহ করে পুনরায় লগইন করুন।",
    });
  }
  req.authUser = payload;
  next();
}

function getAuthTenantId(u: AuthUser | undefined): string {
  const clean = normalizeTenantId(u?.tenantId);
  return clean || DEFAULT_TENANT_ID;
}

function getRequestTenantId(req: Request): string {
  const bodyObj = req.body && typeof req.body === "object" ? (req.body as Record<string, unknown>) : {};
  const raw =
    req.query?.tenant ??
    req.query?.school ??
    req.query?.inst ??
    req.headers["x-tenant-id"] ??
    bodyObj.tenantId ??
    bodyObj.institutionId ??
    "";
  return normalizeTenantId(raw);
}

function isPlatformOwnerUser(u: AuthUser | undefined): boolean {
  return Boolean(u && (u.role === "developer" || u.isPlatformOwner === true));
}

function isDefaultMasterOrPlatform(u: AuthUser | undefined): boolean {
  return isPlatformOwnerUser(u) || (isMasterAdminUser(u) && isDefaultTenant(getAuthTenantId(u)));
}

function requirePlatformOwner(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!isPlatformOwnerUser(req.authUser)) {
    return res.status(403).json({
      ok: false,
      error: "PLATFORM_OWNER_ONLY",
      message: "এই সুবিধাটি শুধুমাত্র ওয়েবসাইটের মালিকের (প্ল্যাটফর্ম ওনার) জন্য সংরক্ষিত।",
    });
  }
  next();
}

async function resolveTenantName(tenantId: string): Promise<string> {
  if (isDefaultTenant(tenantId)) return "প্রধান প্রতিষ্ঠান";
  const entry = await findTenantEntry(tenantId);
  return entry?.name || tenantId;
}

async function resolveStaffAccountsForTenant(tenantId: string): Promise<StaffAuthAccount[]> {
  if (isDefaultTenant(tenantId)) return resolveStaffAccounts();
  return loadTenantStaffAccounts(tenantId);
}

async function persistStaffAccountsForTenant(tenantId: string, list: StaffAuthAccount[]): Promise<boolean> {
  if (isDefaultTenant(tenantId)) return persistStaffAccounts(list);
  const name = await resolveTenantName(tenantId);
  return saveTenantStaffAccounts(tenantId, name, list);
}

async function resolveStudentAuthMapForTenant(tenantId: string): Promise<Record<string, StudentAuthEntry>> {
  if (isDefaultTenant(tenantId)) return resolveStudentAuthMap();
  return loadTenantStudentAuthMap(tenantId);
}

async function persistStudentAuthMapForTenant(
  tenantId: string,
  map: Record<string, StudentAuthEntry>
): Promise<void> {
  if (isDefaultTenant(tenantId)) {
    await persistStudentAuthMap(map);
    return;
  }
  const name = await resolveTenantName(tenantId);
  await saveTenantStudentAuthMap(tenantId, name, map);
}

async function resolveAuditLogsForTenant(tenantId: string, forceRemote = false): Promise<AuditLogEntry[]> {
  if (isDefaultTenant(tenantId)) return resolveAuditLogs(forceRemote);
  return loadTenantAuditLogs(tenantId, forceRemote);
}

async function persistAuditLogsForTenant(
  tenantId: string,
  logs: AuditLogEntry[],
  alreadySanitized = false
): Promise<AuditLogEntry[]> {
  if (isDefaultTenant(tenantId)) return persistAuditLogs(logs, alreadySanitized);
  const name = await resolveTenantName(tenantId);
  const clean = (alreadySanitized ? logs : sanitizeAuditLogs(logs)).slice(0, 1200);
  await saveTenantAuditLogs(tenantId, name, clean);
  return clean;
}

export function createApiApp(): express.Express {
  const app = express();
  const smallJsonParser = express.json({ limit: "256kb" });

  app.use((req: Request, res: Response, next: NextFunction) => {
    const reqWithFlag = req as Request & { _body?: boolean };
    if (
      req.body &&
      typeof req.body === "object" &&
      Object.keys(req.body).length > 0
    ) {
      reqWithFlag._body = true;
    }
    if (
      req.path === "/api/school/sync" ||
      req.path === "/api/media/upload" ||
      req.path === "/api/school/scan-birth-certificate" ||
      req.path === "/api/school/admissions" ||
      req.path === "/api/student/payments" ||
      req.path.startsWith("/api/school/admin-payments") ||
      req.path === "/api/developer/profile" ||
      req.path === "/api/school/favicon" ||
      req.path === "/api/school/header-logo" ||
      req.path.startsWith("/api/school/staff-accounts")
    ) {
      return next();
    }
    return smallJsonParser(req, res, next);
  });

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true, ts: Date.now() });
  });

  app.get("/api/auth/status", async (req: Request, res: Response) => {
    const envPw = getEnvMasterPassword();
    const resolvedMaster = await resolveClaimedMaster();
    const activeMasterEmail = resolvedMaster?.email || MASTER_ADMIN_EMAIL;
    const masterConfigured = Boolean(envPw || resolvedMaster);
    const needsMasterSetup = !masterConfigured;

    const token = extractBearerToken(req);
    const secret = await resolveSessionSecret();
    const user = token ? verifyToken(token, secret) : null;

    res.json({
      masterAdminEmail: activeMasterEmail,
      masterConfigured,
      needsMasterSetup,
      authenticated: Boolean(user),
      user: user
        ? {
            id: user.id,
            role: user.role,
            year: user.year,
            name: user.name,
            designation: user.designation,
            phone: user.phone,
            photoUrl: user.photoUrl,
            admissionId: user.admissionId,
            linkedStudentId: user.linkedStudentId,
            cls: user.cls,
            section: user.section,
            isSuper: user.isSuper,
            isMasterAdmin: user.isMasterAdmin,
            allowedModules: user.allowedModules,
            ...(user.modulePermissions ? { modulePermissions: user.modulePermissions } : {}),
            via: user.via,
          }
        : null,
    });
  });

  app.post("/api/auth/setup-master", async (req: Request, res: Response) => {
    const envPw = getEnvMasterPassword();
    const existingMaster = envPw ? null : await resolveClaimedMaster();
    if (envPw || existingMaster) {
      return res.status(409).json({
        error: "ALREADY_CONFIGURED",
        message: "মাস্টার অ্যাডমিন পাসওয়ার্ড ইতিমধ্যেই সেট করা আছে।",
      });
    }

    const email =
      typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!email || !isValidEmailFormat(email)) {
      return res.status(400).json({
        error: "INVALID_MASTER_ID",
        message: `সঠিক মাস্টার অ্যাডমিন ইমেইল দিন (ডিফল্ট: ${MASTER_ADMIN_EMAIL})।`,
      });
    }
    if (email !== MASTER_ADMIN_EMAIL) {
      return res.status(400).json({
        error: "INVALID_MASTER_ID",
        message: `মাস্টার অ্যাডমিন আইডি অবশ্যই ${MASTER_ADMIN_EMAIL} হতে হবে।`,
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        error: "WEAK_PASSWORD",
        message: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
      });
    }

    const { salt, hash } = hashPassword(password);
    const nextMaster: ClaimedMaster = { email: MASTER_ADMIN_EMAIL, salt, hash };
    claimedMaster = nextMaster;

    let savedLocal = false;
    const secret = await resolveSessionSecret();
    try {
      writeAuthStore({
        email: MASTER_ADMIN_EMAIL,
        salt,
        hash,
        sessionSecret: secret,
        updatedAt: new Date().toISOString(),
      });
      savedLocal = true;
    } catch {
      // Ignore read-only filesystem errors on serverless platforms
    }

    const savedDb = await saveMasterAuthToSupabase(nextMaster);
    if (!savedLocal && !savedDb) {
      claimedMaster = null;
      return res.status(500).json({
        error: "PERSISTENCE_ERROR",
        message: "পাসওয়ার্ড সংরক্ষণ করা যায়নি। Supabase ও Environment Variables যাচাই করুন।",
      });
    }
    await updateCredentialVault({ masterEncPassword: encryptStudentPassword(password, secret) });

    const user: AuthUser = {
      id: MASTER_ADMIN_EMAIL,
      role: "master",
      isSuper: true,
      isMasterAdmin: true,
      allowedModules: ALL_MODULES,
      via: "master",
    };

    const token = signToken(user, secret);
    return res.json({ token, user });
  });

  async function verifyMasterCredential(candidateRaw: string): Promise<boolean> {
    const cand = String(candidateRaw || "");
    if (!cand) return false;
    const envPw = getEnvMasterPassword();
    if (envPw) return verifyConstantTimeString(cand, envPw);
    const resolvedMaster = await resolveClaimedMaster();
    if (!resolvedMaster) return false;
    return verifyScryptPassword(cand, resolvedMaster.salt, resolvedMaster.hash);
  }

  app.post("/api/auth/setup-developer", async (req: Request, res: Response) => {
    const ip =
      String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown")
        .split(",")[0]
        .trim() || "unknown";
    const now = Date.now();
    const recent = (recoverAttempts.get(ip) || []).filter((ts) => now - ts < RECOVER_WINDOW_MS);
    if (recent.length >= RECOVER_MAX_ATTEMPTS) {
      return res.status(429).json({
        error: "TOO_MANY_ATTEMPTS",
        message: "অনেকবার চেষ্টা করা হয়েছে — ১৫ মিনিট পর আবার চেষ্টা করুন।",
      });
    }
    recent.push(now);
    recoverAttempts.set(ip, recent);

    if (developerSetupInFlight) {
      return res.status(409).json({
        error: "SETUP_IN_PROGRESS",
        message: "অ্যাকাউন্ট সেটআপ চলছে — কিছুক্ষণ পর চেষ্টা করুন।",
      });
    }
    developerSetupInFlight = true;
    try {
      const envDevPw = getEnvDeveloperPassword();
      const existingDev = envDevPw ? null : await resolveClaimedDeveloper();
      if (envDevPw || existingDev) {
        return res.status(409).json({
          error: "ALREADY_CONFIGURED",
          message: "অ্যাকাউন্টটি ইতিমধ্যেই সেট করা আছে।",
        });
      }

      const verificationKey =
        typeof req.body?.verificationKey === "string" ? req.body.verificationKey : "";
      const authorized =
        verifyServerRecoveryKey(verificationKey) ||
        (await verifyMasterCredential(verificationKey));
      if (!authorized) {
        return res.status(403).json({
          error: "INVALID_RECOVERY_KEY",
          message: "সঠিক মাস্টার অ্যাডমিন পাসওয়ার্ড অথবা Recovery Key / Supabase Key দিন।",
        });
      }

      const envDevEmail = getEnvDeveloperEmail();
      const email =
        typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      const year = typeof req.body?.year === "string" ? req.body.year.trim() : "২০২৬";

      const activeMasterEmail = await resolveActiveMasterEmail();
      if (!email || !isValidEmailFormat(email) || email === activeMasterEmail) {
        return res.status(400).json({
          error: "INVALID_DEVELOPER_EMAIL",
          message: "সঠিক ইমেইল (User ID) দিন।",
        });
      }
      if (envDevEmail && email !== envDevEmail) {
        return res.status(400).json({
          error: "INVALID_DEVELOPER_EMAIL",
          message: "সার্ভারে নির্ধারিত DEVELOPER_EMAIL-এর সাথে ইমেইল মেলেনি।",
        });
      }
      if (password.length < 6 || password.length > 128) {
        return res.status(400).json({
          error: "WEAK_PASSWORD",
          message: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
        });
      }

      const { salt, hash } = await hashPasswordAsync(password);
      const nextDev: ClaimedMaster = { email, salt, hash };
      claimedDeveloper = nextDev;

      let savedLocal = false;
      try {
        writeJsonFile(DEVELOPER_AUTH_FILE, {
          email,
          salt,
          hash,
          updatedAt: new Date().toISOString(),
        });
        savedLocal = true;
      } catch {
        // Ignore read-only filesystem errors on serverless platforms
      }

      const savedDb = await saveDeveloperAuthToSupabase(nextDev);
      if (!savedLocal && !savedDb) {
        claimedDeveloper = null;
        return res.status(500).json({
          error: "PERSISTENCE_ERROR",
          message: "অ্যাকাউন্ট সংরক্ষণ করা যায়নি। Supabase ও Environment Variables যাচাই করুন।",
        });
      }

      const secret = await resolveSessionSecret();
      await updateCredentialVault({ developerEncPassword: encryptStudentPassword(password, secret) });

      const user: AuthUser = {
        id: email,
        role: "developer",
        year,
        isSuper: true,
        isMasterAdmin: true,
        allowedModules: ALL_MODULES,
        via: "developer",
      };
      const token = signToken(user, secret);
      return res.json({ token, user });
    } finally {
      developerSetupInFlight = false;
    }
  });

  app.post("/api/auth/login", async (req: Request, res: Response) => {
    const rawRole = typeof req.body?.role === "string" ? req.body.role.trim() : "";
    const rawId = typeof req.body?.id === "string" ? req.body.id.trim() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const year = typeof req.body?.year === "string" ? req.body.year.trim() : "২০২৬";
    const rawTenantInput =
      typeof req.body?.tenantId === "string"
        ? req.body.tenantId
        : typeof req.body?.institutionId === "string"
        ? req.body.institutionId
        : "";
    const requestedTenantId = normalizeTenantId(rawTenantInput);

    if (!requestedTenantId) {
      return res.status(400).json({
        error: "INVALID_TENANT_ID",
        message: "সঠিক প্রতিষ্ঠান আইডি দিন (ছোট হাতের ইংরেজি অক্ষর, সংখ্যা, - বা _)।",
      });
    }

    if (!rawId || !password) {
      return res.status(400).json({
        error: "MISSING_FIELDS",
        message: "ইউজার আইডি ও পাসওয়ার্ড উভয়ই দিন।",
      });
    }

    const normalizedId = rawId.toLowerCase();
    const resolvedMasterForLogin = await resolveClaimedMaster();
    const activeMasterEmail = resolvedMasterForLogin?.email || MASTER_ADMIN_EMAIL;

    // Platform Owner (Developer) can always sign in regardless of selected institution ID
    if (rawRole === "master" || rawRole === "developer") {
      const envDevEmail = getEnvDeveloperEmail();
      const envDevPw = getEnvDeveloperPassword();
      const resolvedDev = envDevPw ? null : await resolveClaimedDeveloper();
      const expectedDevEmail = envDevEmail || resolvedDev?.email || "";

      if (
        requestedTenantId === DEFAULT_TENANT_ID &&
        normalizedId !== activeMasterEmail &&
        !envDevPw &&
        !resolvedDev &&
        isValidEmailFormat(normalizedId) &&
        (!envDevEmail || normalizedId === envDevEmail)
      ) {
        return res.status(409).json({
          error: "DEVELOPER_SETUP_REQUIRED",
          needsDeveloperSetup: true,
          message:
            "এই অ্যাকাউন্টটি প্রথমবার সক্রিয় করতে পাসওয়ার্ড নিশ্চিত করুন এবং মাস্টার অ্যাডমিন পাসওয়ার্ড অথবা Recovery Key দিন।",
        });
      }

      if (
        normalizedId !== activeMasterEmail &&
        expectedDevEmail &&
        normalizedId === expectedDevEmail
      ) {
        if (!envDevPw && !resolvedDev) {
          return res.status(409).json({
            error: "DEVELOPER_SETUP_REQUIRED",
            message:
              "পাসওয়ার্ড সেট করা নেই — Settings → Secrets-এ DEVELOPER_PASSWORD দিন অথবা 'পাসওয়ার্ড ভুলে গেছেন?' থেকে Recovery Key দিয়ে সেট করুন।",
          });
        }

        const isValidDev = envDevPw
          ? verifyConstantTimeString(password, envDevPw)
          : verifyScryptPassword(
              password,
              resolvedDev!.salt,
              resolvedDev!.hash
            );

        if (!isValidDev) {
          return res.status(401).json({
            error: "INVALID_CREDENTIALS",
            message: "মাস্টার অ্যাডমিন আইডি বা পাসওয়ার্ড সঠিক নয়।",
          });
        }

        let targetTenantId = DEFAULT_TENANT_ID;
        let targetTenantName = "প্রধান প্রতিষ্ঠান";
        if (requestedTenantId !== DEFAULT_TENANT_ID) {
          const tEntry = await findTenantEntry(requestedTenantId);
          if (tEntry) {
            targetTenantId = tEntry.id;
            targetTenantName = tEntry.name;
          }
        }
        const user: AuthUser = {
          id: expectedDevEmail,
          role: "developer",
          year,
          isSuper: true,
          isMasterAdmin: true,
          isPlatformOwner: true,
          tenantId: targetTenantId,
          tenantName: targetTenantName,
          allowedModules: ALL_MODULES,
          via: "developer",
        };
        const secret = await resolveSessionSecret();
        if (!envDevPw) {
          try {
            const vault = await resolveCredentialVault();
            if (decryptStudentPassword(vault.developerEncPassword, secret) !== password) {
              await updateCredentialVault({
                developerEncPassword: encryptStudentPassword(password, secret),
              });
            }
          } catch {
            // Non-fatal credential vault sync
          }
        }
        const token = signToken(user, secret);
        return res.json({ token, user });
      }
    }

    // Strictly isolated login path for non-default client institutions
    if (requestedTenantId !== DEFAULT_TENANT_ID) {
      const tenantEntry = await findTenantEntry(requestedTenantId, true);
      if (!tenantEntry) {
        return res.status(404).json({
          error: "TENANT_NOT_FOUND",
          message: "এই প্রতিষ্ঠান আইডিটি পাওয়া যায়নি। সঠিক প্রতিষ্ঠান আইডি যাচাই করুন।",
        });
      }
      if (tenantEntry.status === "suspended") {
        return res.status(403).json({
          error: "TENANT_SUSPENDED",
          message: "এই প্রতিষ্ঠানটির অ্যাকাউন্টটি সাময়িকভাবে স্থগিত রয়েছে। ওয়েবসাইটের মালিকের সাথে যোগাযোগ করুন।",
        });
      }
      const secret = await resolveSessionSecret();

      if (rawRole === "master") {
        const owner = tenantEntry.owner;
        if (
          !owner ||
          owner.email.trim().toLowerCase() !== normalizedId ||
          !verifyScryptPassword(password, owner.salt, owner.hash)
        ) {
          return res.status(401).json({
            error: "INVALID_CREDENTIALS",
            message: "এই প্রতিষ্ঠানের মালিক আইডি বা পাসওয়ার্ড সঠিক নয়।",
          });
        }
        const user: AuthUser = {
          id: owner.email,
          name: owner.name || tenantEntry.name,
          role: "master",
          year,
          isSuper: true,
          isMasterAdmin: true,
          isPlatformOwner: false,
          tenantId: tenantEntry.id,
          tenantName: tenantEntry.name,
          allowedModules: ALL_MODULES,
          via: "tenant-owner",
        };
        const token = signToken(user, secret);
        return res.json({ token, user });
      }

      if (rawRole === "admin") {
        const staffList = await loadTenantStaffAccounts(tenantEntry.id, true);
        const matched = staffList.find(
          (acc) => acc && acc.email && acc.email.trim().toLowerCase() === normalizedId
        );
        if (!matched || !matched.salt || !matched.hash || !verifyScryptPassword(password, matched.salt, matched.hash)) {
          return res.status(401).json({
            error: "INVALID_CREDENTIALS",
            message: "এই প্রতিষ্ঠানের শিক্ষক/কর্মচারী আইডি বা পাসওয়ার্ড সঠিক নয়।",
          });
        }
        if (matched.active === false) {
          return res.status(403).json({
            error: "ACCOUNT_DISABLED",
            message: "এই আইডিটি বর্তমানে নিষ্ক্রিয় করা হয়েছে।",
          });
        }
        const modulePermissions = sanitizeModulePermissions(matched.modulePermissions);
        const dashboardWidgets = sanitizeDashboardWidgets(matched.dashboardWidgets);
        const user: AuthUser = {
          id: matched.email,
          role: "admin",
          year,
          name: matched.name,
          designation: matched.designation,
          phone: matched.phone,
          photoUrl: matched.photoUrl || "",
          isSuper: false,
          isMasterAdmin: false,
          isPlatformOwner: false,
          tenantId: tenantEntry.id,
          tenantName: tenantEntry.name,
          allowedModules: Object.keys(modulePermissions),
          modulePermissions,
          ...(dashboardWidgets !== undefined ? { dashboardWidgets } : {}),
          via: "staff",
        };
        const token = signToken(user, secret);
        return res.json({ token, user });
      }

      if (rawRole === "student") {
        const studentUid = rawId.trim().toUpperCase();
        const authMap = await loadTenantStudentAuthMap(tenantEntry.id, true);
        const cred = authMap[studentUid];
        if (!cred || !verifyScryptPassword(password, cred.salt, cred.hash)) {
          return res.status(401).json({
            error: "INVALID_CREDENTIALS",
            message: "এই প্রতিষ্ঠানের শিক্ষার্থী ইউজার আইডি বা পাসওয়ার্ড সঠিক নয়।",
          });
        }
        const user: AuthUser = {
          id: cred.userId,
          role: "student",
          year: String(cred.year || year || "2026"),
          name: cred.name || cred.userId,
          admissionId: String(cred.admissionId || ""),
          linkedStudentId: String(cred.linkedStudentId || ""),
          cls: String(cred.cls || ""),
          section: String(cred.section || "ক"),
          isSuper: false,
          isMasterAdmin: false,
          isPlatformOwner: false,
          tenantId: tenantEntry.id,
          tenantName: tenantEntry.name,
          allowedModules: STUDENT_MODULES,
          via: "student",
        };
        const token = signToken(user, secret);
        return res.json({ token, user });
      }

      return res.status(400).json({
        error: "INVALID_ROLE",
        message: "অবৈধ ভূমিকা নির্বাচন করা হয়েছে।",
      });
    }

    const isMasterAttempt =
      rawRole === "master" || normalizedId === activeMasterEmail;

    if (isMasterAttempt) {
      if (normalizedId !== activeMasterEmail) {
        return res.status(401).json({
          error: "INVALID_CREDENTIALS",
          message: "মাস্টার অ্যাডমিন আইডি বা পাসওয়ার্ড সঠিক নয়।",
        });
      }

      const envPw = getEnvMasterPassword();
      const resolvedMaster = resolvedMasterForLogin;
      if (!envPw && !resolvedMaster) {
        return res.status(409).json({
          error: "MASTER_SETUP_REQUIRED",
          needsMasterSetup: true,
          message: "প্রথমে মাস্টার অ্যাডমিন পাসওয়ার্ড সেটআপ করুন।",
        });
      }

      const isValid = envPw
        ? verifyConstantTimeString(password, envPw)
        : verifyScryptPassword(
            password,
            resolvedMaster!.salt,
            resolvedMaster!.hash
          );

      if (!isValid) {
        return res.status(401).json({
          error: "INVALID_CREDENTIALS",
          message: "মাস্টার অ্যাডমিন আইডি বা পাসওয়ার্ড সঠিক নয়।",
        });
      }

      const user: AuthUser = {
        id: activeMasterEmail,
        role: "master",
        year,
        isSuper: true,
        isMasterAdmin: true,
        allowedModules: ALL_MODULES,
        via: "master",
      };
      const secret = await resolveSessionSecret();
      if (!envPw) {
        try {
          const vault = await resolveCredentialVault();
          if (decryptStudentPassword(vault.masterEncPassword, secret) !== password) {
            await updateCredentialVault({
              masterEncPassword: encryptStudentPassword(password, secret),
            });
          }
        } catch {
          // Non-fatal credential vault sync
        }
      }
      const token = signToken(user, secret);
      return res.json({ token, user });
    }

    if (rawRole === "admin") {
      const staffAccounts = await resolveStaffAccounts();
      const matched = staffAccounts.find(
        (acc) => acc && acc.email && acc.email.trim().toLowerCase() === normalizedId
      );
      if (!matched || !matched.salt || !matched.hash || !verifyScryptPassword(password, matched.salt, matched.hash)) {
        return res.status(401).json({
          error: "INVALID_CREDENTIALS",
          message: "শিক্ষক/কর্মচারী ইমেইল (ইউজার আইডি) বা পাসওয়ার্ড সঠিক নয়।",
        });
      }
      if (matched.active === false) {
        return res.status(403).json({
          error: "ACCOUNT_DISABLED",
          message: "এই শিক্ষক/কর্মচারী আইডিটি বর্তমানে নিষ্ক্রিয় করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।",
        });
      }
      const secret = await resolveSessionSecret();
      try {
        if (decryptStudentPassword(matched.encPassword, secret) !== password) {
          const nextStaff = staffAccounts.map((acc) =>
            acc.id === matched.id
              ? { ...acc, encPassword: encryptStudentPassword(password, secret) }
              : acc
          );
          await persistStaffAccounts(nextStaff);
        }
      } catch {
        // Non-fatal staff credential sync
      }
      const modulePermissions = sanitizeModulePermissions(matched.modulePermissions);
      const dashboardWidgets = sanitizeDashboardWidgets(matched.dashboardWidgets);
      const user: AuthUser = {
        id: matched.email,
        role: "admin",
        year,
        name: matched.name,
        designation: matched.designation,
        phone: matched.phone,
        photoUrl: matched.photoUrl || "",
        isSuper: false,
        isMasterAdmin: false,
        allowedModules: Object.keys(modulePermissions),
        modulePermissions,
        ...(dashboardWidgets !== undefined ? { dashboardWidgets } : {}),
        via: "staff",
      };
      const token = signToken(user, secret);
      return res.json({ token, user });
    }

    if (rawRole === "student") {
      const studentUid = rawId.trim().toUpperCase();
      let authMap = await resolveStudentAuthMap();
      if (!authMap[studentUid]) {
        await ensureSeededStudentAuthEntriesOnce();
        authMap = await resolveStudentAuthMap();
        if (!authMap[studentUid] && getSupabaseConfig().configured) {
          const snap = await loadFullSnapshot(true);
          if (snap.ok && snap.data) {
            const d = snap.data as Record<string, unknown>;
            await ensureSeededStudentAuthEntriesOnce({
              admissions: d.admissions,
              students: d.students,
              yearState: d.yearState,
            });
            authMap = await resolveStudentAuthMap();
          }
        }
      }
      const cred = authMap[studentUid];
      if (!cred || !verifyScryptPassword(password, cred.salt, cred.hash)) {
        return res.status(401).json({
          error: "INVALID_CREDENTIALS",
          message: "শিক্ষার্থী ইউজার আইডি বা পাসওয়ার্ড সঠিক নয়।",
        });
      }

      let admRecord: Record<string, unknown> | null = null;
      if (getSupabaseConfig().configured && cred.admissionId) {
        admRecord = await loadAdmissionByIdFromSupabase(cred.admissionId);
      }
      if (!admRecord) {
        const localStore = readLocalSchoolStore();
        admRecord =
          localStore.admissions.find(
            (x) =>
              (cred.admissionId && String(x.id || "") === cred.admissionId) ||
              String(x.studentUserId || "").trim().toUpperCase() === studentUid
          ) || null;
      }

      if (!admRecord) {
        if (cred.directActive) {
          const user: AuthUser = {
            id: cred.userId,
            role: "student",
            year: String(cred.year || year || "2026"),
            name: cred.name || cred.userId,
            admissionId: String(cred.admissionId || ""),
            linkedStudentId: String(cred.linkedStudentId || ""),
            cls: String(cred.cls || ""),
            section: String(cred.section || "ক"),
            isSuper: false,
            isMasterAdmin: false,
            allowedModules: STUDENT_MODULES,
            via: "student",
          };
          const secret = await resolveSessionSecret();
          const token = signToken(user, secret);
          return res.json({ token, user });
        }
        return res.status(403).json({
          error: "ADMISSION_NOT_FOUND",
          message: "এই শিক্ষার্থী আইডির কোনো ভর্তি আবেদন খুঁজে পাওয়া যায়নি বা তা এখনো সিঙ্ক হয়নি।",
        });
      }

      const admStatus = String(admRecord.status || "pending");
      if (admStatus === "pending") {
        return res.status(403).json({
          error: "ADMISSION_PENDING",
          message: "আপনার ভর্তি আবেদনটি এখনো অ্যাডমিন অনুমোদনের অপেক্ষায় আছে। অ্যাডমিন অ্যাপ্রুভ করার পর লগইন করতে পারবেন।",
        });
      }
      if (admStatus !== "approved") {
        return res.status(403).json({
          error: "ADMISSION_NOT_APPROVED",
          message: "আপনার ভর্তি আবেদনটি অনুমোদিত হয়নি। অনুগ্রহ করে স্কুল অফিসে যোগাযোগ করুন।",
        });
      }

      const admYear = String(admRecord.year || cred.year || year || "2026");
      const user: AuthUser = {
        id: cred.userId,
        role: "student",
        year: admYear,
        admissionId: String(admRecord.id || cred.admissionId || ""),
        linkedStudentId: String(admRecord.linkedStudentId || cred.linkedStudentId || ""),
        cls: String(admRecord.cls || cred.cls || ""),
        section: String(admRecord.section || cred.section || "ক"),
        isSuper: false,
        isMasterAdmin: false,
        allowedModules: STUDENT_MODULES,
        via: "student",
      };
      const secret = await resolveSessionSecret();
      const token = signToken(user, secret);
      return res.json({ token, user });
    }

    return res.status(400).json({
      error: "INVALID_ROLE",
      message: "অবৈধ ভূমিকা নির্বাচন করা হয়েছে।",
    });
  });

  app.get("/api/auth/me", requireAuth, (req: AuthedRequest, res: Response) => {
    const u = req.authUser!;
    res.json({
      user: {
        id: u.id,
        role: u.role,
        year: u.year,
        name: u.name,
        designation: u.designation,
        phone: u.phone,
        photoUrl: u.photoUrl,
        admissionId: u.admissionId,
        linkedStudentId: u.linkedStudentId,
        cls: u.cls,
        section: u.section,
        isSuper: u.isSuper,
        isMasterAdmin: u.isMasterAdmin,
        isPlatformOwner: isPlatformOwnerUser(u),
        tenantId: getAuthTenantId(u),
        tenantName: u.tenantName || (isDefaultTenant(u.tenantId) ? "প্রধান প্রতিষ্ঠান" : u.tenantId || ""),
        allowedModules: u.allowedModules,
        ...(u.modulePermissions ? { modulePermissions: u.modulePermissions } : {}),
        via: u.via,
      },
    });
  });

  app.post("/api/auth/logout", async (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    const secret = await resolveSessionSecret();
    const payload = token ? verifyToken(token, secret) : null;
    if (payload?.jti) {
      revokedTokens.add(payload.jti);
    }
    res.json({ ok: true });
  });

  const recoverAttempts = new Map<string, number[]>();
  const RECOVER_WINDOW_MS = 15 * 60 * 1000;
  const RECOVER_MAX_ATTEMPTS = 10;

  function normalizePhoneDigits(raw: unknown): string {
    const bnMap: Record<string, string> = {
      "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4",
      "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
    };
    const ascii = String(raw || "").replace(/[০-৯]/g, (c) => bnMap[c] ?? c);
    return ascii.replace(/\D/g, "");
  }

  function phonesMatch(aRaw: unknown, bRaw: unknown): boolean {
    const a = normalizePhoneDigits(aRaw);
    const b = normalizePhoneDigits(bRaw);
    if (a.length < 6 || b.length < 6) return false;
    if (a === b) return true;
    const ta = a.length >= 10 ? a.slice(-10) : a;
    const tb = b.length >= 10 ? b.slice(-10) : b;
    return ta === tb;
  }

  function verifyServerRecoveryKey(candidateRaw: string): boolean {
    const cand = String(candidateRaw || "").trim();
    if (!cand || cand.length < 6) return false;
    const highPriv = [
      process.env.MASTER_RECOVERY_KEY,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
    ]
      .map((k) => String(k || "").trim())
      .filter((k) => k.length >= 6);
    const validKeys =
      highPriv.length > 0
        ? highPriv
        : [process.env.SUPABASE_PUBLISHABLE_KEY]
            .map((k) => String(k || "").trim())
            .filter((k) => k.length >= 6);
    for (const expected of validKeys) {
      if (verifyConstantTimeString(cand, expected)) return true;
    }
    return false;
  }

  app.post("/api/auth/recover-password", async (req: Request, res: Response) => {
    const ip =
      String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown")
        .split(",")[0]
        .trim() || "unknown";
    const now = Date.now();
    const recent = (recoverAttempts.get(ip) || []).filter((ts) => now - ts < RECOVER_WINDOW_MS);
    if (recent.length >= RECOVER_MAX_ATTEMPTS) {
      return res.status(429).json({
        ok: false,
        error: "TOO_MANY_ATTEMPTS",
        message: "অনেকবার চেষ্টা করা হয়েছে — ১৫ মিনিট পর আবার চেষ্টা করুন।",
      });
    }
    recent.push(now);
    recoverAttempts.set(ip, recent);

    const b = (req.body || {}) as Record<string, unknown>;
    const role = typeof b.role === "string" ? b.role.trim() : "";
    const rawId = typeof b.id === "string" ? b.id.trim() : "";
    const newPassword = typeof b.newPassword === "string" ? b.newPassword : "";
    const verificationKey = typeof b.verificationKey === "string" ? b.verificationKey.trim() : "";
    const phone = typeof b.phone === "string" ? b.phone.trim() : "";
    const dobOrBirthReg = typeof b.dobOrBirthReg === "string" ? b.dobOrBirthReg.trim() : "";

    if (!rawId || !newPassword) {
      return res.status(400).json({
        ok: false,
        error: "MISSING_FIELDS",
        message: "ইউজার আইডি ও নতুন পাসওয়ার্ড দিন।",
      });
    }

    const sessionSecret = await resolveSessionSecret();

    if (role === "master" || role === "developer") {
      const normalizedEmail = rawId.toLowerCase();
      const activeMasterEmail = await resolveActiveMasterEmail();

      if (role === "master" && normalizedEmail === activeMasterEmail) {
        if (getEnvMasterPassword()) {
          return res.status(409).json({
            ok: false,
            error: "ENV_PASSWORD_MANAGED",
            message: "সার্ভার Environment (MASTER_ADMIN_PASSWORD) থেকে পাসওয়ার্ড নির্ধারিত আছে; সেখান থেকে পরিবর্তন করুন।",
          });
        }
        if (!verifyServerRecoveryKey(verificationKey)) {
          return res.status(403).json({
            ok: false,
            error: "INVALID_RECOVERY_KEY",
            message: "রিকভারি কী / Supabase API Key সঠিক নয়।",
          });
        }
        if (newPassword.length < 6 || newPassword.length > 128) {
          return res.status(400).json({
            ok: false,
            error: "WEAK_PASSWORD",
            message: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
          });
        }
        const { salt, hash } = await hashPasswordAsync(newPassword);
        const nextMaster: ClaimedMaster = { email: activeMasterEmail, salt, hash };
        claimedMaster = nextMaster;
        let savedLocal = false;
        try {
          writeAuthStore({
            email: activeMasterEmail,
            salt,
            hash,
            sessionSecret,
            updatedAt: new Date().toISOString(),
          });
          savedLocal = true;
        } catch {
          // Ignore read-only FS on Vercel
        }
        const savedDb = await saveMasterAuthToSupabase(nextMaster);
        if (!savedLocal && !savedDb) {
          return res.status(500).json({
            ok: false,
            error: "PERSISTENCE_ERROR",
            message: "নতুন পাসওয়ার্ড সংরক্ষণ করা যায়নি।",
          });
        }
        await updateCredentialVault({ masterEncPassword: encryptStudentPassword(newPassword, sessionSecret) });
        return res.json({
          ok: true,
          message: "মাস্টার অ্যাডমিন পাসওয়ার্ড সফলভাবে রিসেট হয়েছে। এখন লগইন করুন।",
        });
      }

      const authorized =
        verifyServerRecoveryKey(verificationKey) ||
        (await verifyMasterCredential(verificationKey));
      if (!authorized) {
        return res.status(403).json({
          ok: false,
          error: "INVALID_RECOVERY_KEY",
          message: "মাস্টার অ্যাডমিন পাসওয়ার্ড অথবা Recovery Key / Supabase Key সঠিক নয়।",
        });
      }
      if (getEnvDeveloperPassword()) {
        return res.status(409).json({
          ok: false,
          error: "ENV_PASSWORD_MANAGED",
          message: "সার্ভার Environment (DEVELOPER_PASSWORD) থেকে পাসওয়ার্ড নির্ধারিত আছে; সেখান থেকে পরিবর্তন করুন।",
        });
      }
      const existingDev = await resolveClaimedDeveloper();
      const envDevEmail = getEnvDeveloperEmail();
      const expectedEmail = envDevEmail || existingDev?.email || "";
      if (expectedEmail && normalizedEmail !== expectedEmail) {
        return res.status(400).json({
          ok: false,
          error: "INVALID_MASTER_ID",
          message: "ইউজার আইডি সঠিক নয়।",
        });
      }
      if (!isValidEmailFormat(normalizedEmail) || normalizedEmail === activeMasterEmail) {
        return res.status(400).json({
          ok: false,
          error: "INVALID_MASTER_ID",
          message: "সঠিক ইমেইল (User ID) দিন।",
        });
      }
      if (newPassword.length < 6 || newPassword.length > 128) {
        return res.status(400).json({
          ok: false,
          error: "WEAK_PASSWORD",
          message: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
        });
      }
      const { salt, hash } = await hashPasswordAsync(newPassword);
      const nextDev: ClaimedMaster = { email: normalizedEmail, salt, hash };
      claimedDeveloper = nextDev;
      let savedLocal = false;
      try {
        writeJsonFile(DEVELOPER_AUTH_FILE, {
          email: normalizedEmail,
          salt,
          hash,
          updatedAt: new Date().toISOString(),
        });
        savedLocal = true;
      } catch {
        // Ignore read-only FS on Vercel
      }
      const savedDb = await saveDeveloperAuthToSupabase(nextDev);
      if (!savedLocal && !savedDb) {
        return res.status(500).json({
          ok: false,
          error: "PERSISTENCE_ERROR",
          message: "নতুন পাসওয়ার্ড সংরক্ষণ করা যায়নি।",
        });
      }
      await updateCredentialVault({ developerEncPassword: encryptStudentPassword(newPassword, sessionSecret) });
      return res.json({
        ok: true,
        message: "পাসওয়ার্ড সফলভাবে সেট/রিসেট হয়েছে। এখন Master Admin ট্যাব থেকে লগইন করুন।",
      });
    }

    if (role === "admin") {
      const normalizedEmail = rawId.toLowerCase();
      if (!phone || !verificationKey) {
        return res.status(400).json({
          ok: false,
          error: "MISSING_FIELDS",
          message: "ইমেইল, মোবাইল নম্বর ও অ্যাডমিন রিকভারি কী দিন।",
        });
      }
      if (!verifyServerRecoveryKey(verificationKey)) {
        return res.status(403).json({
          ok: false,
          error: "INVALID_RECOVERY_KEY",
          message: "রিকভারি কী সঠিক নয় — অ্যাডমিন থেকে নতুন পাসওয়ার্ড বা রিকভারি কী নিন।",
        });
      }
      if (newPassword.length < 6 || newPassword.length > 128) {
        return res.status(400).json({
          ok: false,
          error: "WEAK_PASSWORD",
          message: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
        });
      }
      const staffList = await resolveStaffAccounts();
      const idx = staffList.findIndex(
        (acc) => acc && acc.email && acc.email.trim().toLowerCase() === normalizedEmail
      );
      const target = idx >= 0 ? staffList[idx] : null;
      if (!target || target.active === false || !phonesMatch(target.phone, phone)) {
        return res.status(403).json({
          ok: false,
          error: "VERIFICATION_FAILED",
          message: "প্রদত্ত ইমেইল ও নিবন্ধিত মোবাইল নম্বর মেলেনি।",
        });
      }
      const { salt, hash } = await hashPasswordAsync(newPassword);
      staffList[idx] = {
        ...target,
        salt,
        hash,
        encPassword: encryptStudentPassword(newPassword, sessionSecret),
        updatedAt: new Date().toISOString(),
      };
      await persistStaffAccounts(staffList);
      revokedStaffBefore.set(normalizedEmail, Date.now());
      return res.json({
        ok: true,
        message: "শিক্ষক/কর্মচারী পাসওয়ার্ড সফলভাবে রিসেট হয়েছে। এখন লগইন করুন।",
      });
    }

    if (role === "student") {
      const studentUid = rawId.toUpperCase();
      if (!phone || !dobOrBirthReg) {
        return res.status(400).json({
          ok: false,
          error: "MISSING_FIELDS",
          message: "নিবন্ধিত মোবাইল নম্বর ও জন্ম তারিখ / জন্ম নিবন্ধন নম্বর দিন।",
        });
      }
      if (newPassword.length < 4 || newPassword.length > 128) {
        return res.status(400).json({
          ok: false,
          error: "WEAK_PASSWORD",
          message: "নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।",
        });
      }
      let authMap = await resolveStudentAuthMap();
      if (!authMap[studentUid]) {
        await ensureSeededStudentAuthEntriesOnce();
        authMap = await resolveStudentAuthMap();
      }
      const cred = authMap[studentUid];
      if (!cred) {
        return res.status(403).json({
          ok: false,
          error: "VERIFICATION_FAILED",
          message: "শিক্ষার্থী আইডি বা তথ্য সঠিক নয়।",
        });
      }
      let admRecord: Record<string, unknown> | null = null;
      if (getSupabaseConfig().configured && cred.admissionId) {
        admRecord = await loadAdmissionByIdFromSupabase(cred.admissionId);
      }
      if (!admRecord) {
        const localStore = readLocalSchoolStore();
        admRecord =
          localStore.admissions.find(
            (x) =>
              (cred.admissionId && String(x.id || "") === cred.admissionId) ||
              String(x.studentUserId || "").trim().toUpperCase() === studentUid
          ) || null;
      }
      if (!admRecord) {
        return res.status(403).json({
          ok: false,
          error: "VERIFICATION_FAILED",
          message: "ভর্তি আবেদন তথ্য খুঁজে পাওয়া যায়নি।",
        });
      }
      const phoneOk =
        phonesMatch(admRecord.phone, phone) ||
        phonesMatch(admRecord.guardianPhone, phone);
      const cleanVerify = normalizePhoneDigits(dobOrBirthReg);
      const admDobDigits = normalizePhoneDigits(admRecord.dob || "");
      const admBirthDigits = normalizePhoneDigits(admRecord.birthReg || "");
      const admDobStr = String(admRecord.dob || "").trim();
      const dobOrRegOk =
        (admDobStr && admDobStr === dobOrBirthReg) ||
        (admDobDigits.length >= 6 && admDobDigits === cleanVerify) ||
        (admBirthDigits.length >= 6 && admBirthDigits === cleanVerify) ||
        (!admDobStr && !admBirthDigits && String(admRecord.guardian || "").trim().toLowerCase() === dobOrBirthReg.toLowerCase());

      if (!phoneOk || !dobOrRegOk) {
        return res.status(403).json({
          ok: false,
          error: "VERIFICATION_FAILED",
          message: "নিবন্ধিত মোবাইল নম্বর বা জন্ম তারিখ/জন্ম নিবন্ধন নম্বর মেলেনি।",
        });
      }

      const { salt, hash } = await hashPasswordAsync(newPassword);
      authMap[studentUid] = {
        ...cred,
        salt,
        hash,
        encPassword: encryptStudentPassword(newPassword, sessionSecret),
      };
      await persistStudentAuthMap(authMap);
      return res.json({
        ok: true,
        message: "শিক্ষার্থী পাসওয়ার্ড সফলভাবে রিসেট হয়েছে। এখন লগইন করুন।",
      });
    }

    return res.status(400).json({
      ok: false,
      error: "INVALID_ROLE",
      message: "সঠিক ভূমিকা নির্বাচন করুন।",
    });
  });

  app.get("/api/console/access", requireAuth, (req: AuthedRequest, res: Response) => {
    const u = req.authUser!;
    res.json({
      isMasterAdmin: u.isMasterAdmin,
      allowedModules: u.allowedModules,
      modulePermissions: u.modulePermissions || (u.isMasterAdmin ? undefined : {}),
    });
  });

  // ============================================================
  // Supabase ডাটাবেস, ফটো/ভিডিও স্টোরেজ ও লাইভ রিয়েলটাইম API
  // ============================================================

  let statusCache: { body: Record<string, unknown>; expiresAt: number } | null = null;
  let statusInflight: Promise<Record<string, unknown>> | null = null;

  app.get("/api/school/status", async (_req: Request, res: Response) => {
    try {
      const now = Date.now();
      if (statusCache && statusCache.expiresAt > now) {
        res.setHeader("Cache-Control", "public, max-age=10, s-maxage=30, stale-while-revalidate=60");
        res.setHeader("X-Status-Cache", "HIT");
        return res.json(statusCache.body);
      }
      if (!statusInflight) {
        statusInflight = Promise.race([
          getSupabaseStatus(),
          new Promise<{ configured: boolean; schemaReady: boolean; storageReady: boolean; message: string }>((resolve) =>
            setTimeout(
              () =>
                resolve({
                  configured: getSupabaseConfig().configured,
                  schemaReady: false,
                  storageReady: false,
                  message: "Connecting to database…",
                }),
              4500
            )
          ),
        ])
          .then((s) => {
            const obj = s as Record<string, unknown>;
            if (obj.schemaReady === true) {
              statusCache = { body: obj, expiresAt: Date.now() + 45000 };
            }
            return obj;
          })
          .finally(() => {
            statusInflight = null;
          });
      }
      const status = await statusInflight;
      res.setHeader("Cache-Control", "public, max-age=10, s-maxage=30, stale-while-revalidate=60");
      res.setHeader("X-Status-Cache", "MISS");
      res.json(status);
    } catch {
      res.json({
        configured: getSupabaseConfig().configured,
        schemaReady: false,
        storageReady: false,
        message: "Status unavailable",
      });
    }
  });

  let publicPayloadCache: { body: Record<string, unknown>; expiresAt: number } | null = null;
  let publicPayloadInflight: Promise<{ body: Record<string, unknown>; cacheable: boolean }> | null = null;
  registerPublicCacheInvalidator(() => {
    publicPayloadCache = null;
    statusCache = null;
  });

  app.get("/api/school/public", async (req: Request, res: Response) => {
    const reqTenantId = getRequestTenantId(req);
    if (reqTenantId && reqTenantId !== DEFAULT_TENANT_ID) {
      try {
        const tenantEntry = await findTenantEntry(reqTenantId);
        if (!tenantEntry) {
          return res.status(404).json({
            ok: false,
            error: "TENANT_NOT_FOUND",
            message: "এই প্রতিষ্ঠানটি খুঁজে পাওয়া যায়নি।",
          });
        }
        const tenantData = await loadTenantData(tenantEntry.id, tenantEntry);
        const pubData = buildPublicTenantSnapshot(tenantData, tenantEntry);
        return res.json({
          ok: true,
          tenant: sanitizePublicTenantSummary(tenantEntry),
          data: pubData,
        });
      } catch {
        return res.status(500).json({ ok: false, message: "প্রতিষ্ঠানের তথ্য লোড করা যায়নি।" });
      }
    }
    try {
      const now = Date.now();
      if (publicPayloadCache && publicPayloadCache.expiresAt > now) {
        res.setHeader("Cache-Control", "public, max-age=5, s-maxage=60, stale-while-revalidate=300");
        res.setHeader("X-Public-Cache", "HIT");
        return res.json(publicPayloadCache.body);
      }
      if (!publicPayloadInflight) {
        publicPayloadInflight = (async () => {
          const [snap, devProf, leaderProf, siteBrand, siteCtrl] = await Promise.all([
            loadPublicSnapshot(),
            resolveDeveloperProfile(),
            resolveLeadershipProfiles(),
            resolveSiteBranding(),
            resolveSiteBillingControl(),
          ]);
          if (snap.ok && snap.data) {
            const d = snap.data as Record<string, unknown>;
            const withBrand = mergeSiteBrandingIntoSettings(
              mergeLeadershipIntoSettings(d.settings, leaderProf),
              siteBrand
            );
            const body = {
              ...snap,
              ...(devProf ? { developerProfile: devProf } : {}),
              ...(leaderProf ? { leadershipProfiles: leaderProf } : {}),
              ...(siteBrand ? { siteBranding: siteBrand } : {}),
              siteBillingControl: siteCtrl,
              data: {
                ...d,
                ...(devProf ? { developerProfile: devProf } : {}),
                ...(leaderProf ? { leadershipProfiles: leaderProf } : {}),
                ...(siteBrand ? { siteBranding: siteBrand } : {}),
                siteBillingControl: siteCtrl,
                settings: mergeDeveloperProfileIntoSettings(withBrand, devProf),
              },
            };
            publicPayloadCache = { body, expiresAt: Date.now() + 60000 };
            return { body, cacheable: true };
          }
          return {
            body: { snap, devProf, leaderProf, siteBrand, siteCtrl },
            cacheable: false,
          };
        })().finally(() => {
          publicPayloadInflight = null;
        });
      }
      const result = await publicPayloadInflight;
      if (result.cacheable) {
        res.setHeader("Cache-Control", "public, max-age=5, s-maxage=60, stale-while-revalidate=300");
        res.setHeader("X-Public-Cache", "MISS");
        return res.json(result.body);
      }
      const { snap, devProf, leaderProf, siteBrand, siteCtrl } = result.body as {
        snap: Record<string, unknown>;
        devProf: Record<string, unknown> | null;
        leaderProf: Record<string, unknown> | null;
        siteBrand: Record<string, unknown> | null;
        siteCtrl: SiteBillingControl;
      };
      const localStore = readLocalSchoolStore();
      const offlineSettingsBase =
        localStore.settings && typeof localStore.settings === "object" && Object.keys(localStore.settings).length > 0
          ? scrubSettingsForRestricted(localStore.settings)
          : undefined;
      const offlineSettingsMerged =
        offlineSettingsBase || devProf || leaderProf || siteBrand
          ? mergeDeveloperProfileIntoSettings(
              mergeSiteBrandingIntoSettings(
                mergeLeadershipIntoSettings(offlineSettingsBase || {}, leaderProf),
                siteBrand
              ),
              devProf
            )
          : undefined;
      const offlineHasData = Boolean(
        Array.isArray(localStore.classes) ||
        Array.isArray(localStore.subjects) ||
        localStore.yearState
      );
      const offlineHiddenSet = new Set<string>();
      const offlineHiddenSecSet = new Set<string>();
      for (const c of (Array.isArray(localStore.classes) ? localStore.classes : [])) {
        if (!c || typeof c !== "object") continue;
        const cr = c as Record<string, unknown>;
        const cname = String(cr.name || "").trim().replace(/\s+/g, " ");
        if (!cname) continue;
        const sd = Array.isArray(cr.sectionDetails) ? (cr.sectionDetails as Record<string, unknown>[]) : [];
        const allSecsHidden = sd.length > 0 && sd.every((sec) => Boolean(sec && sec.hidden));
        if (Boolean(cr.hidden) || allSecsHidden) {
          offlineHiddenSet.add(cname);
        }
        for (const sec of sd) {
          const sn = String(sec?.name || "").trim().replace(/\s+/g, " ");
          if (sn && (offlineHiddenSet.has(cname) || Boolean(sec?.hidden))) {
            offlineHiddenSecSet.add(`${cname}::${sn}`);
          }
        }
      }
      const offlineClassCounts: Record<string, number> = {};
      let offlineVisibleStuCount = 0;
      for (const s of (Array.isArray(localStore.students) ? localStore.students : [])) {
        const sr = (s || {}) as Record<string, unknown>;
        const cn = String(sr.cls || "").trim().replace(/\s+/g, " ");
        const sn = String(sr.section || "ক").trim().replace(/\s+/g, " ") || "ক";
        if (cn && (offlineHiddenSet.has(cn) || offlineHiddenSecSet.has(`${cn}::${sn}`))) continue;
        if (cn) offlineClassCounts[cn] = (offlineClassCounts[cn] || 0) + 1;
        offlineVisibleStuCount += 1;
      }
      const offlineData = offlineHasData
        ? {
            ...(offlineSettingsMerged ? { settings: offlineSettingsMerged } : {}),
            ...(Array.isArray(localStore.classes) ? { classes: localStore.classes } : {}),
            ...(Array.isArray(localStore.subjects) ? { subjects: localStore.subjects } : {}),
            ...(Array.isArray(localStore.teachers) ? { teachers: localStore.teachers } : {}),
            ...(Array.isArray(localStore.notices) ? { notices: localStore.notices } : {}),
            ...(Array.isArray(localStore.books) ? { books: localStore.books } : {}),
            ...(Array.isArray(localStore.routes) ? { routes: localStore.routes } : {}),
            ...(Array.isArray(localStore.costTypes) ? { costTypes: localStore.costTypes } : {}),
            ...(Array.isArray(localStore.media) ? { media: localStore.media } : {}),
            ...(Array.isArray(localStore.homework) ? { homework: localStore.homework } : {}),
            ...(Array.isArray(localStore.circulars) ? { circulars: localStore.circulars } : {}),
            ...(Array.isArray(localStore.achievements) ? { achievements: localStore.achievements } : {}),
            ...(localStore.routine ? { routine: localStore.routine } : {}),
            ...(localStore.yearState
              ? { yearState: sanitizePublicYearState(localStore.yearState as Record<string, unknown>) }
              : {}),
            siteBillingControl: siteCtrl,
            studentCount: offlineVisibleStuCount,
            classStudentCounts: offlineClassCounts,
          }
        : null;
      res.json({
        ...snap,
        ...(offlineData ? { data: offlineData } : {}),
        ...(devProf ? { developerProfile: devProf } : {}),
        ...(leaderProf ? { leadershipProfiles: leaderProf } : {}),
        ...(siteBrand ? { siteBranding: siteBrand } : {}),
        siteBillingControl: siteCtrl,
        ...(offlineSettingsMerged ? { settings: offlineSettingsMerged } : {}),
      });
    } catch {
      res.status(500).json({ ok: false, configured: getSupabaseConfig().configured, schemaReady: false, data: null });
    }
  });

  // ============================================================
  // সরকারি শিক্ষা বোর্ড ও অধিদপ্তরের লাইভ নোটিশ বোর্ড ফিড
  // ============================================================
  type OfficialNoticeSource = {
    id: "rajshahi" | "dme" | "dshe";
    nameBn: string;
    nameEn: string;
    domain: string;
    noticesUrl: string;
    baseUrl: string;
  };

  type OfficialNoticeItem = {
    id: string;
    sourceId: "rajshahi" | "dme" | "dshe";
    sourceNameBn: string;
    sourceNameEn: string;
    sourceDomain: string;
    title: string;
    dateIso: string;
    url: string;
    fileUrl: string;
  };

  const OFFICIAL_NOTICE_SOURCES: OfficialNoticeSource[] = [
    {
      id: "rajshahi",
      nameBn: "রাজশাহী শিক্ষা বোর্ড",
      nameEn: "Rajshahi Education Board",
      domain: "rajshahieducationboard.gov.bd",
      noticesUrl: "https://rajshahieducationboard.gov.bd/site/view/notices",
      baseUrl: "https://rajshahieducationboard.gov.bd",
    },
    {
      id: "dme",
      nameBn: "মাদরাসা শিক্ষা অধিদপ্তর",
      nameEn: "Directorate of Madrasah Education",
      domain: "dme.gov.bd",
      noticesUrl: "https://dme.gov.bd/site/view/notices",
      baseUrl: "https://dme.gov.bd",
    },
    {
      id: "dshe",
      nameBn: "মাউশি (মাধ্যমিক ও উচ্চশিক্ষা অধিদপ্তর)",
      nameEn: "DSHE (Secondary & Higher Education)",
      domain: "dshe.gov.bd",
      noticesUrl: "https://dshe.gov.bd/site/view/notices",
      baseUrl: "https://dshe.gov.bd",
    },
  ];

  const BN_DIGIT_TO_EN: Record<string, string> = {
    "০": "0",
    "১": "1",
    "২": "2",
    "৩": "3",
    "৪": "4",
    "৫": "5",
    "৬": "6",
    "৭": "7",
    "৮": "8",
    "৯": "9",
  };

  function toAsciiDigits(input: string): string {
    return input.replace(/[০-৯]/g, (ch) => BN_DIGIT_TO_EN[ch] ?? ch);
  }

  function decodeHtmlEntities(input: string): string {
    return input
      .replace(/&#(\d+);/g, (_m, dec) => {
        const code = Number(dec);
        return Number.isFinite(code) && code > 0 && code < 0x10ffff
          ? String.fromCodePoint(code)
          : "";
      })
      .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
        const code = parseInt(hex, 16);
        return Number.isFinite(code) && code > 0 && code < 0x10ffff
          ? String.fromCodePoint(code)
          : "";
      })
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'");
  }

  function stripHtmlToText(html: string): string {
    return decodeHtmlEntities(html.replace(/<[^>]+>/g, " "))
      .replace(/\s+/g, " ")
      .trim();
  }

  function sanitizeExternalUrl(rawHref: string, baseUrl: string): string {
    if (!rawHref) return "";
    const trimmed = decodeHtmlEntities(rawHref).trim();
    if (!trimmed || trimmed.startsWith("#")) return "";
    try {
      const parsed = new URL(trimmed, baseUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return "";
      }
      return parsed.toString();
    } catch {
      return "";
    }
  }

  function parsePortalDateToIso(rawText: string): string {
    const normalized = toAsciiDigits(rawText).trim();
    // Match DD-MM-YYYY or DD/MM/YYYY
    const dmy = normalized.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b/);
    if (dmy) {
      const a = Number(dmy[1]);
      const b = Number(dmy[2]);
      const y = Number(dmy[3]);
      // Notice table comment uses MM/DD/YYYY while visible span uses DD-MM-YYYY
      const isSlash = normalized.includes("/");
      const day = isSlash && b > 12 ? b : isSlash && a <= 12 && !normalized.includes("-") ? b : a;
      const month = isSlash && b > 12 ? a : isSlash && a <= 12 && !normalized.includes("-") ? a : b;
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return `${String(y).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      }
    }
    const ymd = normalized.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/);
    if (ymd) {
      return `${ymd[1]}-${String(Number(ymd[2])).padStart(2, "0")}-${String(Number(ymd[3])).padStart(2, "0")}`;
    }
    return new Date().toISOString().slice(0, 10);
  }

  function parseNationalPortalNotices(
    html: string,
    src: OfficialNoticeSource
  ): OfficialNoticeItem[] {
    const items: OfficialNoticeItem[] = [];
    const seen = new Set<string>();
    const trMatches = html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi);

    for (const trMatch of trMatches) {
      const rowHtml = trMatch[1];
      if (!/data-column=["']title["']/i.test(rowHtml)) continue;

      const titleCell = rowHtml.match(
        /<td\b[^>]*data-column=["']title["'][^>]*>([\s\S]*?)<\/td>/i
      );
      if (!titleCell) continue;
      const title = stripHtmlToText(titleCell[1]);
      if (!title || title.length < 4) continue;

      const dateCell = rowHtml.match(
        /<td\b[^>]*data-column=["']publish_date["'][^>]*>([\s\S]*?)<\/td>/i
      );
      const commentDate = rowHtml.match(
        /<!--\s*<td[^>]*>\s*([0-9০-৯]{1,2}\/[0-9০-৯]{1,2}\/[0-9০-৯]{4})\s*<\/td>\s*-->/i
      );
      const rawDateText = dateCell
        ? stripHtmlToText(dateCell[1])
        : commentDate
        ? commentDate[1]
        : "";
      const dateIso = parsePortalDateToIso(rawDateText);

      const filesCell = rowHtml.match(
        /<td\b[^>]*data-column=["']files["'][^>]*>([\s\S]*?)<\/td>/i
      );
      const fileHrefMatch = filesCell?.[1].match(/href=["']([^"']+)["']/i);
      const fileUrl = fileHrefMatch
        ? sanitizeExternalUrl(fileHrefMatch[1], src.baseUrl)
        : "";

      const pageHrefMatch = rowHtml.match(
        /href=["']([^"']*\/pages\/notices\/[^"']+)["']/i
      );
      const detailUrl = pageHrefMatch
        ? sanitizeExternalUrl(pageHrefMatch[1], src.baseUrl)
        : "";

      const resolvedUrl = fileUrl || detailUrl || src.noticesUrl;
      const dedupeKey = `${src.id}::${title}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      items.push({
        id: `${src.id}-${items.length + 1}-${crypto
          .createHash("sha1")
          .update(dedupeKey)
          .digest("hex")
          .slice(0, 8)}`,
        sourceId: src.id,
        sourceNameBn: src.nameBn,
        sourceNameEn: src.nameEn,
        sourceDomain: src.domain,
        title,
        dateIso,
        url: resolvedUrl,
        fileUrl,
      });

      if (items.length >= 10) break;
    }

    return items;
  }

  let officialNoticesCache: {
    fetchedAt: number;
    items: OfficialNoticeItem[];
    sources: Array<{
      id: string;
      nameBn: string;
      nameEn: string;
      domain: string;
      noticesUrl: string;
      ok: boolean;
      count: number;
    }>;
  } | null = null;
  const OFFICIAL_CACHE_TTL_MS = 15 * 60 * 1000;
  const OFFICIAL_REFRESH_COOLDOWN_MS = 60 * 1000;

  async function fetchOfficialNoticesFromPortals(forceRefresh: boolean) {
    const now = Date.now();
    if (
      officialNoticesCache &&
      (!forceRefresh || now - officialNoticesCache.fetchedAt < OFFICIAL_REFRESH_COOLDOWN_MS) &&
      now - officialNoticesCache.fetchedAt < OFFICIAL_CACHE_TTL_MS
    ) {
      return officialNoticesCache;
    }

    const prevItemsBySource = new Map<string, OfficialNoticeItem[]>();
    if (officialNoticesCache) {
      for (const item of officialNoticesCache.items) {
        const list = prevItemsBySource.get(item.sourceId) || [];
        list.push(item);
        prevItemsBySource.set(item.sourceId, list);
      }
    }

    const settled = await Promise.allSettled(
      OFFICIAL_NOTICE_SOURCES.map(async (src) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        try {
          const resp = await fetch(src.noticesUrl, {
            signal: controller.signal,
            headers: {
              "User-Agent": "Mozilla/5.0 (compatible; SchoolNoticeAggregator/1.0)",
              Accept: "text/html,application/xhtml+xml",
            },
          });
          if (!resp.ok) {
            throw new Error(`HTTP ${resp.status}`);
          }
          const html = await resp.text();
          const parsed = parseNationalPortalNotices(html, src);
          return { src, items: parsed, ok: parsed.length > 0 };
        } finally {
          clearTimeout(timer);
        }
      })
    );

    const allItems: OfficialNoticeItem[] = [];
    const sourceMeta: Array<{
      id: string;
      nameBn: string;
      nameEn: string;
      domain: string;
      noticesUrl: string;
      ok: boolean;
      count: number;
    }> = [];

    settled.forEach((res, idx) => {
      const src = OFFICIAL_NOTICE_SOURCES[idx];
      if (res.status === "fulfilled" && res.value.items.length > 0) {
        allItems.push(...res.value.items);
        sourceMeta.push({
          id: src.id,
          nameBn: src.nameBn,
          nameEn: src.nameEn,
          domain: src.domain,
          noticesUrl: src.noticesUrl,
          ok: true,
          count: res.value.items.length,
        });
      } else {
        const cachedFallback = prevItemsBySource.get(src.id) || [];
        allItems.push(...cachedFallback);
        sourceMeta.push({
          id: src.id,
          nameBn: src.nameBn,
          nameEn: src.nameEn,
          domain: src.domain,
          noticesUrl: src.noticesUrl,
          ok: cachedFallback.length > 0,
          count: cachedFallback.length,
        });
      }
    });

    allItems.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
    officialNoticesCache = {
      fetchedAt: now,
      items: allItems,
      sources: sourceMeta,
    };
    return officialNoticesCache;
  }

  app.get("/api/school/official-notices", async (req: Request, res: Response) => {
    try {
      const force = req.query.refresh === "1" || req.query.refresh === "true";
      const result = await fetchOfficialNoticesFromPortals(force);
      res.json({
        ok: true,
        fetchedAt: result.fetchedAt,
        items: result.items,
        sources: result.sources,
      });
    } catch {
      res.status(502).json({
        ok: false,
        items: officialNoticesCache?.items || [],
        sources: officialNoticesCache?.sources || [],
      });
    }
  });

  app.post(
    "/api/school/scan-birth-certificate",
    express.json({ limit: "15mb" }),
    async (req: Request, res: Response) => {
      const apiKey = (process.env.GEMINI_API_KEY || "").trim();
      if (!apiKey) {
        return res.status(503).json({
          ok: false,
          error: "সার্ভারে GEMINI_API_KEY কনফিগার করা নেই — অনুগ্রহ করে তথ্য হাতে পূরণ করুন।",
        });
      }

      const b = req.body || {};
      const rawDataUrl = typeof b.imageDataUrl === "string" ? b.imageDataUrl.trim() : "";
      let mime = typeof b.mimeType === "string" ? b.mimeType.trim().toLowerCase() : "";
      let base64Payload = rawDataUrl;

      if (rawDataUrl.startsWith("data:")) {
        const commaIdx = rawDataUrl.indexOf(",");
        if (commaIdx <= 0) {
          return res.status(400).json({ ok: false, error: "অবৈধ ছবি ডেটা।" });
        }
        const header = rawDataUrl.slice(5, commaIdx);
        const semiIdx = header.indexOf(";");
        const detected = (semiIdx > 0 ? header.slice(0, semiIdx) : header).trim().toLowerCase();
        if (!mime) mime = detected;
        base64Payload = rawDataUrl.slice(commaIdx + 1).replace(/\s+/g, "");
      }

      if (mime === "image/jpg") mime = "image/jpeg";
      const ALLOWED_SCAN_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
      if (!ALLOWED_SCAN_MIMES.has(mime) || !base64Payload) {
        return res.status(400).json({
          ok: false,
          error: "অনুগ্রহ করে জন্ম নিবন্ধনের JPG, PNG অথবা WebP ছবি আপলোড করুন।",
        });
      }

      const imgBuf = Buffer.from(base64Payload, "base64");
      if (!imgBuf.length || imgBuf.length > 10 * 1024 * 1024) {
        return res.status(400).json({
          ok: false,
          error: "ছবির আকার শূন্য অথবা ১০MB-এর বেশি হতে পারবে না।",
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const promptText = [
        "You are reading an official Bangladesh Birth Registration Certificate (বাংলাদেশ জন্ম নিবন্ধন সনদ) image.",
        "Ignore any circular background watermark seal text (such as 'রেজিস্ট্রার জেনারেলের কার্যালয়').",
        "Extract ONLY the exact printed field values cleanly in both Bengali (Unicode Bengali) and English as shown on the certificate:",
        "1. Date of Birth (both DD/MM/YYYY as printed in dateOfBirthRaw and normalized YYYY-MM-DD in dateOfBirthIso)",
        "2. In Word (dateOfBirthInWords)",
        "3. Sex (Male, Female, or Other)",
        "4. নাম (nameBn — exact Bengali name printed on the left side after 'নাম :', e.g. 'মোঃ সিরাজুল ইসলাম'; NEVER put English text in nameBn) and Name (nameEn — exact English name printed on the right side after 'Name :')",
        "5. মাতা (motherNameBn) and Mother (motherNameEn)",
        "6. মাতার জাতীয়তা (motherNationalityBn) and Mother's Nationality (motherNationalityEn)",
        "7. পিতা (fatherNameBn) and Father (fatherNameEn)",
        "8. পিতার জাতীয়তা (fatherNationalityBn) and Father's Nationality (fatherNationalityEn)",
        "9. জন্মস্থান (placeOfBirthBn) and Place of Birth (placeOfBirthEn)",
        "10. স্থায়ী ঠিকানা (permanentAddressBn, join wrapped lines cleanly with a single space) and Permanent Address (permanentAddressEn, join wrapped lines cleanly with a single space). Exclude any bottom signature/seal/QR footer text such as 'Seal & Signature', 'Assistant to Registrar', 'Registrar', or 'please scan'.",
        "Do NOT invent or guess values. If any field is not present or unreadable, return an empty string.",
      ].join("\n");

      const callScan = async () => {
        return ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: mime,
                  data: base64Payload,
                },
              },
              { text: promptText },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                dateOfBirthIso: { type: Type.STRING, description: "Normalized YYYY-MM-DD date of birth." },
                dateOfBirthRaw: { type: Type.STRING, description: "Exact Date of Birth text printed on the certificate." },
                dateOfBirthInWords: { type: Type.STRING, description: "Exact Date of Birth In Word text." },
                sex: { type: Type.STRING, description: "Sex / Gender: Male, Female, or Other." },
                nameBn: { type: Type.STRING, description: "Child's full name in Bengali script as printed after 'নাম :' on the left side of the certificate (never English)." },
                nameEn: { type: Type.STRING, description: "Child's name in English after Name." },
                motherNameBn: { type: Type.STRING, description: "Mother's name in Bengali after মাতা." },
                motherNameEn: { type: Type.STRING, description: "Mother's name in English after Mother." },
                motherNationalityBn: { type: Type.STRING, description: "Mother's nationality in Bengali after মাতার জাতীয়তা." },
                motherNationalityEn: { type: Type.STRING, description: "Mother's nationality in English." },
                fatherNameBn: { type: Type.STRING, description: "Father's name in Bengali after পিতা." },
                fatherNameEn: { type: Type.STRING, description: "Father's name in English after Father." },
                fatherNationalityBn: { type: Type.STRING, description: "Father's nationality in Bengali after পিতার জাতীয়তা." },
                fatherNationalityEn: { type: Type.STRING, description: "Father's nationality in English." },
                placeOfBirthBn: { type: Type.STRING, description: "Place of birth in Bengali after জন্মস্থান." },
                placeOfBirthEn: { type: Type.STRING, description: "Place of birth in English after Place of Birth." },
                permanentAddressBn: { type: Type.STRING, description: "Permanent address in Bengali after স্থায়ী ঠিকানা." },
                permanentAddressEn: { type: Type.STRING, description: "Permanent address in English after Permanent Address." },
              },
            },
          },
        });
      };

      try {
        let response;
        try {
          response = await callScan();
        } catch (firstErr) {
          const status = Number((firstErr as { status?: number })?.status || 0);
          if (status >= 500 || status === 429) {
            await new Promise((r) => setTimeout(r, 700));
            response = await callScan();
          } else {
            throw firstErr;
          }
        }

        const rawJson = (response.text || "{}").trim();
        const parsed = JSON.parse(rawJson) as Record<string, unknown>;
        const cleanStr = (v: unknown) =>
          typeof v === "string"
            ? v.replace(/^[:;ঃ\-–—.\s|]+/, "").replace(/\s+/g, " ").trim()
            : "";

        const normalizeDobIso = (isoCand: string, rawCand: string): string => {
          const c1 = isoCand.trim();
          if (/^\d{4}-\d{2}-\d{2}$/.test(c1)) return c1;
          const dmy = rawCand.trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
          if (dmy) {
            const dd = dmy[1].padStart(2, "0");
            const mm = dmy[2].padStart(2, "0");
            const yyyy = dmy[3];
            return `${yyyy}-${mm}-${dd}`;
          }
          const ymd = rawCand.trim().match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/);
          if (ymd) {
            return `${ymd[1]}-${ymd[2].padStart(2, "0")}-${ymd[3].padStart(2, "0")}`;
          }
          return "";
        };

        const normalizeSex = (s: string): string => {
          const low = s.trim().toLowerCase();
          if (!low) return "";
          if (low.includes("female") || low.includes("মহিলা") || low.includes("মেয়ে") || low.includes("নারী") || low === "f") {
            return "Female";
          }
          if (low.includes("male") || low.includes("পুরুষ") || low.includes("ছেলে") || low === "m") {
            return "Male";
          }
          return "Other";
        };

        const joinNat = (bn: string, en: string): string => {
          if (bn && en && bn.toLowerCase() !== en.toLowerCase()) return `${bn} (${en})`;
          return bn || en || "";
        };

        const dobRaw = cleanStr(parsed.dateOfBirthRaw);
        const dobIso = normalizeDobIso(cleanStr(parsed.dateOfBirthIso), dobRaw);
        const motherNatBn = cleanStr(parsed.motherNationalityBn);
        const motherNatEn = cleanStr(parsed.motherNationalityEn);
        const fatherNatBn = cleanStr(parsed.fatherNationalityBn);
        const fatherNatEn = cleanStr(parsed.fatherNationalityEn);

        return res.json({
          ok: true,
          fields: {
            dob: dobIso || dobRaw,
            dobRaw,
            dobInWords: cleanStr(parsed.dateOfBirthInWords),
            gender: normalizeSex(cleanStr(parsed.sex)),
            nameBn: cleanStr(parsed.nameBn),
            nameEn: cleanStr(parsed.nameEn),
            motherNameBn: cleanStr(parsed.motherNameBn),
            motherNameEn: cleanStr(parsed.motherNameEn),
            motherNationality: joinNat(motherNatBn, motherNatEn),
            fatherNameBn: cleanStr(parsed.fatherNameBn),
            fatherNameEn: cleanStr(parsed.fatherNameEn),
            fatherNationality: joinNat(fatherNatBn, fatherNatEn),
            birthPlaceBn: cleanStr(parsed.placeOfBirthBn),
            birthPlaceEn: cleanStr(parsed.placeOfBirthEn),
            permanentAddressBn: cleanStr(parsed.permanentAddressBn),
            permanentAddressEn: cleanStr(parsed.permanentAddressEn),
          },
        });
      } catch (err) {
        const errObj = err as { status?: number; message?: string };
        const status = Number(errObj?.status || 0);
        const msg = String(errObj?.message || "");
        console.error("[scan-birth-certificate] status=", status, "msg=", msg.slice(0, 300));
        const isKeyErr =
          msg.includes("API_KEY") ||
          msg.includes("API key") ||
          msg.includes("PERMISSION_DENIED") ||
          status === 400 ||
          status === 403;
        const isQuotaErr = msg.includes("RESOURCE_EXHAUSTED") || status === 429;
        return res.status(422).json({
          ok: false,
          error: isKeyErr
            ? "সার্ভারে বৈধ Gemini API Key সেট করা নেই — Settings > Secrets প্যানেলে GEMINI_API_KEY যোগ/যাচাই করুন অথবা নিচের ঘরগুলো হাতে পূরণ করুন।"
            : isQuotaErr
            ? "স্ক্যান কোটা সাময়িকভাবে পূর্ণ হয়েছে — কিছুক্ষণ পর পুনরায় স্ক্যান করুন অথবা নিচের ঘরগুলো হাতে পূরণ করুন।"
            : "জন্ম নিবন্ধন সঠিকভাবে স্ক্যান করা যায়নি — পরিষ্কার ছবি দিন অথবা নিচের ঘরগুলো হাতে পূরণ করুন।",
        });
      }
    }
  );

  app.post(
    "/api/school/admissions",
    express.json({ limit: "15mb" }),
    async (req: Request, res: Response) => {
      if (await rejectIfSiteLocked(req, res)) return;
      const b = req.body || {};
      const name = typeof b.name === "string" ? b.name.trim() : "";
      const cls = typeof b.cls === "string" ? b.cls.trim() : "";
      const section = typeof b.section === "string" && b.section.trim() ? b.section.trim() : "ক";
      const admYear = typeof b.year === "string" && b.year.trim() ? b.year.trim() : "2026";
      const studentPassword = typeof b.studentPassword === "string" ? b.studentPassword : "";
      const requestedUserId = typeof b.studentUserId === "string" ? b.studentUserId : "";

      const guardian =
        typeof b.guardian === "string" && b.guardian.trim()
          ? b.guardian.trim()
          : typeof b.fatherName === "string" && b.fatherName.trim()
          ? b.fatherName.trim()
          : typeof b.motherName === "string"
          ? b.motherName.trim()
          : "";
      const phone = typeof b.phone === "string" ? b.phone.trim() : "";
      if (!name || !cls) {
        return res.status(400).json({
          ok: false,
          message: "শিক্ষার্থীর নাম ও শ্রেণি আবশ্যক।",
        });
      }
      if (!studentPassword || studentPassword.length < 4) {
        return res.status(400).json({
          ok: false,
          message: "শিক্ষার্থী পোর্টালের জন্য কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন।",
        });
      }

      const admTenantId = getRequestTenantId(req);
      if (admTenantId && admTenantId !== DEFAULT_TENANT_ID) {
        const tEntry = await findTenantEntry(admTenantId);
        if (!tEntry) {
          return res.status(404).json({ ok: false, message: "প্রতিষ্ঠানটি পাওয়া যায়নি।" });
        }
        if (tEntry.status === "suspended") {
          return res.status(403).json({ ok: false, message: "এই প্রতিষ্ঠানের ভর্তি কার্যক্রম সাময়িকভাবে বন্ধ আছে।" });
        }
        const tAuthMap = await loadTenantStudentAuthMap(tEntry.id, true);
        const finalUid = generateUniqueStudentUserId(requestedUserId, admYear, cls, section, tAuthMap);
        const { salt: tSalt, hash: tHash } = hashPassword(studentPassword);
        const {
          studentPassword: _tsp,
          confirmStudentPassword: _tcsp,
          password: _tpw,
          salt: _ts,
          hash: _th,
          ...tSanitized
        } = b as Record<string, unknown>;
        const admRecord: Record<string, unknown> = {
          ...tSanitized,
          id: typeof b.id === "string" ? b.id : `adm-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
          year: admYear,
          studentUserId: finalUid,
          name,
          cls,
          section,
          guardian,
          phone,
          address: typeof b.address === "string" ? b.address.trim() : "",
          date: typeof b.date === "string" ? b.date : new Date().toISOString().slice(0, 10),
          status: "pending",
        };
        const tData = await loadTenantData(tEntry.id, tEntry, true);
        const existingAdms = Array.isArray(tData.admissions) ? (tData.admissions as Record<string, unknown>[]) : [];
        await saveTenantData(tEntry.id, tEntry.name, {
          ...tData,
          admissions: [...existingAdms.filter((x) => x.id !== admRecord.id), admRecord],
        });
        const tSecret = await resolveSessionSecret();
        tAuthMap[finalUid] = {
          userId: finalUid,
          salt: tSalt,
          hash: tHash,
          encPassword: encryptStudentPassword(studentPassword, tSecret),
          admissionId: String(admRecord.id),
          linkedStudentId: "",
          name,
          cls,
          section,
          year: admYear,
          createdAt: new Date().toISOString(),
        };
        await saveTenantStudentAuthMap(tEntry.id, tEntry.name, tAuthMap);
        return res.status(201).json({
          ok: true,
          admission: admRecord,
          studentUserId: finalUid,
        });
      }

      const existingAuthMap = await resolveStudentAuthMap();
      const finalStudentUserId = generateUniqueStudentUserId(
        requestedUserId,
        admYear,
        cls,
        section,
        existingAuthMap
      );
      const { salt, hash } = hashPassword(studentPassword);

      // Strip plaintext password/secrets before storing or returning admission object
      const {
        studentPassword: _sp,
        confirmStudentPassword: _csp,
        password: _pw,
        salt: _s,
        hash: _h,
        ...sanitizedBody
      } = b as Record<string, unknown>;

      const preparedRecord: Record<string, unknown> = {
        ...sanitizedBody,
        id: typeof b.id === "string" ? b.id : `adm-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        year: admYear,
        studentUserId: finalStudentUserId,
        name,
        cls,
        section,
        guardian,
        phone,
        address:
          typeof b.address === "string" && b.address.trim()
            ? b.address.trim()
            : typeof b.permanentAddress === "string"
            ? b.permanentAddress.trim()
            : "",
        date: typeof b.date === "string" ? b.date : new Date().toISOString().slice(0, 10),
        status: "pending",
      };

      const sbCfg = getSupabaseConfig();
      let savedAdmission: Record<string, unknown> | null = null;
      if (sbCfg.configured) {
        const result = await createPublicAdmissionInSupabase(preparedRecord);
        if (result.ok && result.admission) {
          savedAdmission = result.admission as Record<string, unknown>;
        } else if (!result.schemaReady) {
          // Allow local fallback below if Supabase schema isn't ready
          savedAdmission = null;
        } else {
          return res.status(500).json(result);
        }
      }

      if (!savedAdmission) {
        const {
          birthCertificateDataUrl,
          studentPhotoDataUrl,
          paymentReceiptDataUrl,
          ...restMeta
        } = preparedRecord;
        savedAdmission = {
          ...restMeta,
          birthCertificateUrl:
            typeof birthCertificateDataUrl === "string" && birthCertificateDataUrl
              ? birthCertificateDataUrl
              : String(preparedRecord.birthCertificateUrl || ""),
          studentPhotoUrl:
            typeof studentPhotoDataUrl === "string" && studentPhotoDataUrl
              ? studentPhotoDataUrl
              : String(preparedRecord.studentPhotoUrl || ""),
          paymentReceiptUrl:
            typeof paymentReceiptDataUrl === "string" && paymentReceiptDataUrl
              ? paymentReceiptDataUrl
              : String(preparedRecord.paymentReceiptUrl || ""),
        };
      }

      // Always keep local store synced as fallback
      const localStore = readLocalSchoolStore();
      localStore.admissions = [
        ...localStore.admissions.filter((x) => x.id !== savedAdmission!.id),
        savedAdmission,
      ];
      writeLocalSchoolStore(localStore);

      const sessionSecret = await resolveSessionSecret();
      existingAuthMap[finalStudentUserId] = {
        userId: finalStudentUserId,
        salt,
        hash,
        encPassword: encryptStudentPassword(studentPassword, sessionSecret),
        admissionId: String(savedAdmission.id || ""),
        linkedStudentId: "",
        name,
        cls,
        section,
        year: admYear,
        createdAt: new Date().toISOString(),
      };
      await persistStudentAuthMap(existingAuthMap);

      return res.json({
        ok: true,
        admission: savedAdmission,
      });
    }
  );

  app.get(
    "/api/school/bootstrap",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      const activeTenantId = getAuthTenantId(u);
      const isStudentUser = u.role === "student";
      const isMasterUser = isMasterAdminUser(u);

      // Strictly isolated bootstrap for non-default client institutions
      if (activeTenantId !== DEFAULT_TENANT_ID) {
        const tEntry = await findTenantEntry(activeTenantId);
        if (!tEntry) {
          return res.status(404).json({ ok: false, message: "প্রতিষ্ঠানটি পাওয়া যায়নি।" });
        }
        const tData = await loadTenantData(tEntry.id, tEntry, true);
        const siteCtrl = await resolveSiteBillingControl();
        if (isStudentUser) {
          const sid = String(u.linkedStudentId || "").trim();
          const rawStudents = Array.isArray(tData.students) ? (tData.students as Record<string, unknown>[]) : [];
          const ownStudents = sid ? rawStudents.filter((s) => String(s.id || "") === sid) : [];
          const rawCosts = Array.isArray(tData.studentCosts) ? (tData.studentCosts as Record<string, unknown>[]) : [];
          const ownCosts = sid ? rawCosts.filter((c) => String(c.studentId || "") === sid) : [];
          const rawPayHist = Array.isArray(tData.paymentHistory) ? (tData.paymentHistory as Record<string, unknown>[]) : [];
          const ownPayHist = sid ? rawPayHist.filter((p) => String(p.studentId || "") === sid) : [];
          const rawLoans = Array.isArray(tData.loans) ? (tData.loans as Record<string, unknown>[]) : [];
          const ownLoans = sid ? rawLoans.filter((l) => String(l.studentId || "") === sid) : [];
          const rawResults = (tData.results && typeof tData.results === "object" ? tData.results : {}) as Record<string, unknown>;
          const ownResults = sid && rawResults[sid] ? { [sid]: rawResults[sid] } : {};
          return res.json({
            ok: true,
            schemaReady: true,
            tenant: sanitizePublicTenantSummary(tEntry),
            siteBillingControl: siteCtrl,
            data: {
              ...tData,
              siteBillingControl: siteCtrl,
              settings: scrubSettingsForRestricted(tData.settings),
              students: ownStudents,
              studentCosts: ownCosts,
              paymentHistory: ownPayHist,
              loans: ownLoans,
              results: ownResults,
              attendance: {},
              admissions: [],
              studentFeePayments: [],
              recruitmentApplications: [],
            },
          });
        }
        const sessionSecret = await resolveSessionSecret();
        const tAuthMap = isMasterUser ? await loadTenantStudentAuthMap(tEntry.id) : {};
        const studentPasswords = isMasterUser ? buildAdminStudentPasswordsMap(tAuthMap, sessionSecret) : {};
        const staffAccounts = isMasterUser
          ? (await loadTenantStaffAccounts(tEntry.id)).map((acc) =>
              sanitizeStaffAccountForCaller(acc, u, sessionSecret)
            )
          : [];
        return res.json({
          ok: true,
          schemaReady: true,
          tenant: sanitizePublicTenantSummary(tEntry),
          siteBillingControl: siteCtrl,
          data: {
            ...tData,
            siteBillingControl: siteCtrl,
            ...(isMasterUser ? { studentPasswords, staffAccounts } : {}),
          },
        });
      }

      await ensureServer2026StudentsSeededOnce();
      const includeOfficeSensitive = Boolean(
        !isStudentUser && (u.isMasterAdmin || u.role === "master" || u.role === "developer" || u.role === "admin")
      );
      const snap = await loadFullSnapshot(includeOfficeSensitive);
      const siteCtrl = await resolveSiteBillingControl();
      if (snap.ok && snap.data) {
        if (isStudentUser) {
          const d = snap.data as Record<string, unknown>;
          const sid = String(u.linkedStudentId || "").trim();
          const rawStudents = Array.isArray(d.students) ? (d.students as Record<string, unknown>[]) : [];
          const ownStudents = sid ? rawStudents.filter((s) => String(s.id || "") === sid) : [];
          const rawCosts = Array.isArray(d.studentCosts) ? (d.studentCosts as Record<string, unknown>[]) : [];
          const ownCosts = sid ? rawCosts.filter((c) => String(c.studentId || "") === sid) : [];
          const rawPayHist = Array.isArray(d.paymentHistory) ? (d.paymentHistory as Record<string, unknown>[]) : [];
          const ownPayHist = sid ? rawPayHist.filter((p) => String(p.studentId || "") === sid) : [];
          const rawLoans = Array.isArray(d.loans) ? (d.loans as Record<string, unknown>[]) : [];
          const ownLoans = sid ? rawLoans.filter((l) => String(l.studentId || "") === sid) : [];
          const rawResults = (d.results && typeof d.results === "object" ? d.results : {}) as Record<string, unknown>;
          const ownResults = sid && rawResults[sid] ? { [sid]: rawResults[sid] } : {};
          const { studentPasswords: _omitPasswords, ...safeData } = d;
          return res.json({
            ...snap,
            siteBillingControl: siteCtrl,
            data: {
              ...safeData,
              siteBillingControl: siteCtrl,
              settings: scrubSettingsForRestricted(safeData.settings),
              yearState: filterYearStateForUser(safeData.yearState, u),
              students: ownStudents,
              studentCosts: ownCosts,
              paymentHistory: ownPayHist,
              loans: ownLoans,
              results: ownResults,
              attendance: {},
              attendanceTimes: {},
              attendanceLeaveTimes: {},
              admissions: [],
              studentFeePayments: [],
              recruitmentApplications: [],
            },
          });
        }
        if (isMasterUser) {
          const d = snap.data as Record<string, unknown>;
          await ensureSeededStudentAuthEntriesOnce({
            admissions: d.admissions,
            students: d.students,
            yearState: d.yearState,
          });
          const authMap = await resolveStudentAuthMap();
          const sessionSecret = await resolveSessionSecret();
          const studentPasswords = buildAdminStudentPasswordsMap(authMap, sessionSecret);
          const dbRecs = Array.isArray(d.recruitmentApplications) ? d.recruitmentApplications : [];
          const resolvedRecs = dbRecs.length > 0 ? dbRecs : await resolveRecruitmentApplications();
          const staffAccounts = (await resolveStaffAccounts()).map((acc) =>
            sanitizeStaffAccountForCaller(acc, u, sessionSecret)
          );
          const [devProf, leaderProf, siteBrand] = await Promise.all([
            resolveDeveloperProfile(),
            resolveLeadershipProfiles(),
            resolveSiteBranding(),
          ]);
          const mergedSettings = mergeDeveloperProfileIntoSettings(
            mergeSiteBrandingIntoSettings(mergeLeadershipIntoSettings(d.settings, leaderProf), siteBrand),
            devProf
          );
          return res.json({
            ...snap,
            siteBillingControl: siteCtrl,
            data: {
              ...d,
              siteBillingControl: siteCtrl,
              settings: mergedSettings,
              ...(devProf ? { developerProfile: devProf } : {}),
              ...(leaderProf ? { leadershipProfiles: leaderProf } : {}),
              ...(siteBrand ? { siteBranding: siteBrand } : {}),
              studentPasswords,
              recruitmentApplications: resolvedRecs,
              staffAccounts,
            },
          });
        }
        const {
          studentPasswords: _omitStuPwd,
          staffAccounts: _omitStaffAcc,
          ...safeStaffD
        } = snap.data as Record<string, unknown>;
        const dbRecs = Array.isArray(safeStaffD.recruitmentApplications) ? safeStaffD.recruitmentApplications : [];
        const resolvedRecs = canViewAnyModule(u, ["recruitment"])
          ? dbRecs.length > 0
            ? dbRecs
            : await resolveRecruitmentApplications()
          : [];
        const allowStudents = canViewAnyModule(u, [
          "students",
          "attendance",
          "results",
          "exam-seat-plan",
          "fees",
          "library",
          "transport",
          "student-costs",
          "financial-accounts",
          "dashboard",
        ]);
        const allowFeesAndCosts = canViewAnyModule(u, ["students", "fees", "student-costs", "financial-accounts", "dashboard"]);
        const allowAdmissions = canViewAnyModule(u, ["admissions", "students"]);
        const allowFeeSubs = canViewAnyModule(u, ["fees", "admissions", "students", "student-costs"]);
        const allowEmployees = canViewAnyModule(u, [
          "employees",
          "office-attendance",
          "leaves",
          "payroll",
          "tasks",
          "recruitment",
          "financial-accounts",
        ]);
        const dashboardCounts = buildRestrictedDashboardCounts(u, {
          employees: safeStaffD.employees,
          admissions: safeStaffD.admissions,
          expenses: safeStaffD.expenses,
        });
        const [devProf, leaderProf, siteBrand] = await Promise.all([
          resolveDeveloperProfile(),
          resolveLeadershipProfiles(),
          resolveSiteBranding(),
        ]);
        return res.json({
          ...snap,
          siteBillingControl: siteCtrl,
          data: {
            ...safeStaffD,
            ...(dashboardCounts ? { dashboardCounts } : {}),
            siteBillingControl: siteCtrl,
            settings: mergeDeveloperProfileIntoSettings(
              mergeSiteBrandingIntoSettings(
                mergeLeadershipIntoSettings(
                  scrubSettingsForRestricted(safeStaffD.settings),
                  leaderProf
                ),
                siteBrand
              ),
              devProf
            ),
            ...(devProf ? { developerProfile: devProf } : {}),
            ...(leaderProf ? { leadershipProfiles: leaderProf } : {}),
            ...(siteBrand ? { siteBranding: siteBrand } : {}),
            yearState: filterYearStateForUser(safeStaffD.yearState, u),
            students: allowStudents ? safeStaffD.students : [],
            studentCosts: allowFeesAndCosts ? safeStaffD.studentCosts : [],
            paymentHistory: allowFeesAndCosts ? safeStaffD.paymentHistory : [],
            admissions: allowAdmissions ? safeStaffD.admissions : [],
            studentFeePayments: allowFeeSubs ? safeStaffD.studentFeePayments : [],
            recruitmentApplications: resolvedRecs,
            loans: canViewAnyModule(u, ["library"]) ? safeStaffD.loans : [],
            attendance: canViewAnyModule(u, ["attendance", "dashboard"]) ? safeStaffD.attendance : {},
            attendanceTimes: canViewAnyModule(u, ["attendance", "dashboard"]) ? safeStaffD.attendanceTimes : {},
            attendanceLeaveTimes: canViewAnyModule(u, ["attendance", "dashboard"]) ? safeStaffD.attendanceLeaveTimes : {},
            results: canViewAnyModule(u, ["results", "dashboard"]) ? safeStaffD.results : {},
            departments: canViewAnyModule(u, ["departments", "employees"]) ? safeStaffD.departments : [],
            employees: allowEmployees ? safeStaffD.employees : [],
            officeAttendance: canViewAnyModule(u, ["office-attendance"]) ? safeStaffD.officeAttendance : {},
            officeAttendanceTimes: canViewAnyModule(u, ["office-attendance"]) ? safeStaffD.officeAttendanceTimes : {},
            officeAttendanceLeaveTimes: canViewAnyModule(u, ["office-attendance"]) ? safeStaffD.officeAttendanceLeaveTimes : {},
            leaves: canViewAnyModule(u, ["leaves"]) ? safeStaffD.leaves : [],
            payroll: canViewAnyModule(u, ["payroll", "financial-accounts"]) ? safeStaffD.payroll : [],
            salaryAdvances: canViewAnyModule(u, ["payroll", "financial-accounts"]) ? (safeStaffD.salaryAdvances || []) : [],
            tasks: canViewAnyModule(u, ["tasks"]) ? safeStaffD.tasks : [],
            expenses: canViewAnyModule(u, ["expenses", "financial-accounts"]) || (canViewAnyModule(u, ["dashboard"]) && !Array.isArray(u.dashboardWidgets))
              ? safeStaffD.expenses
              : [],
            financialAccounts: canViewAnyModule(u, ["financial-accounts"]) ? safeStaffD.financialAccounts : [],
            officeDocs: canViewAnyModule(u, ["office-docs"]) ? safeStaffD.officeDocs : [],
            questionBank: canViewAnyModule(u, ["question-bank"]) ? safeStaffD.questionBank : [],
          },
        });
      }

      // Offline / local fallback store when Supabase snapshot isn't available
      const localStore = readLocalSchoolStore();
      const feePaymentsAll = await resolveStudentFeePayments();
      if (isStudentUser) {
        const sid = String(u.linkedStudentId || "").trim();
        const ownHist = sid
          ? enrichPaymentHistoryWithReceipts(
              localStore.paymentHistory.filter((p) => String(p.studentId || "") === sid),
              feePaymentsAll as unknown as Record<string, unknown>[]
            )
          : [];
        return res.json({
          ok: true,
          configured: snap.configured,
          schemaReady: snap.schemaReady,
          siteBillingControl: siteCtrl,
          data: {
            siteBillingControl: siteCtrl,
            students: sid ? localStore.students.filter((s) => String(s.id || "") === sid) : [],
            studentCosts: sid ? localStore.studentCosts.filter((c) => String(c.studentId || "") === sid) : [],
            paymentHistory: ownHist,
            loans: [],
            results: {},
            attendance: {},
            attendanceTimes: {},
            attendanceLeaveTimes: {},
            admissions: [],
            studentFeePayments: [],
            recruitmentApplications: [],
          },
        });
      }

      const allowFeeSubsLocal = isMasterUser || canViewAnyModule(u, ["fees", "admissions", "students", "student-costs"]);
      const feePayments = allowFeeSubsLocal ? feePaymentsAll : [];
      const recruitmentApplications = canViewAnyModule(u, ["recruitment"]) ? await resolveRecruitmentApplications() : [];
      let adminStudentPasswords: Record<string, string> | undefined;
      if (isMasterUser) {
        await ensureSeededStudentAuthEntriesOnce({
          admissions: localStore.admissions,
          students: localStore.students,
          yearState: localStore.yearState,
        });
        const authMap = await resolveStudentAuthMap();
        const sessionSecret = await resolveSessionSecret();
        adminStudentPasswords = buildAdminStudentPasswordsMap(authMap, sessionSecret);
      }
      const enrichedLocalHistory = enrichPaymentHistoryWithReceipts(
        localStore.paymentHistory,
        feePaymentsAll as unknown as Record<string, unknown>[]
      );
      const staffSecret = isMasterUser ? await resolveSessionSecret() : "";
      const staffAccounts = isMasterUser
        ? (await resolveStaffAccounts()).map((acc) =>
            sanitizeStaffAccountForCaller(acc, u, staffSecret)
          )
        : undefined;
      const allowStudentsLocal = isMasterUser || canViewAnyModule(u, [
        "students",
        "attendance",
        "results",
        "exam-seat-plan",
        "fees",
        "library",
        "transport",
        "student-costs",
        "financial-accounts",
        "dashboard",
      ]);
      const allowFeesLocal = isMasterUser || canViewAnyModule(u, ["students", "fees", "student-costs", "financial-accounts", "dashboard"]);
      const allowAdmissionsLocal = isMasterUser || canViewAnyModule(u, ["admissions", "students"]);
      const allowFinLocal = isMasterUser || canViewAnyModule(u, ["financial-accounts"]);
      const [devProfLocal, leaderProfLocal, siteBrandLocal] = await Promise.all([
        resolveDeveloperProfile(),
        resolveLeadershipProfiles(),
        resolveSiteBranding(),
      ]);
      const localBaseSettings =
        localStore.settings && typeof localStore.settings === "object" && Object.keys(localStore.settings).length > 0
          ? scrubSettingsForRestricted(localStore.settings)
          : undefined;
      const mergedLocalSettings =
        localBaseSettings || devProfLocal || leaderProfLocal || siteBrandLocal
          ? mergeDeveloperProfileIntoSettings(
              mergeSiteBrandingIntoSettings(
                mergeLeadershipIntoSettings(localBaseSettings || {}, leaderProfLocal),
                siteBrandLocal
              ),
              devProfLocal
            )
          : undefined;
      const dashboardCountsLocal = buildRestrictedDashboardCounts(u, {
        employees: localStore.employees,
        admissions: localStore.admissions,
        expenses: localStore.expenses,
      });
      return res.json({
        ok: true,
        configured: snap.configured,
        schemaReady: snap.schemaReady,
        siteBillingControl: siteCtrl,
        data: {
          siteBillingControl: siteCtrl,
          ...(dashboardCountsLocal ? { dashboardCounts: dashboardCountsLocal } : {}),
          ...(mergedLocalSettings ? { settings: mergedLocalSettings } : {}),
          ...(Array.isArray(localStore.classes) ? { classes: localStore.classes } : {}),
          ...(Array.isArray(localStore.subjects) ? { subjects: localStore.subjects } : {}),
          ...(Array.isArray(localStore.teachers) ? { teachers: localStore.teachers } : {}),
          ...(Array.isArray(localStore.notices) ? { notices: localStore.notices } : {}),
          ...(Array.isArray(localStore.books) ? { books: localStore.books } : {}),
          ...(Array.isArray(localStore.routes) ? { routes: localStore.routes } : {}),
          ...(Array.isArray(localStore.costTypes) ? { costTypes: localStore.costTypes } : {}),
          ...(localStore.attendance ? { attendance: localStore.attendance } : {}),
          ...(localStore.attendanceTimes ? { attendanceTimes: localStore.attendanceTimes } : {}),
          ...(localStore.attendanceLeaveTimes ? { attendanceLeaveTimes: localStore.attendanceLeaveTimes } : {}),
          ...(localStore.results && Object.keys(localStore.results).length ? { results: localStore.results } : {}),
          ...(Array.isArray(localStore.loans) ? { loans: localStore.loans } : {}),
          ...(Array.isArray(localStore.departments) ? { departments: localStore.departments } : {}),
          ...(Array.isArray(localStore.employees) ? { employees: localStore.employees } : {}),
          ...(localStore.officeAttendance ? { officeAttendance: localStore.officeAttendance } : {}),
          ...(localStore.officeAttendanceTimes ? { officeAttendanceTimes: localStore.officeAttendanceTimes } : {}),
          ...(localStore.officeAttendanceLeaveTimes ? { officeAttendanceLeaveTimes: localStore.officeAttendanceLeaveTimes } : {}),
          ...(Array.isArray(localStore.leaves) ? { leaves: localStore.leaves } : {}),
          ...(Array.isArray(localStore.payroll) ? { payroll: localStore.payroll } : {}),
          ...(Array.isArray(localStore.salaryAdvances) ? { salaryAdvances: localStore.salaryAdvances } : {}),
          ...(Array.isArray(localStore.tasks) ? { tasks: localStore.tasks } : {}),
          ...(Array.isArray(localStore.expenses) ? { expenses: localStore.expenses } : {}),
          ...(Array.isArray(localStore.officeDocs) ? { officeDocs: localStore.officeDocs } : {}),
          ...(Array.isArray(localStore.media) ? { media: localStore.media } : {}),
          ...(localStore.routine ? { routine: localStore.routine } : {}),
          ...(Array.isArray(localStore.homework) ? { homework: localStore.homework } : {}),
          ...(Array.isArray(localStore.questionBank) ? { questionBank: localStore.questionBank } : {}),
          ...(Array.isArray(localStore.circulars) ? { circulars: localStore.circulars } : {}),
          ...(Array.isArray(localStore.achievements) ? { achievements: localStore.achievements } : {}),
          admissions: allowAdmissionsLocal ? localStore.admissions : [],
          students: allowStudentsLocal ? localStore.students : [],
          studentCosts: allowFeesLocal ? localStore.studentCosts : [],
          paymentHistory: allowFeesLocal ? enrichedLocalHistory : [],
          financialAccounts: allowFinLocal
            ? (Array.isArray(localStore.financialAccounts) ? localStore.financialAccounts : [])
            : [],
          studentFeePayments: feePayments,
          ...(devProfLocal ? { developerProfile: devProfLocal } : {}),
          ...(leaderProfLocal ? { leadershipProfiles: leaderProfLocal } : {}),
          ...(siteBrandLocal ? { siteBranding: siteBrandLocal } : {}),
          ...(canViewAnyModule(u, ["recruitment"]) ? { recruitmentApplications } : {}),
          ...(adminStudentPasswords ? { studentPasswords: adminStudentPasswords } : {}),
          ...(staffAccounts ? { staffAccounts } : {}),
          ...(localStore.yearState ? { yearState: filterYearStateForUser(localStore.yearState, u) } : {}),
        },
      });
    }
  );

  app.post(
    "/api/school/student-credentials",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || (!isMasterAdminUser(u) && !canEditAnyModule(u, ["students"]))) {
        return res.status(403).json({
          ok: false,
          message: "শিক্ষার্থী পাসওয়ার্ড পরিবর্তনের এডিট অনুমতি আপনার নেই।",
        });
      }

      const b = req.body || {};
      const studentUserId =
        typeof b.studentUserId === "string" ? b.studentUserId.trim().toUpperCase() : "";
      const newPassword = typeof b.newPassword === "string" ? b.newPassword : "";

      if (!studentUserId || !/^[A-Z0-9_-]{3,40}$/.test(studentUserId)) {
        return res.status(400).json({
          ok: false,
          message: "সঠিক শিক্ষার্থী ইউজার আইডি দিন।",
        });
      }
      if (!newPassword || newPassword.length < 4 || newPassword.length > 128) {
        return res.status(400).json({
          ok: false,
          message: "পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।",
        });
      }

      const credTenantId = getAuthTenantId(u);
      const authMap = await resolveStudentAuthMapForTenant(credTenantId);
      const prev = authMap[studentUserId];
      const { salt, hash } = await hashPasswordAsync(newPassword);
      const sessionSecret = await resolveSessionSecret();
      const admissionId =
        typeof b.admissionId === "string" && b.admissionId.trim()
          ? b.admissionId.trim()
          : prev?.admissionId || "";
      const linkedStudentId =
        typeof b.linkedStudentId === "string" && b.linkedStudentId.trim()
          ? b.linkedStudentId.trim()
          : prev?.linkedStudentId || "";
      authMap[studentUserId] = {
        userId: studentUserId,
        salt,
        hash,
        encPassword: encryptStudentPassword(newPassword, sessionSecret),
        admissionId,
        linkedStudentId,
        name: typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 140) : prev?.name || "",
        cls: typeof b.cls === "string" && b.cls.trim() ? b.cls.trim().slice(0, 60) : prev?.cls || "",
        section:
          typeof b.section === "string" && b.section.trim()
            ? b.section.trim().slice(0, 40)
            : prev?.section || "ক",
        year: typeof b.year === "string" && b.year.trim() ? b.year.trim().slice(0, 20) : prev?.year || "2026",
        directActive: !admissionId ? (b.directActive !== false) : Boolean(prev?.directActive),
        createdAt: prev?.createdAt || new Date().toISOString(),
      };
      await persistStudentAuthMapForTenant(credTenantId, authMap);

      return res.json({
        ok: true,
        userId: studentUserId,
      });
    }
  );

  app.patch(
    "/api/school/student-credentials/:userId",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || (!isMasterAdminUser(u) && !canEditAnyModule(u, ["students"]))) {
        return res.status(403).json({
          ok: false,
          message: "শিক্ষার্থী তথ্য বা পাসওয়ার্ড সম্পাদনার অনুমতি আপনার নেই।",
        });
      }

      const studentUserId = String(req.params.userId || "").trim().toUpperCase();
      if (!studentUserId || !/^[A-Z0-9_-]{3,40}$/.test(studentUserId)) {
        return res.status(400).json({ ok: false, message: "সঠিক শিক্ষার্থী ইউজার আইডি দিন।" });
      }

      const patchTenantId = getAuthTenantId(u);
      const authMap = await resolveStudentAuthMapForTenant(patchTenantId);
      const prev = authMap[studentUserId];
      if (!prev) {
        return res.status(404).json({ ok: false, message: "শিক্ষার্থী অ্যাকাউন্টটি পাওয়া যায়নি।" });
      }

      const b = (req.body || {}) as Record<string, unknown>;
      const rawNewUserId =
        typeof b.newUserId === "string" ? b.newUserId.trim().toUpperCase() : studentUserId;
      if (!rawNewUserId || !/^[A-Z0-9_-]{3,40}$/.test(rawNewUserId)) {
        return res.status(400).json({ ok: false, message: "নতুন শিক্ষার্থী ইউজার আইডিটি সঠিক নয় (৩-৪০ অক্ষর, A-Z/0-9/_/-)।" });
      }
      if (rawNewUserId !== studentUserId && authMap[rawNewUserId]) {
        return res.status(409).json({
          ok: false,
          message: `${rawNewUserId} ইউজার আইডি দিয়ে ইতিমধ্যেই অন্য অ্যাকাউন্ট রয়েছে।`,
        });
      }

      const newPassword = typeof b.newPassword === "string" ? b.newPassword : "";
      let salt = prev.salt;
      let hash = prev.hash;
      let encPassword = prev.encPassword;
      if (newPassword) {
        if (newPassword.length < 4 || newPassword.length > 128) {
          return res.status(400).json({
            ok: false,
            message: "পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।",
          });
        }
        const cred = await hashPasswordAsync(newPassword);
        salt = cred.salt;
        hash = cred.hash;
        const sessionSecret = await resolveSessionSecret();
        encPassword = encryptStudentPassword(newPassword, sessionSecret);
      }

      const updatedEntry: StudentAuthEntry = {
        ...prev,
        userId: rawNewUserId,
        salt,
        hash,
        encPassword,
        name: typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 140) : prev.name,
        cls: typeof b.cls === "string" && b.cls.trim() ? b.cls.trim().slice(0, 60) : prev.cls,
        section:
          typeof b.section === "string" && b.section.trim()
            ? b.section.trim().slice(0, 40)
            : prev.section,
        year: typeof b.year === "string" && b.year.trim() ? b.year.trim().slice(0, 20) : prev.year,
      };
      if (rawNewUserId !== studentUserId) {
        delete authMap[studentUserId];
      }
      authMap[rawNewUserId] = updatedEntry;
      await persistStudentAuthMapForTenant(patchTenantId, authMap);

      if (rawNewUserId !== studentUserId && patchTenantId === DEFAULT_TENANT_ID) {
        try {
          const localStore = readLocalSchoolStore();
          let localDirty = false;
          for (const adm of localStore.admissions) {
            if (
              (prev.admissionId && String(adm.id || "") === prev.admissionId) ||
              String(adm.studentUserId || "").trim().toUpperCase() === studentUserId
            ) {
              adm.studentUserId = rawNewUserId;
              localDirty = true;
            }
          }
          for (const stu of localStore.students) {
            if (
              (prev.linkedStudentId && String(stu.id || "") === prev.linkedStudentId) ||
              String(stu.studentUserId || "").trim().toUpperCase() === studentUserId
            ) {
              stu.studentUserId = rawNewUserId;
              localDirty = true;
            }
          }
          if (localDirty) writeLocalSchoolStore(localStore);
        } catch {
          // Non-fatal
        }
        await renameStudentUserIdInSupabase(studentUserId, rawNewUserId, prev.admissionId);
      }

      return res.json({ ok: true, userId: rawNewUserId, oldUserId: studentUserId });
    }
  );

  app.delete(
    "/api/school/student-credentials/:userId",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !isMasterAdminUser(u)) {
        return res.status(403).json({
          ok: false,
          message: "শিক্ষার্থী লগইন অ্যাকাউন্ট মুছে ফেলার অনুমতি নেই।",
        });
      }

      const studentUserId = String(req.params.userId || "").trim().toUpperCase();
      if (!studentUserId) {
        return res.status(400).json({ ok: false, message: "শিক্ষার্থী ইউজার আইডি দিন।" });
      }
      const delTenantId = getAuthTenantId(u);
      const authMap = await resolveStudentAuthMapForTenant(delTenantId);
      if (!authMap[studentUserId]) {
        return res.status(404).json({ ok: false, message: "শিক্ষার্থী অ্যাকাউন্টটি পাওয়া যায়নি।" });
      }
      delete authMap[studentUserId];
      await persistStudentAuthMapForTenant(delTenantId, authMap);
      return res.json({ ok: true, userId: studentUserId });
    }
  );

  app.post(
    "/api/school/sync",
    requireAuth,
    express.json({ limit: "15mb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student") {
        return res.status(403).json({
          ok: false,
          message: "শিক্ষার্থী অ্যাকাউন্ট থেকে ডেটা পরিবর্তন অনুমোদিত নয়।",
        });
      }
      const changes =
        req.body?.changes && typeof req.body.changes === "object"
          ? (req.body.changes as Record<string, unknown>)
          : {};
      const removals =
        req.body?.removals && typeof req.body.removals === "object"
          ? (req.body.removals as Record<string, string[]>)
          : {};

      const isMasterUser = isMasterAdminUser(u);
      const authoritativeDev = await resolveDeveloperProfile();
      const baselineDev = authoritativeDev || DEFAULT_DEV_PROFILE;
      let allowedEditSlices: Set<string> | undefined;
      let allowedDeleteSlices: Set<string> | undefined;
      if (!isMasterUser) {
        const perms = computeStaffAllowedSyncSlices(u);
        allowedEditSlices = perms.allowedEditSlices;
        allowedDeleteSlices = perms.allowedDeleteSlices;
        for (const sliceKey of Object.keys(changes)) {
          if (changes[sliceKey] === undefined) continue;
          const mods = SYNC_SLICE_TO_MODULES[sliceKey];
          if (!mods || !canEditAnyModule(u, mods)) {
            return res.status(403).json({
              ok: false,
              message: "এই অংশের তথ্য পরিবর্তন বা সংরক্ষণ করার অনুমতি আপনার নেই।",
            });
          }
        }
        for (const sliceKey of Object.keys(removals)) {
          const remArr = removals[sliceKey];
          if (!Array.isArray(remArr) || remArr.length === 0) continue;
          const mods = SYNC_SLICE_TO_MODULES[sliceKey];
          if (!mods || !canDeleteAnyModule(u, mods)) {
            return res.status(403).json({
              ok: false,
              message: "এই অংশের তথ্য মুছে ফেলার অনুমতি আপনার নেই।",
            });
          }
        }

        // Strict lock: restricted staff cannot alter or delete developer profile/photo fields
        if (findUnauthorizedDevKeyChange(changes.settings, baselineDev)) {
          return res.status(403).json({
            ok: false,
            message: "ডেভেলপারের তথ্য ও ছবি শুধুমাত্র ডেভেলপার প্যানেল থেকে মাস্টার অ্যাডমিন বা ডেভেলপার পরিবর্তন/মুছতে পারবেন।",
          });
        }
        const ysObj =
          changes.yearState && typeof changes.yearState === "object"
            ? (changes.yearState as Record<string, unknown>)
            : null;
        if (ysObj?.yearSnapshots && typeof ysObj.yearSnapshots === "object" && !Array.isArray(ysObj.yearSnapshots)) {
          for (const snapVal of Object.values(ysObj.yearSnapshots as Record<string, unknown>)) {
            if (snapVal && typeof snapVal === "object" && !Array.isArray(snapVal)) {
              const badKey = findUnauthorizedDevKeyChange((snapVal as Record<string, unknown>).settings, baselineDev);
              if (badKey) {
                return res.status(403).json({
                  ok: false,
                  message: "ডেভেলপারের তথ্য ও ছবি শুধুমাত্র ডেভেলপার প্যানেল থেকে মাস্টার অ্যাডমিন বা ডেভেলপার পরিবর্তন/মুছতে পারবেন।",
                });
              }
            }
          }
        }
      }

      // Strictly isolated sync path for non-default client institutions
      const syncTenantId = getAuthTenantId(u);
      if (syncTenantId !== DEFAULT_TENANT_ID) {
        const tEntry = await findTenantEntry(syncTenantId);
        if (!tEntry) {
          return res.status(404).json({ ok: false, message: "প্রতিষ্ঠানটি পাওয়া যায়নি।" });
        }
        if (tEntry.status === "suspended" && !isPlatformOwnerUser(u)) {
          return res.status(403).json({
            ok: false,
            message: "এই প্রতিষ্ঠানটির অ্যাকাউন্টটি সাময়িকভাবে স্থগিত রয়েছে। ডেটা পরিবর্তন করা যাবে না।",
          });
        }
        const existingData = await loadTenantData(tEntry.id, tEntry, true);
        const merged = applyTenantSyncChanges(existingData, changes, removals, allowedEditSlices, allowedDeleteSlices);
        const saved = await saveTenantData(tEntry.id, tEntry.name, merged);
        if (!saved) {
          return res.status(500).json({ ok: false, message: "প্রতিষ্ঠানের ডেটা সংরক্ষণ করা যায়নি।" });
        }
        return res.json({ ok: true, tenantId: tEntry.id, offlineLocal: !getSupabaseConfig().configured });
      }

      // Persist Founder, Principal photo, Vice-Principal profiles & website favicon when authorized settings editors save settings
      if ((isMasterUser || allowedEditSlices?.has("settings")) && changes.settings && typeof changes.settings === "object") {
        let sObj = changes.settings as Record<string, unknown>;
        if (LEADERSHIP_PROFILE_KEYS.some((k) => k in sObj)) {
          const existingLeader = await resolveLeadershipProfiles();
          const savedLeader = await persistLeadershipProfiles(sObj, existingLeader);
          sObj = { ...sObj, ...savedLeader };
        }
        if (SITE_BRANDING_KEYS.some((k) => k in sObj)) {
          const existingBrand = await resolveSiteBranding();
          const savedBrand = await persistSiteBranding(sObj, existingBrand);
          sObj = { ...sObj, ...savedBrand };
        }
        changes.settings = sObj;
      }

      // Preserve authoritative developer profile on general settings/yearState sync
      if (authoritativeDev) {
        if (changes.settings && typeof changes.settings === "object") {
          changes.settings = mergeDeveloperProfileIntoSettings(changes.settings, authoritativeDev);
        }
        if (changes.yearState && typeof changes.yearState === "object") {
          changes.yearState = enforceDevProfileOnYearState(changes.yearState, authoritativeDev);
        }
      }

      // Mirror key student/admission slices into local fallback store so auth/profile works offline too
      const localStore = readLocalSchoolStore();
      if (Array.isArray(removals.admissions) && removals.admissions.length) {
        const remSet = new Set(removals.admissions.map((x) => String(x || "")));
        localStore.admissions = localStore.admissions.filter((a) => !remSet.has(String(a.id || "")));
        const authMap = await resolveStudentAuthMap();
        let authChanged = false;
        for (const [k, v] of Object.entries(authMap)) {
          if (v && remSet.has(v.admissionId)) {
            delete authMap[k];
            authChanged = true;
          }
        }
        if (authChanged) {
          writeJsonFile(STUDENT_AUTH_FILE, authMap);
        }
      }
      if (Array.isArray(changes.admissions)) {
        const incoming = changes.admissions as Record<string, unknown>[];
        const byId = new Map<string, Record<string, unknown>>();
        for (const a of localStore.admissions) {
          if (a && a.id) byId.set(String(a.id), a);
        }
        const authMap = readJsonFile<Record<string, StudentAuthEntry>>(STUDENT_AUTH_FILE, {});
        let authDirty = false;
        for (const r of incoming) {
          const id = String(r.id || "").trim();
          if (!id) continue;
          const prev = byId.get(id) || {};
          byId.set(id, { ...prev, ...r });
          const suid = String(r.studentUserId || prev.studentUserId || "").trim().toUpperCase();
          if (suid && authMap[suid]) {
            authMap[suid] = {
              ...authMap[suid],
              linkedStudentId: String(r.linkedStudentId || authMap[suid].linkedStudentId || ""),
              name: String(r.name || authMap[suid].name || ""),
              cls: String(r.cls || authMap[suid].cls || ""),
              section: String(r.section || authMap[suid].section || ""),
              year: String(r.year || authMap[suid].year || ""),
            };
            authDirty = true;
          }
        }
        localStore.admissions = Array.from(byId.values());
        if (authDirty) writeJsonFile(STUDENT_AUTH_FILE, authMap);
      }
      if (Array.isArray(changes.students)) {
        const byId = new Map<string, Record<string, unknown>>();
        for (const s of localStore.students) {
          if (s && s.id) byId.set(String(s.id), s);
        }
        for (const s of changes.students as Record<string, unknown>[]) {
          if (s && s.id) byId.set(String(s.id), { ...(byId.get(String(s.id)) || {}), ...s });
        }
        localStore.students = Array.from(byId.values());
      }
      if (Array.isArray(removals.students) && removals.students.length) {
        const remSet = new Set(removals.students.map(String));
        localStore.students = localStore.students.filter((s) => !remSet.has(String(s.id || "")));
      }
      if (Array.isArray(removals.studentCosts) && removals.studentCosts.length) {
        const remSet = new Set(removals.studentCosts.map(String));
        localStore.studentCosts = localStore.studentCosts.filter((c) => !remSet.has(String(c.id || "")));
      }
      if (Array.isArray(changes.studentCosts)) {
        const byId = new Map<string, Record<string, unknown>>();
        for (const c of localStore.studentCosts) {
          if (c && c.id) byId.set(String(c.id), c);
        }
        for (const c of changes.studentCosts as Record<string, unknown>[]) {
          if (c && c.id) byId.set(String(c.id), { ...(byId.get(String(c.id)) || {}), ...c });
        }
        localStore.studentCosts = Array.from(byId.values());
      }
      if (Array.isArray(removals.paymentHistory) && removals.paymentHistory.length) {
        const remSet = new Set(removals.paymentHistory.map(String));
        localStore.paymentHistory = localStore.paymentHistory.filter((p) => !remSet.has(String(p.id || "")));
      }
      if (Array.isArray(changes.paymentHistory)) {
        const byId = new Map<string, Record<string, unknown>>();
        for (const p of localStore.paymentHistory) {
          if (p && p.id) byId.set(String(p.id), p);
        }
        for (const p of changes.paymentHistory as Record<string, unknown>[]) {
          if (p && p.id) byId.set(String(p.id), p);
        }
        localStore.paymentHistory = Array.from(byId.values());
      }
      if ((isMasterUser || allowedEditSlices?.has("settings")) && changes.settings && typeof changes.settings === "object" && !Array.isArray(changes.settings)) {
        const cleanSetForLocal = scrubSettingsForRestricted(changes.settings) as Record<string, unknown>;
        localStore.settings = {
          ...(localStore.settings && typeof localStore.settings === "object" ? localStore.settings : {}),
          ...cleanSetForLocal,
        };
        if (
          (!isMasterUser || !(changes.yearState && typeof changes.yearState === "object")) &&
          localStore.yearState &&
          typeof localStore.yearState === "object"
        ) {
          const ys = { ...localStore.yearState };
          if (ys.yearSnapshots && typeof ys.yearSnapshots === "object" && !Array.isArray(ys.yearSnapshots)) {
            const nextSnaps: Record<string, unknown> = { ...(ys.yearSnapshots as Record<string, unknown>) };
            for (const [yr, snap] of Object.entries(nextSnaps)) {
              if (snap && typeof snap === "object" && !Array.isArray(snap)) {
                const sr = snap as Record<string, unknown>;
                const prevSet =
                  sr.settings && typeof sr.settings === "object" && !Array.isArray(sr.settings)
                    ? (sr.settings as Record<string, unknown>)
                    : {};
                nextSnaps[yr] = { ...sr, settings: { ...prevSet, ...cleanSetForLocal } };
              }
            }
            ys.yearSnapshots = nextSnaps;
            localStore.yearState = ys;
          }
        }
      }
      if (Array.isArray(removals.classes) && removals.classes.length) {
        const remSet = new Set(removals.classes.map(String));
        if (Array.isArray(localStore.classes)) {
          localStore.classes = localStore.classes.filter((c) => !remSet.has(String(c?.id || "")));
        }
        localStore.seed2026Done = true;
      }
      if (Array.isArray(changes.classes)) {
        localStore.classes = changes.classes as Record<string, unknown>[];
      }
      const mirrorLocalArraySlice = (
        key:
          | "subjects"
          | "teachers"
          | "notices"
          | "books"
          | "routes"
          | "costTypes"
          | "loans"
          | "departments"
          | "employees"
          | "leaves"
          | "payroll"
          | "salaryAdvances"
          | "tasks"
          | "expenses"
          | "officeDocs"
          | "media"
          | "homework"
          | "questionBank"
          | "circulars"
          | "achievements"
      ) => {
        const remIds = Array.isArray(removals[key]) ? removals[key].map(String) : [];
        const inc = Array.isArray(changes[key]) ? (changes[key] as Record<string, unknown>[]) : null;
        if (remIds.length && Array.isArray(localStore[key])) {
          const remSet = new Set(remIds);
          localStore[key] = (localStore[key] || []).filter((x) => !remSet.has(String(x?.id || "")));
        }
        if (inc) {
          localStore[key] = inc;
        }
      };
      for (const arrKey of [
        "subjects",
        "teachers",
        "notices",
        "books",
        "routes",
        "costTypes",
        "loans",
        "departments",
        "employees",
        "leaves",
        "payroll",
        "salaryAdvances",
        "tasks",
        "expenses",
        "officeDocs",
        "media",
        "homework",
        "questionBank",
        "circulars",
        "achievements",
      ] as const) {
        mirrorLocalArraySlice(arrKey);
      }
      if (changes.attendance && typeof changes.attendance === "object" && !Array.isArray(changes.attendance)) {
        localStore.attendance = changes.attendance as Record<string, unknown>;
      }
      if (changes.attendanceTimes && typeof changes.attendanceTimes === "object" && !Array.isArray(changes.attendanceTimes)) {
        localStore.attendanceTimes = changes.attendanceTimes as Record<string, unknown>;
      }
      if (changes.attendanceLeaveTimes && typeof changes.attendanceLeaveTimes === "object" && !Array.isArray(changes.attendanceLeaveTimes)) {
        localStore.attendanceLeaveTimes = changes.attendanceLeaveTimes as Record<string, unknown>;
      }
      if (changes.results && typeof changes.results === "object" && !Array.isArray(changes.results)) {
        localStore.results = changes.results as Record<string, unknown>;
      }
      if (changes.officeAttendance && typeof changes.officeAttendance === "object" && !Array.isArray(changes.officeAttendance)) {
        localStore.officeAttendance = changes.officeAttendance as Record<string, unknown>;
      }
      if (changes.officeAttendanceTimes && typeof changes.officeAttendanceTimes === "object" && !Array.isArray(changes.officeAttendanceTimes)) {
        localStore.officeAttendanceTimes = changes.officeAttendanceTimes as Record<string, unknown>;
      }
      if (changes.officeAttendanceLeaveTimes && typeof changes.officeAttendanceLeaveTimes === "object" && !Array.isArray(changes.officeAttendanceLeaveTimes)) {
        localStore.officeAttendanceLeaveTimes = changes.officeAttendanceLeaveTimes as Record<string, unknown>;
      }
      if (changes.routine && typeof changes.routine === "object" && !Array.isArray(changes.routine)) {
        localStore.routine = changes.routine as Record<string, unknown>;
      }
      if (isMasterUser && changes.yearState && typeof changes.yearState === "object") {
        const ys = changes.yearState as Record<string, unknown>;
        localStore.yearState = ys;
        const activeYr = String(ys.activeYear || "").trim();
        const snaps =
          ys.yearSnapshots && typeof ys.yearSnapshots === "object"
            ? (ys.yearSnapshots as Record<string, Record<string, unknown>>)
            : {};
        const snap2026 = snaps["2026"];
        if (snap2026 && (snap2026.seed2026Done === true || snap2026._userModified2026 === true)) {
          localStore.seed2026Done = true;
        }
        const activeSnap = activeYr ? snaps[activeYr] : undefined;
        if (activeSnap?.settings && typeof activeSnap.settings === "object" && !Array.isArray(activeSnap.settings)) {
          localStore.settings = {
            ...(localStore.settings && typeof localStore.settings === "object" ? localStore.settings : {}),
            ...(activeSnap.settings as Record<string, unknown>),
          };
        }
        if (
          activeSnap &&
          Array.isArray(activeSnap.classes) &&
          !Array.isArray(changes.classes)
        ) {
          localStore.classes = activeSnap.classes as Record<string, unknown>[];
        }
        if (
          activeSnap &&
          Array.isArray(activeSnap.subjects) &&
          !Array.isArray(changes.subjects)
        ) {
          localStore.subjects = activeSnap.subjects as Record<string, unknown>[];
        }
        if (
          activeSnap &&
          Array.isArray(activeSnap.paymentHistory) &&
          activeSnap.paymentHistory.length === 0 &&
          !Array.isArray(changes.paymentHistory)
        ) {
          localStore.paymentHistory = [];
        }
        if (
          activeSnap &&
          Array.isArray(activeSnap.students) &&
          activeSnap.students.length === 0 &&
          !Array.isArray(changes.students)
        ) {
          localStore.students = [];
          localStore.studentCosts = [];
        }
      }
      if (Array.isArray(changes.financialAccounts)) {
        const allowDeleteFin = isMasterUser || Boolean(allowedDeleteSlices?.has("financialAccounts"));
        const prevFin = Array.isArray(localStore.financialAccounts) ? localStore.financialAccounts : [];
        let nextFin = (changes.financialAccounts as Record<string, unknown>[]).filter(
          (x) => x && typeof x === "object" && x.id && x.title
        );
        if (!allowDeleteFin) {
          const nextIds = new Set(nextFin.map((x) => String(x.id)));
          for (const prevItem of prevFin) {
            const pid = String(prevItem?.id || "");
            if (pid && !nextIds.has(pid)) {
              nextFin.push(prevItem);
              nextIds.add(pid);
            }
          }
        }
        localStore.financialAccounts = nextFin;
      }
      if (Array.isArray(changes.studentFeePayments)) {
        const allowDeleteFee = isMasterUser || Boolean(allowedDeleteSlices?.has("studentFeePayments"));
        const prevPays = readJsonFile<StudentFeePaymentEntry[]>(STUDENT_FEE_PAYMENTS_FILE, []);
        let nextPays = (changes.studentFeePayments as Record<string, unknown>[]).filter(
          (x) => x && typeof x === "object" && x.id
        ) as unknown as StudentFeePaymentEntry[];
        if (!allowDeleteFee && Array.isArray(prevPays)) {
          const nextIds = new Set(nextPays.map((x) => String(x.id)));
          for (const prevItem of prevPays) {
            const pid = String(prevItem?.id || "");
            if (pid && !nextIds.has(pid)) {
              nextPays.push(prevItem);
              nextIds.add(pid);
            }
          }
        }
        await persistStudentFeePayments(nextPays);
      }
      writeLocalSchoolStore(localStore);

      const sbCfg = getSupabaseConfig();
      if (!sbCfg.configured) {
        broadcastSchoolUpdate("sync", Object.keys(changes));
        return res.json({ ok: true, schemaReady: false, offlineLocal: true, touchedTables: Object.keys(changes) });
      }

      const result = await syncSlicesToSupabase(changes, removals, {
        isMaster: isMasterUser,
        allowedEditSlices,
        allowedDeleteSlices,
      });
      if (!result.ok) {
        return res.status(result.schemaReady ? 500 : 503).json(result);
      }
      return res.json(result);
    }
  );

  // ============================================================
  // শিক্ষার্থী পোর্টাল — প্রোফাইল, বকেয়া, মানি রিসিট আপলোড ও অ্যাডমিন অনুমোদন
  // ============================================================

  app.get(
    "/api/student/profile",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (u.role !== "student") {
        return res.status(403).json({
          ok: false,
          message: "এই তথ্য শুধু লগইনকৃত শিক্ষার্থীর জন্য।",
        });
      }

      const authMap = await resolveStudentAuthMap();
      const cred = authMap[u.id.trim().toUpperCase()];
      const admissionId = u.admissionId || cred?.admissionId || "";
      const linkedStudentId = u.linkedStudentId || cred?.linkedStudentId || "";

      if (getSupabaseConfig().configured && admissionId) {
        const bundle = await loadStudentScopedBundleFromSupabase({
          admissionId,
          linkedStudentId,
          studentUserId: u.id,
        });
        if (bundle && bundle.admission) {
          if (String(bundle.admission.status || "") !== "approved") {
            return res.status(403).json({
              ok: false,
              message: "আপনার ভর্তি আবেদন এখনো অনুমোদিত নয়।",
            });
          }
          return res.json({ ok: true, profile: bundle });
        }
      }

      // Offline / local fallback or direct Developer-created Student ID
      const localStore = readLocalSchoolStore();
      const activeIds = new Set(localStore.students.map((s) => String(s.id || "")));
      const matchingAdms = localStore.admissions.filter(
        (a) =>
          String(a.status || "") === "approved" &&
          ((admissionId && String(a.id || "") === admissionId) ||
            String(a.studentUserId || "").trim().toUpperCase() === u.id.trim().toUpperCase())
      );
      const adm =
        matchingAdms.find((a) => activeIds.has(String(a.linkedStudentId || ""))) ||
        matchingAdms.slice().sort((a, b) => Number(b.year || 0) - Number(a.year || 0))[0] ||
        (cred?.directActive
          ? {
              id: cred.admissionId || "",
              studentUserId: cred.userId,
              name: cred.name || cred.userId,
              cls: cred.cls || "",
              section: cred.section || "ক",
              year: cred.year || "2026",
              status: "approved",
            }
          : null);
      if (!adm || String(adm.status || "") !== "approved") {
        return res.status(403).json({
          ok: false,
          message: "আপনার অনুমোদিত শিক্ষার্থী প্রোফাইল পাওয়া যায়নি।",
        });
      }
      const sid = String(adm.linkedStudentId || linkedStudentId || "");
      const suidNorm = u.id.trim().toUpperCase();
      const student =
        localStore.students.find((s) => sid && String(s.id || "") === sid) ||
        localStore.students.find((s) => String(s.admissionId || "") === String(adm.id || "")) ||
        localStore.students.find((s) => suidNorm && String(s.studentUserId || "").trim().toUpperCase() === suidNorm) ||
        null;
      const effSid = student ? String(student.id || "") : sid;
      const costs = effSid
        ? localStore.studentCosts.filter((c) => String(c.studentId || "") === effSid)
        : [];
      const rawPaymentHistory = effSid
        ? localStore.paymentHistory.filter((p) => String(p.studentId || "") === effSid)
        : [];
      const resolvedAdmId = String(adm.id || admissionId || "");
      const ysActive =
        localStore.yearState && typeof localStore.yearState === "object"
          ? String((localStore.yearState as Record<string, unknown>).activeYear || "")
          : "";
      const isPromotedActiveStu = Boolean(student && String(student.id || "") !== String(adm.linkedStudentId || ""));
      const resolvedYr = isPromotedActiveStu && ysActive ? ysActive : (adm.year ? String(adm.year) : ysActive);
      const allSubs = await resolveStudentFeePayments();
      const feeSubmissions = allSubs.filter((f) => {
        const fYr = String(
          f.year ||
            (typeof f.paymentDate === "string" && /^\d{4}/.test(f.paymentDate) ? f.paymentDate.slice(0, 4) : "") ||
            (typeof f.submittedAt === "string" && /^\d{4}/.test(f.submittedAt) ? f.submittedAt.slice(0, 4) : "")
        ).trim();
        if (resolvedYr && fYr && fYr !== resolvedYr) return false;
        if (resolvedYr && !fYr) return false;
        return Boolean(
          (resolvedAdmId && f.admissionId === resolvedAdmId) ||
            f.studentUserId.toUpperCase() === suidNorm ||
            (effSid && f.studentId === effSid)
        );
      });
      const paymentHistory = enrichPaymentHistoryWithReceipts(
        rawPaymentHistory,
        feeSubmissions as unknown as Record<string, unknown>[]
      );
      return res.json({
        ok: true,
        profile: {
          admission: adm,
          student,
          costs,
          paymentHistory,
          feeSubmissions,
          results: null,
        },
      });
    }
  );

  app.post(
    "/api/student/payments",
    requireAuth,
    express.json({ limit: "15mb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role !== "student") {
        return res.status(403).json({
          ok: false,
          message: "শুধু শিক্ষার্থী অ্যাকাউন্ট থেকে ফি রিসিট জমা দেওয়া যাবে।",
        });
      }

      const b = req.body || {};
      const amount = Math.round(Number(b.amount || 0));
      const paymentMethod = typeof b.paymentMethod === "string" ? b.paymentMethod.trim().slice(0, 64) : "";
      const paymentAccount = typeof b.paymentAccount === "string" ? b.paymentAccount.trim().slice(0, 140) : "";
      const paymentTxId = typeof b.paymentTxId === "string" ? b.paymentTxId.trim().slice(0, 100) : "";
      const feeHead = typeof b.feeHead === "string" && b.feeHead.trim() ? b.feeHead.trim().slice(0, 140) : "মাসিক বেতন";
      const costItemId = typeof b.costItemId === "string" ? b.costItemId.trim().slice(0, 100) : "";
      const month = typeof b.month === "string" ? b.month.trim().slice(0, 48) : "";
      const rawPaymentDate = typeof b.paymentDate === "string" ? b.paymentDate.trim() : "";
      const paymentDate = /^\d{4}-\d{2}-\d{2}$/.test(rawPaymentDate)
        ? rawPaymentDate
        : new Date().toISOString().slice(0, 10);
      const note = typeof b.note === "string" ? b.note.trim().slice(0, 260) : "";
      const receiptDataUrl = typeof b.receiptDataUrl === "string" ? b.receiptDataUrl.trim() : "";

      if (!amount || amount <= 0 || amount > 1000000) {
        return res.status(400).json({
          ok: false,
          message: "সঠিক টাকার পরিমাণ লিখুন।",
        });
      }
      if (!paymentMethod) {
        return res.status(400).json({
          ok: false,
          message: "পেমেন্টের মাধ্যম (নগদ / বিকাশ / ব্যাংক / সরাসরি) নির্বাচন করুন।",
        });
      }
      if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(receiptDataUrl)) {
        return res.status(400).json({
          ok: false,
          message: "পেমেন্ট মানি রিসিটের স্পষ্ট ছবি (JPG / PNG / WebP) আপলোড করুন।",
        });
      }

      // Derive verified student identity strictly on the server from auth token + admission record
      const authMap = await resolveStudentAuthMap();
      const cred = authMap[u.id.trim().toUpperCase()];
      const admissionId = u.admissionId || cred?.admissionId || "";
      let admRecord: Record<string, unknown> | null = null;
      let studentRecord: Record<string, unknown> | null = null;

      if (getSupabaseConfig().configured) {
        const bundle = await loadStudentScopedBundleFromSupabase({
          admissionId,
          linkedStudentId: u.linkedStudentId || cred?.linkedStudentId || "",
          studentUserId: u.id,
        });
        admRecord = (bundle?.admission as Record<string, unknown>) || null;
        studentRecord = (bundle?.student as Record<string, unknown>) || null;
      }
      if (!admRecord) {
        const localStore = readLocalSchoolStore();
        const activeIds = new Set(localStore.students.map((s) => String(s.id || "")));
        const matchingAdms = localStore.admissions.filter(
          (a) =>
            String(a.status || "") === "approved" &&
            ((admissionId && String(a.id || "") === admissionId) ||
              String(a.studentUserId || "").trim().toUpperCase() === u.id.trim().toUpperCase())
        );
        admRecord =
          matchingAdms.find((a) => activeIds.has(String(a.linkedStudentId || ""))) ||
          matchingAdms.slice().sort((a, b) => Number(b.year || 0) - Number(a.year || 0))[0] ||
          null;
        if (admRecord && !studentRecord) {
          const sid = String(admRecord.linkedStudentId || u.linkedStudentId || "");
          studentRecord =
            localStore.students.find(
              (s) =>
                (sid && String(s.id || "") === sid) ||
                String(s.admissionId || "") === String(admRecord!.id || "")
            ) || null;
        }
      }

      if (!admRecord || String(admRecord.status || "") !== "approved") {
        return res.status(403).json({
          ok: false,
          message: "শুধু অনুমোদিত শিক্ষার্থীরাই বকেয়া পেমেন্ট রিসিট জমা দিতে পারবেন।",
        });
      }

      const uploaded = await uploadFeeReceiptImageToSupabase(receiptDataUrl);
      if (!uploaded.url) {
        return res.status(400).json({
          ok: false,
          message: "মানি রিসিট ছবি সংরক্ষণ করা যায়নি — অপেক্ষাকৃত ছোট স্পষ্ট ছবি দিন।",
        });
      }

      const newEntry: StudentFeePaymentEntry = {
        id: `fp-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        studentId: String(studentRecord?.id || admRecord.linkedStudentId || u.linkedStudentId || ""),
        admissionId: String(admRecord.id || admissionId || ""),
        studentUserId: u.id.trim().toUpperCase(),
        studentName: String(studentRecord?.name || admRecord.name || cred?.name || u.id),
        year: String(admRecord.year || u.year || "2026"),
        cls: String(studentRecord?.cls || admRecord.cls || u.cls || ""),
        section: String(studentRecord?.section || admRecord.section || u.section || "ক"),
        roll: Number(studentRecord?.roll || admRecord.assignedRoll || 0),
        feeHead,
        costItemId,
        month,
        paymentDate,
        amount,
        paymentMethod,
        paymentAccount,
        paymentTxId,
        note,
        receiptUrl: uploaded.url,
        receiptStoragePath: uploaded.storagePath,
        status: "pending",
        submittedAt: new Date().toISOString(),
      };

      const curList = await resolveStudentFeePayments();
      const nextList = [newEntry, ...curList];
      await persistStudentFeePayments(nextList);
      broadcastSchoolUpdate("student-payment", ["office_docs"]);

      return res.json({
        ok: true,
        payment: newEntry,
      });
    }
  );

  app.post(
    "/api/school/student-payments/decision",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !canEditAnyModule(u, ["fees", "students", "admissions", "student-costs"])) {
        return res.status(403).json({
          ok: false,
          message: "পেমেন্ট অনুমোদন বা বাতিলের অনুমতি আপনার নেই।",
        });
      }

      const paymentId = typeof req.body?.paymentId === "string" ? req.body.paymentId.trim() : "";
      const decision = typeof req.body?.decision === "string" ? req.body.decision.trim() : "";
      if (!paymentId || (decision !== "approved" && decision !== "rejected")) {
        return res.status(400).json({
          ok: false,
          message: "সঠিক পেমেন্ট আইডি ও সিদ্ধান্ত (approved/rejected) দিন।",
        });
      }

      const curList = await resolveStudentFeePayments();
      const target = curList.find((p) => p.id === paymentId);
      if (!target) {
        return res.status(404).json({
          ok: false,
          message: "পেমেন্ট রিসিটটি পাওয়া যায়নি।",
        });
      }
      if (target.status !== "pending") {
        return res.json({
          ok: true,
          alreadyProcessed: true,
          payment: target,
        });
      }

      const updated: StudentFeePaymentEntry = {
        ...target,
        status: decision,
        reviewedAt: new Date().toISOString(),
        reviewedBy: u.id,
      };
      const nextList = curList.map((p) => (p.id === paymentId ? updated : p));
      await persistStudentFeePayments(nextList);
      broadcastSchoolUpdate("student-payment-decision", ["office_docs"]);

      return res.json({
        ok: true,
        alreadyProcessed: false,
        payment: updated,
      });
    }
  );

  app.post(
    "/api/school/admin-payments",
    requireAuth,
    express.json({ limit: "15mb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !canEditAnyModule(u, ["fees", "students", "student-costs"])) {
        return res.status(403).json({
          ok: false,
          message: "অ্যাডমিন পেমেন্ট এন্ট্রি করার অনুমতি আপনার নেই।",
        });
      }

      const b = req.body || {};
      const amount = Math.round(Number(b.amount || 0));
      const paymentMethod =
        typeof b.paymentMethod === "string" ? b.paymentMethod.trim().slice(0, 64) : "";
      const rawPaymentDate =
        typeof b.paymentDate === "string" ? b.paymentDate.trim() : "";
      const paymentDate = /^\d{4}-\d{2}-\d{2}$/.test(rawPaymentDate)
        ? rawPaymentDate
        : new Date().toISOString().slice(0, 10);
      const paymentAccount =
        typeof b.paymentAccount === "string" ? b.paymentAccount.trim().slice(0, 140) : "";
      const paymentTxId =
        typeof b.paymentTxId === "string" ? b.paymentTxId.trim().slice(0, 100) : "";
      const feeHead =
        typeof b.feeHead === "string" && b.feeHead.trim()
          ? b.feeHead.trim().slice(0, 140)
          : "মাসিক বেতন";
      const costItemId =
        typeof b.costItemId === "string" ? b.costItemId.trim().slice(0, 100) : "";
      const month = typeof b.month === "string" ? b.month.trim().slice(0, 48) : "";
      const note = typeof b.note === "string" ? b.note.trim().slice(0, 260) : "";
      const receiptDataUrl =
        typeof b.receiptDataUrl === "string" ? b.receiptDataUrl.trim() : "";

      if (!amount || amount <= 0 || amount > 1000000) {
        return res.status(400).json({
          ok: false,
          message: "সঠিক টাকার পরিমাণ লিখুন।",
        });
      }
      if (!paymentMethod) {
        return res.status(400).json({
          ok: false,
          message: "পেমেন্ট মাধ্যম (নগদ / বিকাশ / ব্যাংক / সরাসরি) নির্বাচন করুন।",
        });
      }

      let receiptUrl = "";
      let receiptStoragePath = "";
      if (receiptDataUrl) {
        if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(receiptDataUrl)) {
          const uploaded = await uploadFeeReceiptImageToSupabase(receiptDataUrl);
          if (!uploaded.url) {
            return res.status(400).json({
              ok: false,
              message: "মানি রিসিট ছবি সংরক্ষণ করা যায়নি — অপেক্ষাকৃত ছোট স্পষ্ট ছবি দিন।",
            });
          }
          receiptUrl = uploaded.url;
          receiptStoragePath = uploaded.storagePath;
        } else if (/^https?:\/\//i.test(receiptDataUrl)) {
          receiptUrl = receiptDataUrl.slice(0, 1000);
        } else {
          return res.status(400).json({
            ok: false,
            message: "মানি রিসিটের সঠিক ছবি (JPG / PNG / WebP) নির্বাচন করুন।",
          });
        }
      }

      const nowIso = new Date().toISOString();
      const newEntry: StudentFeePaymentEntry = {
        id: `fp-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        studentId: typeof b.studentId === "string" ? b.studentId.trim().slice(0, 120) : "",
        admissionId: typeof b.admissionId === "string" ? b.admissionId.trim().slice(0, 120) : "",
        studentUserId:
          typeof b.studentUserId === "string"
            ? b.studentUserId.trim().toUpperCase().slice(0, 64)
            : "",
        studentName:
          typeof b.studentName === "string" ? b.studentName.trim().slice(0, 140) : "",
        year: typeof b.year === "string" && b.year.trim() ? b.year.trim().slice(0, 16) : "2026",
        cls: typeof b.cls === "string" ? b.cls.trim().slice(0, 64) : "",
        section: typeof b.section === "string" && b.section.trim() ? b.section.trim().slice(0, 64) : "ক",
        roll: Math.max(0, Math.round(Number(b.roll || 0))),
        feeHead,
        costItemId,
        month,
        paymentDate,
        amount,
        paymentMethod,
        paymentAccount,
        paymentTxId,
        note,
        receiptUrl,
        receiptStoragePath,
        status: "approved",
        submittedAt: nowIso,
        reviewedAt: nowIso,
        reviewedBy: u.id,
      };

      const curList = await resolveStudentFeePayments();
      const nextList = [newEntry, ...curList];
      await persistStudentFeePayments(nextList);
      broadcastSchoolUpdate("student-payment-decision", ["office_docs"]);

      return res.json({
        ok: true,
        payment: newEntry,
      });
    }
  );

  app.patch(
    "/api/school/admin-payments/:paymentId",
    requireAuth,
    express.json({ limit: "15mb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !canEditAnyModule(u, ["fees", "students", "student-costs"])) {
        return res.status(403).json({
          ok: false,
          message: "পেমেন্ট লেনদেন এডিট করার অনুমতি আপনার নেই।",
        });
      }

      const paymentId = typeof req.params.paymentId === "string" ? req.params.paymentId.trim().slice(0, 120) : "";
      if (!paymentId) {
        return res.status(400).json({ ok: false, message: "সঠিক পেমেন্ট আইডি দিন।" });
      }

      const curList = await resolveStudentFeePayments();
      const idx = curList.findIndex((p) => p.id === paymentId);
      if (idx < 0) {
        return res.status(404).json({ ok: false, message: "পেমেন্ট রেকর্ডটি পাওয়া যায়নি।" });
      }

      const existing = curList[idx];
      const b = req.body || {};
      const amount = b.amount !== undefined ? Math.round(Number(b.amount || 0)) : existing.amount;
      if (!amount || amount <= 0 || amount > 1000000) {
        return res.status(400).json({ ok: false, message: "সঠিক টাকার পরিমাণ লিখুন।" });
      }

      const paymentMethod =
        typeof b.paymentMethod === "string" && b.paymentMethod.trim()
          ? b.paymentMethod.trim().slice(0, 64)
          : existing.paymentMethod;
      const rawPaymentDate = typeof b.paymentDate === "string" ? b.paymentDate.trim() : "";
      const paymentDate = /^\d{4}-\d{2}-\d{2}$/.test(rawPaymentDate)
        ? rawPaymentDate
        : existing.paymentDate;
      const paymentAccount =
        b.paymentAccount !== undefined && typeof b.paymentAccount === "string"
          ? b.paymentAccount.trim().slice(0, 140)
          : existing.paymentAccount;
      const paymentTxId =
        b.paymentTxId !== undefined && typeof b.paymentTxId === "string"
          ? b.paymentTxId.trim().slice(0, 100)
          : existing.paymentTxId;
      const feeHead =
        typeof b.feeHead === "string" && b.feeHead.trim()
          ? b.feeHead.trim().slice(0, 140)
          : existing.feeHead;
      const costItemId =
        b.costItemId !== undefined && typeof b.costItemId === "string"
          ? b.costItemId.trim().slice(0, 100)
          : existing.costItemId;
      const month =
        b.month !== undefined && typeof b.month === "string"
          ? b.month.trim().slice(0, 48)
          : existing.month;
      const note =
        b.note !== undefined && typeof b.note === "string"
          ? b.note.trim().slice(0, 260)
          : existing.note;

      let receiptUrl = existing.receiptUrl || "";
      let receiptStoragePath = existing.receiptStoragePath || "";
      if (b.removeReceipt === true) {
        receiptUrl = "";
        receiptStoragePath = "";
      } else if (typeof b.receiptDataUrl === "string" && b.receiptDataUrl.trim()) {
        const rawRec = b.receiptDataUrl.trim();
        if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(rawRec)) {
          const uploaded = await uploadFeeReceiptImageToSupabase(rawRec);
          if (!uploaded.url) {
            return res.status(400).json({
              ok: false,
              message: "মানি রিসিট ছবি সংরক্ষণ করা যায়নি — অপেক্ষাকৃত ছোট স্পষ্ট ছবি দিন।",
            });
          }
          receiptUrl = uploaded.url;
          receiptStoragePath = uploaded.storagePath;
        } else if (/^https?:\/\//i.test(rawRec)) {
          receiptUrl = rawRec.slice(0, 1000);
        } else {
          return res.status(400).json({
            ok: false,
            message: "মানি রিসিট ছবির ফরম্যাট সঠিক নয়।",
          });
        }
      }

      const updated: StudentFeePaymentEntry = {
        ...existing,
        feeHead,
        costItemId,
        month,
        paymentDate,
        amount,
        paymentMethod,
        paymentAccount,
        paymentTxId,
        note,
        receiptUrl,
        receiptStoragePath,
        reviewedAt: new Date().toISOString(),
        reviewedBy: u.id,
      };
      const nextList = curList.map((p) => (p.id === paymentId ? updated : p));
      await persistStudentFeePayments(nextList);
      broadcastSchoolUpdate("student-payment-decision", ["office_docs"]);

      return res.json({ ok: true, payment: updated });
    }
  );

  app.delete(
    "/api/school/admin-payments/:paymentId",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !canDeleteAnyModule(u, ["fees", "students", "student-costs"])) {
        return res.status(403).json({
          ok: false,
          message: "পেমেন্ট লেনদেন ডিলিট করার অনুমতি আপনার নেই।",
        });
      }

      const paymentId = typeof req.params.paymentId === "string" ? req.params.paymentId.trim().slice(0, 120) : "";
      if (!paymentId) {
        return res.status(400).json({ ok: false, message: "সঠিক পেমেন্ট আইডি দিন।" });
      }

      const curList = await resolveStudentFeePayments();
      const exists = curList.some((p) => p.id === paymentId);
      if (exists) {
        const nextList = curList.filter((p) => p.id !== paymentId);
        await persistStudentFeePayments(nextList);
        broadcastSchoolUpdate("student-payment-decision", ["office_docs"]);
      }

      return res.json({ ok: true, deletedId: paymentId });
    }
  );

  app.post(
    "/api/media/upload",
    requireAuth,
    express.json({ limit: "60mb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (
        u.role === "student" ||
        !canEditAnyModule(u, [
          "media",
          "circulars",
          "homework",
          "achievements",
          "question-bank",
          "students",
          "teachers",
          "employees",
          "settings",
        ])
      ) {
        return res.status(403).json({
          ok: false,
          message: "ফটো বা ফাইল আপলোডের অনুমতি নেই।",
        });
      }
      const b = req.body || {};
      if (typeof b.base64Data !== "string" || !b.base64Data) {
        return res.status(400).json({ ok: false, error: "ফাইল ডেটা পাওয়া যায়নি।" });
      }
      const result = await uploadMediaToSupabase({
        base64Data: b.base64Data,
        mimeType: typeof b.mimeType === "string" ? b.mimeType : "",
        title: typeof b.title === "string" ? b.title : undefined,
        category: typeof b.category === "string" ? b.category : undefined,
        description: typeof b.description === "string" ? b.description : undefined,
        linkUrl: typeof b.linkUrl === "string" ? b.linkUrl : undefined,
        saveToGallery: b.saveToGallery !== false,
      });
      if (!result.ok) {
        return res.status(result.status || 500).json(result);
      }
      return res.json(result);
    }
  );

  app.post(
    "/api/media/link",
    requireAuth,
    express.json({ limit: "2mb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (
        u.role === "student" ||
        !canEditAnyModule(u, ["media", "circulars", "homework", "achievements", "settings"])
      ) {
        return res.status(403).json({
          ok: false,
          message: "মিডিয়া লিংক যোগ করার অনুমতি নেই।",
        });
      }
      const b = req.body || {};
      const result = await addMediaLinkToSupabase({
        mediaUrl: typeof b.mediaUrl === "string" ? b.mediaUrl : "",
        mediaType: typeof b.mediaType === "string" ? b.mediaType : "photo",
        title: typeof b.title === "string" ? b.title : undefined,
        category: typeof b.category === "string" ? b.category : undefined,
        description: typeof b.description === "string" ? b.description : undefined,
        linkUrl: typeof b.linkUrl === "string" ? b.linkUrl : undefined,
      });
      if (!result.ok) {
        return res.status(result.status || 500).json(result);
      }
      return res.json(result);
    }
  );

  app.delete(
    "/api/media/:id",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (
        u.role === "student" ||
        !canDeleteAnyModule(u, ["media", "circulars", "homework", "achievements", "question-bank"])
      ) {
        return res.status(403).json({
          ok: false,
          message: "মিডিয়া মোছার অনুমতি নেই।",
        });
      }
      const result = await deleteMediaFromSupabase(String(req.params.id || ""));
      if (!result.ok) {
        return res.status(500).json(result);
      }
      return res.json(result);
    }
  );

  // ============================================================
  // নিয়োগ (Recruitment) আবেদন — পাবলিক আবেদন ও অ্যাডমিন প্যানেল ব্যবস্থাপনা
  // ============================================================

  app.post(
    "/api/school/recruitment",
    express.json({ limit: "30mb" }),
    async (req: Request, res: Response) => {
      if (await rejectIfSiteLocked(req, res)) return;
      const b = (req.body || {}) as Record<string, unknown>;
      const designation = typeof b.designation === "string" ? b.designation.trim().slice(0, 120) : "";
      const nameBn = typeof b.nameBn === "string" ? b.nameBn.trim().slice(0, 140) : "";
      const nameEn = typeof b.nameEn === "string" ? b.nameEn.trim().slice(0, 140) : "";
      const fatherName = typeof b.fatherName === "string" ? b.fatherName.trim().slice(0, 140) : "";
      const motherName = typeof b.motherName === "string" ? b.motherName.trim().slice(0, 140) : "";
      const phone = typeof b.phone === "string" ? b.phone.trim().slice(0, 40) : "";
      const presentAddress = typeof b.presentAddress === "string" ? b.presentAddress.trim().slice(0, 300) : "";
      const sameAddress = Boolean(b.sameAddress);
      const rawPermanent = typeof b.permanentAddress === "string" ? b.permanentAddress.trim().slice(0, 300) : "";
      const permanentAddress = sameAddress ? presentAddress : rawPermanent;

      if (!designation || !nameBn || !nameEn || !fatherName || !motherName || !phone || !presentAddress || !permanentAddress) {
        return res.status(400).json({
          ok: false,
          message: "পদবী, নাম (বাংলা ও ইংরেজি), পিতা-মাতার নাম, মোবাইল ও বর্তমান/স্থায়ী ঠিকানা আবশ্যক।",
        });
      }

      const rawEdus = Array.isArray(b.educations) ? b.educations.slice(0, 15) : [];
      if (rawEdus.length === 0) {
        return res.status(400).json({
          ok: false,
          message: "কমপক্ষে একটি শিক্ষাগত যোগ্যতা যোগ করুন।",
        });
      }

      const educations: RecruitmentEducationItem[] = [];
      for (const rawItem of rawEdus) {
        if (!rawItem || typeof rawItem !== "object") continue;
        const item = rawItem as Record<string, unknown>;
        const level = typeof item.level === "string" ? item.level.trim().slice(0, 80) : "";
        const department = typeof item.department === "string" ? item.department.trim().slice(0, 120) : "";
        const institution = typeof item.institution === "string" ? item.institution.trim().slice(0, 180) : "";
        const board = typeof item.board === "string" ? item.board.trim().slice(0, 120) : "";
        const result = typeof item.result === "string" ? item.result.trim().slice(0, 80) : "";
        const year = typeof item.year === "string" ? item.year.trim().slice(0, 20) : "";
        if (!level || !institution || !result || !year) {
          return res.status(400).json({
            ok: false,
            message: "প্রতিটি শিক্ষাগত যোগ্যতার স্তর, প্রতিষ্ঠান, ফলাফল ও সাল পূরণ করুন।",
          });
        }
        const rawCert = safeRecruitmentUrl(item.certificateDataUrl || item.certificateUrl || "");
        let certificateUrl = "";
        let certificateStoragePath = "";
        if (rawCert) {
          const uploaded = await uploadRecruitmentAssetToSupabase(rawCert, "certificates", true);
          certificateUrl = uploaded.url;
          certificateStoragePath = uploaded.storagePath;
        }
        educations.push({
          id: typeof item.id === "string" && item.id.trim() ? item.id.trim().slice(0, 64) : `edu-${crypto.randomUUID().slice(0, 8)}`,
          level,
          department,
          institution,
          board,
          result,
          year,
          certificateUrl,
          certificateStoragePath,
          certificateName: typeof item.certificateName === "string" ? item.certificateName.trim().slice(0, 140) : "",
          certificateMimeType: typeof item.certificateMimeType === "string" ? item.certificateMimeType.trim().slice(0, 64) : "",
        });
      }

      if (educations.length === 0) {
        return res.status(400).json({
          ok: false,
          message: "সঠিক শিক্ষাগত যোগ্যতার তথ্য দিন।",
        });
      }

      const rawExps = Array.isArray(b.experiences) ? b.experiences.slice(0, 15) : [];
      const experiences: RecruitmentExperienceItem[] = [];
      for (const rawExp of rawExps) {
        if (!rawExp || typeof rawExp !== "object") continue;
        const exp = rawExp as Record<string, unknown>;
        const organization = typeof exp.organization === "string" ? exp.organization.trim().slice(0, 160) : "";
        const expDesig = typeof exp.designation === "string" ? exp.designation.trim().slice(0, 120) : "";
        const duration = typeof exp.duration === "string" ? exp.duration.trim().slice(0, 80) : "";
        const details = typeof exp.details === "string" ? exp.details.trim().slice(0, 280) : "";
        if (!organization && !expDesig && !duration) continue;
        experiences.push({
          id: typeof exp.id === "string" && exp.id.trim() ? exp.id.trim().slice(0, 64) : `exp-${crypto.randomUUID().slice(0, 8)}`,
          organization,
          designation: expDesig,
          duration,
          details,
        });
      }

      const rawPhoto = safeRecruitmentUrl(b.photoDataUrl || b.photoUrl || "");
      const rawSignature = safeRecruitmentUrl(b.signatureDataUrl || b.signatureUrl || "");
      if (!rawPhoto || !rawSignature) {
        return res.status(400).json({
          ok: false,
          message: "আবেদনকারীর ছবি ও স্বাক্ষর (JPG / PNG / WebP) উভয়ই আপলোড করুন।",
        });
      }

      const uploadedPhoto = await uploadRecruitmentAssetToSupabase(rawPhoto, "photos", false);
      const uploadedSignature = await uploadRecruitmentAssetToSupabase(rawSignature, "signatures", false);
      if (!uploadedPhoto.url || !uploadedSignature.url) {
        return res.status(400).json({
          ok: false,
          message: "ছবি বা স্বাক্ষর সংরক্ষণ করা যায়নি — অপেক্ষাকৃত ছোট JPG/PNG ফাইল দিন।",
        });
      }

      const now = new Date();
      const curList = await resolveRecruitmentApplications();
      const seqNum = 1001 + curList.length;
      const newEntry: RecruitmentApplicationEntry = {
        id: `rec-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        applicationNo: `REC-${now.getFullYear()}-${seqNum}`,
        designation,
        nameBn,
        nameEn,
        fatherName,
        motherName,
        phone,
        presentAddress,
        permanentAddress,
        sameAddress,
        educations,
        experiences,
        photoUrl: uploadedPhoto.url,
        photoStoragePath: uploadedPhoto.storagePath,
        signatureUrl: uploadedSignature.url,
        signatureStoragePath: uploadedSignature.storagePath,
        status: "pending",
        submittedAt: now.toISOString(),
        routedTo: "",
        linkedRecordId: "",
      };

      const nextList = [newEntry, ...curList];
      await persistRecruitmentApplications(nextList);
      broadcastSchoolUpdate("recruitment", ["office_docs"]);

      return res.json({
        ok: true,
        application: newEntry,
      });
    }
  );

  app.get(
    "/api/school/recruitment",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (!canViewAnyModule(u, ["recruitment"])) {
        return res.status(403).json({
          ok: false,
          message: "নিয়োগ আবেদন দেখার অনুমতি নেই।",
        });
      }
      const list = await resolveRecruitmentApplications();
      return res.json({ ok: true, applications: list });
    }
  );

  app.patch(
    "/api/school/recruitment/:id",
    requireAuth,
    express.json({ limit: "30mb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (!canEditAnyModule(u, ["recruitment"])) {
        return res.status(403).json({
          ok: false,
          message: "নিয়োগ আবেদন সম্পাদনার অনুমতি নেই।",
        });
      }
      const id = String(req.params.id || "").trim();
      if (!id) {
        return res.status(400).json({ ok: false, message: "আবেদন আইডি আবশ্যক।" });
      }
      const curList = await resolveRecruitmentApplications();
      const existing = curList.find((x) => x.id === id);
      if (!existing) {
        return res.status(404).json({ ok: false, message: "নিয়োগ আবেদনটি পাওয়া যায়নি।" });
      }

      const b = (req.body || {}) as Record<string, unknown>;
      const designation =
        typeof b.designation === "string" && b.designation.trim()
          ? b.designation.trim().slice(0, 120)
          : existing.designation;
      const nameBn =
        typeof b.nameBn === "string" && b.nameBn.trim()
          ? b.nameBn.trim().slice(0, 140)
          : existing.nameBn;
      const nameEn =
        typeof b.nameEn === "string" && b.nameEn.trim()
          ? b.nameEn.trim().slice(0, 140)
          : existing.nameEn;
      const fatherName =
        typeof b.fatherName === "string" && b.fatherName.trim()
          ? b.fatherName.trim().slice(0, 140)
          : existing.fatherName;
      const motherName =
        typeof b.motherName === "string" && b.motherName.trim()
          ? b.motherName.trim().slice(0, 140)
          : existing.motherName;
      const phone =
        typeof b.phone === "string" && b.phone.trim()
          ? b.phone.trim().slice(0, 40)
          : existing.phone;
      const presentAddress =
        typeof b.presentAddress === "string" && b.presentAddress.trim()
          ? b.presentAddress.trim().slice(0, 300)
          : existing.presentAddress;
      const sameAddress = b.sameAddress !== undefined ? Boolean(b.sameAddress) : existing.sameAddress;
      const rawPermanent =
        typeof b.permanentAddress === "string" && b.permanentAddress.trim()
          ? b.permanentAddress.trim().slice(0, 300)
          : existing.permanentAddress;
      const permanentAddress = sameAddress ? presentAddress : rawPermanent;

      let educations = existing.educations || [];
      if (Array.isArray(b.educations)) {
        const nextEdus: RecruitmentEducationItem[] = [];
        for (const rawItem of b.educations.slice(0, 15)) {
          if (!rawItem || typeof rawItem !== "object") continue;
          const item = rawItem as Record<string, unknown>;
          const level = typeof item.level === "string" ? item.level.trim().slice(0, 80) : "";
          const department = typeof item.department === "string" ? item.department.trim().slice(0, 120) : "";
          const institution = typeof item.institution === "string" ? item.institution.trim().slice(0, 180) : "";
          const board = typeof item.board === "string" ? item.board.trim().slice(0, 120) : "";
          const result = typeof item.result === "string" ? item.result.trim().slice(0, 80) : "";
          const year = typeof item.year === "string" ? item.year.trim().slice(0, 20) : "";
          if (!level || !institution) continue;

          const newCertRaw = safeRecruitmentUrl(item.certificateDataUrl || "");
          let certificateUrl = safeRecruitmentUrl(item.certificateUrl || "");
          let certificateStoragePath = typeof item.certificateStoragePath === "string" ? item.certificateStoragePath : "";
          if (newCertRaw && newCertRaw.startsWith("data:")) {
            const uploaded = await uploadRecruitmentAssetToSupabase(newCertRaw, "certificates", true);
            if (uploaded.url) {
              certificateUrl = uploaded.url;
              certificateStoragePath = uploaded.storagePath;
            }
          }
          nextEdus.push({
            id: typeof item.id === "string" && item.id.trim() ? item.id.trim().slice(0, 64) : `edu-${crypto.randomUUID().slice(0, 8)}`,
            level,
            department,
            institution,
            board,
            result,
            year,
            certificateUrl,
            certificateStoragePath,
            certificateName: typeof item.certificateName === "string" ? item.certificateName.trim().slice(0, 140) : "",
            certificateMimeType: typeof item.certificateMimeType === "string" ? item.certificateMimeType.trim().slice(0, 64) : "",
          });
        }
        educations = nextEdus;
      }

      let experiences = existing.experiences || [];
      if (Array.isArray(b.experiences)) {
        experiences = (b.experiences as unknown[])
          .slice(0, 15)
          .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
          .map((exp) => ({
            id: typeof exp.id === "string" && exp.id.trim() ? exp.id.trim().slice(0, 64) : `exp-${crypto.randomUUID().slice(0, 8)}`,
            organization: typeof exp.organization === "string" ? exp.organization.trim().slice(0, 160) : "",
            designation: typeof exp.designation === "string" ? exp.designation.trim().slice(0, 120) : "",
            duration: typeof exp.duration === "string" ? exp.duration.trim().slice(0, 80) : "",
            details: typeof exp.details === "string" ? exp.details.trim().slice(0, 280) : "",
          }))
          .filter((e) => e.organization || e.designation || e.duration);
      }

      let photoUrl = existing.photoUrl;
      let photoStoragePath = existing.photoStoragePath;
      const newPhotoRaw = safeRecruitmentUrl(b.photoDataUrl || "");
      if (newPhotoRaw && newPhotoRaw.startsWith("data:image/")) {
        const uploaded = await uploadRecruitmentAssetToSupabase(newPhotoRaw, "photos", false);
        if (uploaded.url) {
          photoUrl = uploaded.url;
          photoStoragePath = uploaded.storagePath;
        }
      }

      let signatureUrl = existing.signatureUrl;
      let signatureStoragePath = existing.signatureStoragePath;
      const newSigRaw = safeRecruitmentUrl(b.signatureDataUrl || "");
      if (newSigRaw && newSigRaw.startsWith("data:image/")) {
        const uploaded = await uploadRecruitmentAssetToSupabase(newSigRaw, "signatures", false);
        if (uploaded.url) {
          signatureUrl = uploaded.url;
          signatureStoragePath = uploaded.storagePath;
        }
      }

      let nextStatus = existing.status;
      if (b.status === "pending" || b.status === "provisional" || b.status === "approved") {
        nextStatus = b.status;
      }

      const nowIso = new Date().toISOString();
      const updated: RecruitmentApplicationEntry = {
        ...existing,
        designation,
        nameBn,
        nameEn,
        fatherName,
        motherName,
        phone,
        presentAddress,
        permanentAddress,
        sameAddress,
        educations,
        experiences,
        photoUrl,
        photoStoragePath,
        signatureUrl,
        signatureStoragePath,
        status: nextStatus,
        provisionalApprovedAt:
          nextStatus === "provisional" && !existing.provisionalApprovedAt
            ? nowIso
            : existing.provisionalApprovedAt,
        provisionalApprovedBy:
          nextStatus === "provisional" && !existing.provisionalApprovedBy
            ? u.id
            : existing.provisionalApprovedBy,
        finalApprovedAt:
          nextStatus === "approved" && !existing.finalApprovedAt
            ? nowIso
            : existing.finalApprovedAt,
        finalApprovedBy:
          nextStatus === "approved" && !existing.finalApprovedBy
            ? u.id
            : existing.finalApprovedBy,
        routedTo:
          b.routedTo === "teachers" || b.routedTo === "employees" || b.routedTo === ""
            ? b.routedTo
            : existing.routedTo,
        linkedRecordId:
          typeof b.linkedRecordId === "string"
            ? b.linkedRecordId.trim().slice(0, 120)
            : existing.linkedRecordId,
      };

      const oldPaths = collectRecruitmentStoragePaths(existing);
      const newPaths = new Set(collectRecruitmentStoragePaths(updated));
      const removedPaths = oldPaths.filter((p) => !newPaths.has(p));
      if (removedPaths.length > 0) {
        await deleteRecruitmentStorageFilesFromSupabase(removedPaths);
      }

      const nextList = curList.map((x) => (x.id === id ? updated : x));
      await persistRecruitmentApplications(nextList);
      broadcastSchoolUpdate("recruitment", ["office_docs"]);

      return res.json({ ok: true, application: updated });
    }
  );

  app.delete(
    "/api/school/recruitment/:id",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (!canDeleteAnyModule(u, ["recruitment"])) {
        return res.status(403).json({
          ok: false,
          message: "নিয়োগ আবেদন মুছে ফেলার অনুমতি নেই।",
        });
      }
      const id = String(req.params.id || "").trim();
      const curList = await resolveRecruitmentApplications();
      const target = curList.find((x) => x.id === id);
      if (!target) {
        return res.status(404).json({ ok: false, message: "নিয়োগ আবেদনটি পাওয়া যায়নি।" });
      }
      const paths = collectRecruitmentStoragePaths(target);
      if (paths.length > 0) {
        await deleteRecruitmentStorageFilesFromSupabase(paths);
      }
      const nextList = curList.filter((x) => x.id !== id);
      await persistRecruitmentApplications(nextList);
      broadcastSchoolUpdate("recruitment", ["office_docs"]);

      return res.json({ ok: true });
    }
  );

  // ============================================================
  // শিক্ষক ও কর্মচারী আইডি (Teacher & Staff Credentials) — মাস্টার অ্যাডমিন
  // ============================================================

  app.get(
    "/api/school/staff-accounts",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (!isMasterAdminUser(u)) {
        return res.status(403).json({
          ok: false,
          message: "শিক্ষক ও কর্মচারী আইডি দেখার অনুমতি শুধু মাস্টার অ্যাডমিনের আছে।",
        });
      }
      const staffTenantId = getAuthTenantId(u);
      const [list, sessionSecret] = await Promise.all([
        resolveStaffAccountsForTenant(staffTenantId),
        resolveSessionSecret(),
      ]);
      res.setHeader("Cache-Control", "no-store");
      return res.json({
        ok: true,
        accounts: list.map((acc) => sanitizeStaffAccountForCaller(acc, u, sessionSecret)),
      });
    }
  );

  app.post(
    "/api/school/staff-accounts",
    requireAuth,
    express.json({ limit: "12mb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (!isMasterAdminUser(u)) {
        return res.status(403).json({
          ok: false,
          message: "শিক্ষক ও কর্মচারী আইডি তৈরির অনুমতি শুধু মাস্টার অ্যাডমিনের আছে।",
        });
      }

      const b = (req.body || {}) as Record<string, unknown>;
      const name = typeof b.name === "string" ? b.name.trim().slice(0, 140) : "";
      const designation = typeof b.designation === "string" ? b.designation.trim().slice(0, 120) : "";
      const email = normalizeStaffEmail(b.email);
      const password = typeof b.password === "string" ? b.password : "";
      const phone = typeof b.phone === "string" ? b.phone.trim().slice(0, 40) : "";

      if (!name || !designation || !email || !password) {
        return res.status(400).json({
          ok: false,
          message: "নাম, পদবী, ইমেইল (ইউজার আইডি) ও পাসওয়ার্ড আবশ্যক।",
        });
      }
      if (!isValidEmailFormat(email)) {
        return res.status(400).json({
          ok: false,
          message: "সঠিক ইমেইল ঠিকানা লিখুন।",
        });
      }
      const activeMasterEmail = await resolveActiveMasterEmail();
      const activeDev = await resolveClaimedDeveloper();
      const activeDevEmail = getEnvDeveloperEmail() || activeDev?.email || "";
      if (email === activeMasterEmail || (activeDevEmail && email === activeDevEmail)) {
        return res.status(409).json({
          ok: false,
          message: "এই ইমেইলটি মাস্টার অ্যাডমিন বা ডেভেলপারের জন্য সংরক্ষিত — অন্য ইমেইল দিন।",
        });
      }
      if (password.length < 6 || password.length > 128) {
        return res.status(400).json({
          ok: false,
          message: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
        });
      }

      const staffPostTenantId = getAuthTenantId(u);
      const curList = await resolveStaffAccountsForTenant(staffPostTenantId);
      if (curList.some((acc) => acc && acc.email.trim().toLowerCase() === email)) {
        return res.status(409).json({
          ok: false,
          message: "এই ইমেইল (ইউজার আইডি) দিয়ে ইতিমধ্যেই একটি অ্যাকাউন্ট তৈরি আছে।",
        });
      }

      let photoUrl = "";
      let photoStoragePath = "";
      const rawPhoto = safeStaffPhotoInput(b.photoDataUrl || b.photoUrl || "");
      if (rawPhoto) {
        const uploaded = await uploadStaffAccountPhotoToSupabase(rawPhoto);
        photoUrl = uploaded.url;
        photoStoragePath = uploaded.storagePath;
      }

      const [{ salt, hash }, sessionSecret] = await Promise.all([
        hashPasswordAsync(password),
        resolveSessionSecret(),
      ]);
      const modulePermissions = sanitizeModulePermissions(b.modulePermissions);
      const dashboardWidgets = sanitizeDashboardWidgets(b.dashboardWidgets);
      const nowIso = new Date().toISOString();
      const entry: StaffAuthAccount = {
        id: `stf-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        name,
        designation,
        email,
        phone,
        photoUrl,
        photoStoragePath,
        salt,
        hash,
        encPassword: encryptStudentPassword(password, sessionSecret),
        active: b.active !== false,
        modulePermissions,
        ...(dashboardWidgets !== undefined ? { dashboardWidgets } : {}),
        createdAt: nowIso,
        updatedAt: nowIso,
        createdBy: u.id,
      };

      const nextList = [entry, ...curList];
      const saved = await persistStaffAccountsForTenant(staffPostTenantId, nextList);
      if (!saved) {
        return res.status(500).json({
          ok: false,
          message: "অ্যাকাউন্ট সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
        });
      }
      broadcastSchoolUpdate("staff-accounts", ["office_docs"]);
      return res.json({
        ok: true,
        account: sanitizeStaffAccountForCaller(entry, u, sessionSecret),
      });
    }
  );

  const handleUpdateStaffAccount = async (req: AuthedRequest, res: Response) => {
    const u = req.authUser!;
    if (await rejectIfSiteLocked(req, res, u)) return;
    if (!isMasterAdminUser(u)) {
      return res.status(403).json({
        ok: false,
        message: "শিক্ষক ও কর্মচারী আইডি সম্পাদনার অনুমতি শুধু মাস্টার অ্যাডমিনের আছে।",
      });
    }
    const id = String(req.params.id || "").trim();
    if (!id) {
      return res.status(400).json({ ok: false, message: "আইডি আবশ্যক।" });
    }
    const curList = await resolveStaffAccountsForTenant(getAuthTenantId(u));
    const existing = curList.find((x) => x.id === id);
    if (!existing) {
      return res.status(404).json({ ok: false, message: "শিক্ষক/কর্মচারী আইডিটি পাওয়া যায়নি।" });
    }

    const b = (req.body || {}) as Record<string, unknown>;
    const name =
      typeof b.name === "string" && b.name.trim()
        ? b.name.trim().slice(0, 140)
        : existing.name;
    const designation =
      typeof b.designation === "string" && b.designation.trim()
        ? b.designation.trim().slice(0, 120)
        : existing.designation;
    const nextEmail = b.email !== undefined ? normalizeStaffEmail(b.email) : existing.email;
    const phone =
      b.phone !== undefined
        ? typeof b.phone === "string"
          ? b.phone.trim().slice(0, 40)
          : ""
        : existing.phone;

    if (!name || !designation || !nextEmail) {
      return res.status(400).json({
        ok: false,
        message: "নাম, পদবী ও ইমেইল (ইউজার আইডি) আবশ্যক।",
      });
    }
    if (!isValidEmailFormat(nextEmail)) {
      return res.status(400).json({
        ok: false,
        message: "সঠিক ইমেইল ঠিকানা লিখুন।",
      });
    }
    const activeMasterEmail = await resolveActiveMasterEmail();
    const activeDev = await resolveClaimedDeveloper();
    const activeDevEmail = getEnvDeveloperEmail() || activeDev?.email || "";
    if (nextEmail === activeMasterEmail || (activeDevEmail && nextEmail === activeDevEmail)) {
      return res.status(409).json({
        ok: false,
        message: "এই ইমেইলটি মাস্টার অ্যাডমিন বা ডেভেলপারের জন্য সংরক্ষিত — অন্য ইমেইল দিন।",
      });
    }
    if (curList.some((x) => x.id !== id && x.email.trim().toLowerCase() === nextEmail)) {
      return res.status(409).json({
        ok: false,
        message: "এই ইমেইল (ইউজার আইডি) দিয়ে ইতিমধ্যেই অন্য একটি অ্যাকাউন্ট রয়েছে।",
      });
    }

    let salt = existing.salt;
    let hash = existing.hash;
    let encPassword = existing.encPassword || "";
    const newPassword =
      typeof b.newPassword === "string"
        ? b.newPassword
        : typeof b.password === "string"
        ? b.password
        : "";
    if (newPassword) {
      if (newPassword.length < 6 || newPassword.length > 128) {
        return res.status(400).json({
          ok: false,
          message: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
        });
      }
      const [nextCred, sessionSecret] = await Promise.all([
        hashPasswordAsync(newPassword),
        resolveSessionSecret(),
      ]);
      salt = nextCred.salt;
      hash = nextCred.hash;
      encPassword = encryptStudentPassword(newPassword, sessionSecret);
    }

    let photoUrl = existing.photoUrl || "";
    let photoStoragePath = existing.photoStoragePath || "";
    if (b.removePhoto === true) {
      if (photoStoragePath) {
        await deleteStaffAccountPhotoFromSupabase(photoStoragePath);
      }
      photoUrl = "";
      photoStoragePath = "";
    } else {
      const rawNewPhoto = safeStaffPhotoInput(b.photoDataUrl || "");
      if (rawNewPhoto && rawNewPhoto.startsWith("data:image/")) {
        const uploaded = await uploadStaffAccountPhotoToSupabase(rawNewPhoto);
        if (uploaded.url) {
          if (photoStoragePath && photoStoragePath !== uploaded.storagePath) {
            await deleteStaffAccountPhotoFromSupabase(photoStoragePath);
          }
          photoUrl = uploaded.url;
          photoStoragePath = uploaded.storagePath;
        }
      } else if (typeof b.photoUrl === "string" && b.photoUrl.trim()) {
        const safeExt = safeStaffPhotoInput(b.photoUrl);
        if (safeExt) {
          photoUrl = safeExt;
        }
      }
    }

    const active = b.active !== undefined ? Boolean(b.active) : existing.active !== false;
    const prevPerms = sanitizeModulePermissions(existing.modulePermissions);
    const modulePermissions =
      b.modulePermissions !== undefined
        ? sanitizeModulePermissions(b.modulePermissions)
        : prevPerms;
    const prevDashWidgets = sanitizeDashboardWidgets(existing.dashboardWidgets);
    const dashboardWidgets =
      b.dashboardWidgets !== undefined
        ? sanitizeDashboardWidgets(b.dashboardWidgets)
        : prevDashWidgets;
    const permsChanged = JSON.stringify(prevPerms) !== JSON.stringify(modulePermissions);
    const dashWidgetsChanged = JSON.stringify(prevDashWidgets) !== JSON.stringify(dashboardWidgets);
    const updated: StaffAuthAccount = {
      ...existing,
      name,
      designation,
      email: nextEmail,
      phone,
      photoUrl,
      photoStoragePath,
      salt,
      hash,
      encPassword,
      active,
      modulePermissions,
      ...(dashboardWidgets !== undefined ? { dashboardWidgets } : {}),
      updatedAt: new Date().toISOString(),
    };

    const nextList = curList.map((x) => (x.id === id ? updated : x));
    const saved = await persistStaffAccountsForTenant(getAuthTenantId(u), nextList);
    if (!saved) {
      return res.status(500).json({
        ok: false,
        message: "পরিবর্তন সংরক্ষণ করা যায়নি।",
      });
    }
    if (!updated.active || Boolean(newPassword) || nextEmail !== existing.email.trim().toLowerCase() || permsChanged || dashWidgetsChanged) {
      const nowRevoke = Date.now();
      revokedStaffBefore.set(existing.email.trim().toLowerCase(), nowRevoke);
      revokedStaffBefore.set(nextEmail, nowRevoke);
    }
    const respSecret = isMasterAdminUser(u) ? await resolveSessionSecret() : "";
    await queueAuditMutation(async () => {
      const logId = `aud-stf-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
      const archive = readStaffArchiveMap();
      archive[logId] = existing;
      writeStaffArchiveMap(archive);
      const changedFields = [];
      if (existing.name !== updated.name) changedFields.push({ field: "name", label: "Name", before: existing.name, after: updated.name });
      if (existing.designation !== updated.designation) changedFields.push({ field: "designation", label: "Designation", before: existing.designation, after: updated.designation });
      if (existing.email !== updated.email) changedFields.push({ field: "email", label: "Email / User ID", before: existing.email, after: updated.email });
      if (existing.phone !== updated.phone) changedFields.push({ field: "phone", label: "Phone", before: existing.phone, after: updated.phone });
      if (Boolean(existing.active) !== Boolean(updated.active)) changedFields.push({ field: "active", label: "Active", before: existing.active ? "Active" : "Inactive", after: updated.active ? "Active" : "Inactive" });
      if (newPassword) changedFields.push({ field: "password", label: "Password", before: "••••••", after: "•••••• (Updated)" });
      if (permsChanged) changedFields.push({ field: "modulePermissions", label: "Permissions", before: JSON.stringify(prevPerms), after: JSON.stringify(modulePermissions) });
      if (dashWidgetsChanged) changedFields.push({ field: "dashboardWidgets", label: "Dashboard View", before: JSON.stringify(prevDashWidgets || []), after: JSON.stringify(dashboardWidgets || []) });
      const curLogs = await resolveAuditLogs();
      const entry = sanitizeAuditLogEntry({
        id: logId,
        kind: "edit",
        moduleId: "staff-ids",
        collectionKey: "staffAccounts",
        recordId: existing.id,
        recordLabel: `${updated.name} (${updated.email})`,
        summary: `Staff ID edited (${changedFields.map((c) => c.label).join(", ") || "details"})`,
        changedFields,
        beforeData: sanitizeStaffAccount(existing),
        afterData: sanitizeStaffAccount(updated),
        actorId: u.id,
        actorRole: u.role,
        actorName: u.name || u.id,
        timestamp: new Date().toISOString(),
        status: "pending",
      });
      if (entry) {
        await persistAuditLogs([entry, ...curLogs]);
      }
    });
    broadcastSchoolUpdate("staff-accounts", ["office_docs"]);
    return res.json({
      ok: true,
      account: sanitizeStaffAccountForCaller(updated, u, respSecret),
    });
  };

  app.patch(
    "/api/school/staff-accounts/:id",
    requireAuth,
    express.json({ limit: "12mb" }),
    handleUpdateStaffAccount
  );
  app.put(
    "/api/school/staff-accounts/:id",
    requireAuth,
    express.json({ limit: "12mb" }),
    handleUpdateStaffAccount
  );

  app.delete(
    "/api/school/staff-accounts/:id",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (!isMasterAdminUser(u)) {
        return res.status(403).json({
          ok: false,
          message: "শিক্ষক ও কর্মচারী আইডি মুছে ফেলার অনুমতি শুধু মাস্টার অ্যাডমিনের আছে।",
        });
      }
      const id = String(req.params.id || "").trim();
      const staffDelTenantId = getAuthTenantId(u);
      const curList = await resolveStaffAccountsForTenant(staffDelTenantId);
      const target = curList.find((x) => x.id === id);
      if (!target) {
        return res.status(404).json({ ok: false, message: "শিক্ষক/কর্মচারী আইডিটি পাওয়া যায়নি।" });
      }
      if (target.photoStoragePath) {
        await deleteStaffAccountPhotoFromSupabase(target.photoStoragePath);
      }
      const nextList = curList.filter((x) => x.id !== id);
      await persistStaffAccountsForTenant(staffDelTenantId, nextList);
      if (target.email) {
        revokedStaffBefore.set(target.email.trim().toLowerCase(), Date.now());
      }
      await queueAuditMutation(async () => {
        const logId = `aud-stf-del-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
        const archive = readStaffArchiveMap();
        archive[logId] = target;
        writeStaffArchiveMap(archive);
        const curLogs = await resolveAuditLogs();
        const entry = sanitizeAuditLogEntry({
          id: logId,
          kind: "delete",
          moduleId: "staff-ids",
          collectionKey: "staffAccounts",
          recordId: target.id,
          recordLabel: `${target.name} (${target.email})`,
          summary: `Staff ID moved to Recycle Bin`,
          changedFields: [],
          beforeData: sanitizeStaffAccount(target),
          afterData: null,
          actorId: u.id,
          actorRole: u.role,
          actorName: u.name || u.id,
          timestamp: new Date().toISOString(),
          status: "pending",
        });
        if (entry) {
          await persistAuditLogs([entry, ...curLogs]);
        }
      });
      broadcastSchoolUpdate("staff-accounts", ["office_docs"]);
      return res.json({ ok: true });
    }
  );

  // ============================================================
  // শিক্ষক ও কর্মচারীর নিজস্ব পাসওয়ার্ড দেখা ও পরিবর্তন (Staff Self-Service)
  // ============================================================

  app.get(
    "/api/staff/me/password",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (u.role === "student" || u.via !== "staff") {
        return res.status(403).json({
          ok: false,
          message: "এই সুবিধাটি শুধু শিক্ষক ও কর্মচারী আইডির জন্য।",
        });
      }
      const staffEmail = String(u.id || "").trim().toLowerCase();
      const [curList, sessionSecret] = await Promise.all([
        resolveStaffAccountsForTenant(getAuthTenantId(u)),
        resolveSessionSecret(),
      ]);
      const matched = curList.find(
        (acc) => acc && acc.email && acc.email.trim().toLowerCase() === staffEmail
      );
      if (!matched) {
        return res.status(404).json({
          ok: false,
          message: "আপনার শিক্ষক/কর্মচারী আইডিটি পাওয়া যায়নি।",
        });
      }
      if (matched.active === false) {
        return res.status(403).json({
          ok: false,
          message: "এই আইডিটি বর্তমানে নিষ্ক্রিয় করা হয়েছে।",
        });
      }
      res.setHeader("Cache-Control", "no-store");
      return res.json({
        ok: true,
        email: matched.email,
        name: matched.name,
        designation: matched.designation,
        passwordPlain: decryptStudentPassword(matched.encPassword, sessionSecret),
        updatedAt: matched.updatedAt || "",
      });
    }
  );

  const handleStaffSelfPasswordChange = async (req: AuthedRequest, res: Response) => {
    const u = req.authUser!;
    if (await rejectIfSiteLocked(req, res, u)) return;
    if (u.role === "student" || u.via !== "staff") {
      return res.status(403).json({
        ok: false,
        message: "এই সুবিধাটি শুধু শিক্ষক ও কর্মচারী আইডির জন্য।",
      });
    }
    const b = (req.body || {}) as Record<string, unknown>;
    const currentPassword = typeof b.currentPassword === "string" ? b.currentPassword : "";
    const newPassword = typeof b.newPassword === "string" ? b.newPassword : "";
    const confirmPassword =
      typeof b.confirmPassword === "string" ? b.confirmPassword : newPassword;

    if (!currentPassword) {
      return res.status(400).json({
        ok: false,
        message: "বর্তমান পাসওয়ার্ড লিখুন।",
      });
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      return res.status(400).json({
        ok: false,
        message: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের (সর্বোচ্চ ১২৮ অক্ষর) হতে হবে।",
      });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        ok: false,
        message: "নতুন পাসওয়ার্ড ও নিশ্চিতকরণ পাসওয়ার্ড মিলছে না।",
      });
    }

    const staffEmail = String(u.id || "").trim().toLowerCase();
    const curList = await resolveStaffAccountsForTenant(getAuthTenantId(u));
    const matched = curList.find(
      (acc) => acc && acc.email && acc.email.trim().toLowerCase() === staffEmail
    );
    if (!matched) {
      return res.status(404).json({
        ok: false,
        message: "আপনার শিক্ষক/কর্মচারী আইডিটি পাওয়া যায়নি।",
      });
    }
    if (matched.active === false) {
      return res.status(403).json({
        ok: false,
        message: "এই আইডিটি বর্তমানে নিষ্ক্রিয় করা হয়েছে।",
      });
    }
    if (
      !matched.salt ||
      !matched.hash ||
      !verifyScryptPassword(currentPassword, matched.salt, matched.hash)
    ) {
      return res.status(401).json({
        ok: false,
        message: "বর্তমান পাসওয়ার্ডটি সঠিক নয়।",
      });
    }

    const [{ salt, hash }, sessionSecret] = await Promise.all([
      hashPasswordAsync(newPassword),
      resolveSessionSecret(),
    ]);
    const nowIso = new Date().toISOString();
    const updated: StaffAuthAccount = {
      ...matched,
      salt,
      hash,
      encPassword: encryptStudentPassword(newPassword, sessionSecret),
      updatedAt: nowIso,
    };
    const nextList = curList.map((x) => (x.id === matched.id ? updated : x));
    const saved = await persistStaffAccountsForTenant(getAuthTenantId(u), nextList);
    if (!saved) {
      return res.status(500).json({
        ok: false,
        message: "নতুন পাসওয়ার্ড সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
      });
    }

    revokedStaffBefore.set(staffEmail, Date.now());
    await queueAuditMutation(async () => {
      const logId = `aud-stf-pw-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
      const curLogs = await resolveAuditLogs();
      const entry = sanitizeAuditLogEntry({
        id: logId,
        kind: "edit",
        moduleId: "staff-ids",
        collectionKey: "staffAccounts",
        recordId: updated.id,
        recordLabel: `${updated.name} (${updated.email})`,
        summary: "Staff user changed own password",
        changedFields: [
          {
            field: "password",
            label: "Password",
            before: "••••••",
            after: "•••••• (Changed by user)",
          },
        ],
        beforeData: sanitizeStaffAccount(matched),
        afterData: sanitizeStaffAccount(updated),
        actorId: u.id,
        actorRole: u.role,
        actorName: updated.name || u.name || u.id,
        timestamp: nowIso,
        status: "pending",
      });
      if (entry) {
        await persistAuditLogs([entry, ...curLogs]);
      }
    });

    const modulePermissions = sanitizeModulePermissions(updated.modulePermissions);
    const dashboardWidgets = sanitizeDashboardWidgets(updated.dashboardWidgets);
    const freshUser: AuthUser = {
      id: updated.email,
      role: "admin",
      year: u.year,
      name: updated.name,
      designation: updated.designation,
      phone: updated.phone,
      photoUrl: updated.photoUrl || "",
      isSuper: false,
      isMasterAdmin: false,
      allowedModules: Object.keys(modulePermissions),
      modulePermissions,
      ...(dashboardWidgets !== undefined ? { dashboardWidgets } : {}),
      via: "staff",
    };
    const token = signToken(freshUser, sessionSecret);

    broadcastSchoolUpdate("staff-accounts", ["office_docs"]);
    res.setHeader("Cache-Control", "no-store");
    return res.json({
      ok: true,
      passwordPlain: newPassword,
      updatedAt: nowIso,
      token,
      user: freshUser,
    });
  };

  app.patch(
    "/api/staff/me/password",
    requireAuth,
    handleStaffSelfPasswordChange
  );
  app.put(
    "/api/staff/me/password",
    requireAuth,
    handleStaffSelfPasswordChange
  );

  // ============================================================
  // DEVELOPER PANEL — ALL ACCOUNTS CONTROL (Developer Only)
  // ============================================================

  app.get(
    "/api/developer/accounts",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (u.role !== "developer") {
        return res.status(403).json({
          ok: false,
          message: "এই তথ্য শুধুমাত্র ডেভেলপার প্যানেলের জন্য সংরক্ষিত।",
        });
      }

      const envMasterPw = getEnvMasterPassword();
      const resolvedMaster = await resolveClaimedMaster();
      const masterStore = readAuthStore();
      const activeMasterEmail = resolvedMaster?.email || MASTER_ADMIN_EMAIL;

      const envDevEmail = getEnvDeveloperEmail();
      const envDevPw = getEnvDeveloperPassword();
      const resolvedDev = await resolveClaimedDeveloper();
      const devStore = readJsonFile<Record<string, unknown>>(DEVELOPER_AUTH_FILE, {});

      const [rawStaffList, studentAuthMap, sessionSecret, vault] = await Promise.all([
        resolveStaffAccounts(),
        resolveStudentAuthMap(),
        resolveSessionSecret(),
        resolveCredentialVault(),
      ]);

      const staffList = rawStaffList.map((acc) => ({
        ...sanitizeStaffAccount(acc),
        passwordPlain: decryptStudentPassword(acc.encPassword, sessionSecret),
      }));

      const studentAccounts = Object.values(studentAuthMap)
        .filter((e) => e && e.userId)
        .map((e) => ({
          userId: e.userId,
          name: e.name || "",
          cls: e.cls || "",
          section: e.section || "",
          year: e.year || "",
          admissionId: e.admissionId || "",
          linkedStudentId: e.linkedStudentId || "",
          directActive: Boolean(e.directActive),
          passwordPlain: decryptStudentPassword(e.encPassword, sessionSecret),
          createdAt: e.createdAt || "",
        }))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

      const masterPasswordPlain = envMasterPw || decryptStudentPassword(vault.masterEncPassword, sessionSecret);
      const developerPasswordPlain = envDevPw || decryptStudentPassword(vault.developerEncPassword, sessionSecret);

      return res.json({
        ok: true,
        masterAccount: {
          email: activeMasterEmail,
          passwordPlain: masterPasswordPlain,
          configured: Boolean(envMasterPw || resolvedMaster),
          envManaged: Boolean(envMasterPw),
          updatedAt: typeof masterStore.updatedAt === "string" ? masterStore.updatedAt : "",
        },
        developerAccount: {
          email: envDevEmail || resolvedDev?.email || u.id,
          passwordPlain: developerPasswordPlain,
          configured: Boolean(envDevPw || resolvedDev),
          envManaged: Boolean(envDevPw),
          emailEnvPinned: Boolean(envDevEmail),
          updatedAt: typeof devStore.updatedAt === "string" ? devStore.updatedAt : "",
        },
        staffAccounts: staffList,
        studentAccounts,
      });
    }
  );

  app.get(
    "/api/developer/master-account",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (!isDefaultMasterOrPlatform(u)) {
        return res.status(403).json({
          ok: false,
          message: "এই তথ্য দেখার অনুমতি শুধু মাস্টার অ্যাডমিন ও ডেভেলপারের আছে।",
        });
      }
      const envMasterPw = getEnvMasterPassword();
      const [resolvedMaster, sessionSecret, vault] = await Promise.all([
        resolveClaimedMaster(),
        resolveSessionSecret(),
        resolveCredentialVault(),
      ]);
      const masterStore = readAuthStore();
      const activeMasterEmail = resolvedMaster?.email || MASTER_ADMIN_EMAIL;
      const masterPasswordPlain =
        envMasterPw || decryptStudentPassword(vault.masterEncPassword, sessionSecret);
      res.setHeader("Cache-Control", "no-store");
      return res.json({
        ok: true,
        masterAccount: {
          email: activeMasterEmail,
          passwordPlain: masterPasswordPlain,
          configured: Boolean(envMasterPw || resolvedMaster),
          envManaged: Boolean(envMasterPw),
          updatedAt: typeof masterStore.updatedAt === "string" ? masterStore.updatedAt : "",
        },
      });
    }
  );

  const handleSaveMasterAccount = async (req: AuthedRequest, res: Response) => {
    const u = req.authUser!;
    if (await rejectIfSiteLocked(req, res, u)) return;
    if (!isDefaultMasterOrPlatform(u)) {
      return res.status(403).json({
        ok: false,
        message: "এই পরিবর্তনের অনুমতি শুধু মাস্টার অ্যাডমিন ও ডেভেলপারের আছে।",
      });
    }
    if (getEnvMasterPassword()) {
      return res.status(409).json({
        ok: false,
        error: "ENV_PASSWORD_MANAGED",
        message: "MASTER_ADMIN_PASSWORD এনভায়রনমেন্ট ভেরিয়েবল থেকে নির্ধারিত আছে; সেখান থেকে পরিবর্তন করুন।",
      });
    }

    const existingMaster = await resolveClaimedMaster();
    const rawEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const nextEmail = rawEmail || existingMaster?.email || MASTER_ADMIN_EMAIL;
    const newPassword =
      typeof req.body?.newPassword === "string"
        ? req.body.newPassword
        : typeof req.body?.password === "string"
        ? req.body.password
        : "";

    if (!nextEmail || !isValidEmailFormat(nextEmail)) {
      return res.status(400).json({
        ok: false,
        message: "সঠিক মাস্টার অ্যাডমিন ইমেইল (User ID) দিন।",
      });
    }

    const activeDev = await resolveClaimedDeveloper();
    const activeDevEmail =
      getEnvDeveloperEmail() || activeDev?.email || (u.role === "developer" ? u.id : "");
    if (activeDevEmail && nextEmail === activeDevEmail.toLowerCase()) {
      return res.status(409).json({
        ok: false,
        message: "মাস্টার অ্যাডমিন ও ডেভেলপারের User ID এক হতে পারবে না।",
      });
    }

    const staffList = await resolveStaffAccounts();
    if (staffList.some((acc) => acc && acc.email && acc.email.trim().toLowerCase() === nextEmail)) {
      return res.status(409).json({
        ok: false,
        message: "এই ইমেইলটি ইতিমধ্যেই একটি স্টাফ অ্যাকাউন্টে ব্যবহৃত হচ্ছে।",
      });
    }

    let salt = existingMaster?.salt || "";
    let hash = existingMaster?.hash || "";
    if (newPassword) {
      if (newPassword.length < 6 || newPassword.length > 128) {
        return res.status(400).json({
          ok: false,
          message: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
        });
      }
      const cred = await hashPasswordAsync(newPassword);
      salt = cred.salt;
      hash = cred.hash;
    }
    if (!salt || !hash) {
      return res.status(400).json({
        ok: false,
        message: "মাস্টার অ্যাডমিন তৈরি করতে কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।",
      });
    }

    const sessionSecret = await resolveSessionSecret();
    const nextMaster: ClaimedMaster = { email: nextEmail, salt, hash };
    claimedMaster = nextMaster;
    const updatedAt = new Date().toISOString();

    let savedLocal = false;
    try {
      writeAuthStore({
        email: nextEmail,
        salt,
        hash,
        sessionSecret,
        updatedAt,
      });
      savedLocal = true;
    } catch {
      // Ignore read-only FS
    }
    const savedDb = await saveMasterAuthToSupabase(nextMaster);
    if (!savedLocal && !savedDb) {
      return res.status(500).json({
        ok: false,
        message: "মাস্টার অ্যাডমিন তথ্য সংরক্ষণ করা যায়নি।",
      });
    }
    if (newPassword) {
      await updateCredentialVault({ masterEncPassword: encryptStudentPassword(newPassword, sessionSecret) });
    }
    revokedMasterBefore = Date.now();
    const vault = await resolveCredentialVault();
    let freshToken: string | undefined;
    let freshUser: AuthUser | undefined;
    if (u.role === "master") {
      freshUser = {
        id: nextEmail,
        role: "master",
        year: u.year || "২০২৬",
        isSuper: true,
        isMasterAdmin: true,
        allowedModules: ALL_MODULES,
        via: "master",
      };
      freshToken = signToken(freshUser, sessionSecret);
    }
    res.setHeader("Cache-Control", "no-store");
    return res.json({
      ok: true,
      email: nextEmail,
      passwordPlain: decryptStudentPassword(vault.masterEncPassword, sessionSecret),
      updatedAt,
      ...(freshToken ? { token: freshToken, user: freshUser } : {}),
    });
  };

  app.post("/api/developer/master-account", requireAuth, handleSaveMasterAccount);
  app.patch("/api/developer/master-account", requireAuth, handleSaveMasterAccount);

  app.delete(
    "/api/developer/master-account",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (u.role !== "developer") {
        return res.status(403).json({
          ok: false,
          message: "এই পরিবর্তনের অনুমতি শুধুমাত্র ডেভেলপারের আছে।",
        });
      }
      if (getEnvMasterPassword()) {
        return res.status(409).json({
          ok: false,
          error: "ENV_PASSWORD_MANAGED",
          message: "MASTER_ADMIN_PASSWORD এনভায়রনমেন্ট ভেরিয়েবল থেকে নির্ধারিত আছে।",
        });
      }

      const sessionSecret = await resolveSessionSecret();
      claimedMaster = null;
      revokedMasterBefore = Date.now();
      try {
        writeAuthStore({
          sessionSecret,
          updatedAt: new Date().toISOString(),
        });
      } catch {
        // Ignore read-only FS
      }
      await Promise.all([
        deleteMasterAuthFromSupabase(),
        updateCredentialVault({ masterEncPassword: "" }),
      ]);
      return res.json({ ok: true });
    }
  );

  const handleSaveDeveloperAccount = async (req: AuthedRequest, res: Response) => {
    const u = req.authUser!;
    if (u.role !== "developer") {
      return res.status(403).json({
        ok: false,
        message: "এই পরিবর্তনের অনুমতি শুধুমাত্র ডেভেলপারের আছে।",
      });
    }
    if (getEnvDeveloperPassword()) {
      return res.status(409).json({
        ok: false,
        error: "ENV_PASSWORD_MANAGED",
        message: "DEVELOPER_PASSWORD এনভায়রনমেন্ট ভেরিয়েবল থেকে নির্ধারিত আছে; সেখান থেকে পরিবর্তন করুন।",
      });
    }

    const envDevEmail = getEnvDeveloperEmail();
    const existingDev = await resolveClaimedDeveloper();
    const activeMasterEmail = await resolveActiveMasterEmail();
    const rawEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const nextEmail = envDevEmail || rawEmail || existingDev?.email || u.id;
    const newPassword =
      typeof req.body?.newPassword === "string"
        ? req.body.newPassword
        : typeof req.body?.password === "string"
        ? req.body.password
        : "";

    if (!nextEmail || !isValidEmailFormat(nextEmail) || nextEmail === activeMasterEmail) {
      return res.status(400).json({
        ok: false,
        message: "সঠিক ডেভেলপার ইমেইল ঠিকানা দিন (মাস্টার অ্যাডমিন ইমেইলের চেয়ে আলাদা হতে হবে)।",
      });
    }
    if (envDevEmail && rawEmail && rawEmail !== envDevEmail) {
      return res.status(400).json({
        ok: false,
        message: "সার্ভারে DEVELOPER_EMAIL নির্ধারিত আছে — ইমেইল পরিবর্তন করা যাবে না।",
      });
    }

    let salt = existingDev?.salt || "";
    let hash = existingDev?.hash || "";
    if (newPassword) {
      if (newPassword.length < 6 || newPassword.length > 128) {
        return res.status(400).json({
          ok: false,
          message: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
        });
      }
      const cred = await hashPasswordAsync(newPassword);
      salt = cred.salt;
      hash = cred.hash;
    }
    if (!salt || !hash) {
      return res.status(400).json({
        ok: false,
        message: "প্রথমবার পাসওয়ার্ড সংরক্ষণ করতে নতুন পাসওয়ার্ড লিখুন।",
      });
    }

    const nextDev: ClaimedMaster = { email: nextEmail, salt, hash };
    claimedDeveloper = nextDev;
    const updatedAt = new Date().toISOString();
    let savedLocal = false;
    try {
      writeJsonFile(DEVELOPER_AUTH_FILE, {
        email: nextEmail,
        salt,
        hash,
        updatedAt,
      });
      savedLocal = true;
    } catch {
      // Ignore read-only FS
    }
    const savedDb = await saveDeveloperAuthToSupabase(nextDev);
    if (!savedLocal && !savedDb) {
      return res.status(500).json({
        ok: false,
        message: "ডেভেলপার তথ্য সংরক্ষণ করা যায়নি।",
      });
    }

    const secret = await resolveSessionSecret();
    if (newPassword) {
      await updateCredentialVault({ developerEncPassword: encryptStudentPassword(newPassword, secret) });
    }
    const nextUser: AuthUser = {
      id: nextEmail,
      role: "developer",
      year: u.year || "২০২৬",
      isSuper: true,
      isMasterAdmin: true,
      allowedModules: ALL_MODULES,
      via: "developer",
    };
    const token = signToken(nextUser, secret);
    const vault = await resolveCredentialVault();
    return res.json({
      ok: true,
      email: nextEmail,
      passwordPlain: decryptStudentPassword(vault.developerEncPassword, secret),
      updatedAt,
      user: nextUser,
      token,
    });
  };

  app.post("/api/developer/developer-account", requireAuth, handleSaveDeveloperAccount);
  app.patch("/api/developer/developer-account", requireAuth, handleSaveDeveloperAccount);

  app.delete(
    "/api/developer/developer-account",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (u.role !== "developer") {
        return res.status(403).json({
          ok: false,
          message: "এই পরিবর্তনের অনুমতি শুধুমাত্র ডেভেলপারের আছে।",
        });
      }
      if (getEnvDeveloperPassword()) {
        return res.status(409).json({
          ok: false,
          error: "ENV_PASSWORD_MANAGED",
          message: "DEVELOPER_PASSWORD এনভায়রনমেন্ট ভেরিয়েবল থেকে নির্ধারিত আছে।",
        });
      }
      claimedDeveloper = null;
      revokedDeveloperBefore = Date.now();
      writeJsonFile(DEVELOPER_AUTH_FILE, { updatedAt: new Date().toISOString() });
      await Promise.all([
        deleteDeveloperAuthFromSupabase(),
        updateCredentialVault({ developerEncPassword: "" }),
      ]);
      return res.json({ ok: true });
    }
  );

  // ============================================================
  // WEBSITE FAVICON / TAB ICON (Admin Settings + Developer Panel)
  // ============================================================

  app.get("/api/school/favicon", async (_req: Request, res: Response) => {
    const brand = (await resolveSiteBranding()) || { ...DEFAULT_SITE_BRANDING };
    return res.json({ ok: true, faviconUrl: brand.faviconUrl || "" });
  });

  app.put(
    "/api/school/favicon",
    requireAuth,
    express.json({ limit: "3mb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || (!isMasterAdminUser(u) && !canEditAnyModule(u, ["settings"]))) {
        return res.status(403).json({
          ok: false,
          message: "ওয়েবসাইট ফ্যাভিকন পরিবর্তনের অনুমতি শুধুমাত্র অ্যাডমিন বা ডেভেলপারের আছে।",
        });
      }
      const existing = (await resolveSiteBranding()) || DEFAULT_SITE_BRANDING;
      const saved = await persistSiteBranding({ faviconUrl: req.body?.faviconUrl || "" }, existing);
      return res.json({ ok: true, faviconUrl: saved.faviconUrl || "" });
    }
  );

  app.delete(
    "/api/school/favicon",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || (!isMasterAdminUser(u) && !canEditAnyModule(u, ["settings"]))) {
        return res.status(403).json({
          ok: false,
          message: "ওয়েবসাইট ফ্যাভিকন মুছে ফেলার অনুমতি শুধুমাত্র অ্যাডমিন বা ডেভেলপারের আছে।",
        });
      }
      const existing = (await resolveSiteBranding()) || DEFAULT_SITE_BRANDING;
      const saved = await persistSiteBranding({ ...existing, faviconUrl: "" }, existing);
      return res.json({ ok: true, faviconUrl: saved.faviconUrl || "" });
    }
  );

  // ============================================================
  // WEBSITE HEADER LOGO (Admin Settings)
  // ============================================================

  app.get("/api/school/header-logo", async (_req: Request, res: Response) => {
    const brand = (await resolveSiteBranding()) || { ...DEFAULT_SITE_BRANDING };
    return res.json({ ok: true, headerLogo: brand.headerLogo || "" });
  });

  app.put(
    "/api/school/header-logo",
    requireAuth,
    express.json({ limit: "3mb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || (!isMasterAdminUser(u) && !canEditAnyModule(u, ["settings"]))) {
        return res.status(403).json({
          ok: false,
          message: "প্রতিষ্ঠানের হেডার লোগো পরিবর্তনের অনুমতি শুধুমাত্র অ্যাডমিন বা ডেভেলপারের আছে।",
        });
      }
      const existing = (await resolveSiteBranding()) || DEFAULT_SITE_BRANDING;
      const saved = await persistSiteBranding({ ...existing, headerLogo: req.body?.headerLogo || "" }, existing);
      return res.json({ ok: true, headerLogo: saved.headerLogo || "" });
    }
  );

  app.delete(
    "/api/school/header-logo",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || (!isMasterAdminUser(u) && !canEditAnyModule(u, ["settings"]))) {
        return res.status(403).json({
          ok: false,
          message: "প্রতিষ্ঠানের হেডার লোগো মুছে ফেলার অনুমতি শুধুমাত্র অ্যাডমিন বা ডেভেলপারের আছে।",
        });
      }
      const existing = (await resolveSiteBranding()) || DEFAULT_SITE_BRANDING;
      const saved = await persistSiteBranding({ ...existing, headerLogo: "" }, existing);
      return res.json({ ok: true, headerLogo: saved.headerLogo || "" });
    }
  );

  // ============================================================
  // WEBSITE HEADER / BODY / FOOTER GLASS ANIMATED THEME COLORS
  // ============================================================

  const THEME_KEYS = [
    "themeHeaderColor1",
    "themeHeaderColor2",
    "themeBodyColor1",
    "themeBodyColor2",
    "themeFooterColor1",
    "themeFooterColor2",
    "themeGlassAnimSpeed",
  ] as const;

  const pickThemeFields = (brand: Record<string, string>) => {
    const out: Record<string, string> = {};
    for (const k of THEME_KEYS) out[k] = brand[k] || "";
    if (!out.themeGlassAnimSpeed) out.themeGlassAnimSpeed = "normal";
    return out;
  };

  app.get("/api/school/theme", async (_req: Request, res: Response) => {
    const brand = (await resolveSiteBranding()) || { ...DEFAULT_SITE_BRANDING };
    return res.json({ ok: true, theme: pickThemeFields(brand) });
  });

  app.put(
    "/api/school/theme",
    requireAuth,
    express.json({ limit: "256kb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || (!isMasterAdminUser(u) && !canEditAnyModule(u, ["settings"]))) {
        return res.status(403).json({
          ok: false,
          message: "ওয়েবসাইটের রঙ ও থিম পরিবর্তনের অনুমতি শুধুমাত্র অ্যাডমিন বা ডেভেলপারের আছে।",
        });
      }
      const existing = (await resolveSiteBranding()) || DEFAULT_SITE_BRANDING;
      const bodyObj = req.body && typeof req.body === "object" ? (req.body as Record<string, unknown>) : {};
      const patchObj: Record<string, unknown> = { ...existing };
      for (const k of THEME_KEYS) {
        if (k in bodyObj) patchObj[k] = bodyObj[k];
      }
      const saved = await persistSiteBranding(patchObj, existing);
      return res.json({ ok: true, theme: pickThemeFields(saved) });
    }
  );

  app.delete(
    "/api/school/theme",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || (!isMasterAdminUser(u) && !canEditAnyModule(u, ["settings"]))) {
        return res.status(403).json({
          ok: false,
          message: "ওয়েবসাইটের রঙ রিসেট করার অনুমতি শুধুমাত্র অ্যাডমিন বা ডেভেলপারের আছে।",
        });
      }
      const existing = (await resolveSiteBranding()) || DEFAULT_SITE_BRANDING;
      const saved = await persistSiteBranding(
        {
          ...existing,
          themeHeaderColor1: "",
          themeHeaderColor2: "",
          themeBodyColor1: "",
          themeBodyColor2: "",
          themeFooterColor1: "",
          themeFooterColor2: "",
          themeGlassAnimSpeed: "normal",
        },
        existing
      );
      return res.json({ ok: true, theme: pickThemeFields(saved) });
    }
  );

  // ============================================================
  // DEVELOPER FOOTER PROFILE & PHOTO SETTINGS (Developer / Master Admin Only)
  // ============================================================

  app.get(
    "/api/developer/profile",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (u.role === "student" || !isDefaultMasterOrPlatform(u)) {
        return res.status(403).json({
          ok: false,
          message: "ডেভেলপার তথ্য শুধুমাত্র ডেভেলপার বা মাস্টার অ্যাডমিন দেখতে ও পরিবর্তন করতে পারবেন।",
        });
      }
      const profile = (await resolveDeveloperProfile()) || { ...DEFAULT_DEV_PROFILE };
      return res.json({ ok: true, profile });
    }
  );

  app.put(
    "/api/developer/profile",
    requireAuth,
    express.json({ limit: "6mb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !isDefaultMasterOrPlatform(u)) {
        return res.status(403).json({
          ok: false,
          message: "ডেভেলপার তথ্য ও ছবি শুধুমাত্র মাস্টার অ্যাডমিন অথবা ডেভেলপার পরিবর্তন করতে পারবেন।",
        });
      }
      const rawBody =
        req.body?.profile && typeof req.body.profile === "object"
          ? (req.body.profile as Record<string, unknown>)
          : (req.body as Record<string, unknown>);
      const existing = (await resolveDeveloperProfile()) || DEFAULT_DEV_PROFILE;
      const sanitized = sanitizeDeveloperProfile(rawBody, existing);

      // If photo is an inline data URL and Supabase storage is configured, upload cleanly without adding to public gallery
      if (sanitized.devPhoto && sanitized.devPhoto.startsWith("data:image/")) {
        try {
          const uploaded = await uploadStaffAccountPhotoToSupabase(sanitized.devPhoto);
          if (uploaded.url) sanitized.devPhoto = uploaded.url;
        } catch {
          // Keep sanitized inline data URL fallback
        }
      }

      const saved = await persistDeveloperProfile(sanitized);
      return res.json({ ok: true, profile: saved });
    }
  );

  app.delete(
    "/api/developer/profile",
    requireAuth,
    express.json({ limit: "256kb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student" || !isDefaultMasterOrPlatform(u)) {
        return res.status(403).json({
          ok: false,
          message: "ডেভেলপার তথ্য ও ছবি শুধুমাত্র মাস্টার অ্যাডমিন অথবা ডেভেলপার মুছতে পারবেন।",
        });
      }
      const mode = String(req.body?.mode || req.query?.mode || "clear").trim().toLowerCase();
      const existing = (await resolveDeveloperProfile()) || DEFAULT_DEV_PROFILE;

      let nextProfile: Record<string, string>;
      if (mode === "photo") {
        nextProfile = { ...existing, devPhoto: "" };
      } else if (mode === "reset") {
        nextProfile = { ...DEFAULT_DEV_PROFILE };
      } else {
        nextProfile = {};
        for (const k of DEV_SETTING_KEYS) {
          nextProfile[k] = "";
        }
      }

      const saved = await persistDeveloperProfile(nextProfile);
      return res.json({ ok: true, mode, profile: saved });
    }
  );

  // ============================================================
  // DEVELOPER WEBSITE ON/OFF & MAINTENANCE BILLING CONTROL
  // ============================================================

  app.get("/api/developer/site-control", async (_req: Request, res: Response) => {
    const control = await resolveSiteBillingControl();
    return res.json({ ok: true, control });
  });

  app.put(
    "/api/developer/site-control",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (u.role !== "developer") {
        return res.status(403).json({
          ok: false,
          message: "ওয়েবসাইট অন/অফ ও বিলিং কন্ট্রোল শুধুমাত্র ডেভেলপার প্যানেলের জন্য সংরক্ষিত।",
        });
      }
      const b = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
      const current = await resolveSiteBillingControl();
      const patch: Partial<SiteBillingControl> = {};
      if (b.mode === "on") {
        patch.billingNotice = false;
        patch.finalLock = false;
      } else {
        if (typeof b.billingNotice === "boolean") patch.billingNotice = b.billingNotice;
        if (typeof b.finalLock === "boolean") patch.finalLock = b.finalLock;
      }
      const control = await persistSiteBillingControl({ ...current, ...patch }, u.id);
      return res.json({ ok: true, control });
    }
  );

  // ============================================================
  // SYSTEM EDIT HISTORY LOGS & RECYCLE BIN
  // ============================================================

  app.get(
    "/api/audit-logs",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (u.role === "student") {
        return res.status(403).json({
          ok: false,
          message: "লগ হিস্টোরি ও রিসাইকেল বিন দেখার অনুমতি শিক্ষার্থীদের জন্য প্রযোজ্য নয়।",
        });
      }
      const forceRemote = String(req.query?.force || "") === "1";
      const logs = await resolveAuditLogsForTenant(getAuthTenantId(u), forceRemote);
      return res.json({ ok: true, logs });
    }
  );

  app.post(
    "/api/audit-logs/record",
    requireAuth,
    express.json({ limit: "12mb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (u.role === "student") {
        return res.status(403).json({
          ok: false,
          message: "লগ সংরক্ষণের অনুমতি নেই।",
        });
      }
      const rawEntries = Array.isArray(req.body?.entries) ? req.body.entries : [];
      if (rawEntries.length === 0) {
        return res.json({ ok: true, added: [] });
      }
      const nowIso = new Date().toISOString();
      const added: AuditLogEntry[] = [];
      for (const item of rawEntries.slice(0, 60)) {
        if (!item || typeof item !== "object" || Array.isArray(item)) continue;
        const obj = item as Record<string, unknown>;
        const clean = sanitizeAuditLogEntry({
          ...obj,
          id: typeof obj.id === "string" && obj.id.trim()
            ? obj.id.trim()
            : `aud-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
          // Derive actor & initial pending status strictly on the server
          actorId: u.id,
          actorRole: u.role,
          actorName: u.name || u.id,
          timestamp: nowIso,
          status: "pending",
          reviewedBy: "",
          reviewedRole: "",
          reviewedAt: "",
          signature: "",
          reviewNote: "",
        });
        if (clean) added.push(clean);
      }
      if (added.length === 0) {
        return res.json({ ok: true, added: [] });
      }
      const auditTid = getAuthTenantId(u);
      const nextLogs = await queueAuditMutation(async () => {
        const cur = await resolveAuditLogsForTenant(auditTid);
        const existingIds = new Set(cur.map((x) => x.id));
        const uniqueNew = added.filter((x) => !existingIds.has(x.id));
        if (uniqueNew.length === 0) return cur;
        return persistAuditLogsForTenant(auditTid, [...uniqueNew, ...cur]);
      });
      if (isDefaultTenant(auditTid)) broadcastSchoolUpdate("audit-logs", ["office_docs"]);
      return res.json({ ok: true, added, logs: nextLogs });
    }
  );

  app.post(
    "/api/audit-logs/:id/decision",
    requireAuth,
    express.json({ limit: "256kb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (await rejectIfSiteLocked(req, res, u)) return;
      if (!isMasterAdminUser(u)) {
        return res.status(403).json({
          ok: false,
          message: "অনুমোদন বা বাতিল (Disapprove) করার অনুমতি শুধুমাত্র মাস্টার অ্যাডমিন বা ডেভেলপারের আছে।",
        });
      }
      const id = String(req.params.id || "").trim();
      const decisionRaw = String(req.body?.decision || "").trim().toLowerCase();
      if (decisionRaw !== "approved" && decisionRaw !== "disapproved") {
        return res.status(400).json({
          ok: false,
          message: "সঠিক সিদ্ধান্ত (approved বা disapproved) নির্বাচন করুন।",
        });
      }
      const reviewNote = typeof req.body?.reviewNote === "string"
        ? req.body.reviewNote.trim().slice(0, 400)
        : "";
      const signatureInput = typeof req.body?.signature === "string" && req.body.signature.trim()
        ? req.body.signature.trim().slice(0, 200)
        : `${u.name || u.id} (${u.role === "developer" ? "Developer" : "Master Admin"})`;

      let targetEntry: AuditLogEntry | null = null;
      let staffRestored = false;
      const updatedLogs = await queueAuditMutation(async () => {
        const cur = await resolveAuditLogs();
        const idx = cur.findIndex((x) => x.id === id);
        if (idx < 0) return null;
        const found = cur[idx];
        const nextEntry: AuditLogEntry = {
          ...found,
          status: decisionRaw as "approved" | "disapproved",
          reviewedBy: u.id,
          reviewedRole: u.role,
          reviewedAt: new Date().toISOString(),
          signature: signatureInput,
          reviewNote,
        };
        targetEntry = nextEntry;

        if (found.collectionKey === "staffAccounts" && decisionRaw === "disapproved") {
          const archive = readStaffArchiveMap();
          const archivedStaff = archive[found.id];
          if (archivedStaff) {
            const curStaff = await resolveStaffAccounts();
            const existsIdx = curStaff.findIndex((s) => s.id === archivedStaff.id);
            const nextStaff = existsIdx >= 0
              ? curStaff.map((s) => (s.id === archivedStaff.id ? archivedStaff : s))
              : [archivedStaff, ...curStaff];
            await persistStaffAccounts(nextStaff);
            staffRestored = true;
            broadcastSchoolUpdate("staff-accounts", ["office_docs"]);
          }
        }

        const nextList = [...cur];
        nextList[idx] = nextEntry;
        return persistAuditLogs(nextList);
      });

      if (!updatedLogs || !targetEntry) {
        return res.status(404).json({ ok: false, message: "লগ এন্ট্রিটি পাওয়া যায়নি।" });
      }
      broadcastSchoolUpdate("audit-logs", ["office_docs"]);
      return res.json({
        ok: true,
        entry: targetEntry,
        logs: updatedLogs,
        staffRestored,
      });
    }
  );

  app.delete(
    "/api/audit-logs/:id",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      const isDev = u.role === "developer";
      const isMasterOrDev = isMasterAdminUser(u);
      if (!isMasterOrDev) {
        return res.status(403).json({
          ok: false,
          message: "রিসাইকেল বিন লগ ডিলিট করার অনুমতি শুধুমাত্র মাস্টার অ্যাডমিন ও ডেভেলপারের আছে।",
        });
      }
      const id = String(req.params.id || "").trim();
      const outcome = await queueAuditMutation(async () => {
        const cur = await resolveAuditLogs();
        const target = cur.find((x) => x.id === id);
        if (!target) return { status: "not_found" as const, logs: null };
        if (!isDev && target.kind !== "delete") {
          return { status: "forbidden_edit" as const, logs: null };
        }
        const archive = readStaffArchiveMap();
        if (archive[id]) {
          delete archive[id];
          writeStaffArchiveMap(archive);
        }
        const logs = await persistAuditLogs(cur.filter((x) => x.id !== id), true);
        return { status: "ok" as const, logs };
      });
      if (outcome.status === "not_found") {
        return res.status(404).json({ ok: false, message: "লগ এন্ট্রিটি পাওয়া যায়নি।" });
      }
      if (outcome.status === "forbidden_edit") {
        return res.status(403).json({
          ok: false,
          message: "এডিট হিস্টোরি লগ ডিলিট করার অনুমতি শুধুমাত্র ডেভেলপারের আছে। অ্যাডমিন শুধু রিসাইকেল বিন লগ ডিলিট করতে পারবেন।",
        });
      }
      broadcastSchoolUpdate("audit-logs", ["office_docs"]);
      return res.json({ ok: true, logs: outcome.logs });
    }
  );

  app.post(
    "/api/audit-logs/bulk-delete",
    requireAuth,
    express.json({ limit: "256kb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      const isDev = u.role === "developer";
      const isMasterOrDev = isMasterAdminUser(u);
      if (!isMasterOrDev) {
        return res.status(403).json({
          ok: false,
          message: "রিসাইকেল বিন লগ ডিলিট করার অনুমতি শুধুমাত্র মাস্টার অ্যাডমিন ও ডেভেলপারের আছে।",
        });
      }
      const mode = String(req.body?.mode || "ids").trim().toLowerCase();
      const ids = Array.isArray(req.body?.ids)
        ? new Set(req.body.ids.map((x: unknown) => String(x || "").trim()).filter(Boolean))
        : new Set<string>();
      const allowedMasterModes = new Set(["recycle-all", "recycle-resolved", "ids"]);
      if (!isDev && !allowedMasterModes.has(mode)) {
        return res.status(403).json({
          ok: false,
          message: "এডিট হিস্টোরি লগসহ সব লগ ডিলিট করার অনুমতি শুধুমাত্র ডেভেলপারের আছে। অ্যাডমিন শুধু রিসাইকেল বিন লগ ডিলিট করতে পারবেন।",
        });
      }
      const bulkAuditTid = getAuthTenantId(u);
      if (bulkAuditTid !== DEFAULT_TENANT_ID) {
        const nextTenantLogs = await queueAuditMutation(async () => {
          if (mode === "all") return persistAuditLogsForTenant(bulkAuditTid, [], true);
          const cur = await resolveAuditLogsForTenant(bulkAuditTid);
          let kept: AuditLogEntry[];
          if (mode === "recycle-all") kept = cur.filter((x) => x.kind !== "delete");
          else if (mode === "recycle-resolved") kept = cur.filter((x) => !(x.kind === "delete" && x.status !== "pending"));
          else if (mode === "resolved") kept = cur.filter((x) => x.status === "pending");
          else kept = cur.filter((x) => !(ids.has(x.id) && (isDev || x.kind === "delete")));
          return persistAuditLogsForTenant(bulkAuditTid, kept, true);
        });
        return res.json({ ok: true, logs: nextTenantLogs });
      }
      const nextLogs = await queueAuditMutation(async () => {
        if (mode === "all") {
          writeStaffArchiveMap({});
          return persistAuditLogs([], true);
        }
        const cur = await resolveAuditLogs();
        const archive = readStaffArchiveMap();
        let kept: AuditLogEntry[];
        if (mode === "recycle-all") {
          kept = cur.filter((x) => x.kind !== "delete");
          for (const x of cur) {
            if (x.kind === "delete" && archive[x.id]) delete archive[x.id];
          }
          writeStaffArchiveMap(archive);
        } else if (mode === "recycle-resolved") {
          kept = cur.filter((x) => !(x.kind === "delete" && x.status !== "pending"));
          for (const x of cur) {
            if (x.kind === "delete" && x.status !== "pending" && archive[x.id]) delete archive[x.id];
          }
          writeStaffArchiveMap(archive);
        } else if (mode === "resolved") {
          kept = cur.filter((x) => x.status === "pending");
          for (const x of cur) {
            if (x.status !== "pending" && archive[x.id]) delete archive[x.id];
          }
          writeStaffArchiveMap(archive);
        } else {
          kept = cur.filter((x) => !(ids.has(x.id) && (isDev || x.kind === "delete")));
          for (const x of cur) {
            if (ids.has(x.id) && (isDev || x.kind === "delete") && archive[x.id]) delete archive[x.id];
          }
          writeStaffArchiveMap(archive);
        }
        return persistAuditLogs(kept, true);
      });
      broadcastSchoolUpdate("audit-logs", ["office_docs"]);
      return res.json({ ok: true, logs: nextLogs });
    }
  );

  /* ---------------- Free Two-Way Live Chat + WhatsApp API ---------------- */

  let liveChatCache: { data: LiveChatStore; at: number } | null = null;
  let liveChatMutationChain: Promise<unknown> = Promise.resolve();
  const LIVE_CHAT_CACHE_TTL_MS = 8000;
  const liveChatRateBuckets = new Map<string, { count: number; resetAt: number }>();

  function isLiveChatRateLimited(key: string, maxHits: number, windowMs: number): boolean {
    const now = Date.now();
    if (liveChatRateBuckets.size > 1000) {
      for (const [k, v] of liveChatRateBuckets.entries()) {
        if (v.resetAt <= now) liveChatRateBuckets.delete(k);
      }
    }
    const existing = liveChatRateBuckets.get(key);
    if (!existing || existing.resetAt <= now) {
      liveChatRateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return false;
    }
    if (existing.count >= maxHits) return true;
    existing.count += 1;
    return false;
  }

  function getClientIpKey(req: Request): string {
    const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    return fwd || String(req.socket?.remoteAddress || "anon");
  }

  function stripVisitorToken(thread: LiveChatThread): Omit<LiveChatThread, "visitorToken"> {
    const { visitorToken: _secret, ...publicThread } = thread;
    return publicThread;
  }

  function verifyVisitorToken(expected: string, provided: string): boolean {
    const a = Buffer.from(String(expected || ""), "utf8");
    const b = Buffer.from(String(provided || ""), "utf8");
    if (!a.length || a.length !== b.length) return false;
    try {
      return crypto.timingSafeEqual(a, b);
    } catch {
      return false;
    }
  }

  async function resolveLiveChatStore(bypassCache = false, tenantId = DEFAULT_TENANT_ID): Promise<LiveChatStore> {
    const cleanTenant = normalizeTenantId(tenantId) || DEFAULT_TENANT_ID;
    if (cleanTenant !== DEFAULT_TENANT_ID) {
      return loadTenantLiveChatStore(cleanTenant, bypassCache);
    }
    if (!bypassCache && liveChatCache && Date.now() - liveChatCache.at < LIVE_CHAT_CACHE_TTL_MS) {
      return liveChatCache.data;
    }
    if (getSupabaseConfig().configured) {
      const dbStore = await loadLiveChatStoreFromSupabase();
      if (dbStore) {
        liveChatCache = { data: dbStore, at: Date.now() };
        try {
          writeJsonFile(LIVE_CHAT_FILE, dbStore);
        } catch {
          // ignore read-only FS
        }
        return dbStore;
      }
    }
    const localRaw = readJsonFile<Partial<LiveChatStore>>(LIVE_CHAT_FILE, {});
    const clean = sanitizeLiveChatStore(localRaw);
    liveChatCache = { data: clean, at: Date.now() };
    return clean;
  }

  async function persistLiveChatStore(store: LiveChatStore, tenantId = DEFAULT_TENANT_ID): Promise<LiveChatStore> {
    const cleanTenant = normalizeTenantId(tenantId) || DEFAULT_TENANT_ID;
    const clean = sanitizeLiveChatStore(store);
    clean.updatedAt = new Date().toISOString();
    if (cleanTenant !== DEFAULT_TENANT_ID) {
      const tName = await resolveTenantName(cleanTenant);
      await saveTenantLiveChatStore(cleanTenant, tName, clean);
      return clean;
    }
    liveChatCache = { data: clean, at: Date.now() };
    try {
      writeJsonFile(LIVE_CHAT_FILE, clean);
    } catch {
      // ignore read-only FS
    }
    if (getSupabaseConfig().configured) {
      await saveLiveChatStoreToSupabase(clean);
    }
    return clean;
  }

  function queueLiveChatMutation<T>(fn: () => Promise<T>): Promise<T> {
    const run = liveChatMutationChain.then(fn, fn);
    liveChatMutationChain = run.catch(() => {});
    return run;
  }

  function isLiveChatAdminUser(u: TokenPayload | undefined): boolean {
    if (!u || u.role === "student") return false;
    if (u.isMasterAdmin || u.isSuper || u.role === "developer" || u.role === "master") return true;
    const mods = Array.isArray(u.allowedModules) ? u.allowedModules : [];
    const mp = u.modulePermissions && typeof u.modulePermissions === "object" ? u.modulePermissions : null;
    if (mp && (mp["live-chat"] || mp["notices"] || mp["admissions"] || mp["office-docs"])) {
      return true;
    }
    return (
      mods.includes("live-chat") ||
      mods.includes("notices") ||
      mods.includes("admissions") ||
      mods.includes("office-docs")
    );
  }

  function isLiveChatMasterOrDev(u: TokenPayload | undefined): boolean {
    return Boolean(u && (u.isMasterAdmin || u.isSuper || u.role === "developer" || u.role === "master"));
  }

  // Public config for homepage floating widget (scoped by tenant)
  app.get("/api/live-chat/config", async (req: Request, res: Response) => {
    const tid = getRequestTenantId(req) || DEFAULT_TENANT_ID;
    try {
      const store = await resolveLiveChatStore(false, tid);
      return res.json({ ok: true, config: store.config });
    } catch {
      return res.json({ ok: true, config: DEFAULT_LIVE_CHAT_CONFIG });
    }
  });

  // Start a new visitor thread (returns visitorToken ONCE)
  app.post("/api/live-chat/threads", async (req: Request, res: Response) => {
    const ip = getClientIpKey(req);
    if (isLiveChatRateLimited(`lc-create:${ip}`, 10, 10 * 60 * 1000)) {
      return res.status(429).json({
        ok: false,
        message: "অনেকগুলো মেসেজ পাঠানো হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
      });
    }
    const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
    const name = String(body.name ?? "").trim().slice(0, 80);
    const phone = String(body.phone ?? "").trim().slice(0, 25);
    const message = String(body.message ?? "").replace(/\r\n/g, "\n").trim().slice(0, 1000);
    if (!name || !message) {
      return res.status(400).json({
        ok: false,
        message: "অনুগ্রহ করে আপনার নাম এবং মেসেজ লিখুন।",
      });
    }
    const tid = getRequestTenantId(req) || DEFAULT_TENANT_ID;
    try {
      const result = await queueLiveChatMutation(async () => {
        const store = await resolveLiveChatStore(true, tid);
        if (store.config.enabled === false) {
          return { disabled: true as const };
        }
        const now = new Date().toISOString();
        const threadId = "lc_" + crypto.randomBytes(10).toString("hex");
        const visitorToken = crypto.randomBytes(24).toString("hex");
        const firstMsg: LiveChatMessage = {
          id: "msg_" + crypto.randomBytes(8).toString("hex"),
          sender: "visitor",
          senderName: name,
          text: message,
          createdAt: now,
        };
        const thread: LiveChatThread = {
          id: threadId,
          name,
          phone,
          visitorToken,
          unreadAdmin: 1,
          unreadVisitor: 0,
          createdAt: now,
          updatedAt: now,
          messages: [firstMsg],
        };
        const nextStore: LiveChatStore = {
          ...store,
          threads: [thread, ...store.threads].slice(0, 150),
          updatedAt: now,
        };
        await persistLiveChatStore(nextStore, tid);
        return { disabled: false as const, threadId, visitorToken, thread };
      });
      if (result.disabled) {
        return res.status(403).json({ ok: false, message: "লাইভ চ্যাট বর্তমানে বন্ধ রয়েছে।" });
      }
      return res.status(201).json({
        ok: true,
        threadId: result.threadId,
        visitorToken: result.visitorToken,
        thread: stripVisitorToken(result.thread),
      });
    } catch {
      return res.status(500).json({ ok: false, message: "মেসেজ সংরক্ষণ করা যায়নি।" });
    }
  });

  // Visitor polls own thread (requires x-visitor-token)
  app.get("/api/live-chat/threads/:id", async (req: Request, res: Response) => {
    const threadId = String(req.params.id || "").trim();
    const token = String(req.headers["x-visitor-token"] || "").trim();
    if (!threadId || !token) {
      return res.status(403).json({ ok: false, message: "অননুমোদিত অনুরোধ।" });
    }
    const markSeen = req.query.seen === "1";
    const tid = getRequestTenantId(req) || DEFAULT_TENANT_ID;
    try {
      const store = await resolveLiveChatStore(false, tid);
      const idx = store.threads.findIndex((t) => t.id === threadId);
      if (idx === -1) {
        return res.status(404).json({ ok: false, message: "চ্যাটটি পাওয়া যায়নি।" });
      }
      const target = store.threads[idx];
      if (!verifyVisitorToken(target.visitorToken, token)) {
        return res.status(403).json({ ok: false, message: "টোকেন সঠিক নয়।" });
      }
      if (markSeen && target.unreadVisitor > 0) {
        const updated = await queueLiveChatMutation(async () => {
          const fresh = await resolveLiveChatStore(true, tid);
          const fIdx = fresh.threads.findIndex((t) => t.id === threadId);
          if (fIdx === -1) return null;
          if (!verifyVisitorToken(fresh.threads[fIdx].visitorToken, token)) return null;
          const nextThread: LiveChatThread = { ...fresh.threads[fIdx], unreadVisitor: 0 };
          const nextThreads = fresh.threads.slice();
          nextThreads[fIdx] = nextThread;
          await persistLiveChatStore({ ...fresh, threads: nextThreads }, tid);
          return nextThread;
        });
        if (updated) {
          return res.json({ ok: true, thread: stripVisitorToken(updated) });
        }
      }
      return res.json({ ok: true, thread: stripVisitorToken(target) });
    } catch {
      return res.status(500).json({ ok: false, message: "চ্যাট লোড করা যায়নি।" });
    }
  });

  // Visitor sends follow-up message (requires x-visitor-token)
  app.post("/api/live-chat/threads/:id/messages", async (req: Request, res: Response) => {
    const threadId = String(req.params.id || "").trim();
    const token = String(req.headers["x-visitor-token"] || "").trim();
    if (!threadId || !token) {
      return res.status(403).json({ ok: false, message: "অননুমোদিত অনুরোধ।" });
    }
    if (isLiveChatRateLimited(`lc-msg:${threadId}`, 25, 60 * 1000)) {
      return res.status(429).json({ ok: false, message: "অল্প সময় অপেক্ষা করে আবার মেসেজ দিন।" });
    }
    const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
    const text = String(body.text ?? "").replace(/\r\n/g, "\n").trim().slice(0, 1000);
    if (!text) {
      return res.status(400).json({ ok: false, message: "মেসেজ খালি হতে পারবে না।" });
    }
    const tid = getRequestTenantId(req) || DEFAULT_TENANT_ID;
    try {
      const outcome = await queueLiveChatMutation(async () => {
        const store = await resolveLiveChatStore(true, tid);
        const idx = store.threads.findIndex((t) => t.id === threadId);
        if (idx === -1) return { status: 404 as const };
        const existing = store.threads[idx];
        if (!verifyVisitorToken(existing.visitorToken, token)) {
          return { status: 403 as const };
        }
        const now = new Date().toISOString();
        const msg: LiveChatMessage = {
          id: "msg_" + crypto.randomBytes(8).toString("hex"),
          sender: "visitor",
          senderName: existing.name,
          text,
          createdAt: now,
        };
        const updatedThread: LiveChatThread = {
          ...existing,
          unreadAdmin: Math.min(999, (existing.unreadAdmin || 0) + 1),
          updatedAt: now,
          messages: [...existing.messages, msg].slice(-100),
        };
        const others = store.threads.filter((t) => t.id !== threadId);
        await persistLiveChatStore({
          ...store,
          threads: [updatedThread, ...others].slice(0, 150),
          updatedAt: now,
        }, tid);
        return { status: 200 as const, thread: updatedThread };
      });
      if (outcome.status === 404) return res.status(404).json({ ok: false, message: "চ্যাটটি পাওয়া যায়নি।" });
      if (outcome.status === 403) return res.status(403).json({ ok: false, message: "টোকেন সঠিক নয়।" });
      return res.json({ ok: true, thread: stripVisitorToken(outcome.thread) });
    } catch {
      return res.status(500).json({ ok: false, message: "মেসেজ পাঠানো যায়নি।" });
    }
  });

  // Admin: list all threads (visitorToken stripped)
  app.get("/api/live-chat/admin/threads", requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!isLiveChatAdminUser(req.authUser)) {
      return res.status(403).json({ ok: false, message: "লাইভ চ্যাট ইনবক্স দেখার অনুমতি নেই।" });
    }
    const tid = getAuthTenantId(req.authUser);
    try {
      const store = await resolveLiveChatStore(false, tid);
      const sorted = store.threads
        .slice()
        .sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0))
        .map(stripVisitorToken);
      const totalUnread = sorted.reduce((acc, t) => acc + Number(t.unreadAdmin || 0), 0);
      return res.json({ ok: true, threads: sorted, totalUnread, config: store.config });
    } catch {
      return res.status(500).json({ ok: false, message: "চ্যাট তালিকা লোড করা যায়নি।" });
    }
  });

  // Admin: mark thread as read
  app.post("/api/live-chat/admin/threads/:id/read", requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!isLiveChatAdminUser(req.authUser)) {
      return res.status(403).json({ ok: false, message: "অনুমতি নেই।" });
    }
    const threadId = String(req.params.id || "").trim();
    const tid = getAuthTenantId(req.authUser);
    try {
      await queueLiveChatMutation(async () => {
        const store = await resolveLiveChatStore(true, tid);
        const idx = store.threads.findIndex((t) => t.id === threadId);
        if (idx === -1) return;
        const nextThreads = store.threads.slice();
        nextThreads[idx] = { ...nextThreads[idx], unreadAdmin: 0 };
        await persistLiveChatStore({ ...store, threads: nextThreads }, tid);
      });
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ ok: false, message: "আপডেট করা যায়নি।" });
    }
  });

  // Admin: send reply to visitor thread
  app.post("/api/live-chat/admin/threads/:id/reply", requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!isLiveChatAdminUser(req.authUser)) {
      return res.status(403).json({ ok: false, message: "উত্তর দেওয়ার অনুমতি নেই।" });
    }
    const threadId = String(req.params.id || "").trim();
    const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
    const text = String(body.text ?? "").replace(/\r\n/g, "\n").trim().slice(0, 1000);
    if (!threadId || !text) {
      return res.status(400).json({ ok: false, message: "অনুগ্রহ করে একটি উত্তর লিখুন।" });
    }
    const senderName = String(req.authUser?.name || req.authUser?.designation || "স্কুল কর্তৃপক্ষ").trim().slice(0, 80);
    const tid = getAuthTenantId(req.authUser);
    try {
      const updated = await queueLiveChatMutation(async () => {
        const store = await resolveLiveChatStore(true, tid);
        const idx = store.threads.findIndex((t) => t.id === threadId);
        if (idx === -1) return null;
        const existing = store.threads[idx];
        const now = new Date().toISOString();
        const replyMsg: LiveChatMessage = {
          id: "msg_" + crypto.randomBytes(8).toString("hex"),
          sender: "admin",
          senderName,
          text,
          createdAt: now,
        };
        const nextThread: LiveChatThread = {
          ...existing,
          unreadAdmin: 0,
          unreadVisitor: Math.min(999, (existing.unreadVisitor || 0) + 1),
          updatedAt: now,
          messages: [...existing.messages, replyMsg].slice(-100),
        };
        const others = store.threads.filter((t) => t.id !== threadId);
        await persistLiveChatStore({
          ...store,
          threads: [nextThread, ...others].slice(0, 150),
          updatedAt: now,
        }, tid);
        return nextThread;
      });
      if (!updated) return res.status(404).json({ ok: false, message: "চ্যাটটি পাওয়া যায়নি।" });
      return res.json({ ok: true, thread: stripVisitorToken(updated) });
    } catch {
      return res.status(500).json({ ok: false, message: "রিপ্লাই পাঠানো যায়নি।" });
    }
  });

  // Admin (Master/Developer only): delete thread
  app.delete("/api/live-chat/admin/threads/:id", requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!isLiveChatMasterOrDev(req.authUser)) {
      return res.status(403).json({ ok: false, message: "শুধুমাত্র মাস্টার অ্যাডমিন বা ডেভেলপার চ্যাট মুছতে পারবেন।" });
    }
    const threadId = String(req.params.id || "").trim();
    const tid = getAuthTenantId(req.authUser);
    try {
      await queueLiveChatMutation(async () => {
        const store = await resolveLiveChatStore(true, tid);
        const nextThreads = store.threads.filter((t) => t.id !== threadId);
        if (nextThreads.length === store.threads.length) return;
        await persistLiveChatStore({ ...store, threads: nextThreads }, tid);
      });
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ ok: false, message: "চ্যাট মুছে ফেলা যায়নি।" });
    }
  });

  // Admin (Master/Developer only): update WhatsApp / widget settings
  app.put("/api/live-chat/admin/config", requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!isLiveChatMasterOrDev(req.authUser)) {
      return res.status(403).json({ ok: false, message: "শুধুমাত্র মাস্টার অ্যাডমিন বা ডেভেলপার সেটিংস পরিবর্তন করতে পারবেন।" });
    }
    const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
    const tid = getAuthTenantId(req.authUser);
    try {
      const nextConfig: LiveChatConfig = await queueLiveChatMutation(async () => {
        const store = await resolveLiveChatStore(true, tid);
        const cleanCfg = sanitizeLiveChatConfig(body, store.config);
        await persistLiveChatStore({ ...store, config: cleanCfg }, tid);
        return cleanCfg;
      });
      return res.json({ ok: true, config: nextConfig });
    } catch {
      return res.status(500).json({ ok: false, message: "সেটিংস সংরক্ষণ করা যায়নি।" });
    }
  });

  /* ---------------- Multi-Institution Tenant & Platform Owner APIs ---------------- */

  // Helper to collect safe backup payload for any tenant (default or custom)
  async function collectTenantBackup(tenantId: string): Promise<{ filename: string; payload: Record<string, unknown> } | null> {
    const cleanId = normalizeTenantId(tenantId);
    if (!cleanId) return null;
    if (cleanId === DEFAULT_TENANT_ID) {
      const snap = await loadFullSnapshot(true);
      const localStore = readLocalSchoolStore();
      const baseData = (snap.ok && snap.data ? snap.data : localStore) as Record<string, unknown>;
      const settingsObj = (baseData.settings && typeof baseData.settings === "object"
        ? baseData.settings
        : {}) as Record<string, unknown>;
      const summary: PublicTenantSummary = {
        id: DEFAULT_TENANT_ID,
        name: String(settingsObj.name || "প্রধান প্রতিষ্ঠান"),
        nameEn: String(settingsObj.nameEn || ""),
        eiin: String(settingsObj.eiin || ""),
        address: String(settingsObj.address || ""),
        phone: String(settingsObj.phone || ""),
        whatsapp: String(settingsObj.whatsapp || ""),
        email: String(settingsObj.email || ""),
        status: "active",
        plan: "primary",
        note: "মূল / ডিফল্ট প্রতিষ্ঠান",
        createdAt: "",
        updatedAt: new Date().toISOString(),
        ownerEmail: await resolveActiveMasterEmail(),
        ownerName: "মাস্টার অ্যাডমিন",
        isDefault: true,
      };
      const [staff, stuAuth, liveChat] = await Promise.all([
        resolveStaffAccounts(),
        resolveStudentAuthMap(),
        resolveLiveChatStore(false, DEFAULT_TENANT_ID),
      ]);
      const payload = buildSanitizedBackupPayload({
        institution: summary,
        data: baseData,
        staffAccounts: staff,
        studentAuthMap: stuAuth,
        liveChat,
      });
      return {
        filename: `backup-${DEFAULT_TENANT_ID}-${new Date().toISOString().slice(0, 10)}.json`,
        payload,
      };
    }
    const entry = await findTenantEntry(cleanId, true);
    if (!entry) return null;
    const [tData, staff, stuAuth, liveChat] = await Promise.all([
      loadTenantData(entry.id, entry, true),
      loadTenantStaffAccounts(entry.id, true),
      loadTenantStudentAuthMap(entry.id, true),
      loadTenantLiveChatStore(entry.id, true),
    ]);
    const payload = buildSanitizedBackupPayload({
      institution: sanitizePublicTenantSummary(entry),
      data: tData,
      staffAccounts: staff,
      studentAuthMap: stuAuth,
      liveChat,
    });
    return {
      filename: `backup-${entry.id}-${new Date().toISOString().slice(0, 10)}.json`,
      payload,
    };
  }

  // Authenticated: current user's own institution metadata
  app.get("/api/tenant/info", requireAuth, async (req: AuthedRequest, res: Response) => {
    const u = req.authUser!;
    const tid = getAuthTenantId(u);
    if (tid === DEFAULT_TENANT_ID) {
      return res.json({
        ok: true,
        tenant: {
          id: DEFAULT_TENANT_ID,
          name: "প্রধান প্রতিষ্ঠান",
          status: "active",
          isDefault: true,
        },
        isPlatformOwner: isPlatformOwnerUser(u),
      });
    }
    const entry = await findTenantEntry(tid);
    if (!entry) return res.status(404).json({ ok: false, message: "প্রতিষ্ঠানটি পাওয়া যায়নি।" });
    return res.json({
      ok: true,
      tenant: sanitizePublicTenantSummary(entry),
      isPlatformOwner: isPlatformOwnerUser(u),
    });
  });

  // Authenticated Master Admin / Institution Owner: download ONLY their own institution backup
  app.get("/api/tenant/backup", requireAuth, async (req: AuthedRequest, res: Response) => {
    const u = req.authUser!;
    if (!isMasterAdminUser(u) && !isPlatformOwnerUser(u)) {
      return res.status(403).json({
        ok: false,
        message: "ডেটা ব্যাকআপ ডাউনলোড করার অনুমতি শুধুমাত্র প্রতিষ্ঠানের মালিক বা প্ল্যাটফর্ম ওনারের আছে।",
      });
    }
    const tid = getAuthTenantId(u);
    const result = await collectTenantBackup(tid);
    if (!result) return res.status(404).json({ ok: false, message: "ব্যাকআপ তৈরি করা যায়নি।" });
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${result.filename}"`);
    return res.send(JSON.stringify(result.payload, null, 2));
  });

  // Platform Owner: list ALL institutions with live stats summary
  app.get(
    "/api/platform/institutions",
    requireAuth,
    requirePlatformOwner,
    async (_req: AuthedRequest, res: Response) => {
      try {
        const reg = await loadTenantRegistry(true);
        const items: Array<PublicTenantSummary & { stats: ReturnType<typeof computeTenantStats> }> = [];

        // 1. Always include primary/default institution first
        const defSnap = await loadFullSnapshot(true);
        const defData = (defSnap.ok && defSnap.data ? defSnap.data : readLocalSchoolStore()) as Record<string, unknown>;
        const defSettings = (defData.settings && typeof defData.settings === "object"
          ? defData.settings
          : {}) as Record<string, unknown>;
        items.push({
          id: DEFAULT_TENANT_ID,
          name: String(defSettings.name || "প্রধান প্রতিষ্ঠান (মূল ডাটাবেজ)"),
          nameEn: String(defSettings.nameEn || "Primary Institution"),
          eiin: String(defSettings.eiin || ""),
          address: String(defSettings.address || ""),
          phone: String(defSettings.phone || ""),
          whatsapp: String(defSettings.whatsapp || ""),
          email: String(defSettings.email || ""),
          status: "active",
          plan: "primary",
          note: "পূর্বের সংরক্ষিত সকল ডেটাসহ মূল প্রতিষ্ঠান",
          createdAt: "",
          updatedAt: String(defData._updatedAt || ""),
          ownerEmail: await resolveActiveMasterEmail(),
          ownerName: "প্রধান মাস্টার অ্যাডমিন",
          isDefault: true,
          stats: computeTenantStats(defData),
        });

        // 2. Include all custom client institutions
        for (const entry of reg.tenants) {
          const tData = await loadTenantData(entry.id, entry);
          items.push({
            ...sanitizePublicTenantSummary(entry),
            stats: computeTenantStats(tData),
          });
        }

        const totals = items.reduce(
          (acc, row) => ({
            institutions: acc.institutions + 1,
            active: acc.active + (row.status === "active" ? 1 : 0),
            students: acc.students + row.stats.students,
            teachers: acc.teachers + row.stats.teachers,
            pendingAdmissions: acc.pendingAdmissions + row.stats.pendingAdmissions,
            feesCollected: acc.feesCollected + row.stats.feesCollected,
          }),
          { institutions: 0, active: 0, students: 0, teachers: 0, pendingAdmissions: 0, feesCollected: 0 }
        );

        return res.json({ ok: true, institutions: items, totals });
      } catch {
        return res.status(500).json({ ok: false, message: "প্রতিষ্ঠানের তালিকা লোড করা যায়নি।" });
      }
    }
  );

  // Platform Owner: create a new isolated institution + owner login
  app.post(
    "/api/platform/institutions",
    requireAuth,
    requirePlatformOwner,
    async (req: AuthedRequest, res: Response) => {
      const b = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
      const id = String(b.id || "").trim().toLowerCase();
      const name = String(b.name || "").trim().slice(0, 140);
      const nameEn = String(b.nameEn || "").trim().slice(0, 140);
      const eiin = String(b.eiin || "").trim().slice(0, 30);
      const address = String(b.address || "").trim().slice(0, 260);
      const phone = String(b.phone || "").trim().slice(0, 40);
      const whatsapp = String(b.whatsapp || "").replace(/\D+/g, "").slice(0, 20);
      const email = String(b.email || "").trim().toLowerCase().slice(0, 120);
      const plan = String(b.plan || "standard").trim().slice(0, 40);
      const note = String(b.note || "").trim().slice(0, 400);
      const ownerName = String(b.ownerName || name).trim().slice(0, 100);
      const ownerEmail = String(b.ownerEmail || "").trim().toLowerCase().slice(0, 120);
      const ownerPassword = String(b.ownerPassword || "");

      if (!isValidCustomTenantId(id)) {
        return res.status(400).json({
          ok: false,
          message: "সঠিক প্রতিষ্ঠান আইডি দিন (২–৪০ অক্ষর, শুধু ছোট ইংরেজি অক্ষর, সংখ্যা, - বা _)।",
        });
      }
      if (!name || !ownerEmail || ownerPassword.length < 6) {
        return res.status(400).json({
          ok: false,
          message: "প্রতিষ্ঠানের নাম, মালিকের ইমেইল/আইডি এবং কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড আবশ্যক।",
        });
      }

      const reg = await loadTenantRegistry(true);
      if (reg.tenants.some((t) => t.id === id)) {
        return res.status(409).json({
          ok: false,
          message: `"${id}" আইডিটি ইতিমধ্যেই অন্য প্রতিষ্ঠানের জন্য ব্যবহার করা হয়েছে।`,
        });
      }

      const { salt, hash } = await hashPasswordAsync(ownerPassword);
      const nowIso = new Date().toISOString();
      const entry: TenantRegistryEntry = {
        id,
        name,
        nameEn,
        eiin,
        address,
        phone,
        whatsapp,
        email,
        status: "active",
        plan,
        note,
        createdAt: nowIso,
        updatedAt: nowIso,
        owner: {
          email: ownerEmail,
          name: ownerName,
          salt,
          hash,
          updatedAt: nowIso,
        },
      };

      const savedReg = await saveTenantRegistry({
        tenants: [entry, ...reg.tenants],
        updatedAt: nowIso,
      });
      if (!savedReg) {
        return res.status(500).json({ ok: false, message: "নতুন প্রতিষ্ঠান সংরক্ষণ করা যায়নি।" });
      }

      const emptyDb = createEmptyTenantData(entry);
      await Promise.all([
        saveTenantData(entry.id, entry.name, emptyDb),
        saveTenantStaffAccounts(entry.id, entry.name, []),
        saveTenantStudentAuthMap(entry.id, entry.name, {}),
        saveTenantLiveChatStore(entry.id, entry.name, {
          config: { ...DEFAULT_LIVE_CHAT_CONFIG, whatsappNumber: whatsapp },
          threads: [],
          updatedAt: nowIso,
        }),
      ]);

      return res.status(201).json({
        ok: true,
        institution: {
          ...sanitizePublicTenantSummary(entry),
          stats: computeTenantStats(emptyDb),
        },
      });
    }
  );

  // Platform Owner: update institution details, status, or reset owner credentials
  app.patch(
    "/api/platform/institutions/:id",
    requireAuth,
    requirePlatformOwner,
    async (req: AuthedRequest, res: Response) => {
      const id = String(req.params.id || "").trim().toLowerCase();
      if (!isValidCustomTenantId(id)) {
        return res.status(400).json({ ok: false, message: "ডিফল্ট প্রতিষ্ঠান এখান থেকে পরিবর্তন করা যাবে না।" });
      }
      const b = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
      const reg = await loadTenantRegistry(true);
      const idx = reg.tenants.findIndex((t) => t.id === id);
      if (idx === -1) {
        return res.status(404).json({ ok: false, message: "প্রতিষ্ঠানটি পাওয়া যায়নি।" });
      }
      const prev = reg.tenants[idx];
      const nowIso = new Date().toISOString();
      let nextOwner = prev.owner;
      const nextOwnerEmail = typeof b.ownerEmail === "string" && b.ownerEmail.trim()
        ? b.ownerEmail.trim().toLowerCase().slice(0, 120)
        : prev.owner?.email || "";
      const nextOwnerName = typeof b.ownerName === "string" && b.ownerName.trim()
        ? b.ownerName.trim().slice(0, 100)
        : prev.owner?.name || prev.name;
      const newOwnerPassword = typeof b.ownerPassword === "string" ? b.ownerPassword : "";
      if (newOwnerPassword) {
        if (newOwnerPassword.length < 6) {
          return res.status(400).json({ ok: false, message: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।" });
        }
        const cred = await hashPasswordAsync(newOwnerPassword);
        nextOwner = {
          email: nextOwnerEmail,
          name: nextOwnerName,
          salt: cred.salt,
          hash: cred.hash,
          updatedAt: nowIso,
        };
      } else if (prev.owner) {
        nextOwner = { ...prev.owner, email: nextOwnerEmail, name: nextOwnerName };
      }

      const requestedNewId = typeof b.newId === "string" && b.newId.trim()
        ? b.newId.trim().toLowerCase()
        : id;
      let finalId = id;
      if (requestedNewId !== id) {
        if (!isValidCustomTenantId(requestedNewId)) {
          return res.status(400).json({
            ok: false,
            message: "নতুন প্রতিষ্ঠান আইডি সঠিক নয় (২-৪০ অক্ষর, ছোট হাতের ইংরেজি, সংখ্যা, - বা _) এবং সংরক্ষিত নাম হওয়া যাবে না।",
          });
        }
        if (reg.tenants.some((t, i) => i !== idx && t.id === requestedNewId)) {
          return res.status(409).json({
            ok: false,
            message: `"${requestedNewId}" আইডিটি ইতিমধ্যেই অন্য প্রতিষ্ঠানে ব্যবহৃত হচ্ছে।`,
          });
        }
        finalId = requestedNewId;
      }

      const nextName = typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 140) : prev.name;
      if (finalId !== id) {
        const renamed = await renameTenantStorage(id, finalId, nextName);
        if (!renamed) {
          return res.status(500).json({
            ok: false,
            message: "প্রতিষ্ঠান আইডি পরিবর্তন করা যায়নি। পূর্বের সকল ডেটা অক্ষুণ্ণ আছে।",
          });
        }
      }

      const updated: TenantRegistryEntry = {
        ...prev,
        id: finalId,
        name: nextName,
        nameEn: typeof b.nameEn === "string" ? b.nameEn.trim().slice(0, 140) : prev.nameEn,
        eiin: typeof b.eiin === "string" ? b.eiin.trim().slice(0, 30) : prev.eiin,
        address: typeof b.address === "string" ? b.address.trim().slice(0, 260) : prev.address,
        phone: typeof b.phone === "string" ? b.phone.trim().slice(0, 40) : prev.phone,
        whatsapp: typeof b.whatsapp === "string" ? b.whatsapp.replace(/\D+/g, "").slice(0, 20) : prev.whatsapp,
        email: typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 120) : prev.email,
        status: b.status === "suspended" ? "suspended" : b.status === "active" ? "active" : prev.status,
        plan: typeof b.plan === "string" && b.plan.trim() ? b.plan.trim().slice(0, 40) : prev.plan,
        note: typeof b.note === "string" ? b.note.trim().slice(0, 400) : prev.note,
        updatedAt: nowIso,
        owner: nextOwner,
      };
      const nextTenants = reg.tenants.slice();
      nextTenants[idx] = updated;
      await saveTenantRegistry({ tenants: nextTenants, updatedAt: nowIso });
      return res.json({
        ok: true,
        institution: sanitizePublicTenantSummary(updated),
        renamedFrom: finalId !== id ? id : null,
      });
    }
  );

  // Platform Owner: delete a custom institution (requires matching confirmId)
  app.delete(
    "/api/platform/institutions/:id",
    requireAuth,
    requirePlatformOwner,
    async (req: AuthedRequest, res: Response) => {
      const id = String(req.params.id || "").trim().toLowerCase();
      if (!isValidCustomTenantId(id)) {
        return res.status(400).json({ ok: false, message: "মূল প্রতিষ্ঠান মুছে ফেলা যাবে না।" });
      }
      const reg = await loadTenantRegistry(true);
      const exists = reg.tenants.some((t) => t.id === id);
      if (!exists) return res.status(404).json({ ok: false, message: "প্রতিষ্ঠানটি পাওয়া যায়নি।" });
      const nextTenants = reg.tenants.filter((t) => t.id !== id);
      await saveTenantRegistry({ tenants: nextTenants, updatedAt: new Date().toISOString() });
      await deleteTenantStorage(id);
      return res.json({ ok: true, deletedId: id });
    }
  );

  // Platform Owner: switch active workspace token into ANY institution (read/edit/download)
  app.post(
    "/api/platform/switch-tenant",
    requireAuth,
    requirePlatformOwner,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      const targetId = normalizeTenantId(req.body?.tenantId);
      if (!targetId) {
        return res.status(400).json({ ok: false, message: "সঠিক প্রতিষ্ঠান আইডি নির্বাচন করুন।" });
      }
      let targetName = "প্রধান প্রতিষ্ঠান";
      if (targetId !== DEFAULT_TENANT_ID) {
        const entry = await findTenantEntry(targetId);
        if (!entry) return res.status(404).json({ ok: false, message: "প্রতিষ্ঠানটি পাওয়া যায়নি।" });
        targetName = entry.name;
      }
      const nextUser: AuthUser = {
        id: u.id,
        role: "developer",
        year: u.year || "2026",
        name: u.name,
        isSuper: true,
        isMasterAdmin: true,
        isPlatformOwner: true,
        tenantId: targetId,
        tenantName: targetName,
        allowedModules: ALL_MODULES,
        via: "developer",
      };
      const secret = await resolveSessionSecret();
      const token = signToken(nextUser, secret);
      return res.json({ ok: true, token, user: nextUser });
    }
  );

  // Platform Owner: download backup for ANY specific institution
  app.get(
    "/api/platform/institutions/:id/backup",
    requireAuth,
    requirePlatformOwner,
    async (req: AuthedRequest, res: Response) => {
      const id = normalizeTenantId(req.params.id);
      if (!id) return res.status(400).json({ ok: false, message: "অবৈধ প্রতিষ্ঠান আইডি।" });
      const result = await collectTenantBackup(id);
      if (!result) return res.status(404).json({ ok: false, message: "প্রতিষ্ঠানটি পাওয়া যায়নি।" });
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${result.filename}"`);
      return res.send(JSON.stringify(result.payload, null, 2));
    }
  );

  // Platform Owner: download ALL institutions together
  app.get(
    "/api/platform/backup-all",
    requireAuth,
    requirePlatformOwner,
    async (_req: AuthedRequest, res: Response) => {
      const reg = await loadTenantRegistry(true);
      const ids = [DEFAULT_TENANT_ID, ...reg.tenants.map((t) => t.id)];
      const backups: Record<string, unknown>[] = [];
      for (const tid of ids) {
        const resItem = await collectTenantBackup(tid);
        if (resItem) backups.push(resItem.payload);
      }
      const bundle = {
        backupFormat: "amar-school-platform-all-tenants-v1",
        exportedAt: new Date().toISOString(),
        totalInstitutions: backups.length,
        institutions: backups,
      };
      const fname = `platform-all-institutions-backup-${new Date().toISOString().slice(0, 10)}.json`;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${fname}"`);
      return res.send(JSON.stringify(bundle, null, 2));
    }
  );

  app.get("/api/school/events", (_req: Request, res: Response) => {
    if (process.env.VERCEL) {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.write(
        `retry: 30000\nevent: connected\ndata: ${JSON.stringify({
          realtimeConnected: true,
          serverless: true,
          ts: Date.now(),
        })}\n\n`
      );
      res.end();
      return;
    }
    registerSseClient(res);
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const e = err as { status?: number; type?: string; message?: string } | null;
    const status = typeof e?.status === "number" && e.status >= 400 && e.status < 600 ? e.status : 500;
    const msg = e?.type === "entity.too.large"
      ? "অনুরোধকৃত ডেটার আকার অনেক বড়।"
      : (e?.message || "সার্ভারে অপ্রত্যাশিত ত্রুটি ঘটেছে।");
    if (!res.headersSent) {
      res.status(status).json({ ok: false, error: e?.type || "SERVER_ERROR", message: msg });
    }
  });

  return app;
}

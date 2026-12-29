import fs from "fs";
import path from "path";
import os from "os";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getSupabaseClient,
  getSupabaseConfig,
  type StaffAuthAccount,
  type StudentAuthEntry,
  type LiveChatStore,
  type AuditLogEntry,
  DEFAULT_LIVE_CHAT_CONFIG,
  sanitizeLiveChatStore,
  sanitizeAuditLogs,
} from "./supabaseSync.ts";

export const DEFAULT_TENANT_ID = "default";
export const TENANT_REGISTRY_ROW_ID = "__tenant_registry_v1__";
export const TENANT_REGISTRY_CATEGORY = "__system_tenant_registry__";

const RESERVED_TENANT_IDS = new Set([
  "api",
  "auth",
  "admin",
  "master",
  "developer",
  "platform",
  "system",
  "root",
  "super",
  "static",
  "assets",
  "public",
  "null",
  "undefined",
  "__proto__",
  "constructor",
  "prototype",
]);

const TENANT_ID_REGEX = /^[a-z0-9][a-z0-9_-]{1,39}$/;

export interface TenantOwnerCredential {
  email: string;
  name: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

export interface TenantRegistryEntry {
  id: string;
  name: string;
  nameEn: string;
  eiin: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  status: "active" | "suspended";
  plan: string;
  note: string;
  createdAt: string;
  updatedAt: string;
  owner: TenantOwnerCredential | null;
}

export interface PublicTenantSummary {
  id: string;
  name: string;
  nameEn: string;
  eiin: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  status: "active" | "suspended";
  plan: string;
  note: string;
  createdAt: string;
  updatedAt: string;
  ownerEmail: string;
  ownerName: string;
  isDefault: boolean;
}

export interface TenantStatsSummary {
  students: number;
  teachers: number;
  classes: number;
  employees: number;
  admissions: number;
  pendingAdmissions: number;
  feesCollected: number;
  totalExpenses: number;
  notices: number;
  updatedAt: string;
}

export interface TenantRegistryStore {
  tenants: TenantRegistryEntry[];
  updatedAt: string;
}

const AUTH_DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), ".school-management-data")
  : path.resolve(process.cwd(), ".data");
const TENANT_REGISTRY_FILE = path.join(AUTH_DATA_DIR, "tenant-registry.json");
const TENANTS_LOCAL_BASE_DIR = path.join(AUTH_DATA_DIR, "tenants");

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return parsed as T;
  } catch {
    return fallback;
  }
}

function writeJsonSafe(filePath: string, data: unknown): void {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(data), "utf8");
  } catch {
    // Ignore read-only FS in serverless runtimes
  }
}

export function normalizeTenantId(raw: unknown): string {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s || s === DEFAULT_TENANT_ID) return DEFAULT_TENANT_ID;
  if (!TENANT_ID_REGEX.test(s)) return "";
  if (RESERVED_TENANT_IDS.has(s)) return "";
  return s;
}

export function isValidCustomTenantId(raw: unknown): boolean {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s || s === DEFAULT_TENANT_ID) return false;
  if (RESERVED_TENANT_IDS.has(s)) return false;
  return TENANT_ID_REGEX.test(s);
}

export function isDefaultTenant(tenantId: unknown): boolean {
  return normalizeTenantId(tenantId) === DEFAULT_TENANT_ID;
}

export function sanitizePublicTenantSummary(entry: TenantRegistryEntry): PublicTenantSummary {
  return {
    id: entry.id,
    name: entry.name,
    nameEn: entry.nameEn || "",
    eiin: entry.eiin || "",
    address: entry.address || "",
    phone: entry.phone || "",
    whatsapp: entry.whatsapp || "",
    email: entry.email || "",
    status: entry.status === "suspended" ? "suspended" : "active",
    plan: entry.plan || "standard",
    note: entry.note || "",
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
    ownerEmail: entry.owner?.email || "",
    ownerName: entry.owner?.name || "",
    isDefault: entry.id === DEFAULT_TENANT_ID,
  };
}

function resolveTenantLocalFile(tenantId: string, filename: string): string | null {
  const cleanId = normalizeTenantId(tenantId);
  if (!cleanId || cleanId === DEFAULT_TENANT_ID) return null;
  const cleanFile = String(filename || "").replace(/[^a-zA-Z0-9._-]/g, "");
  if (!cleanFile) return null;
  const baseResolved = path.resolve(TENANTS_LOCAL_BASE_DIR);
  const fullResolved = path.resolve(baseResolved, cleanId, cleanFile);
  if (!fullResolved.startsWith(baseResolved + path.sep)) {
    return null;
  }
  return fullResolved;
}

function tenantRowId(tenantId: string, kind: "data" | "staff" | "student_auth" | "live_chat" | "audit"): string {
  return `__tenant_${tenantId}__${kind}_v1__`;
}

function tenantCategory(tenantId: string): string {
  return `__tenant_db_${tenantId}__`;
}

/* ---------------- Registry Cache & Persistence ---------------- */

let registryCache: { store: TenantRegistryStore; at: number } | null = null;
const REGISTRY_CACHE_TTL_MS = 10_000;

export function invalidateTenantRegistryCache(): void {
  registryCache = null;
}

function sanitizeRegistryStore(raw: unknown): TenantRegistryStore {
  const obj = raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
  const list = Array.isArray(obj.tenants) ? obj.tenants : [];
  const tenants: TenantRegistryEntry[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const t = item as Record<string, unknown>;
    const id = String(t.id ?? "").trim().toLowerCase();
    if (!id || id === DEFAULT_TENANT_ID || !isValidCustomTenantId(id) || seen.has(id)) continue;
    seen.add(id);
    const rawOwner = t.owner && typeof t.owner === "object" && !Array.isArray(t.owner)
      ? (t.owner as Record<string, unknown>)
      : null;
    const owner: TenantOwnerCredential | null = rawOwner && rawOwner.email && rawOwner.salt && rawOwner.hash
      ? {
          email: String(rawOwner.email).trim().toLowerCase().slice(0, 120),
          name: String(rawOwner.name || "").trim().slice(0, 100),
          salt: String(rawOwner.salt),
          hash: String(rawOwner.hash),
          updatedAt: String(rawOwner.updatedAt || new Date().toISOString()),
        }
      : null;
    const nowIso = new Date().toISOString();
    tenants.push({
      id,
      name: String(t.name || id).trim().slice(0, 140),
      nameEn: String(t.nameEn || "").trim().slice(0, 140),
      eiin: String(t.eiin || "").trim().slice(0, 30),
      address: String(t.address || "").trim().slice(0, 260),
      phone: String(t.phone || "").trim().slice(0, 40),
      whatsapp: String(t.whatsapp || "").replace(/\D+/g, "").slice(0, 20),
      email: String(t.email || "").trim().toLowerCase().slice(0, 120),
      status: t.status === "suspended" ? "suspended" : "active",
      plan: String(t.plan || "standard").trim().slice(0, 40),
      note: String(t.note || "").trim().slice(0, 400),
      createdAt: String(t.createdAt || nowIso),
      updatedAt: String(t.updatedAt || nowIso),
      owner,
    });
  }
  return {
    tenants,
    updatedAt: String(obj.updatedAt || new Date().toISOString()),
  };
}

export async function loadTenantRegistry(bypassCache = false): Promise<TenantRegistryStore> {
  if (!bypassCache && registryCache && Date.now() - registryCache.at < REGISTRY_CACHE_TTL_MS) {
    return registryCache.store;
  }
  if (getSupabaseConfig().configured) {
    const client = getSupabaseClient();
    if (client) {
      try {
        const { data, error } = await client
          .from("office_docs")
          .select("id, category, note")
          .eq("id", TENANT_REGISTRY_ROW_ID)
          .maybeSingle();
        if (!error && data && String(data.category || "") === TENANT_REGISTRY_CATEGORY) {
          const parsed = JSON.parse(String(data.note || "null"));
          const clean = sanitizeRegistryStore(parsed);
          registryCache = { store: clean, at: Date.now() };
          writeJsonSafe(TENANT_REGISTRY_FILE, clean);
          return clean;
        }
      } catch {
        // Fallback to local file
      }
    }
  }
  const localRaw = readJsonSafe<Partial<TenantRegistryStore>>(TENANT_REGISTRY_FILE, {});
  const clean = sanitizeRegistryStore(localRaw);
  registryCache = { store: clean, at: Date.now() };
  return clean;
}

export async function saveTenantRegistry(store: TenantRegistryStore): Promise<boolean> {
  const clean = sanitizeRegistryStore(store);
  clean.updatedAt = new Date().toISOString();
  registryCache = { store: clean, at: Date.now() };
  writeJsonSafe(TENANT_REGISTRY_FILE, clean);
  if (getSupabaseConfig().configured) {
    const client = getSupabaseClient();
    if (client) {
      try {
        const now = clean.updatedAt;
        const { error } = await client.from("office_docs").upsert(
          {
            id: TENANT_REGISTRY_ROW_ID,
            title: "Platform Multi-Institution Registry",
            category: TENANT_REGISTRY_CATEGORY,
            doc_date: now.slice(0, 10),
            note: JSON.stringify(clean),
            updated_at: now,
          },
          { onConflict: "id" }
        );
        return !error;
      } catch {
        return false;
      }
    }
  }
  return true;
}

export async function findTenantEntry(tenantId: string, bypassCache = false): Promise<TenantRegistryEntry | null> {
  const cleanId = normalizeTenantId(tenantId);
  if (!cleanId || cleanId === DEFAULT_TENANT_ID) return null;
  const reg = await loadTenantRegistry(bypassCache);
  return reg.tenants.find((t) => t.id === cleanId) || null;
}

/* ---------------- Generic Tenant KV Row Storage ---------------- */

const tenantDataCache = new Map<string, { data: unknown; at: number }>();
const TENANT_DATA_CACHE_TTL_MS = 10_000;

export function invalidateTenantDataCache(tenantId?: string): void {
  if (!tenantId) {
    tenantDataCache.clear();
    return;
  }
  for (const key of tenantDataCache.keys()) {
    if (key.startsWith(`${tenantId}:`)) {
      tenantDataCache.delete(key);
    }
  }
}

async function readTenantRow<T>(
  tenantId: string,
  kind: "data" | "staff" | "student_auth" | "live_chat" | "audit",
  fallback: T,
  bypassCache = false,
  clientArg?: SupabaseClient | null
): Promise<T> {
  const cleanId = normalizeTenantId(tenantId);
  if (!cleanId || cleanId === DEFAULT_TENANT_ID) return fallback;
  const cacheKey = `${cleanId}:${kind}`;
  if (!bypassCache) {
    const cached = tenantDataCache.get(cacheKey);
    if (cached && Date.now() - cached.at < TENANT_DATA_CACHE_TTL_MS) {
      return cached.data as T;
    }
  }
  const localFile = resolveTenantLocalFile(cleanId, `${kind}.json`);
  const client = clientArg || getSupabaseClient();
  if (getSupabaseConfig().configured && client) {
    try {
      const { data, error } = await client
        .from("office_docs")
        .select("id, category, note")
        .eq("id", tenantRowId(cleanId, kind))
        .maybeSingle();
      if (!error && data && String(data.category || "") === tenantCategory(cleanId)) {
        const parsed = JSON.parse(String(data.note || "null")) as T;
        if (parsed !== null && parsed !== undefined) {
          tenantDataCache.set(cacheKey, { data: parsed, at: Date.now() });
          if (localFile) writeJsonSafe(localFile, parsed);
          return parsed;
        }
      }
    } catch {
      // Fallback to local file
    }
  }
  if (localFile) {
    const localData = readJsonSafe<T>(localFile, fallback);
    tenantDataCache.set(cacheKey, { data: localData, at: Date.now() });
    return localData;
  }
  return fallback;
}

async function writeTenantRow(
  tenantId: string,
  tenantName: string,
  kind: "data" | "staff" | "student_auth" | "live_chat" | "audit",
  payload: unknown,
  clientArg?: SupabaseClient | null
): Promise<boolean> {
  const cleanId = normalizeTenantId(tenantId);
  if (!cleanId || cleanId === DEFAULT_TENANT_ID) return false;
  const cacheKey = `${cleanId}:${kind}`;
  tenantDataCache.set(cacheKey, { data: payload, at: Date.now() });
  const localFile = resolveTenantLocalFile(cleanId, `${kind}.json`);
  if (localFile) writeJsonSafe(localFile, payload);
  const client = clientArg || getSupabaseClient();
  if (getSupabaseConfig().configured && client) {
    try {
      const now = new Date().toISOString();
      const labelMap: Record<typeof kind, string> = {
        data: "Database",
        staff: "Staff Accounts",
        student_auth: "Student Credentials",
        live_chat: "Live Chat & WhatsApp",
        audit: "Audit Logs & Recycle Bin",
      };
      const { error } = await client.from("office_docs").upsert(
        {
          id: tenantRowId(cleanId, kind),
          title: `Tenant ${labelMap[kind]}: ${tenantName || cleanId} (${cleanId})`,
          category: tenantCategory(cleanId),
          doc_date: now.slice(0, 10),
          note: JSON.stringify(payload),
          updated_at: now,
        },
        { onConflict: "id" }
      );
      return !error;
    } catch {
      return false;
    }
  }
  return true;
}

/* ---------------- Empty Isolated Institution Dataset ---------------- */

export function createEmptyTenantData(entry: Pick<TenantRegistryEntry, "id" | "name" | "nameEn" | "eiin" | "address" | "phone" | "whatsapp" | "email">): Record<string, unknown> {
  const year = "2026";
  const settings: Record<string, unknown> = {
    name: entry.name || entry.id,
    nameEn: entry.nameEn || entry.name || entry.id,
    eiin: entry.eiin || "",
    address: entry.address || "",
    phone: entry.phone || "",
    whatsapp: entry.whatsapp || "",
    email: entry.email || "",
    institutionId: entry.id,
    showYearlyCostAtAdmission: true,
    estd: "",
    tagline: "শিক্ষা • শৃঙ্খলা • নৈতিকতা",
    taglineEn: "Education • Discipline • Morality",
  };
  return {
    activeYear: year,
    settings,
    students: [],
    teachers: [],
    classes: [],
    attendance: {},
    attendanceTimes: {},
    attendanceLeaveTimes: {},
    results: {},
    seatPlans: [],
    questionBank: [],
    homework: [],
    routine: {},
    books: [],
    loans: [],
    notices: [],
    circulars: [],
    achievements: [],
    admissions: [],
    studentFeePayments: [],
    recruitmentApplications: [],
    employees: [],
    departments: [],
    officeAttendance: {},
    leaves: [],
    payroll: [],
    tasks: [],
    expenses: [],
    studentCosts: [],
    paymentHistory: [],
    financialAccounts: [],
    transports: [],
    officeDocs: [],
    media: [],
    yearState: {
      activeYear: year,
      availableYears: [year],
      yearSnapshots: {},
    },
    _updatedAt: new Date().toISOString(),
  };
}

export async function loadTenantData(
  tenantId: string,
  fallbackEntry?: TenantRegistryEntry | null,
  bypassCache = false
): Promise<Record<string, unknown>> {
  const entry = fallbackEntry || (await findTenantEntry(tenantId));
  const fallback = createEmptyTenantData(
    entry || {
      id: tenantId,
      name: tenantId,
      nameEn: tenantId,
      eiin: "",
      address: "",
      phone: "",
      whatsapp: "",
      email: "",
    }
  );
  const raw = await readTenantRow<Record<string, unknown>>(tenantId, "data", fallback, bypassCache);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fallback;
  return {
    ...fallback,
    ...raw,
    settings: {
      ...(fallback.settings as Record<string, unknown>),
      ...(raw.settings && typeof raw.settings === "object" && !Array.isArray(raw.settings)
        ? (raw.settings as Record<string, unknown>)
        : {}),
      institutionId: normalizeTenantId(tenantId),
    },
  };
}

export async function saveTenantData(
  tenantId: string,
  tenantName: string,
  data: Record<string, unknown>
): Promise<boolean> {
  const next = {
    ...data,
    _updatedAt: new Date().toISOString(),
  };
  return writeTenantRow(tenantId, tenantName, "data", next);
}

export async function loadTenantStaffAccounts(tenantId: string, bypassCache = false): Promise<StaffAuthAccount[]> {
  const list = await readTenantRow<StaffAuthAccount[]>(tenantId, "staff", [], bypassCache);
  return Array.isArray(list) ? list : [];
}

export async function saveTenantStaffAccounts(
  tenantId: string,
  tenantName: string,
  list: StaffAuthAccount[]
): Promise<boolean> {
  return writeTenantRow(tenantId, tenantName, "staff", Array.isArray(list) ? list : []);
}

export async function loadTenantStudentAuthMap(
  tenantId: string,
  bypassCache = false
): Promise<Record<string, StudentAuthEntry>> {
  const obj = await readTenantRow<Record<string, StudentAuthEntry>>(tenantId, "student_auth", {}, bypassCache);
  return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
}

export async function saveTenantStudentAuthMap(
  tenantId: string,
  tenantName: string,
  map: Record<string, StudentAuthEntry>
): Promise<boolean> {
  return writeTenantRow(tenantId, tenantName, "student_auth", map && typeof map === "object" ? map : {});
}

export async function loadTenantLiveChatStore(
  tenantId: string,
  bypassCache = false
): Promise<LiveChatStore> {
  const fallback: LiveChatStore = {
    config: { ...DEFAULT_LIVE_CHAT_CONFIG },
    threads: [],
    updatedAt: new Date().toISOString(),
  };
  const raw = await readTenantRow<Partial<LiveChatStore>>(tenantId, "live_chat", fallback, bypassCache);
  return sanitizeLiveChatStore(raw);
}

export async function saveTenantLiveChatStore(
  tenantId: string,
  tenantName: string,
  store: LiveChatStore
): Promise<boolean> {
  return writeTenantRow(tenantId, tenantName, "live_chat", sanitizeLiveChatStore(store));
}

export async function loadTenantAuditLogs(tenantId: string, bypassCache = false): Promise<AuditLogEntry[]> {
  const raw = await readTenantRow<AuditLogEntry[]>(tenantId, "audit", [], bypassCache);
  return sanitizeAuditLogs(Array.isArray(raw) ? raw : []);
}

export async function saveTenantAuditLogs(
  tenantId: string,
  tenantName: string,
  logs: AuditLogEntry[]
): Promise<boolean> {
  return writeTenantRow(tenantId, tenantName, "audit", sanitizeAuditLogs(logs));
}

/* ---------------- Delete Entire Tenant DB (Platform Owner only) ---------------- */

export async function deleteTenantStorage(tenantId: string): Promise<void> {
  const cleanId = normalizeTenantId(tenantId);
  if (!cleanId || cleanId === DEFAULT_TENANT_ID) return;
  invalidateTenantDataCache(cleanId);
  const client = getSupabaseClient();
  if (getSupabaseConfig().configured && client) {
    try {
      const ids = [
        tenantRowId(cleanId, "data"),
        tenantRowId(cleanId, "staff"),
        tenantRowId(cleanId, "student_auth"),
        tenantRowId(cleanId, "live_chat"),
        tenantRowId(cleanId, "audit"),
      ];
      await client.from("office_docs").delete().in("id", ids);
    } catch {
      // ignore
    }
  }
  try {
    const baseResolved = path.resolve(TENANTS_LOCAL_BASE_DIR);
    const dirResolved = path.resolve(baseResolved, cleanId);
    if (dirResolved.startsWith(baseResolved + path.sep) && fs.existsSync(dirResolved)) {
      fs.rmSync(dirResolved, { recursive: true, force: true });
    }
  } catch {
    // ignore
  }
}

export async function renameTenantStorage(
  oldIdRaw: string,
  newIdRaw: string,
  newName: string
): Promise<boolean> {
  const oldId = String(oldIdRaw || "").trim().toLowerCase();
  const newId = String(newIdRaw || "").trim().toLowerCase();
  if (!isValidCustomTenantId(oldId) || !isValidCustomTenantId(newId) || oldId === newId) {
    return false;
  }

  const kinds: Array<"data" | "staff" | "student_auth" | "live_chat" | "audit"> = [
    "data",
    "staff",
    "student_auth",
    "live_chat",
    "audit",
  ];
  const client = getSupabaseClient();
  const supabaseEnabled = Boolean(getSupabaseConfig().configured && client);

  const loaded = new Map<string, { exists: boolean; value: unknown }>();
  for (const kind of kinds) {
    const sentinel = Symbol("missing");
    const val = await readTenantRow<unknown>(oldId, kind, sentinel, true, client);
    if (val !== sentinel) {
      loaded.set(kind, { exists: true, value: val });
    } else {
      loaded.set(kind, { exists: false, value: null });
    }
  }

  // Write all existing kinds under the new ID first before removing old ID
  for (const kind of kinds) {
    const entry = loaded.get(kind);
    if (!entry || !entry.exists) continue;
    let payload = entry.value;
    if (kind === "data" && payload && typeof payload === "object" && !Array.isArray(payload)) {
      const rec = { ...(payload as Record<string, unknown>) };
      const settingsObj = rec.settings && typeof rec.settings === "object" && !Array.isArray(rec.settings)
        ? { ...(rec.settings as Record<string, unknown>) }
        : {};
      settingsObj.institutionId = newId;
      rec.settings = settingsObj;
      rec._updatedAt = new Date().toISOString();
      payload = rec;
    }
    const ok = await writeTenantRow(newId, newName, kind, payload, client);
    if (supabaseEnabled && !ok) {
      // Abort before touching old data to avoid any data loss
      await deleteTenantStorage(newId);
      return false;
    }
  }

  invalidateTenantDataCache(oldId);
  invalidateTenantDataCache(newId);
  await deleteTenantStorage(oldId);
  return true;
}

/* ---------------- Merge Incremental Sync Changes Safely ---------------- */

function mergeArrayById(
  existingRaw: unknown,
  incomingRaw: unknown,
  removeIds?: string[]
): Record<string, unknown>[] {
  const remSet = new Set((Array.isArray(removeIds) ? removeIds : []).map((x) => String(x || "")));
  const map = new Map<string, Record<string, unknown>>();
  if (Array.isArray(existingRaw)) {
    for (const item of existingRaw) {
      if (item && typeof item === "object" && !Array.isArray(item)) {
        const rec = item as Record<string, unknown>;
        const id = String(rec.id || "").trim();
        if (id && !remSet.has(id)) {
          map.set(id, rec);
        }
      }
    }
  }
  if (Array.isArray(incomingRaw)) {
    for (const item of incomingRaw) {
      if (item && typeof item === "object" && !Array.isArray(item)) {
        const rec = item as Record<string, unknown>;
        const id = String(rec.id || "").trim();
        if (id && !remSet.has(id)) {
          const prev = map.get(id) || {};
          map.set(id, { ...prev, ...rec });
        }
      }
    }
  }
  return Array.from(map.values());
}

const ARRAY_SYNC_KEYS = new Set([
  "students",
  "teachers",
  "classes",
  "seatPlans",
  "questionBank",
  "homework",
  "books",
  "loans",
  "notices",
  "circulars",
  "achievements",
  "admissions",
  "studentFeePayments",
  "recruitmentApplications",
  "employees",
  "departments",
  "leaves",
  "payroll",
  "tasks",
  "expenses",
  "studentCosts",
  "paymentHistory",
  "financialAccounts",
  "transports",
  "officeDocs",
  "media",
]);

const OBJECT_MAP_SYNC_KEYS = new Set([
  "attendance",
  "attendanceTimes",
  "attendanceLeaveTimes",
  "officeAttendance",
  "results",
  "routine",
  "settings",
  "yearState",
]);

export function applyTenantSyncChanges(
  existing: Record<string, unknown>,
  changes: Record<string, unknown>,
  removals: Record<string, string[]>,
  allowedEditSlices?: Set<string>,
  allowedDeleteSlices?: Set<string>
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...existing };

  const allKeys = new Set<string>([
    ...Object.keys(changes || {}),
    ...Object.keys(removals || {}),
  ]);

  for (const key of allKeys) {
    if (key === "activeYear" && typeof changes.activeYear === "string") {
      next.activeYear = changes.activeYear;
      continue;
    }
    const canEdit = !allowedEditSlices || allowedEditSlices.has(key);
    const canDel = !allowedDeleteSlices || allowedDeleteSlices.has(key);
    const remList = canDel && Array.isArray(removals?.[key]) ? removals[key] : undefined;
    const hasIncoming = canEdit && changes?.[key] !== undefined;

    if (ARRAY_SYNC_KEYS.has(key)) {
      if (!hasIncoming && (!remList || remList.length === 0)) continue;
      next[key] = mergeArrayById(existing[key], hasIncoming ? changes[key] : undefined, remList);
      continue;
    }

    if (OBJECT_MAP_SYNC_KEYS.has(key)) {
      if (hasIncoming && changes[key] && typeof changes[key] === "object" && !Array.isArray(changes[key])) {
        const prevObj =
          existing[key] && typeof existing[key] === "object" && !Array.isArray(existing[key])
            ? (existing[key] as Record<string, unknown>)
            : {};
        const incObj = changes[key] as Record<string, unknown>;
        if (key === "yearState") {
          const prevSnaps =
            prevObj.yearSnapshots && typeof prevObj.yearSnapshots === "object" && !Array.isArray(prevObj.yearSnapshots)
              ? (prevObj.yearSnapshots as Record<string, unknown>)
              : {};
          const incSnaps =
            incObj.yearSnapshots && typeof incObj.yearSnapshots === "object" && !Array.isArray(incObj.yearSnapshots)
              ? (incObj.yearSnapshots as Record<string, unknown>)
              : {};
          next.yearState = {
            ...prevObj,
            ...incObj,
            yearSnapshots: { ...prevSnaps, ...incSnaps },
          };
        } else {
          next[key] = { ...prevObj, ...incObj };
        }
      }
      if (remList && remList.length > 0 && next[key] && typeof next[key] === "object" && !Array.isArray(next[key])) {
        const cloned = { ...(next[key] as Record<string, unknown>) };
        for (const rk of remList) delete cloned[String(rk)];
        next[key] = cloned;
      }
    }
  }

  next._updatedAt = new Date().toISOString();
  return next;
}

/* ---------------- Public Snapshot Sanitizer (Zero PII Leak) ---------------- */

export function buildPublicTenantSnapshot(
  rawData: Record<string, unknown>,
  entry: TenantRegistryEntry
): Record<string, unknown> {
  const s =
    rawData.settings && typeof rawData.settings === "object" && !Array.isArray(rawData.settings)
      ? { ...(rawData.settings as Record<string, unknown>) }
      : {};
  delete s.studentPasswords;
  delete s.masterPassword;

  const teachersRaw = Array.isArray(rawData.teachers) ? (rawData.teachers as Record<string, unknown>[]) : [];
  const publicTeachers = teachersRaw.map((t) => ({
    id: t.id,
    name: t.name,
    nameEn: t.nameEn,
    designation: t.designation,
    subject: t.subject,
    subjects: t.subjects,
    qualification: t.qualification,
    photo: t.photo,
    joinDate: t.joinDate,
    bio: t.bio,
  }));

  const studentsRaw = Array.isArray(rawData.students) ? rawData.students : [];
  const classesRaw = Array.isArray(rawData.classes) ? rawData.classes : [];
  const employeesRaw = Array.isArray(rawData.employees) ? rawData.employees : [];
  const loansRaw = Array.isArray(rawData.loans) ? (rawData.loans as Record<string, unknown>[]) : [];
  const activeLoans = loansRaw.filter((l) => l && !l.returned).length;

  return {
    activeYear: String(rawData.activeYear || "2026"),
    settings: {
      ...s,
      name: s.name || entry.name,
      nameEn: s.nameEn || entry.nameEn || entry.name,
      eiin: s.eiin || entry.eiin,
      address: s.address || entry.address,
      phone: s.phone || entry.phone,
      whatsapp: s.whatsapp || entry.whatsapp,
      email: s.email || entry.email,
      institutionId: entry.id,
    },
    classes: classesRaw,
    teachers: publicTeachers,
    notices: Array.isArray(rawData.notices) ? rawData.notices : [],
    circulars: Array.isArray(rawData.circulars) ? rawData.circulars : [],
    homework: Array.isArray(rawData.homework) ? rawData.homework : [],
    achievements: Array.isArray(rawData.achievements) ? rawData.achievements : [],
    routine: rawData.routine && typeof rawData.routine === "object" ? rawData.routine : {},
    media: Array.isArray(rawData.media) ? rawData.media : [],
    books: Array.isArray(rawData.books) ? rawData.books : [],
    transports: Array.isArray(rawData.transports) ? rawData.transports : [],
    students: [],
    admissions: [],
    employees: [],
    payroll: [],
    expenses: [],
    paymentHistory: [],
    studentCosts: [],
    studentFeePayments: [],
    recruitmentApplications: [],
    officeDocs: [],
    loans: [],
    results: {},
    attendance: {},
    publicStats: {
      students: studentsRaw.length,
      teachers: publicTeachers.length,
      classes: classesRaw.length,
      employees: employeesRaw.length,
      books: Array.isArray(rawData.books) ? rawData.books.length : 0,
      activeLoans,
    },
    yearState: rawData.yearState && typeof rawData.yearState === "object"
      ? {
          activeYear: String((rawData.yearState as Record<string, unknown>).activeYear || rawData.activeYear || "2026"),
          availableYears: Array.isArray((rawData.yearState as Record<string, unknown>).availableYears)
            ? (rawData.yearState as Record<string, unknown>).availableYears
            : [String(rawData.activeYear || "2026")],
          yearSnapshots: {},
        }
      : { activeYear: String(rawData.activeYear || "2026"), availableYears: [String(rawData.activeYear || "2026")], yearSnapshots: {} },
  };
}

/* ---------------- Stats & Safe Backup Export ---------------- */

export function computeTenantStats(rawData: Record<string, unknown>): TenantStatsSummary {
  const arrLen = (v: unknown) => (Array.isArray(v) ? v.length : 0);
  const adms = Array.isArray(rawData.admissions) ? (rawData.admissions as Record<string, unknown>[]) : [];
  const payHist = Array.isArray(rawData.paymentHistory) ? (rawData.paymentHistory as Record<string, unknown>[]) : [];
  const expenses = Array.isArray(rawData.expenses) ? (rawData.expenses as Record<string, unknown>[]) : [];
  return {
    students: arrLen(rawData.students),
    teachers: arrLen(rawData.teachers),
    classes: arrLen(rawData.classes),
    employees: arrLen(rawData.employees),
    admissions: adms.length,
    pendingAdmissions: adms.filter((a) => a && a.status === "pending").length,
    feesCollected: payHist.reduce((sum, p) => sum + (Number(p?.amount) || 0), 0),
    totalExpenses: expenses.reduce((sum, e) => sum + (Number(e?.amount) || 0), 0),
    notices: arrLen(rawData.notices),
    updatedAt: String(rawData._updatedAt || ""),
  };
}

export function buildSanitizedBackupPayload(params: {
  institution: PublicTenantSummary;
  data: Record<string, unknown>;
  staffAccounts?: StaffAuthAccount[];
  studentAuthMap?: Record<string, StudentAuthEntry>;
  liveChat?: LiveChatStore | null;
}): Record<string, unknown> {
  const safeData = { ...params.data };
  delete safeData.studentPasswords;
  const safeStaff = (params.staffAccounts || []).map((acc) => ({
    id: acc.id,
    name: acc.name,
    email: acc.email,
    designation: acc.designation,
    phone: acc.phone,
    active: acc.active !== false,
    modulePermissions: acc.modulePermissions || {},
    createdAt: acc.createdAt,
  }));
  const safeStudents = Object.values(params.studentAuthMap || {}).map((st) => ({
    userId: st.userId,
    name: st.name,
    cls: st.cls,
    section: st.section,
    year: st.year,
    admissionId: st.admissionId,
    linkedStudentId: st.linkedStudentId,
  }));
  const safeLiveChat = params.liveChat
    ? {
        config: params.liveChat.config,
        threads: (params.liveChat.threads || []).map((t) => {
          const { visitorToken: _drop, ...rest } = t;
          return rest;
        }),
      }
    : undefined;
  return {
    backupFormat: "amar-school-multi-tenant-v1",
    exportedAt: new Date().toISOString(),
    institution: params.institution,
    stats: computeTenantStats(params.data),
    data: safeData,
    staffAccounts: safeStaff,
    studentLoginIds: safeStudents,
    ...(safeLiveChat ? { liveChat: safeLiveChat } : {}),
  };
}

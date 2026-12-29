import { createClient, type SupabaseClient, type RealtimeChannel } from "@supabase/supabase-js";
import type { Response as ExpressResponse } from "express";
import crypto from "crypto";
import fs from "fs";
import path from "path";
// @ts-ignore JS utility module shared with frontend
import { buildTenFullInfoStudentsData, yearSnapshotNeeds2026TenFullInfoSeed } from "./src/studentSeedUtils.js";

export function loadDotEnvFile(envFilePath: string): void {
  try {
    if (!fs.existsSync(envFilePath)) return;
    const raw = fs.readFileSync(envFilePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key && !process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore .env parse errors gracefully
  }
}

const STORAGE_BUCKET = "school-media";
const MAX_MEDIA_BYTES = 50 * 1024 * 1024; // 50 MB

const ALLOWED_MEDIA_MIME: Record<string, { ext: string; type: "photo" | "video" | "document" }> = {
  "image/jpeg": { ext: "jpg", type: "photo" },
  "image/jpg": { ext: "jpg", type: "photo" },
  "image/png": { ext: "png", type: "photo" },
  "image/webp": { ext: "webp", type: "photo" },
  "image/gif": { ext: "gif", type: "photo" },
  "image/x-icon": { ext: "ico", type: "photo" },
  "image/vnd.microsoft.icon": { ext: "ico", type: "photo" },
  "application/pdf": { ext: "pdf", type: "document" },
  "video/mp4": { ext: "mp4", type: "video" },
  "video/webm": { ext: "webm", type: "video" },
  "video/ogg": { ext: "ogv", type: "video" },
  "video/quicktime": { ext: "mov", type: "video" },
};

let cachedClient: SupabaseClient | null = null;
let realtimeChannel: RealtimeChannel | null = null;
let realtimeConnected = false;
const sseClients = new Set<ExpressResponse>();
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

export function getSupabaseConfig(): { url: string; key: string; configured: boolean } {
  const url = (process.env.SUPABASE_URL || "").trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ""
  ).trim();
  return {
    url,
    key,
    configured: Boolean(url && key),
  };
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, key, configured } = getSupabaseConfig();
  if (!configured) return null;
  if (!cachedClient) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 5,
        },
      },
    });
  }
  return cachedClient;
}

export function isSchemaMissingError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; message?: string; hint?: string };
  const code = String(e.code || "");
  const msg = String(e.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "42703" ||
    code === "PGRST205" ||
    code === "PGRST204" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table") ||
    msg.includes("schema cache")
  );
}

async function fetchAllRows<T = Record<string, unknown>>(
  client: SupabaseClient,
  table: string,
  selectCols = "*",
  orderCol = "id"
): Promise<{ rows: T[]; error: unknown }> {
  const pageSize = 1000;
  const all: T[] = [];
  let from = 0;
  while (true) {
    let q = client.from(table).select(selectCols).range(from, from + pageSize - 1);
    if (orderCol) {
      q = q.order(orderCol, { ascending: true });
    }
    const { data, error } = await q;
    if (error) return { rows: all, error };
    const chunk = (data || []) as T[];
    all.push(...chunk);
    if (chunk.length < pageSize) break;
    from += pageSize;
  }
  return { rows: all, error: null };
}

async function upsertInChunks(
  client: SupabaseClient,
  table: string,
  rows: Record<string, unknown>[],
  chunkSize = 500
): Promise<void> {
  if (!rows.length) return;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const { error } = await client.from(table).upsert(chunk, { onConflict: "id" });
    if (error) throw error;
  }
}

async function deleteIdsInChunks(
  client: SupabaseClient,
  table: string,
  ids: string[],
  chunkSize = 200
): Promise<void> {
  const cleanIds = ids.map((x) => String(x || "").trim()).filter(Boolean);
  if (!cleanIds.length) return;
  for (let i = 0; i < cleanIds.length; i += chunkSize) {
    const chunk = cleanIds.slice(i, i + chunkSize);
    const { error } = await client.from(table).delete().in("id", chunk);
    if (error) throw error;
  }
}

function mapSettingsFromDb(row: Record<string, unknown> | null) {
  if (!row) return null;
  return {
    name: String(row.name || "আমার স্কুল"),
    motto: String(row.motto || "জ্ঞানেই আলো, চরিত্রেই শক্তি"),
    established: String(row.established || ""),
    address: String(row.address || "মেইন রোড, সদর উপজেলা"),
    phone: String(row.phone || ""),
    email: String(row.email || ""),
    showYearlyCostAtAdmission: row.show_yearly_cost_at_admission !== false,
    principalName: String(row.principal_name || ""),
    principalPhone: String(row.principal_phone || ""),
    idLogo: String(row.id_logo || ""),
    principalSignature: String(row.principal_signature || ""),
    principalMsg: String(row.principal_msg || ""),
    fb: String(row.fb || ""),
    yt: String(row.yt || ""),
    ig: String(row.ig || ""),
  };
}

function mapSettingsToDb(s: Record<string, unknown>) {
  return {
    id: "main",
    name: String(s.name || "আমার স্কুল"),
    motto: String(s.motto || ""),
    established: String(s.established || ""),
    address: String(s.address || ""),
    phone: String(s.phone || ""),
    email: String(s.email || ""),
    show_yearly_cost_at_admission: s.showYearlyCostAtAdmission !== false,
    principal_name: String(s.principalName || ""),
    principal_phone: String(s.principalPhone || ""),
    id_logo: String(s.idLogo || ""),
    principal_signature: String(s.principalSignature || ""),
    principal_msg: String(s.principalMsg || ""),
    fb: String(s.fb || ""),
    yt: String(s.yt || ""),
    ig: String(s.ig || ""),
    updated_at: new Date().toISOString(),
  };
}

function assembleClassesFromDb(
  classesRows: Record<string, unknown>[],
  sectionRows: Record<string, unknown>[],
  boardBookRows: Record<string, unknown>[],
  extraActRows: Record<string, unknown>[]
) {
  const secByCls = new Map<string, Record<string, unknown>[]>();
  for (const r of sectionRows) {
    const cid = String(r.class_id || "");
    if (!cid) continue;
    if (!secByCls.has(cid)) secByCls.set(cid, []);
    secByCls.get(cid)!.push(r);
  }
  const bbByCls = new Map<string, Record<string, unknown>[]>();
  for (const r of boardBookRows) {
    const cid = String(r.class_id || "");
    if (!cid) continue;
    if (!bbByCls.has(cid)) bbByCls.set(cid, []);
    bbByCls.get(cid)!.push(r);
  }
  const eaByCls = new Map<string, Record<string, unknown>[]>();
  for (const r of extraActRows) {
    const cid = String(r.class_id || "");
    if (!cid) continue;
    if (!eaByCls.has(cid)) eaByCls.set(cid, []);
    eaByCls.get(cid)!.push(r);
  }

  return classesRows
    .slice()
    .sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0))
    .map((c) => {
      const cid = String(c.id || "");
      const secs = (secByCls.get(cid) || [])
        .slice()
        .sort((a, b) => String(a.id || "").localeCompare(String(b.id || "")))
        .map((s) => {
          const item: Record<string, unknown> = {
            name: String(s.section_name || ""),
            room: String(s.room_no || ""),
            capacity: Number(s.seat_capacity || 0),
          };
          if (Array.isArray(s.subjects)) {
            item.subjects = s.subjects;
          }
          return item;
        });

      const bbooks = (bbByCls.get(cid) || [])
        .slice()
        .sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0))
        .map((b) => ({
          group: String(b.book_group || "সাধারণ"),
          title: String(b.title || ""),
        }));

      let extraActivities: string[] = [];
      if (Array.isArray(c.extra_activities) && c.extra_activities.length > 0) {
        extraActivities = c.extra_activities.map((x) => String(x || "")).filter(Boolean);
      } else {
        extraActivities = (eaByCls.get(cid) || [])
          .slice()
          .sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0))
          .map((e) => String(e.title || ""))
          .filter(Boolean);
      }

      return {
        id: cid,
        name: String(c.name || ""),
        sections: secs.length
          ? secs.map((s) => s.name).join(", ")
          : String(c.sections || ""),
        room: secs.length
          ? secs.map((s) => s.room).join(", ")
          : String(c.room || ""),
        capacity: secs.length
          ? secs.reduce((sum, s) => sum + Number(s.capacity || 0), 0)
          : Number(c.capacity || 0),
        sectionDetails: secs.length ? secs : undefined,
        boardBooks: bbooks.length ? bbooks : undefined,
        extraActivities,
      };
    });
}

const ENCODED_LINK_MARKER = "\n__LINK__:";

function sanitizeExternalLink(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) return "";
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.toString().slice(0, 600)
      : "";
  } catch {
    return "";
  }
}

function splitEncodedLink(rawText: unknown): { text: string; linkUrl: string } {
  const s = String(rawText || "");
  const idx = s.lastIndexOf(ENCODED_LINK_MARKER);
  if (idx < 0) return { text: s, linkUrl: "" };
  const candidate = s.slice(idx + ENCODED_LINK_MARKER.length).trim();
  const cleanLink = sanitizeExternalLink(candidate);
  if (!cleanLink) return { text: s, linkUrl: "" };
  return { text: s.slice(0, idx), linkUrl: cleanLink };
}

function joinEncodedLink(text: unknown, linkUrl: unknown, maxTextLen = 2000): string {
  const base = String(text || "").slice(0, maxTextLen);
  const cleanLink = sanitizeExternalLink(linkUrl);
  return cleanLink ? `${base}${ENCODED_LINK_MARKER}${cleanLink}` : base;
}

function mapMediaFromDb(r: Record<string, unknown>) {
  const { text, linkUrl } = splitEncodedLink(r.description);
  const directLink = sanitizeExternalLink(r.link_url) || linkUrl;
  return {
    id: String(r.id || ""),
    title: String(r.title || ""),
    mediaType: r.media_type === "video" ? "video" : "photo",
    category: String(r.category || "গ্যালারি"),
    fileUrl: String(r.file_url || ""),
    storagePath: String(r.storage_path || ""),
    description: text,
    ...(directLink ? { linkUrl: directLink } : {}),
    createdAt: String(r.created_at || ""),
  };
}

export async function getSupabaseStatus() {
  const cfg = getSupabaseConfig();
  if (!cfg.configured) {
    return {
      configured: false,
      schemaReady: false,
      storageReady: false,
      realtimeConnected: false,
      studentCount: 0,
      mediaCount: 0,
      message: "SUPABASE_URL বা SUPABASE_PUBLISHABLE_KEY সেট করা নেই।",
    };
  }
  const client = getSupabaseClient()!;
  let schemaReady = false;
  let studentCount = 0;
  let mediaCount = 0;
  let storageReady = false;
  let message = "Supabase সংযুক্ত আছে।";

  try {
    const [settingsRes, studentsRes, mediaRes, bucketRes] = await Promise.all([
      client.from("school_settings").select("id", { count: "exact", head: true }),
      client.from("students").select("id", { count: "exact", head: true }),
      client.from("school_media").select("id", { count: "exact", head: true }),
      client.storage.getBucket(STORAGE_BUCKET).catch((err) => ({ error: err })),
    ]);

    if (!settingsRes.error && !studentsRes.error && !mediaRes.error) {
      schemaReady = true;
      studentCount = studentsRes.count || 0;
      mediaCount = mediaRes.count || 0;
    } else {
      const firstErr = settingsRes.error || studentsRes.error || mediaRes.error;
      message = isSchemaMissingError(firstErr)
        ? "Supabase-এ সংযোগ আছে, তবে SQL স্কিমা (টেবিলসমূহ) এখনও রান করা হয়নি। supabase.sql চালান।"
        : String(firstErr?.message || "টেবিল যাচাই ব্যর্থ হয়েছে।");
    }

    if (!bucketRes?.error) {
      storageReady = true;
    } else if (schemaReady) {
      const { error: listErr } = await client.storage.from(STORAGE_BUCKET).list("", { limit: 1 });
      storageReady = !listErr;
    }
  } catch (err) {
    message = String((err as Error)?.message || "Supabase যাচাই ব্যর্থ হয়েছে।");
  }

  return {
    configured: true,
    schemaReady,
    storageReady,
    realtimeConnected,
    studentCount,
    mediaCount,
    message,
  };
}

export async function loadPublicSnapshot() {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, configured: false, schemaReady: false, data: null };
  }

  try {
    const [
      settingsRes,
      classesRes,
      sectionsRes,
      boardBooksRes,
      extraActsRes,
      subjectsRes,
      teachersRes,
      noticesRes,
      booksRes,
      routesRes,
      costTypesRes,
      mediaRes,
      loansCountRes,
      stuClsRes,
      teacherMetaMap,
      savedRoutine,
      savedYearState,
      savedExamSeatPlans,
      savedCirculars,
      savedHomework,
      savedAchievements,
      savedDevProfile,
      savedLeadershipProfiles,
      savedSiteBranding,
      savedClassVis,
      savedSiteBillingControl,
    ] = await Promise.all([
      client.from("school_settings").select("*").eq("id", "main").maybeSingle(),
      fetchAllRows(client, "classes", "*", "display_order"),
      fetchAllRows(client, "class_sections", "*", "id"),
      fetchAllRows(client, "board_books", "*", "display_order"),
      fetchAllRows(client, "class_extra_activities", "*", "display_order"),
      fetchAllRows(client, "subjects", "*", "id"),
      fetchAllRows(client, "teachers", "*", "id"),
      fetchAllRows(client, "notices", "*", "id"),
      fetchAllRows(client, "books", "*", "id"),
      fetchAllRows(client, "transport_routes", "*", "id"),
      fetchAllRows(client, "cost_types", "*", "id"),
      client.from("school_media").select("*").order("created_at", { ascending: false }),
      client.from("book_loans").select("id", { count: "exact", head: true }).eq("returned", false),
      fetchAllRows<{ id: string; cls: string; section?: string }>(client, "students", "id, cls, section", "id"),
      loadTeacherMetaMapFromSupabase(client),
      loadRoutineFromSupabase(client),
      loadYearStateFromSupabase(client),
      loadExamSeatPlansFromSupabase(client),
      loadCircularsFromSupabase(client),
      loadHomeworkFromSupabase(client),
      loadAchievementsFromSupabase(client),
      loadDeveloperProfileFromSupabase(client),
      loadLeadershipProfilesFromSupabase(client),
      loadSiteBrandingFromSupabase(client),
      loadClassVisibilityFromSupabase(client),
      loadSiteBillingControlFromSupabase(client),
    ]);

    const possibleErr =
      settingsRes.error ||
      classesRes.error ||
      sectionsRes.error ||
      subjectsRes.error ||
      teachersRes.error ||
      noticesRes.error ||
      mediaRes.error ||
      stuClsRes.error;

    if (possibleErr) {
      return {
        ok: false,
        configured: true,
        schemaReady: !isSchemaMissingError(possibleErr),
        error: String((possibleErr as { message?: string }).message || "Database read error"),
        data: null,
      };
    }

    const classesRaw = assembleClassesFromDb(
      classesRes.rows,
      sectionsRes.rows,
      boardBooksRes.rows,
      extraActsRes.rows
    );

    const visById = savedClassVis?.byId || {};
    const visByName = savedClassVis?.byName || {};
    const secById = savedClassVis?.secById || {};
    const secByName = savedClassVis?.secByName || {};
    const classes = classesRaw.map((c) => {
      const cid = String(c.id || "");
      const cname = String(c.name || "").trim().replace(/\s+/g, " ");
      const isHidden = Boolean(visById[cid] || (cname && visByName[cname]));
      const hiddenSecNames = new Set(
        [...(Array.isArray(secById[cid]) ? secById[cid] : []), ...(cname && Array.isArray(secByName[cname]) ? secByName[cname] : [])]
          .map((x) => String(x || "").trim().replace(/\s+/g, " "))
          .filter(Boolean)
      );
      const rawSecs = Array.isArray(c.sectionDetails) ? (c.sectionDetails as Record<string, unknown>[]) : [];
      const mergedSecs = hiddenSecNames.size > 0
        ? rawSecs.map((sec) => {
            const sn = String(sec?.name || "").trim().replace(/\s+/g, " ");
            return sn && hiddenSecNames.has(sn) ? { ...sec, hidden: true } : sec;
          })
        : rawSecs;
      return {
        ...c,
        ...(Array.isArray(c.sectionDetails) ? { sectionDetails: mergedSecs } : {}),
        ...(isHidden ? { hidden: true } : {}),
      };
    });
    const hiddenClassNames = new Set(
      classes
        .filter((c) => {
          if (Boolean((c as Record<string, unknown>).hidden)) return true;
          const sd = Array.isArray(c.sectionDetails) ? (c.sectionDetails as Record<string, unknown>[]) : [];
          return sd.length > 0 && sd.every((s) => Boolean(s && s.hidden));
        })
        .map((c) => String(c.name || "").trim().replace(/\s+/g, " "))
        .filter(Boolean)
    );
    const hiddenSectionKeys = new Set<string>();
    for (const c of classes) {
      const cname = String(c.name || "").trim().replace(/\s+/g, " ");
      if (!cname) continue;
      const sd = Array.isArray(c.sectionDetails) ? (c.sectionDetails as Record<string, unknown>[]) : [];
      for (const s of sd) {
        const sn = String(s?.name || "").trim().replace(/\s+/g, " ");
        if (sn && (hiddenClassNames.has(cname) || Boolean(s?.hidden))) {
          hiddenSectionKeys.add(`${cname}::${sn}`);
        }
      }
    }

    const classStudentCounts: Record<string, number> = {};
    let visibleStudentCount = 0;
    for (const s of stuClsRes.rows) {
      const c = String(s.cls || "").trim().replace(/\s+/g, " ");
      const sec = String(s.section || "ক").trim().replace(/\s+/g, " ") || "ক";
      const isHidden = Boolean(c && (hiddenClassNames.has(c) || hiddenSectionKeys.has(`${c}::${sec}`)));
      if (isHidden) continue;
      if (c) classStudentCounts[c] = (classStudentCounts[c] || 0) + 1;
      visibleStudentCount += 1;
    }

    const mappedSettings = mapSettingsFromDb(settingsRes.data as Record<string, unknown> | null);
    const mergedSettings = mappedSettings
      ? {
          ...mappedSettings,
          ...(savedLeadershipProfiles || {}),
          ...(savedSiteBranding || {}),
          ...(savedDevProfile || {}),
          ...(savedExamSeatPlans ? { examSeatPlans: savedExamSeatPlans } : {}),
        }
      : savedDevProfile || savedLeadershipProfiles || savedSiteBranding || savedExamSeatPlans
      ? {
          ...(savedLeadershipProfiles || {}),
          ...(savedSiteBranding || {}),
          ...(savedDevProfile || {}),
          ...(savedExamSeatPlans ? { examSeatPlans: savedExamSeatPlans } : {}),
        }
      : null;

    return {
      ok: true,
      configured: true,
      schemaReady: true,
      data: {
        settings: mergedSettings,
        ...(savedDevProfile ? { developerProfile: savedDevProfile } : {}),
        ...(savedLeadershipProfiles ? { leadershipProfiles: savedLeadershipProfiles } : {}),
        ...(savedSiteBranding ? { siteBranding: savedSiteBranding } : {}),
        siteBillingControl: savedSiteBillingControl || { ...DEFAULT_SITE_BILLING_CONTROL },
        classes,
        subjects: subjectsRes.rows.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          code: String(r.code || ""),
          classes: String(r.classes || "সব শ্রেণি"),
          group: String(r.book_group || "সাধারণ"),
          section: String(r.section || "সব শাখা"),
        })),
        teachers: teachersRes.rows.map((r) =>
          mergeTeacherRow(r, teacherMetaMap[String(r.id || "")], false)
        ),
        notices: noticesRes.rows
          .map((r) => {
            const { text, linkUrl } = splitEncodedLink(r.body);
            const directLink = sanitizeExternalLink(r.link_url) || linkUrl;
            return {
              id: String(r.id || ""),
              title: String(r.title || ""),
              body: text,
              date: String(r.date || ""),
              ...(directLink ? { linkUrl: directLink } : {}),
            };
          })
          .sort((a, b) => String(b.date).localeCompare(String(a.date))),
        books: booksRes.rows.map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          author: String(r.author || ""),
          copies: Number(r.copies || 1),
        })),
        routes: routesRes.rows.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          vehicle: String(r.vehicle || ""),
          driver: String(r.driver || ""),
          stops: String(r.stops || ""),
        })),
        costTypes: costTypesRes.rows.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          amount: Number(r.amount || 0),
          isCustom: Boolean(r.is_custom),
        })),
        media: ((mediaRes.data || []) as Record<string, unknown>[]).map(mapMediaFromDb),
        circulars: savedCirculars,
        homework: savedHomework,
        achievements: savedAchievements,
        routine: savedRoutine,
        examSeatPlans: savedExamSeatPlans,
        yearState: sanitizePublicYearState(savedYearState),
        studentCount: visibleStudentCount,
        classStudentCounts,
        issuedLoansCount: loansCountRes.count || 0,
      },
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      schemaReady: !isSchemaMissingError(err),
      error: String((err as Error)?.message || "Unknown read error"),
      data: null,
    };
  }
}

export async function loadFullSnapshot(includeOfficeSensitive: boolean) {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, configured: false, schemaReady: false, data: null };
  }

  try {
    const [
      pub,
      studentsRes,
      studentCostsRes,
      payHistoryRes,
      attRes,
      resultsRes,
      loansRes,
      admissionsRes,
      deptsRes,
      empsRes,
      officeAttRes,
      leavesRes,
      payrollRes,
      tasksRes,
      expensesRes,
      docsRes,
    ] = await Promise.all([
      loadPublicSnapshot(),
      fetchAllRows(client, "students", "*", "id"),
      fetchAllRows(client, "student_costs", "*", "id"),
      fetchAllRows(client, "student_payment_history", "*", "id"),
      fetchAllRows(client, "attendance", "*", "id"),
      fetchAllRows(client, "results", "*", "id"),
      fetchAllRows(client, "book_loans", "*", "id"),
      includeOfficeSensitive
        ? fetchAllRows(client, "admissions", "*", "id")
        : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive
        ? fetchAllRows(client, "departments", "*", "id")
        : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive
        ? fetchAllRows(client, "employees", "*", "id")
        : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive
        ? fetchAllRows(client, "office_attendance", "*", "id")
        : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive
        ? fetchAllRows(client, "leaves", "*", "id")
        : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive
        ? fetchAllRows(client, "payroll", "*", "id")
        : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive
        ? fetchAllRows(client, "tasks", "*", "id")
        : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive
        ? fetchAllRows(client, "expenses", "*", "id")
        : Promise.resolve({ rows: [], error: null }),
      includeOfficeSensitive
        ? fetchAllRows(client, "office_docs", "*", "id")
        : Promise.resolve({ rows: [], error: null }),
    ]);

    if (!pub.ok || !pub.data) return pub;

    const firstErr =
      studentsRes.error ||
      studentCostsRes.error ||
      payHistoryRes.error ||
      attRes.error ||
      resultsRes.error ||
      loansRes.error ||
      admissionsRes.error ||
      empsRes.error;

    if (firstErr) {
      return {
        ok: false,
        configured: true,
        schemaReady: !isSchemaMissingError(firstErr),
        error: String((firstErr as { message?: string }).message || "Snapshot error"),
        data: null,
      };
    }

    const attendance: Record<string, Record<string, string>> = {};
    const attendanceTimes: Record<string, string> = {};
    const attendanceLeaveTimes: Record<string, string> = {};
    for (const r of attRes.rows) {
      const dt = String(r.att_date || "");
      const cls = String(r.cls || "");
      const sid = String(r.student_id || "");
      const st = String(r.status || "P");
      if (!dt || !sid) continue;
      const key = `${dt}|${cls}`;
      if (!attendance[key]) attendance[key] = {};
      attendance[key][sid] = st;
      if (r.scan_time) {
        const rawCombined = String(r.scan_time);
        const markerIdx = rawCombined.indexOf("||LEAVE:");
        if (markerIdx >= 0) {
          const scanPart = rawCombined.slice(0, markerIdx);
          const leavePart = rawCombined.slice(markerIdx + 8);
          if (scanPart) attendanceTimes[`${dt}|${sid}`] = scanPart;
          if (leavePart) attendanceLeaveTimes[`${dt}|${sid}`] = leavePart;
        } else {
          attendanceTimes[`${dt}|${sid}`] = rawCombined;
        }
      }
    }

    const results: Record<string, Record<string, unknown>> = {};
    for (const r of resultsRes.rows) {
      const sid = String(r.student_id || "");
      if (sid && r.marks && typeof r.marks === "object") {
        results[sid] = r.marks as Record<string, unknown>;
      }
    }

    const officeAttendance: Record<string, Record<string, string>> = {};
    for (const r of officeAttRes.rows) {
      const dt = String(r.att_date || "");
      const eid = String(r.emp_id || "");
      if (dt && eid) {
        if (!officeAttendance[dt]) officeAttendance[dt] = {};
        officeAttendance[dt][eid] = String(r.status || "P");
      }
    }
    let officeAttendanceTimes: Record<string, string> = {};
    let officeAttendanceLeaveTimes: Record<string, string> = {};
    const officeAttDocRow = includeOfficeSensitive
      ? docsRes.rows.find((r) => String(r.id || "") === "__office_staff_attendance_v1__")
      : null;
    if (officeAttDocRow && officeAttDocRow.note) {
      try {
        const parsed = JSON.parse(String(officeAttDocRow.note || "{}")) as Record<string, unknown>;
        if (parsed && typeof parsed === "object") {
          const docAtt =
            parsed.officeAttendance && typeof parsed.officeAttendance === "object"
              ? (parsed.officeAttendance as Record<string, Record<string, string>>)
              : {};
          for (const [dt, m] of Object.entries(docAtt)) {
            if (!m || typeof m !== "object") continue;
            officeAttendance[dt] = { ...(officeAttendance[dt] || {}), ...m };
          }
          if (parsed.officeAttendanceTimes && typeof parsed.officeAttendanceTimes === "object") {
            officeAttendanceTimes = parsed.officeAttendanceTimes as Record<string, string>;
          }
          if (parsed.officeAttendanceLeaveTimes && typeof parsed.officeAttendanceLeaveTimes === "object") {
            officeAttendanceLeaveTimes = parsed.officeAttendanceLeaveTimes as Record<string, string>;
          }
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    let salaryAdvances: Record<string, unknown>[] = [];
    let payrollMetaById: Record<string, Record<string, unknown>> = {};
    const payrollMetaDocRow = includeOfficeSensitive
      ? docsRes.rows.find((r) => String(r.id || "") === "__office_payroll_meta_v1__")
      : null;
    if (payrollMetaDocRow && payrollMetaDocRow.note) {
      try {
        const parsed = JSON.parse(String(payrollMetaDocRow.note || "{}")) as Record<string, unknown>;
        if (parsed && typeof parsed === "object") {
          if (Array.isArray(parsed.salaryAdvances)) {
            salaryAdvances = parsed.salaryAdvances as Record<string, unknown>[];
          }
          if (parsed.payrollMetaById && typeof parsed.payrollMetaById === "object") {
            payrollMetaById = parsed.payrollMetaById as Record<string, Record<string, unknown>>;
          }
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    let expenseVoucherById: Record<string, { url: string; name: string; mimeType: string; storagePath?: string }> = {};
    const expVoucherDocRow = includeOfficeSensitive
      ? docsRes.rows.find((r) => String(r.id || "") === "__office_expense_vouchers_v1__")
      : null;
    if (expVoucherDocRow && expVoucherDocRow.note) {
      try {
        const parsed = JSON.parse(String(expVoucherDocRow.note || "{}")) as Record<string, unknown>;
        if (parsed && typeof parsed === "object" && parsed.voucherById && typeof parsed.voucherById === "object") {
          expenseVoucherById = parsed.voucherById as Record<string, { url: string; name: string; mimeType: string; storagePath?: string }>;
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    const rawTeacherRows = await fetchAllRows(client, "teachers", "*", "id").catch(() => ({ rows: [] as Record<string, unknown>[], error: null }));
    const metaDocRow = docsRes.rows.find((r) => String(r.id || "") === "__teacher_profiles_v1__");
    let fullMetaMap: Record<string, Record<string, unknown>> = {};
    if (metaDocRow && metaDocRow.note) {
      try {
        const parsed = JSON.parse(String(metaDocRow.note || "{}"));
        if (parsed && typeof parsed === "object") fullMetaMap = parsed as Record<string, Record<string, unknown>>;
      } catch {
        fullMetaMap = {};
      }
    } else if (includeOfficeSensitive) {
      fullMetaMap = await loadTeacherMetaMapFromSupabase(client);
    }

    const teachersWithDetails = includeOfficeSensitive && rawTeacherRows.rows.length
      ? rawTeacherRows.rows.map((r) => mergeTeacherRow(r, fullMetaMap[String(r.id || "")], true))
      : pub.data.teachers;

    const yearStateDocRow = docsRes.rows.find((r) => String(r.id || "") === "__school_years_v1__");
    let fullYearState: Record<string, unknown> | null = pub.data.yearState || null;
    if (includeOfficeSensitive && yearStateDocRow && yearStateDocRow.note) {
      try {
        const parsed = JSON.parse(String(yearStateDocRow.note || "null"));
        if (parsed && typeof parsed === "object") fullYearState = parsed as Record<string, unknown>;
      } catch {
        // Keep public fallback
      }
    } else if (includeOfficeSensitive) {
      const dbYearState = await loadYearStateFromSupabase(client);
      if (dbYearState) fullYearState = dbYearState;
    }

    let questionBank: Record<string, unknown>[] = [];
    if (includeOfficeSensitive) {
      const qbDocRow = docsRes.rows.find((r) => String(r.id || "") === "__question_bank_v1__");
      if (qbDocRow && qbDocRow.note) {
        try {
          const parsed = JSON.parse(String(qbDocRow.note || "[]"));
          if (Array.isArray(parsed)) questionBank = parsed as Record<string, unknown>[];
        } catch {
          questionBank = [];
        }
      } else {
        questionBank = await loadQuestionBankFromSupabase(client);
      }
    }

    let financialAccounts: Record<string, unknown>[] = [];
    if (includeOfficeSensitive) {
      const finDocRow = docsRes.rows.find((r) => String(r.id || "") === "__school_financial_accounts_v1__");
      if (finDocRow && finDocRow.note) {
        try {
          const parsed = JSON.parse(String(finDocRow.note || "[]"));
          if (Array.isArray(parsed)) financialAccounts = parsed as Record<string, unknown>[];
        } catch {
          financialAccounts = [];
        }
      } else {
        financialAccounts = await loadFinancialAccountsFromSupabase(client);
      }
    }

    const admDocRow = docsRes.rows.find((r) => String(r.id || "") === "__admission_details_v1__");
    let admissionDetailsMap: Record<string, Record<string, unknown>> = {};
    if (admDocRow && admDocRow.note) {
      try {
        const parsed = JSON.parse(String(admDocRow.note || "{}"));
        if (parsed && typeof parsed === "object") admissionDetailsMap = parsed as Record<string, Record<string, unknown>>;
      } catch {
        admissionDetailsMap = {};
      }
    } else if (includeOfficeSensitive) {
      admissionDetailsMap = await loadAdmissionDetailsMapFromSupabase(client);
    }

    let allFeePaymentsForJoin: Record<string, unknown>[] = [];
    const fpDocRow = docsRes.rows.find((r) => String(r.id || "") === "__student_fee_payments_v1__");
    if (fpDocRow && fpDocRow.note) {
      try {
        const parsed = JSON.parse(String(fpDocRow.note || "[]"));
        if (Array.isArray(parsed)) allFeePaymentsForJoin = parsed as Record<string, unknown>[];
      } catch {
        allFeePaymentsForJoin = [];
      }
    } else {
      allFeePaymentsForJoin = await loadStudentFeePaymentsFromSupabase();
    }

    let studentFeePayments: Record<string, unknown>[] = [];
    let recruitmentApplications: Record<string, unknown>[] = [];
    if (includeOfficeSensitive) {
      studentFeePayments = allFeePaymentsForJoin;

      const recDocRow = docsRes.rows.find((r) => String(r.id || "") === "__school_recruitment_v1__");
      if (recDocRow && recDocRow.note) {
        try {
          const parsed = JSON.parse(String(recDocRow.note || "[]"));
          if (Array.isArray(parsed)) recruitmentApplications = parsed as Record<string, unknown>[];
        } catch {
          recruitmentApplications = [];
        }
      } else {
        recruitmentApplications = await loadRecruitmentApplicationsFromSupabase();
      }
    }

    return {
      ok: true,
      configured: true,
      schemaReady: true,
      data: {
        ...pub.data,
        yearState: includeOfficeSensitive ? fullYearState : pub.data.yearState,
        ...(includeOfficeSensitive ? { questionBank, financialAccounts, studentFeePayments, recruitmentApplications } : {}),
        teachers: teachersWithDetails,
        students: studentsRes.rows
          .map((r) => ({
            id: String(r.id || ""),
            name: String(r.name || ""),
            cls: String(r.cls || ""),
            roll: Number(r.roll || 0),
            section: String(r.section || "ক"),
            guardian: String(r.guardian || ""),
            phone: String(r.phone || ""),
            payable: Number(r.payable || 0),
            paid: Number(r.paid || 0),
            photo: String(r.photo || ""),
            admissionDate: String(r.admission_date || ""),
          }))
          .sort((a, b) => a.roll - b.roll),
        studentCosts: studentCostsRes.rows.map((r) => ({
          id: String(r.id || ""),
          studentId: String(r.student_id || ""),
          costTypeId: String(r.cost_type_id || ""),
          name: String(r.name || ""),
          amount: Number(r.amount || 0),
          paid: Number(r.paid || 0),
        })),
        paymentHistory: enrichPaymentHistoryWithReceipts(
          payHistoryRes.rows
            .map((r) => ({
              id: String(r.id || ""),
              studentId: String(r.student_id || ""),
              date: String(r.pay_date || ""),
              time: String(r.pay_time || ""),
              head: String(r.head || ""),
              amount: Number(r.amount || 0),
              note: String(r.note || ""),
            }))
            .reverse(),
          allFeePaymentsForJoin
        ),
        attendance,
        attendanceTimes,
        attendanceLeaveTimes,
        results,
        loans: loansRes.rows.map((r) => ({
          id: String(r.id || ""),
          bookId: String(r.book_id || ""),
          studentId: String(r.student_id || ""),
          date: String(r.loan_date || ""),
          returned: Boolean(r.returned),
        })),
        admissions: admissionsRes.rows.map((r) => {
          const id = String(r.id || "");
          const extra = admissionDetailsMap[id] && typeof admissionDetailsMap[id] === "object" ? admissionDetailsMap[id] : {};
          return {
            ...extra,
            id,
            name: String(r.name || ""),
            cls: String(r.cls || ""),
            section: String(r.section || "ক"),
            guardian: String(r.guardian || ""),
            phone: String(r.phone || ""),
            address: String(r.address || ""),
            status: String(r.status || "pending"),
            date: String(r.apply_date || ""),
          };
        }),
        departments: deptsRes.rows.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          head: String(r.head || ""),
          note: String(r.note || ""),
        })),
        employees: empsRes.rows.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          dept: String(r.dept || ""),
          designation: String(r.designation || ""),
          phone: String(r.phone || ""),
          email: String(r.email || ""),
          salary: Number(r.salary || 0),
          joinDate: String(r.join_date || ""),
          status: String(r.status || "সক্রিয়"),
        })),
        officeAttendance,
        officeAttendanceTimes,
        officeAttendanceLeaveTimes,
        leaves: leavesRes.rows.map((r) => ({
          id: String(r.id || ""),
          empId: String(r.emp_id || ""),
          type: String(r.type || ""),
          from: String(r.from_date || ""),
          to: String(r.to_date || ""),
          reason: String(r.reason || ""),
          status: String(r.status || "pending"),
        })),
        payroll: payrollRes.rows.map((r) => {
          const pid = String(r.id || "");
          const meta = payrollMetaById[pid] || {};
          return {
            ...meta,
            id: pid,
            empId: String(r.emp_id || ""),
            month: String(r.month || ""),
            basic: Number(r.basic || 0),
            allowance: Number(r.allowance || 0),
            deduction: Number(r.deduction || 0),
          };
        }),
        salaryAdvances,
        tasks: tasksRes.rows.map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          empId: String(r.emp_id || ""),
          due: String(r.due || ""),
          priority: String(r.priority || "মাঝারি"),
          status: String(r.status || "চলমান"),
        })),
        expenses: expensesRes.rows.map((r) => {
          const eid = String(r.id || "");
          const vMeta = expenseVoucherById[eid];
          return {
            id: eid,
            title: String(r.title || ""),
            category: String(r.category || ""),
            amount: Number(r.amount || 0),
            date: String(r.exp_date || ""),
            note: String(r.note || ""),
            ...(vMeta && vMeta.url
              ? {
                  voucherUrl: String(vMeta.url || ""),
                  voucherName: String(vMeta.name || ""),
                  voucherMimeType: String(vMeta.mimeType || ""),
                }
              : {}),
          };
        }),
        officeDocs: docsRes.rows
          .filter(
            (r) => {
              const id = String(r.id || "");
              const cat = String(r.category || "");
              return (
                id !== "__master_auth_v1__" &&
                cat !== "__system_auth__" &&
                id !== "__teacher_profiles_v1__" &&
                cat !== "__system_teacher_meta__" &&
                id !== "__class_routine_v1__" &&
                cat !== "__system_routine__" &&
                id !== "__exam_seat_plans_v1__" &&
                cat !== "__system_exam_seat_plans__" &&
                id !== "__question_bank_v1__" &&
                cat !== "__system_question_bank__" &&
                id !== "__school_circulars_v1__" &&
                cat !== "__system_circulars__" &&
                id !== "__school_homework_v1__" &&
                cat !== "__system_homework__" &&
                id !== "__school_achievements_v1__" &&
                cat !== "__system_achievements__" &&
                id !== "__admission_details_v1__" &&
                cat !== "__system_admission_details__" &&
                id !== "__student_auth_v1__" &&
                cat !== "__system_student_auth__" &&
                id !== "__student_fee_payments_v1__" &&
                cat !== "__system_student_fee_payments__" &&
                id !== "__school_recruitment_v1__" &&
                cat !== "__system_recruitment__" &&
                id !== "__staff_auth_v1__" &&
                cat !== "__system_staff_auth__" &&
                id !== "__school_years_v1__" &&
                cat !== "__system_years__" &&
                id !== "__school_financial_accounts_v1__" &&
                cat !== "__system_financial_accounts__" &&
                id !== "__developer_profile_v1__" &&
                cat !== "__system_developer_profile__" &&
                id !== "__leadership_profiles_v1__" &&
                cat !== "__system_leadership_profiles__" &&
                id !== "__site_branding_v1__" &&
                cat !== "__system_site_branding__" &&
                id !== "__class_visibility_v1__" &&
                cat !== "__system_class_visibility__" &&
                id !== "__seed_2026_full10_v1__" &&
                cat !== "__system_seed__" &&
                id !== "__office_staff_attendance_v1__" &&
                cat !== "__system_office_attendance__" &&
                id !== "__office_payroll_meta_v1__" &&
                cat !== "__system_payroll_meta__" &&
                id !== "__office_expense_vouchers_v1__" &&
                cat !== "__system_expense_vouchers__" &&
                !cat.startsWith("__system_") &&
                id !== "__audit_logs_v1__"
              );
            }
          )
          .map((r) => ({
            id: String(r.id || ""),
            title: String(r.title || ""),
            category: String(r.category || ""),
            date: String(r.doc_date || ""),
            note: String(r.note || ""),
          })),
      },
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      schemaReady: !isSchemaMissingError(err),
      error: String((err as Error)?.message || "Full snapshot load failed"),
      data: null,
    };
  }
}

export async function syncSlicesToSupabase(
  changes: Record<string, unknown>,
  removals: Record<string, string[]>,
  options: {
    isMaster: boolean;
    allowedEditSlices?: Set<string>;
    allowedDeleteSlices?: Set<string>;
  }
) {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, schemaReady: false, error: "Supabase কনফিগার করা নেই।" };
  }

  const now = new Date().toISOString();
  const touchedTables: string[] = [];
  const canEditSlice = (slice: string) =>
    options.isMaster || Boolean(options.allowedEditSlices?.has(slice));
  const canDeleteSlice = (slice: string) =>
    options.isMaster || Boolean(options.allowedDeleteSlices?.has(slice));

  try {
    // ১. স্কুল সেটিংস (এবং নেতৃত্বের ছবি/বাণী + ব্র্যান্ডিং)
    if (canEditSlice("settings") && changes.settings && typeof changes.settings === "object") {
      const incomingSettings = changes.settings as Record<string, unknown>;
      await upsertInChunks(client, "school_settings", [
        mapSettingsToDb(incomingSettings),
      ]);
      const hasLeadershipKey = LEADERSHIP_PROFILE_KEYS.some((k) => k in incomingSettings);
      let savedLeaderMerged: Record<string, string> | null = null;
      if (hasLeadershipKey) {
        const existingLeader = (await loadLeadershipProfilesFromSupabase(client)) || DEFAULT_LEADERSHIP_PROFILES;
        savedLeaderMerged = sanitizeLeadershipProfiles(incomingSettings, existingLeader);
        await saveLeadershipProfilesToSupabase(savedLeaderMerged, client);
      }
      let savedBrandMerged: Record<string, string> | null = null;
      if (SITE_BRANDING_KEYS.some((k) => k in incomingSettings)) {
        const existingBrand = (await loadSiteBrandingFromSupabase(client)) || DEFAULT_SITE_BRANDING;
        savedBrandMerged = sanitizeSiteBranding(incomingSettings, existingBrand);
        await saveSiteBrandingToSupabase(savedBrandMerged, client);
      }
      if (!options.isMaster || !(changes.yearState && typeof changes.yearState === "object")) {
        try {
          const existingYs = await loadYearStateFromSupabase(client);
          if (
            existingYs &&
            existingYs.yearSnapshots &&
            typeof existingYs.yearSnapshots === "object" &&
            !Array.isArray(existingYs.yearSnapshots)
          ) {
            const {
              yearSnapshots: _omitYs,
              activeYear: _omitAy,
              availableYears: _omitAv,
              ...globalSettingsPatch
            } = incomingSettings;
            const nextSnaps: Record<string, unknown> = {
              ...(existingYs.yearSnapshots as Record<string, unknown>),
            };
            for (const [yr, snap] of Object.entries(nextSnaps)) {
              if (snap && typeof snap === "object" && !Array.isArray(snap)) {
                const sr = snap as Record<string, unknown>;
                const prevSet =
                  sr.settings && typeof sr.settings === "object" && !Array.isArray(sr.settings)
                    ? (sr.settings as Record<string, unknown>)
                    : {};
                nextSnaps[yr] = {
                  ...sr,
                  settings: {
                    ...prevSet,
                    ...globalSettingsPatch,
                    ...(savedLeaderMerged || {}),
                    ...(savedBrandMerged || {}),
                  },
                };
              }
            }
            await saveYearStateToSupabase(client, {
              ...existingYs,
              yearSnapshots: nextSnaps,
            });
          }
        } catch {
          // Non-fatal if yearState row doesn't exist yet
        }
      }
      touchedTables.push("school_settings");
    }

    // ২. শ্রেণি ও শাখা ও বোর্ড বই ও এক্সট্রা অ্যাকটিভিটিস (+ একাডেমিক হাইড স্টেটাস)
    if (Array.isArray(removals.classes) && removals.classes.length) {
      await deleteIdsInChunks(client, "classes", removals.classes);
      touchedTables.push("classes");
      if (!Array.isArray(changes.classes)) {
        await removeClassesFromVisibilityInSupabase(client, removals.classes);
      }
    }
    if (Array.isArray(changes.classes)) {
      const clsList = changes.classes as Record<string, unknown>[];
      const clsRows = clsList.map((c, idx) => ({
        id: String(c.id || `cls-${idx + 1}`),
        name: String(c.name || ""),
        display_order: idx + 1,
        sections: String(c.sections || ""),
        room: String(c.room || ""),
        capacity: Number(c.capacity || 0),
        extra_activities: Array.isArray(c.extraActivities) ? c.extraActivities : [],
        updated_at: now,
      }));
      await upsertInChunks(client, "classes", clsRows);

      const touchedClassIds = clsRows.map((c) => c.id);
      if (touchedClassIds.length) {
        // Delete child rows for touched classes to avoid unique constraint conflicts on renames
        await client.from("class_sections").delete().in("class_id", touchedClassIds);
        await client.from("board_books").delete().in("class_id", touchedClassIds);
        await client.from("class_extra_activities").delete().in("class_id", touchedClassIds);

        const secRows: Record<string, unknown>[] = [];
        const bbRows: Record<string, unknown>[] = [];
        const eaRows: Record<string, unknown>[] = [];

        clsList.forEach((c, idx) => {
          const cid = String(c.id || `cls-${idx + 1}`);
          const cname = String(c.name || "");
          const secDetails = Array.isArray(c.sectionDetails)
            ? (c.sectionDetails as Record<string, unknown>[])
            : [];
          secDetails.forEach((sec, sIdx) => {
            secRows.push({
              id: `${cid}-sec-${sIdx + 1}`,
              class_id: cid,
              section_name: String(sec.name || ""),
              room_no: String(sec.room || ""),
              seat_capacity: Number(sec.capacity || 0),
              subjects: Array.isArray(sec.subjects) ? sec.subjects : null,
              updated_at: now,
            });
          });

          const bbooks = Array.isArray(c.boardBooks)
            ? (c.boardBooks as Record<string, unknown>[])
            : [];
          const seenBookKey = new Set<string>();
          bbooks.forEach((b, bIdx) => {
            const grp = String(b.group || "সাধারণ");
            const title = String(b.title || "").trim();
            if (!title) return;
            const k = `${grp}::${title}`;
            if (seenBookKey.has(k)) return;
            seenBookKey.add(k);
            bbRows.push({
              id: `${cid}-bb-${bIdx + 1}`,
              class_id: cid,
              class_name: cname,
              book_group: grp,
              title,
              display_order: bIdx + 1,
              updated_at: now,
            });
          });

          const acts = Array.isArray(c.extraActivities) ? (c.extraActivities as unknown[]) : [];
          const seenAct = new Set<string>();
          acts.forEach((a, aIdx) => {
            const title = String(a || "").trim();
            if (!title || seenAct.has(title)) return;
            seenAct.add(title);
            eaRows.push({
              id: `${cid}-ea-${aIdx + 1}`,
              class_id: cid,
              class_name: cname,
              title,
              display_order: aIdx + 1,
              updated_at: now,
            });
          });
        });

        await upsertInChunks(client, "class_sections", secRows);
        await upsertInChunks(client, "board_books", bbRows);
        await upsertInChunks(client, "class_extra_activities", eaRows);
      }
      await saveClassVisibilityFromClassesToSupabase(client, clsList);
      touchedTables.push("classes", "class_sections", "board_books", "class_extra_activities");
    }

    // ৩. বিষয়
    if (Array.isArray(removals.subjects) && removals.subjects.length) {
      await deleteIdsInChunks(client, "subjects", removals.subjects);
      touchedTables.push("subjects");
    }
    if (Array.isArray(changes.subjects)) {
      await upsertInChunks(
        client,
        "subjects",
        (changes.subjects as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          code: String(r.code || ""),
          classes: String(r.classes || "সব শ্রেণি"),
          book_group: String(r.group || "সাধারণ"),
          section: String(r.section || "সব শাখা"),
          updated_at: now,
        }))
      );
      touchedTables.push("subjects");
    }

    // ৪. খরচের ধরন
    if (canDeleteSlice("costTypes") && Array.isArray(removals.costTypes) && removals.costTypes.length) {
      await deleteIdsInChunks(client, "cost_types", removals.costTypes);
      touchedTables.push("cost_types");
    }
    if (canEditSlice("costTypes") && Array.isArray(changes.costTypes)) {
      await upsertInChunks(
        client,
        "cost_types",
        (changes.costTypes as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          amount: Number(r.amount || 0),
          is_custom: Boolean(r.isCustom),
          updated_at: now,
        }))
      );
      touchedTables.push("cost_types");
    }

    // ৫. শিক্ষার্থী (Deletion order: costs/history first or cascade handles it)
    if (Array.isArray(removals.students) && removals.students.length) {
      await deleteIdsInChunks(client, "students", removals.students);
      touchedTables.push("students");
    }
    if (Array.isArray(changes.students)) {
      await upsertInChunks(
        client,
        "students",
        (changes.students as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          cls: String(r.cls || ""),
          roll: Number(r.roll || 0),
          section: String(r.section || "ক"),
          guardian: String(r.guardian || ""),
          phone: String(r.phone || ""),
          payable: Number(r.payable || 0),
          paid: Number(r.paid || 0),
          photo: String(r.photo || ""),
          admission_date: String(r.admissionDate || ""),
          updated_at: now,
        }))
      );
      touchedTables.push("students");
    }

    // ৬. শিক্ষার্থীর বার্ষিক খরচ
    if (Array.isArray(removals.studentCosts) && removals.studentCosts.length) {
      await deleteIdsInChunks(client, "student_costs", removals.studentCosts);
      touchedTables.push("student_costs");
    }
    if (Array.isArray(changes.studentCosts)) {
      await upsertInChunks(
        client,
        "student_costs",
        (changes.studentCosts as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          student_id: String(r.studentId || ""),
          cost_type_id: String(r.costTypeId || ""),
          name: String(r.name || ""),
          amount: Number(r.amount || 0),
          paid: Number(r.paid || 0),
          updated_at: now,
        }))
      );
      touchedTables.push("student_costs");
    }

    // ৭. শিক্ষার্থীর পেমেন্ট হিস্টোরি
    if (Array.isArray(removals.paymentHistory) && removals.paymentHistory.length) {
      await deleteIdsInChunks(client, "student_payment_history", removals.paymentHistory);
      touchedTables.push("student_payment_history");
    }
    if (Array.isArray(changes.paymentHistory)) {
      await upsertInChunks(
        client,
        "student_payment_history",
        (changes.paymentHistory as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          student_id: String(r.studentId || ""),
          pay_date: String(r.date || ""),
          pay_time: String(r.time || ""),
          head: String(r.head || ""),
          amount: Number(r.amount || 0),
          note: String(r.note || ""),
          updated_at: now,
        }))
      );
      touchedTables.push("student_payment_history");
    }

    // ৮. শিক্ষক, নোটিশ, লাইব্রেরি, পরিবহন
    if (Array.isArray(removals.teachers) && removals.teachers.length) {
      await deleteIdsInChunks(client, "teachers", removals.teachers);
      await saveTeacherMetaToSupabase(client, [], removals.teachers);
      touchedTables.push("teachers");
    }
    if (Array.isArray(changes.teachers)) {
      const teacherRecs = changes.teachers as Record<string, unknown>[];
      const fullRows = teacherRecs.map((r) => ({
        id: String(r.id || ""),
        name: String(r.name || ""),
        teacher_code: String(r.teacherCode || ""),
        subject: String(r.subject || ""),
        designation: String(r.designation || ""),
        phone: String(r.phone || ""),
        email: String(r.email || ""),
        qualification: String(r.qualification || ""),
        join_date: String(r.joinDate || ""),
        monthly_salary: Number(r.monthlySalary || 0),
        monthly_allowance: Number(r.monthlyAllowance || 0),
        class_teacher_class: String(r.classTeacherClass || ""),
        class_teacher_section: String(r.classTeacherSection || ""),
        teaching_classes: Array.isArray(r.teachingClasses) ? r.teachingClasses : [],
        teaching_assignments: Array.isArray(r.teachingAssignments) ? r.teachingAssignments : [],
        salary_history: Array.isArray(r.salaryHistory) ? r.salaryHistory : [],
        blood_group: String(r.bloodGroup || ""),
        address: String(r.address || ""),
        status: String(r.status || "সক্রিয়"),
        photo: String(r.photo || ""),
        updated_at: now,
      }));
      try {
        await upsertInChunks(client, "teachers", fullRows);
      } catch (tErr) {
        if (!isSchemaMissingError(tErr)) throw tErr;
        await upsertInChunks(
          client,
          "teachers",
          teacherRecs.map((r) => ({
            id: String(r.id || ""),
            name: String(r.name || ""),
            subject: String(r.subject || ""),
            phone: String(r.phone || ""),
            qualification: String(r.qualification || ""),
            photo: String(r.photo || ""),
            updated_at: now,
          }))
        );
      }
      await saveTeacherMetaToSupabase(client, teacherRecs, []);
      touchedTables.push("teachers");
    }

    if (Array.isArray(removals.notices) && removals.notices.length) {
      await deleteIdsInChunks(client, "notices", removals.notices);
      touchedTables.push("notices");
    }
    if (Array.isArray(changes.notices)) {
      await upsertInChunks(
        client,
        "notices",
        (changes.notices as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          body: joinEncodedLink(r.body, r.linkUrl, 4000),
          date: String(r.date || ""),
          updated_at: now,
        }))
      );
      touchedTables.push("notices");
    }

    if (Array.isArray(removals.books) && removals.books.length) {
      await deleteIdsInChunks(client, "books", removals.books);
      touchedTables.push("books");
    }
    if (Array.isArray(changes.books)) {
      await upsertInChunks(
        client,
        "books",
        (changes.books as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          author: String(r.author || ""),
          copies: Number(r.copies || 1),
          updated_at: now,
        }))
      );
      touchedTables.push("books");
    }

    if (Array.isArray(removals.loans) && removals.loans.length) {
      await deleteIdsInChunks(client, "book_loans", removals.loans);
      touchedTables.push("book_loans");
    }
    if (Array.isArray(changes.loans)) {
      await upsertInChunks(
        client,
        "book_loans",
        (changes.loans as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          book_id: String(r.bookId || ""),
          student_id: String(r.studentId || ""),
          loan_date: String(r.date || ""),
          returned: Boolean(r.returned),
          updated_at: now,
        }))
      );
      touchedTables.push("book_loans");
    }

    if (Array.isArray(removals.routes) && removals.routes.length) {
      await deleteIdsInChunks(client, "transport_routes", removals.routes);
      touchedTables.push("transport_routes");
    }
    if (Array.isArray(changes.routes)) {
      await upsertInChunks(
        client,
        "transport_routes",
        (changes.routes as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          vehicle: String(r.vehicle || ""),
          driver: String(r.driver || ""),
          stops: String(r.stops || ""),
          updated_at: now,
        }))
      );
      touchedTables.push("transport_routes");
    }

    // ৯. মিডিয়া মেটাডাটা
    if (Array.isArray(removals.media) && removals.media.length) {
      await deleteIdsInChunks(client, "school_media", removals.media);
      touchedTables.push("school_media");
    }
    if (Array.isArray(changes.media)) {
      await upsertInChunks(
        client,
        "school_media",
        (changes.media as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          media_type: r.mediaType === "video" ? "video" : "photo",
          category: String(r.category || "গ্যালারি"),
          file_url: String(r.fileUrl || ""),
          storage_path: String(r.storagePath || ""),
          description: joinEncodedLink(r.description, r.linkUrl, 400),
          updated_at: now,
        }))
      );
      touchedTables.push("school_media");
    }

    // ৯.৫ মাস্টার ক্লাস রুটিন
    if (changes.routine && typeof changes.routine === "object") {
      await saveRoutineToSupabase(client, changes.routine as Record<string, unknown>);
      touchedTables.push("office_docs");
    }

    // ৯.৫৫ পরীক্ষার সীট প্লান ও পরীক্ষার রুটিন
    const incomingExamSeatPlans =
      (changes.examSeatPlans && typeof changes.examSeatPlans === "object"
        ? changes.examSeatPlans
        : null) ||
      (changes.settings &&
      typeof changes.settings === "object" &&
      (changes.settings as Record<string, unknown>).examSeatPlans &&
      typeof (changes.settings as Record<string, unknown>).examSeatPlans === "object"
        ? (changes.settings as Record<string, unknown>).examSeatPlans
        : null);
    if (incomingExamSeatPlans && typeof incomingExamSeatPlans === "object") {
      await saveExamSeatPlansToSupabase(client, incomingExamSeatPlans as Record<string, unknown>);
      touchedTables.push("office_docs");
    }

    // ৯.৬ শিক্ষাবর্ষ ও মাল্টি-ইয়ার আর্কাইভ (শুধুমাত্র মাস্টার অ্যাডমিন/ডেভেলপার সম্পূর্ণ আর্কাইভ সেভ করতে পারবেন)
    if (options.isMaster && changes.yearState && typeof changes.yearState === "object") {
      const incomingYs = changes.yearState as Record<string, unknown>;
      await saveYearStateToSupabase(client, incomingYs);
      const snaps =
        incomingYs.yearSnapshots && typeof incomingYs.yearSnapshots === "object"
          ? (incomingYs.yearSnapshots as Record<string, Record<string, unknown>>)
          : {};
      const snap2026 = snaps["2026"];
      if (snap2026 && (snap2026.seed2026Done === true || snap2026._userModified2026 === true)) {
        await client.from("office_docs").upsert(
          {
            id: SEED_2026_MARKER_ID,
            title: "2026 Full Info 10x Seed Marker",
            category: "__system_seed__",
            doc_date: now.slice(0, 10),
            note: JSON.stringify({ seededAt: now, userModified: true }),
            updated_at: now,
          },
          { onConflict: "id" }
        );
        seed2026CompletedInMem = true;
      }
      touchedTables.push("office_docs");
    }

    // ৯.৭ প্রশ্ন ব্যাংক (শিক্ষক আপলোড -> পেন্ডিং; মাস্টার অ্যাডমিন অ্যাপ্রুভ / ডিসঅ্যাপ্রুভ / ডিলিট)
    if (Array.isArray(changes.questionBank)) {
      const prevItems = await loadQuestionBankFromSupabase(client);
      const prevMap = new Map<string, Record<string, unknown>>();
      for (const p of prevItems) {
        if (p && p.id) prevMap.set(String(p.id), p);
      }
      const incoming = changes.questionBank as Record<string, unknown>[];
      let nextItems: Record<string, unknown>[];
      if (options.isMaster) {
        nextItems = incoming.filter((x) => x && typeof x === "object" && x.id);
        const nextIds = new Set(nextItems.map((x) => String(x.id)));
        const deletedPaths = prevItems
          .filter((p) => p && p.id && !nextIds.has(String(p.id)) && typeof p.storagePath === "string" && p.storagePath)
          .map((p) => String(p.storagePath));
        if (deletedPaths.length > 0) {
          await client.storage.from(STORAGE_BUCKET).remove(deletedPaths).catch(() => {});
        }
      } else {
        const allowDelete = canDeleteSlice("questionBank");
        const nextIds = new Set<string>();
        const sanitized: Record<string, unknown>[] = [];
        for (const raw of incoming) {
          if (!raw || typeof raw !== "object" || !raw.id) continue;
          const id = String(raw.id);
          nextIds.add(id);
          const existing = prevMap.get(id);
          if (existing && (existing.status === "approved" || existing.status === "disapproved")) {
            const replacedFile =
              String(raw.uploadedAt || "") !== String(existing.uploadedAt || "") ||
              String(raw.fileName || "") !== String(existing.fileName || "");
            if (replacedFile && existing.status === "disapproved") {
              sanitized.push({
                ...raw,
                status: "pending",
                reviewedBy: "",
                reviewedAt: "",
                reviewNote: "",
              });
            } else {
              sanitized.push(existing);
            }
          } else {
            sanitized.push({
              ...raw,
              status: "pending",
              reviewedBy: "",
              reviewedAt: "",
              reviewNote: "",
            });
          }
        }
        if (allowDelete) {
          const deletedPaths = prevItems
            .filter((p) => p && p.id && !nextIds.has(String(p.id)) && typeof p.storagePath === "string" && p.storagePath)
            .map((p) => String(p.storagePath));
          if (deletedPaths.length > 0) {
            await client.storage.from(STORAGE_BUCKET).remove(deletedPaths).catch(() => {});
          }
        } else {
          for (const prevItem of prevItems) {
            const pid = String(prevItem?.id || "");
            if (pid && !nextIds.has(pid)) {
              sanitized.push(prevItem);
            }
          }
        }
        nextItems = sanitized;
      }
      await saveQuestionBankToSupabase(client, nextItems);
      touchedTables.push("office_docs");
    }

    // ৯.৭বি আর্থিক হিসাব ড্যাশবোর্ড (শিক্ষার্থী আয়/ব্যয়, অফিস আয়/ব্যয় ও পরিবহণ আয়/ব্যয়)
    if (canEditSlice("financialAccounts") && Array.isArray(changes.financialAccounts)) {
      const prevFin = await loadFinancialAccountsFromSupabase(client);
      const prevById = new Map<string, Record<string, unknown>>();
      for (const p of prevFin) {
        if (p && p.id) prevById.set(String(p.id), p);
      }
      const nextFin: Record<string, unknown>[] = [];
      for (const rawItem of changes.financialAccounts as Record<string, unknown>[]) {
        if (!rawItem || typeof rawItem !== "object" || !rawItem.id || !rawItem.title) continue;
        const item = { ...rawItem };
        const prevItem = prevById.get(String(item.id));
        const rawUrl = typeof item.voucherUrl === "string" ? item.voucherUrl.trim() : "";
        if (rawUrl.startsWith("data:")) {
          const uploaded = await uploadRecruitmentAssetToSupabase(rawUrl, "certificates", true);
          if (uploaded.url) {
            item.voucherUrl = uploaded.url;
            item.voucherStoragePath = uploaded.storagePath || "";
          }
        } else if (!rawUrl) {
          delete item.voucherStoragePath;
        } else if (prevItem && prevItem.voucherUrl === rawUrl && typeof prevItem.voucherStoragePath === "string" && prevItem.voucherStoragePath) {
          item.voucherStoragePath = prevItem.voucherStoragePath;
        }
        nextFin.push(item);
      }
      if (!canDeleteSlice("financialAccounts")) {
        const nextIds = new Set(nextFin.map((x) => String(x.id)));
        for (const p of prevFin) {
          if (p && p.id && !nextIds.has(String(p.id))) {
            nextFin.push(p);
            nextIds.add(String(p.id));
          }
        }
      }
      const keepPaths = new Set(
        nextFin
          .map((x) => (typeof x.voucherStoragePath === "string" ? x.voucherStoragePath : ""))
          .filter(Boolean)
      );
      const removedVoucherPaths = prevFin
        .map((p) => (p && typeof p.voucherStoragePath === "string" ? p.voucherStoragePath : ""))
        .filter((sp) => sp && !keepPaths.has(sp));
      if (removedVoucherPaths.length > 0) {
        await deleteRecruitmentStorageFilesFromSupabase(removedVoucherPaths).catch(() => {});
      }
      await saveFinancialAccountsToSupabase(client, nextFin);
      touchedTables.push("office_docs");
    }

    // ৯.৮ প্রতিষ্ঠানের সার্কুলার (অ্যাডমিন/স্টাফ আপলোড -> হোমপেজের হেডার "সার্কুলার" বাটনে লাইভ প্রদর্শন)
    if (canEditSlice("circulars") && Array.isArray(changes.circulars)) {
      const prevCirculars = await loadCircularsFromSupabase(client);
      let nextCirculars = (changes.circulars as Record<string, unknown>[]).filter(
        (x) => x && typeof x === "object" && x.id && x.title
      );
      const nextIds = new Set(nextCirculars.map((x) => String(x.id)));
      if (!canDeleteSlice("circulars")) {
        for (const p of prevCirculars) {
          if (p && p.id && !nextIds.has(String(p.id))) {
            nextCirculars.push(p);
            nextIds.add(String(p.id));
          }
        }
      } else {
        const deletedPaths = prevCirculars
          .filter((p) => p && p.id && !nextIds.has(String(p.id)) && typeof p.storagePath === "string" && p.storagePath)
          .map((p) => String(p.storagePath));
        if (deletedPaths.length > 0) {
          await client.storage.from(STORAGE_BUCKET).remove(deletedPaths).catch(() => {});
        }
      }
      await saveCircularsToSupabase(client, nextCirculars);
      touchedTables.push("office_docs");
    }

    // ৯.৯ দৈনিক বাড়ির কাজ (শিক্ষক/অ্যাডমিন আপলোড -> হেডারের "বাড়ির কাজ" বাটনে শিক্ষার্থী দেখতে ও ডাউনলোড করতে পারবে)
    if (canEditSlice("homework") && Array.isArray(changes.homework)) {
      const prevHomework = await loadHomeworkFromSupabase(client);
      let nextHomework = (changes.homework as Record<string, unknown>[]).filter(
        (x) =>
          x &&
          typeof x === "object" &&
          x.id &&
          x.cls &&
          x.date &&
          x.subject
      );
      const nextIds = new Set(nextHomework.map((x) => String(x.id)));
      if (!canDeleteSlice("homework")) {
        for (const p of prevHomework) {
          if (p && p.id && !nextIds.has(String(p.id))) {
            nextHomework.push(p);
            nextIds.add(String(p.id));
          }
        }
      } else {
        const deletedPaths = prevHomework
          .filter((p) => p && p.id && !nextIds.has(String(p.id)) && typeof p.storagePath === "string" && p.storagePath)
          .map((p) => String(p.storagePath));
        if (deletedPaths.length > 0) {
          await client.storage.from(STORAGE_BUCKET).remove(deletedPaths).catch(() => {});
        }
      }
      await saveHomeworkToSupabase(client, nextHomework);
      touchedTables.push("office_docs");
    }

    // ৯.১০ আমাদের অর্জনসমূহ ও গ্যালারি (অ্যাডমিন/স্টাফ আপলোড -> হেডারের "আমাদের অর্জনসমূহ" বাটনে লাইভ প্রদর্শন)
    if (canEditSlice("achievements") && Array.isArray(changes.achievements)) {
      const prevAch = await loadAchievementsFromSupabase(client);
      const isSafeImgUrl = (val: unknown): string => {
        if (typeof val !== "string") return "";
        const s = val.trim();
        if (/^https?:\/\//i.test(s)) return s;
        if (/^data:image\/(jpeg|jpg|png|webp|gif);/i.test(s)) return s;
        return "";
      };
      const nextAch = (changes.achievements as Record<string, unknown>[])
        .filter((x) => x && typeof x === "object" && x.id && x.title)
        .map((x) => ({
          ...x,
          id: String(x.id),
          year: String(x.year || ""),
          category: String(x.category || "result"),
          title: String(x.title || ""),
          awardLevel: String(x.awardLevel || ""),
          date: String(x.date || ""),
          description: String(x.description || ""),
          photos: Array.isArray(x.photos)
            ? (x.photos as Record<string, unknown>[])
                .filter((ph) => ph && typeof ph === "object")
                .map((ph) => ({
                  id: String(ph.id || ""),
                  fileName: String(ph.fileName || ""),
                  mimeType: String(ph.mimeType || "image/jpeg"),
                  fileSize: Number(ph.fileSize || 0),
                  caption: String(ph.caption || ""),
                  fileUrl: isSafeImgUrl(ph.fileUrl),
                  storagePath: String(ph.storagePath || ""),
                  fileDataUrl: isSafeImgUrl(ph.fileDataUrl),
                  hasAttachment: Boolean(isSafeImgUrl(ph.fileUrl) || isSafeImgUrl(ph.fileDataUrl)),
                }))
            : [],
        }));
      const nextIds = new Set(nextAch.map((x) => String(x.id)));
      if (!canDeleteSlice("achievements")) {
        for (const prevItem of prevAch) {
          if (prevItem && prevItem.id && !nextIds.has(String(prevItem.id))) {
            nextAch.push(prevItem as typeof nextAch[number]);
            nextIds.add(String(prevItem.id));
          }
        }
      } else {
        const keptPaths = new Set<string>();
        for (const item of nextAch) {
          for (const ph of item.photos) {
            if (ph.storagePath) keptPaths.add(ph.storagePath);
          }
        }
        const deletedPaths: string[] = [];
        for (const prevItem of prevAch) {
          if (Array.isArray(prevItem.photos)) {
            for (const ph of prevItem.photos as Record<string, unknown>[]) {
              const sp = typeof ph?.storagePath === "string" ? ph.storagePath : "";
              if (sp && !keptPaths.has(sp)) deletedPaths.push(sp);
            }
          }
        }
        if (deletedPaths.length > 0) {
          await client.storage.from(STORAGE_BUCKET).remove(deletedPaths).catch(() => {});
        }
      }
      await saveAchievementsToSupabase(client, nextAch);
      touchedTables.push("office_docs");
    }

    if (Array.isArray(changes.recruitmentApplications)) {
      await saveRecruitmentApplicationsToSupabase(
        changes.recruitmentApplications as RecruitmentApplicationEntry[]
      );
      touchedTables.push("office_docs");
    }

    // ১০. হাজিরা ও ফলাফল
    if (canDeleteSlice("attendance") && Array.isArray(removals.attendance) && removals.attendance.length) {
      await deleteIdsInChunks(client, "attendance", removals.attendance);
      touchedTables.push("attendance");
    }
    if (changes.attendance && typeof changes.attendance === "object") {
      const attObj = changes.attendance as Record<string, Record<string, string>>;
      const timesObj = (changes.attendanceTimes && typeof changes.attendanceTimes === "object"
        ? changes.attendanceTimes
        : {}) as Record<string, string>;
      const leavesObj = (changes.attendanceLeaveTimes && typeof changes.attendanceLeaveTimes === "object"
        ? changes.attendanceLeaveTimes
        : {}) as Record<string, string>;
      const attRows: Record<string, unknown>[] = [];
      for (const [attKey, stuMap] of Object.entries(attObj)) {
        const sep = attKey.indexOf("|");
        if (sep <= 0 || !stuMap || typeof stuMap !== "object") continue;
        const attDate = attKey.slice(0, sep);
        const cls = attKey.slice(sep + 1);
        for (const [sid, status] of Object.entries(stuMap)) {
          const rawScan = String(timesObj[`${attDate}|${sid}`] || "");
          const rawLeave = String(leavesObj[`${attDate}|${sid}`] || "");
          const packedScanTime = rawLeave ? `${rawScan}||LEAVE:${rawLeave}` : rawScan;
          attRows.push({
            id: `${attDate}|${sid}`,
            att_date: attDate,
            cls,
            student_id: sid,
            status: String(status || "P"),
            scan_time: packedScanTime,
            updated_at: now,
          });
        }
      }
      await upsertInChunks(client, "attendance", attRows);
      touchedTables.push("attendance");
    }

    if (canDeleteSlice("results") && Array.isArray(removals.results) && removals.results.length) {
      await deleteIdsInChunks(client, "results", removals.results);
      touchedTables.push("results");
    }
    if (changes.results && typeof changes.results === "object") {
      const resObj = changes.results as Record<string, Record<string, unknown>>;
      const resRows = Object.entries(resObj).map(([sid, marks]) => ({
        id: `res-${sid}`,
        student_id: sid,
        marks: marks || {},
        updated_at: now,
      }));
      await upsertInChunks(client, "results", resRows);
      touchedTables.push("results");
    }

    if (canEditSlice("studentFeePayments") && Array.isArray(changes.studentFeePayments)) {
      const prevPays = await loadStudentFeePaymentsFromSupabase();
      const nextPays = (changes.studentFeePayments as Record<string, unknown>[]).filter(
        (x) => x && typeof x === "object" && x.id
      );
      if (!canDeleteSlice("studentFeePayments")) {
        const nextIds = new Set(nextPays.map((x) => String(x.id)));
        for (const p of prevPays) {
          if (p && p.id && !nextIds.has(String(p.id))) {
            nextPays.push(p as Record<string, unknown>);
            nextIds.add(String(p.id));
          }
        }
      }
      await saveStudentFeePaymentsToSupabase(nextPays as StudentFeePaymentEntry[]);
      touchedTables.push("office_docs");
    }

    // ১১. ভর্তি ও অফিস মডিউল (অনুমতি সাপেক্ষে)
    if (canDeleteSlice("admissions") && Array.isArray(removals.admissions) && removals.admissions.length) {
      await deleteIdsInChunks(client, "admissions", removals.admissions);
      const curAdmMap = await loadAdmissionDetailsMapFromSupabase(client);
      const curAuthMap = await loadStudentAuthMapFromSupabase();
      const pathsToDelete: string[] = [];
      let changedMap = false;
      let changedAuth = false;
      for (const rid of removals.admissions) {
        const key = String(rid || "").trim();
        const prevMeta = key ? curAdmMap[key] : undefined;
        if (prevMeta) {
          if (typeof prevMeta.birthCertificateStoragePath === "string" && prevMeta.birthCertificateStoragePath) {
            pathsToDelete.push(prevMeta.birthCertificateStoragePath);
          }
          if (typeof prevMeta.studentPhotoStoragePath === "string" && prevMeta.studentPhotoStoragePath) {
            pathsToDelete.push(prevMeta.studentPhotoStoragePath);
          }
          if (typeof prevMeta.paymentReceiptStoragePath === "string" && prevMeta.paymentReceiptStoragePath) {
            pathsToDelete.push(prevMeta.paymentReceiptStoragePath);
          }
          delete curAdmMap[key];
          changedMap = true;
        }
        for (const [uidKey, cred] of Object.entries(curAuthMap)) {
          if (cred && cred.admissionId === key) {
            delete curAuthMap[uidKey];
            changedAuth = true;
          }
        }
      }
      if (pathsToDelete.length > 0) {
        await client.storage.from(STORAGE_BUCKET).remove(pathsToDelete).catch(() => {});
      }
      if (changedMap) {
        await saveAdmissionDetailsMapToSupabase(client, curAdmMap);
      }
      if (changedAuth) {
        await saveStudentAuthMapToSupabase(curAuthMap);
      }
      touchedTables.push("admissions", "office_docs");
    }
    if (canEditSlice("admissions") && Array.isArray(changes.admissions)) {
      const admRows = changes.admissions as Record<string, unknown>[];
      await upsertInChunks(
        client,
        "admissions",
        admRows.map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          cls: String(r.cls || ""),
          section: String(r.section || "ক"),
          guardian: String(r.guardian || ""),
          phone: String(r.phone || ""),
          address: String(r.address || ""),
          status: String(r.status || "pending"),
          apply_date: String(r.date || ""),
          updated_at: now,
        }))
      );
      const curAdmMap = await loadAdmissionDetailsMapFromSupabase(client);
      const curAuthMap = await loadStudentAuthMapFromSupabase();
      let mapDirty = false;
      let authDirty = false;
      for (const r of admRows) {
        const id = String(r.id || "").trim();
        if (!id) continue;
        const meta = extractAdmissionMeta(r);
        if (Object.values(meta).some((v) => Boolean(v))) {
          curAdmMap[id] = { ...(curAdmMap[id] || {}), ...meta };
          mapDirty = true;
        }
        const stuUid = String(meta.studentUserId || "").trim().toUpperCase();
        if (stuUid && curAuthMap[stuUid]) {
          curAuthMap[stuUid] = {
            ...curAuthMap[stuUid],
            admissionId: id,
            linkedStudentId: String(meta.linkedStudentId || curAuthMap[stuUid].linkedStudentId || ""),
            name: String(r.name || curAuthMap[stuUid].name || ""),
            cls: String(r.cls || curAuthMap[stuUid].cls || ""),
            section: String(r.section || curAuthMap[stuUid].section || ""),
            year: String(meta.year || curAuthMap[stuUid].year || ""),
          };
          authDirty = true;
        }
      }
      if (mapDirty) {
        await saveAdmissionDetailsMapToSupabase(client, curAdmMap);
      }
      if (authDirty) {
        await saveStudentAuthMapToSupabase(curAuthMap);
      }
      touchedTables.push("admissions", "office_docs");
    }

    if (canDeleteSlice("departments") && Array.isArray(removals.departments) && removals.departments.length) {
      await deleteIdsInChunks(client, "departments", removals.departments);
      touchedTables.push("departments");
    }
    if (canEditSlice("departments") && Array.isArray(changes.departments)) {
      await upsertInChunks(
        client,
        "departments",
        (changes.departments as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          head: String(r.head || ""),
          note: String(r.note || ""),
          updated_at: now,
        }))
      );
      touchedTables.push("departments");
    }

    if (canDeleteSlice("employees") && Array.isArray(removals.employees) && removals.employees.length) {
      await deleteIdsInChunks(client, "employees", removals.employees);
      touchedTables.push("employees");
    }
    if (canEditSlice("employees") && Array.isArray(changes.employees)) {
      await upsertInChunks(
        client,
        "employees",
        (changes.employees as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          name: String(r.name || ""),
          dept: String(r.dept || ""),
          designation: String(r.designation || ""),
          phone: String(r.phone || ""),
          email: String(r.email || ""),
          salary: Number(r.salary || 0),
          join_date: String(r.joinDate || ""),
          status: String(r.status || "সক্রিয়"),
          updated_at: now,
        }))
      );
      touchedTables.push("employees");
    }

    if (
      canEditSlice("officeAttendance") &&
      ((changes.officeAttendance && typeof changes.officeAttendance === "object") ||
        (changes.officeAttendanceTimes && typeof changes.officeAttendanceTimes === "object") ||
        (changes.officeAttendanceLeaveTimes && typeof changes.officeAttendanceLeaveTimes === "object"))
    ) {
      const oa =
        changes.officeAttendance && typeof changes.officeAttendance === "object"
          ? (changes.officeAttendance as Record<string, Record<string, string>>)
          : {};
      const validEmpIds = new Set<string>();
      const empIdRes = await fetchAllRows(client, "employees", "id", "id").catch(() => ({ rows: [] as Record<string, unknown>[] }));
      for (const er of empIdRes.rows) {
        const eid = String(er.id || "").trim();
        if (eid) validEmpIds.add(eid);
      }
      const rows: Record<string, unknown>[] = [];
      for (const [dt, empMap] of Object.entries(oa)) {
        if (!empMap || typeof empMap !== "object") continue;
        for (const [eid, st] of Object.entries(empMap)) {
          if (!validEmpIds.has(eid)) continue;
          rows.push({
            id: `${dt}|${eid}`,
            att_date: dt,
            emp_id: eid,
            status: String(st || "P"),
            updated_at: now,
          });
        }
      }
      if (rows.length > 0) {
        await upsertInChunks(client, "office_attendance", rows);
        touchedTables.push("office_attendance");
      }

      // Persist unified Teacher + Staff attendance, scan times, and leave times in office_docs
      const { data: existingDoc } = await client
        .from("office_docs")
        .select("note")
        .eq("id", "__office_staff_attendance_v1__")
        .maybeSingle();
      let mergedDoc: {
        officeAttendance: Record<string, Record<string, string>>;
        officeAttendanceTimes: Record<string, string>;
        officeAttendanceLeaveTimes: Record<string, string>;
      } = {
        officeAttendance: {},
        officeAttendanceTimes: {},
        officeAttendanceLeaveTimes: {},
      };
      if (existingDoc && typeof existingDoc.note === "string") {
        try {
          const parsed = JSON.parse(existingDoc.note) as Record<string, unknown>;
          if (parsed && typeof parsed === "object") {
            if (parsed.officeAttendance && typeof parsed.officeAttendance === "object") {
              mergedDoc.officeAttendance = parsed.officeAttendance as Record<string, Record<string, string>>;
            }
            if (parsed.officeAttendanceTimes && typeof parsed.officeAttendanceTimes === "object") {
              mergedDoc.officeAttendanceTimes = parsed.officeAttendanceTimes as Record<string, string>;
            }
            if (parsed.officeAttendanceLeaveTimes && typeof parsed.officeAttendanceLeaveTimes === "object") {
              mergedDoc.officeAttendanceLeaveTimes = parsed.officeAttendanceLeaveTimes as Record<string, string>;
            }
          }
        } catch {
          // Reset malformed doc
        }
      }
      for (const [dt, m] of Object.entries(oa)) {
        if (!m || typeof m !== "object") continue;
        mergedDoc.officeAttendance[dt] = { ...(mergedDoc.officeAttendance[dt] || {}), ...m };
      }
      if (changes.officeAttendanceTimes && typeof changes.officeAttendanceTimes === "object") {
        mergedDoc.officeAttendanceTimes = changes.officeAttendanceTimes as Record<string, string>;
      }
      if (changes.officeAttendanceLeaveTimes && typeof changes.officeAttendanceLeaveTimes === "object") {
        mergedDoc.officeAttendanceLeaveTimes = changes.officeAttendanceLeaveTimes as Record<string, string>;
      }
      await client.from("office_docs").upsert(
        {
          id: "__office_staff_attendance_v1__",
          title: "Office Teacher & Staff Attendance Records",
          category: "__system_office_attendance__",
          doc_date: now.slice(0, 10),
          note: JSON.stringify(mergedDoc),
          updated_at: now,
        },
        { onConflict: "id" }
      );
      touchedTables.push("office_docs");
    }

    if (canDeleteSlice("leaves") && Array.isArray(removals.leaves) && removals.leaves.length) {
      await deleteIdsInChunks(client, "leaves", removals.leaves);
      touchedTables.push("leaves");
    }
    if (canEditSlice("leaves") && Array.isArray(changes.leaves)) {
      await upsertInChunks(
        client,
        "leaves",
        (changes.leaves as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          emp_id: String(r.empId || ""),
          type: String(r.type || ""),
          from_date: String(r.from || ""),
          to_date: String(r.to || ""),
          reason: String(r.reason || ""),
          status: String(r.status || "pending"),
          updated_at: now,
        }))
      );
      touchedTables.push("leaves");
    }

    if (canDeleteSlice("payroll") && Array.isArray(removals.payroll) && removals.payroll.length) {
      await deleteIdsInChunks(client, "payroll", removals.payroll);
      touchedTables.push("payroll");
    }
    if (canEditSlice("payroll") && Array.isArray(changes.payroll)) {
      await upsertInChunks(
        client,
        "payroll",
        (changes.payroll as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          emp_id: String(r.empId || ""),
          month: String(r.month || ""),
          basic: Number(r.basic || 0),
          allowance: Number(r.allowance || 0),
          deduction: Number(r.deduction || 0),
          updated_at: now,
        }))
      );
      touchedTables.push("payroll");
    }
    const hasPayrollRemovals = canDeleteSlice("payroll") && Array.isArray(removals.payroll) && removals.payroll.length > 0;
    const hasPayrollChanges = canEditSlice("payroll") && Array.isArray(changes.payroll);
    const hasAdvanceChanges =
      (canEditSlice("payroll") || canEditSlice("salaryAdvances")) &&
      Array.isArray(changes.salaryAdvances);
    if (hasPayrollRemovals || hasPayrollChanges || hasAdvanceChanges) {
      const { data: existingPM } = await client
        .from("office_docs")
        .select("note")
        .eq("id", "__office_payroll_meta_v1__")
        .maybeSingle();
      let mergedPM: {
        salaryAdvances: Record<string, unknown>[];
        payrollMetaById: Record<string, Record<string, unknown>>;
      } = { salaryAdvances: [], payrollMetaById: {} };
      if (existingPM && typeof existingPM.note === "string") {
        try {
          const parsed = JSON.parse(existingPM.note) as Record<string, unknown>;
          if (parsed && typeof parsed === "object") {
            if (Array.isArray(parsed.salaryAdvances)) {
              mergedPM.salaryAdvances = parsed.salaryAdvances as Record<string, unknown>[];
            }
            if (parsed.payrollMetaById && typeof parsed.payrollMetaById === "object") {
              mergedPM.payrollMetaById = parsed.payrollMetaById as Record<string, Record<string, unknown>>;
            }
          }
        } catch {
          // Reset malformed doc
        }
      }
      if (hasPayrollRemovals) {
        for (const remId of removals.payroll as unknown[]) {
          delete mergedPM.payrollMetaById[String(remId || "")];
        }
      }
      if (hasPayrollChanges) {
        for (const row of changes.payroll as Record<string, unknown>[]) {
          const pid = String(row.id || "");
          if (!pid) continue;
          const extra: Record<string, unknown> = {};
          if (row.baseBasic !== undefined) extra.baseBasic = Number(row.baseBasic || 0);
          if (row.incrementPct !== undefined) extra.incrementPct = Number(row.incrementPct || 0);
          if (row.incrementAmt !== undefined) extra.incrementAmt = Number(row.incrementAmt || 0);
          if (row.incrementedBasic !== undefined) extra.incrementedBasic = Number(row.incrementedBasic || 0);
          if (row.advanceSalary !== undefined) extra.advanceSalary = Number(row.advanceSalary || 0);
          if (row.restBasic !== undefined) extra.restBasic = Number(row.restBasic || 0);
          if (row.totalSalary !== undefined) extra.totalSalary = Number(row.totalSalary || 0);
          if (row.netPay !== undefined) extra.netPay = Number(row.netPay || 0);
          if (row.deductionBreakdown && typeof row.deductionBreakdown === "object") {
            extra.deductionBreakdown = row.deductionBreakdown;
          }
          if (row.allowanceBreakdown && typeof row.allowanceBreakdown === "object") {
            extra.allowanceBreakdown = row.allowanceBreakdown;
          }
          if (Array.isArray(row.deductedAdvanceIds)) {
            extra.deductedAdvanceIds = row.deductedAdvanceIds.map(String);
          }
          mergedPM.payrollMetaById[pid] = extra;
        }
      }
      if (hasAdvanceChanges) {
        mergedPM.salaryAdvances = changes.salaryAdvances as Record<string, unknown>[];
      }
      await client.from("office_docs").upsert(
        {
          id: "__office_payroll_meta_v1__",
          title: "Office Payroll Breakdowns & Salary Advances",
          category: "__system_payroll_meta__",
          doc_date: now.slice(0, 10),
          note: JSON.stringify(mergedPM),
          updated_at: now,
        },
        { onConflict: "id" }
      );
      touchedTables.push("office_docs");
    }

    if (canDeleteSlice("tasks") && Array.isArray(removals.tasks) && removals.tasks.length) {
      await deleteIdsInChunks(client, "tasks", removals.tasks);
      touchedTables.push("tasks");
    }
    if (canEditSlice("tasks") && Array.isArray(changes.tasks)) {
      await upsertInChunks(
        client,
        "tasks",
        (changes.tasks as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          emp_id: String(r.empId || ""),
          due: String(r.due || ""),
          priority: String(r.priority || "মাঝারি"),
          status: String(r.status || "চলমান"),
          updated_at: now,
        }))
      );
      touchedTables.push("tasks");
    }

    const hasExpRemovals = canDeleteSlice("expenses") && Array.isArray(removals.expenses) && removals.expenses.length > 0;
    const hasExpChanges = canEditSlice("expenses") && Array.isArray(changes.expenses);
    if (hasExpRemovals) {
      await deleteIdsInChunks(client, "expenses", removals.expenses);
      touchedTables.push("expenses");
    }
    if (hasExpChanges) {
      await upsertInChunks(
        client,
        "expenses",
        (changes.expenses as Record<string, unknown>[]).map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          category: String(r.category || ""),
          amount: Number(r.amount || 0),
          exp_date: String(r.date || ""),
          note: String(r.note || ""),
          updated_at: now,
        }))
      );
      touchedTables.push("expenses");
    }
    if (hasExpRemovals || hasExpChanges) {
      const { data: existingEV } = await client
        .from("office_docs")
        .select("note")
        .eq("id", "__office_expense_vouchers_v1__")
        .maybeSingle();
      let voucherById: Record<string, { url: string; name: string; mimeType: string; storagePath?: string }> = {};
      if (existingEV && typeof existingEV.note === "string") {
        try {
          const parsed = JSON.parse(existingEV.note) as Record<string, unknown>;
          if (parsed && typeof parsed === "object" && parsed.voucherById && typeof parsed.voucherById === "object") {
            voucherById = parsed.voucherById as Record<string, { url: string; name: string; mimeType: string; storagePath?: string }>;
          }
        } catch {
          voucherById = {};
        }
      }
      let evDirty = false;
      const removedStoragePaths: string[] = [];
      if (hasExpRemovals) {
        for (const remId of removals.expenses as unknown[]) {
          const key = String(remId || "");
          if (key && voucherById[key]) {
            if (voucherById[key].storagePath) removedStoragePaths.push(String(voucherById[key].storagePath));
            delete voucherById[key];
            evDirty = true;
          }
        }
      }
      if (hasExpChanges) {
        for (const row of changes.expenses as Record<string, unknown>[]) {
          const eid = String(row.id || "");
          if (!eid) continue;
          const rawUrl = typeof row.voucherUrl === "string" ? row.voucherUrl.trim() : "";
          const rawName = typeof row.voucherName === "string" ? row.voucherName.trim().slice(0, 140) : "";
          const rawMime = typeof row.voucherMimeType === "string" ? row.voucherMimeType.trim().slice(0, 64) : "";
          if (!rawUrl) {
            if (row.voucherUrl !== undefined && voucherById[eid]) {
              if (voucherById[eid].storagePath) removedStoragePaths.push(String(voucherById[eid].storagePath));
              delete voucherById[eid];
              evDirty = true;
            }
            continue;
          }
          // Skip if unchanged existing URL
          if (voucherById[eid] && voucherById[eid].url === rawUrl && voucherById[eid].name === rawName) {
            continue;
          }
          let storedUrl = rawUrl;
          let storagePath = "";
          if (rawUrl.startsWith("data:")) {
            const uploaded = await uploadRecruitmentAssetToSupabase(rawUrl, "certificates", true);
            if (uploaded.url) {
              storedUrl = uploaded.url;
              storagePath = uploaded.storagePath || "";
            }
          }
          if (voucherById[eid]?.storagePath && voucherById[eid].storagePath !== storagePath) {
            removedStoragePaths.push(String(voucherById[eid].storagePath));
          }
          voucherById[eid] = { url: storedUrl, name: rawName, mimeType: rawMime, ...(storagePath ? { storagePath } : {}) };
          evDirty = true;
        }
      }
      if (removedStoragePaths.length > 0) {
        await deleteRecruitmentStorageFilesFromSupabase(removedStoragePaths).catch(() => {});
      }
      if (evDirty) {
        await client.from("office_docs").upsert(
          {
            id: "__office_expense_vouchers_v1__",
            title: "Office Expense Voucher Attachments",
            category: "__system_expense_vouchers__",
            doc_date: now.slice(0, 10),
            note: JSON.stringify({ voucherById }),
            updated_at: now,
          },
          { onConflict: "id" }
        );
        touchedTables.push("office_docs");
      }
    }

    if (canDeleteSlice("officeDocs") && Array.isArray(removals.officeDocs) && removals.officeDocs.length) {
      const safeIds = removals.officeDocs.filter((id) => {
        const s = String(id || "");
        return (
          s !== "__master_auth_v1__" &&
          s !== "__teacher_profiles_v1__" &&
          s !== "__class_routine_v1__" &&
          s !== "__exam_seat_plans_v1__" &&
          s !== "__question_bank_v1__" &&
          s !== "__school_circulars_v1__" &&
          s !== "__school_homework_v1__" &&
          s !== "__school_achievements_v1__" &&
          s !== "__admission_details_v1__" &&
          s !== "__student_auth_v1__" &&
          s !== "__student_fee_payments_v1__" &&
          s !== "__school_recruitment_v1__" &&
          s !== "__staff_auth_v1__" &&
          s !== "__school_years_v1__" &&
          s !== "__school_financial_accounts_v1__" &&
          s !== "__class_visibility_v1__" &&
          s !== "__seed_2026_full10_v1__" &&
          s !== "__office_staff_attendance_v1__" &&
          s !== "__office_payroll_meta_v1__" &&
          s !== "__office_expense_vouchers_v1__"
        );
      });
      if (safeIds.length) {
        await deleteIdsInChunks(client, "office_docs", safeIds);
        touchedTables.push("office_docs");
      }
    }
    if (canEditSlice("officeDocs") && Array.isArray(changes.officeDocs)) {
      const safeDocs = (changes.officeDocs as Record<string, unknown>[]).filter(
        (r) => {
          const id = String(r.id || "");
          const cat = String(r.category || "");
          return (
            id !== "__master_auth_v1__" &&
            cat !== "__system_auth__" &&
            id !== "__teacher_profiles_v1__" &&
            cat !== "__system_teacher_meta__" &&
            id !== "__class_routine_v1__" &&
            cat !== "__system_routine__" &&
            id !== "__exam_seat_plans_v1__" &&
            cat !== "__system_exam_seat_plans__" &&
            id !== "__question_bank_v1__" &&
            cat !== "__system_question_bank__" &&
            id !== "__school_circulars_v1__" &&
            cat !== "__system_circulars__" &&
            id !== "__school_homework_v1__" &&
            cat !== "__system_homework__" &&
            id !== "__school_achievements_v1__" &&
            cat !== "__system_achievements__" &&
            id !== "__admission_details_v1__" &&
            cat !== "__system_admission_details__" &&
            id !== "__student_auth_v1__" &&
            cat !== "__system_student_auth__" &&
            id !== "__student_fee_payments_v1__" &&
            cat !== "__system_student_fee_payments__" &&
            id !== "__school_recruitment_v1__" &&
            cat !== "__system_recruitment__" &&
            id !== "__staff_auth_v1__" &&
            cat !== "__system_staff_auth__" &&
            id !== "__school_years_v1__" &&
            cat !== "__system_years__" &&
            id !== "__school_financial_accounts_v1__" &&
            cat !== "__system_financial_accounts__" &&
            id !== "__class_visibility_v1__" &&
            cat !== "__system_class_visibility__" &&
            id !== "__seed_2026_full10_v1__" &&
            cat !== "__system_seed__" &&
            id !== "__office_staff_attendance_v1__" &&
            cat !== "__system_office_attendance__" &&
            id !== "__office_payroll_meta_v1__" &&
            cat !== "__system_payroll_meta__" &&
            id !== "__office_expense_vouchers_v1__" &&
            cat !== "__system_expense_vouchers__" &&
            !cat.startsWith("__system_") &&
            id !== "__audit_logs_v1__"
          );
        }
      );
      await upsertInChunks(
        client,
        "office_docs",
        safeDocs.map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          category: String(r.category || ""),
          doc_date: String(r.date || ""),
          note: String(r.note || ""),
          updated_at: now,
        }))
      );
      touchedTables.push("office_docs");
    }

    if (touchedTables.length > 0) {
      broadcastSchoolUpdate("sync", Array.from(new Set(touchedTables)));
    }

    return { ok: true, schemaReady: true, touchedTables };
  } catch (err) {
    const schemaMissing = isSchemaMissingError(err);
    return {
      ok: false,
      schemaReady: !schemaMissing,
      error: schemaMissing
        ? "Supabase-এ টেবিল বা কলাম তৈরি হয়নি। অনুগ্রহ করে supabase.sql চালান।"
        : String((err as { message?: string })?.message || "Sync failed"),
    };
  }
}

export async function createPublicAdmissionInSupabase(record: Record<string, unknown>) {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, schemaReady: false, error: "Supabase কনফিগার করা নেই।" };
  }
  const now = new Date().toISOString();
  const id = String(record.id || `adm-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`);
  const row = {
    id,
    name: String(record.name || "").trim().slice(0, 120),
    cls: String(record.cls || "").trim().slice(0, 40),
    section: String(record.section || "ক").trim().slice(0, 40),
    guardian: String(record.guardian || record.fatherName || record.motherName || "").trim().slice(0, 120),
    phone: String(record.phone || "").trim().slice(0, 30),
    address: String(record.address || record.permanentAddress || "").trim().slice(0, 260),
    status: "pending",
    apply_date: String(record.date || now.slice(0, 10)),
    updated_at: now,
  };

  try {
    const { error } = await client.from("admissions").insert(row);
    if (error) {
      return {
        ok: false,
        schemaReady: !isSchemaMissingError(error),
        error: String(error.message || "ভর্তি আবেদন সংরক্ষণ ব্যর্থ হয়েছে।"),
      };
    }

    const birthCertSource =
      typeof record.birthCertificateDataUrl === "string" && record.birthCertificateDataUrl
        ? record.birthCertificateDataUrl
        : typeof record.birthCertificateUrl === "string"
        ? record.birthCertificateUrl
        : "";
    const studentPhotoSource =
      typeof record.studentPhotoDataUrl === "string" && record.studentPhotoDataUrl
        ? record.studentPhotoDataUrl
        : typeof record.studentPhotoUrl === "string"
        ? record.studentPhotoUrl
        : typeof record.photo === "string"
        ? record.photo
        : "";
    const paymentReceiptSource =
      typeof record.paymentReceiptDataUrl === "string" && record.paymentReceiptDataUrl
        ? record.paymentReceiptDataUrl
        : typeof record.paymentReceiptUrl === "string"
        ? record.paymentReceiptUrl
        : "";

    const [uploadedCert, uploadedPhoto, uploadedReceipt] = await Promise.all([
      uploadPublicAdmissionImage(client, birthCertSource, "birth-certificates"),
      uploadPublicAdmissionImage(client, studentPhotoSource, "student-photos"),
      uploadPublicAdmissionImage(client, paymentReceiptSource, "payment-receipts"),
    ]);

    const meta = extractAdmissionMeta({
      ...record,
      birthCertificateUrl: uploadedCert.url || safeAdmissionImgRef(record.birthCertificateUrl),
      birthCertificateStoragePath: uploadedCert.storagePath || String(record.birthCertificateStoragePath || ""),
      studentPhotoUrl: uploadedPhoto.url || safeAdmissionImgRef(record.studentPhotoUrl || record.photo),
      studentPhotoStoragePath: uploadedPhoto.storagePath || String(record.studentPhotoStoragePath || ""),
      paymentReceiptUrl: uploadedReceipt.url || safeAdmissionImgRef(record.paymentReceiptUrl),
      paymentReceiptStoragePath: uploadedReceipt.storagePath || String(record.paymentReceiptStoragePath || ""),
    });

    if (Object.values(meta).some((v) => Boolean(v))) {
      try {
        const curMap = await loadAdmissionDetailsMapFromSupabase(client);
        curMap[row.id] = meta;
        await saveAdmissionDetailsMapToSupabase(client, curMap);
      } catch {
        // Non-fatal metadata fallback; core admission row is already stored
      }
    }

    broadcastSchoolUpdate("admission", ["admissions", "office_docs"]);
    return {
      ok: true,
      admission: {
        ...meta,
        id: row.id,
        name: row.name,
        cls: row.cls,
        section: row.section,
        guardian: row.guardian,
        phone: row.phone,
        address: row.address,
        status: row.status,
        date: row.apply_date,
      },
    };
  } catch (err) {
    return {
      ok: false,
      schemaReady: !isSchemaMissingError(err),
      error: String((err as Error)?.message || "ভর্তি আবেদন সংরক্ষণ ব্যর্থ হয়েছে।"),
    };
  }
}

export async function uploadMediaToSupabase(params: {
  base64Data: string;
  mimeType: string;
  title?: string;
  category?: string;
  description?: string;
  linkUrl?: string;
  saveToGallery?: boolean;
}) {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, status: 503, error: "Supabase কনফিগার করা নেই।" };
  }

  let mime = String(params.mimeType || "").trim().toLowerCase();
  let rawBase64 = String(params.base64Data || "").trim();

  if (rawBase64.startsWith("data:")) {
    const commaIdx = rawBase64.indexOf(",");
    if (commaIdx <= 0) {
      return { ok: false, status: 400, error: "অবৈধ ফাইল ডেটা।" };
    }
    const header = rawBase64.slice(5, commaIdx);
    const semiIdx = header.indexOf(";");
    const detectedMime = (semiIdx > 0 ? header.slice(0, semiIdx) : header).toLowerCase();
    if (!mime) mime = detectedMime;
    rawBase64 = rawBase64.slice(commaIdx + 1);
  }

  const info = ALLOWED_MEDIA_MIME[mime];
  if (!info) {
    return {
      ok: false,
      status: 400,
      error: "অনুমোদিত ফাইল ফরম্যাট: PDF, JPG, PNG, WebP, GIF, MP4, WebM, OGG, MOV।",
    };
  }

  const buffer = Buffer.from(rawBase64, "base64");
  if (!buffer.length || buffer.length > MAX_MEDIA_BYTES) {
    return {
      ok: false,
      status: 400,
      error: "ফাইলের আকার শূন্য বা ৫০MB সীমার চেয়ে বেশি।",
    };
  }

  const folder = info.type === "document" ? "documents" : info.type === "video" ? "videos" : "photos";
  const storagePath = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${info.ext}`;

  const { error: uploadErr } = await client.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, buffer, {
      contentType: mime,
      upsert: false,
    });

  if (uploadErr) {
    return {
      ok: false,
      status: 500,
      error: String(uploadErr.message || "Supabase Storage-এ আপলোড ব্যর্থ হয়েছে। 'school-media' বাকেট তৈরি আছে কিনা যাচাই করুন।"),
    };
  }

  const { data: urlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
  const publicUrl = urlData?.publicUrl || "";

  let mediaItem = null;
  if (params.saveToGallery !== false) {
    const now = new Date().toISOString();
    const id = `med-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
    const row = {
      id,
      title: String(params.title || (info.type === "video" ? "ক্যাম্পাস ভিডিও" : "ক্যাম্পাসের ছবি")).trim().slice(0, 140),
      media_type: info.type,
      category: String(params.category || (info.type === "video" ? "ক্যাম্পাস ভিডিও" : "গ্যালারি")).trim().slice(0, 60),
      file_url: publicUrl,
      storage_path: storagePath,
      description: joinEncodedLink(String(params.description || "").trim().slice(0, 400), params.linkUrl, 400),
      created_at: now,
      updated_at: now,
    };

    const { error: dbErr } = await client.from("school_media").insert(row);
    if (dbErr) {
      return {
        ok: false,
        status: 500,
        error: isSchemaMissingError(dbErr)
          ? "Storage-এ ফাইল উঠেছে, তবে school_media টেবিল এখনও তৈরি হয়নি।"
          : String(dbErr.message || "মিডিয়া রেকর্ড সংরক্ষণ ব্যর্থ হয়েছে।"),
      };
    }

    mediaItem = mapMediaFromDb(row);
    broadcastSchoolUpdate("media", ["school_media"]);
  }

  return {
    ok: true,
    status: 200,
    url: publicUrl,
    storagePath,
    mediaType: info.type,
    mediaItem,
  };
}

export async function addMediaLinkToSupabase(params: {
  mediaUrl: string;
  mediaType?: string;
  title?: string;
  category?: string;
  description?: string;
  linkUrl?: string;
}) {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, status: 503, error: "Supabase কনফিগার করা নেই।" };
  }

  const cleanMediaUrl = sanitizeExternalLink(params.mediaUrl);
  if (!cleanMediaUrl) {
    return { ok: false, status: 400, error: "সঠিক ছবি বা ভিডিওর লিংক দিন (http:// বা https://)।" };
  }
  const cleanLinkUrl = params.linkUrl ? sanitizeExternalLink(params.linkUrl) : "";
  if (params.linkUrl && String(params.linkUrl).trim() && !cleanLinkUrl) {
    return { ok: false, status: 400, error: "সঠিক সংযুক্ত লিংক দিন (http:// বা https://)।" };
  }

  const mediaType: "photo" | "video" = params.mediaType === "video" ? "video" : "photo";
  const now = new Date().toISOString();
  const id = `med-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
  const row = {
    id,
    title: String(params.title || (mediaType === "video" ? "ক্যাম্পাস ভিডিও" : "ক্যাম্পাসের ছবি")).trim().slice(0, 140),
    media_type: mediaType,
    category: String(params.category || (mediaType === "video" ? "ক্যাম্পাস ভিডিও" : "গ্যালারি")).trim().slice(0, 60),
    file_url: cleanMediaUrl,
    storage_path: "",
    description: joinEncodedLink(String(params.description || "").trim().slice(0, 400), cleanLinkUrl || "", 400),
    created_at: now,
    updated_at: now,
  };

  const { error: dbErr } = await client.from("school_media").insert(row);
  if (dbErr) {
    return {
      ok: false,
      status: 500,
      error: isSchemaMissingError(dbErr)
        ? "school_media টেবিল এখনও তৈরি হয়নি।"
        : String(dbErr.message || "মিডিয়া লিংক সংরক্ষণ ব্যর্থ হয়েছে।"),
    };
  }

  const mediaItem = mapMediaFromDb(row);
  broadcastSchoolUpdate("media", ["school_media"]);

  return {
    ok: true,
    status: 200,
    url: cleanMediaUrl,
    mediaType,
    mediaItem,
  };
}

export async function deleteMediaFromSupabase(id: string) {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: "Supabase কনফিগার করা নেই।" };
  }
  const cleanId = String(id || "").trim();
  if (!cleanId) return { ok: false, error: "অবৈধ মিডিয়া আইডি।" };

  const { data: existing } = await client
    .from("school_media")
    .select("id, storage_path")
    .eq("id", cleanId)
    .maybeSingle();

  if (existing && (existing as { storage_path?: string }).storage_path) {
    const sp = String((existing as { storage_path?: string }).storage_path);
    await client.storage.from(STORAGE_BUCKET).remove([sp]).catch(() => {});
  }

  const { error } = await client.from("school_media").delete().eq("id", cleanId);
  if (error) {
    return { ok: false, error: String(error.message || "মিডিয়া ডিলিট ব্যর্থ হয়েছে।") };
  }

  broadcastSchoolUpdate("media", ["school_media"]);
  return { ok: true };
}

const updateInvalidators = new Set<() => void>();

export function registerPublicCacheInvalidator(fn: () => void): void {
  if (typeof fn === "function") updateInvalidators.add(fn);
}

export function broadcastSchoolUpdate(reason: string, tables: string[] = []): void {
  for (const inv of updateInvalidators) {
    try {
      inv();
    } catch {
      // ignore invalidator error
    }
  }
  const payload = JSON.stringify({
    type: "db-updated",
    reason,
    tables,
    ts: Date.now(),
  });
  for (const res of sseClients) {
    try {
      res.write(`event: db-updated\ndata: ${payload}\n\n`);
    } catch {
      sseClients.delete(res);
    }
  }
}

export function registerSseClient(res: ExpressResponse): void {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof (res as unknown as { flushHeaders?: () => void }).flushHeaders === "function") {
    (res as unknown as { flushHeaders: () => void }).flushHeaders();
  }
  res.write(`event: connected\ndata: ${JSON.stringify({ realtimeConnected, ts: Date.now() })}\n\n`);
  sseClients.add(res);

  if (!heartbeatTimer) {
    heartbeatTimer = setInterval(() => {
      if (sseClients.size === 0) return;
      for (const clientRes of sseClients) {
        try {
          clientRes.write(`: ping\n\n`);
        } catch {
          sseClients.delete(clientRes);
        }
      }
    }, 25000);
  }

  res.on("close", () => {
    sseClients.delete(res);
  });
}

export function startSupabaseRealtimeBridge(): void {
  const client = getSupabaseClient();
  if (!client || realtimeChannel) return;

  try {
    realtimeChannel = client
      .channel("school-live-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public" },
        (payload) => {
          broadcastSchoolUpdate("realtime", payload?.table ? [payload.table] : []);
        }
      )
      .subscribe((status) => {
        realtimeConnected = status === "SUBSCRIBED";
      });
  } catch {
    realtimeConnected = false;
  }
}

export interface StoredMasterCredential {
  email: string;
  salt: string;
  hash: string;
}

export async function loadMasterAuthFromSupabase(
  expectedEmail = ""
): Promise<StoredMasterCredential | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const targetEmail = expectedEmail.trim().toLowerCase();

  try {
    const { data, error } = await client
      .from("app_auth_store")
      .select("id, email, salt, hash")
      .eq("id", "master")
      .maybeSingle();

    if (!error && data) {
      const email = String(data.email || "").trim().toLowerCase();
      const salt = String(data.salt || "");
      const hash = String(data.hash || "");
      if (email && salt && hash && (!targetEmail || email === targetEmail)) {
        return { email, salt, hash };
      }
    }

    if (error && !isSchemaMissingError(error)) {
      return null;
    }
  } catch {
    // Fall through to legacy office_docs fallback
  }

  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, title, category, note")
      .eq("id", "__master_auth_v1__")
      .maybeSingle();

    if (error || !data) return null;
    if (String(data.category || "") !== "__system_auth__") return null;
    const parsed = JSON.parse(String(data.note || "{}")) as Partial<StoredMasterCredential>;
    const email = String(parsed.email || data.title || "").trim().toLowerCase();
    const salt = String(parsed.salt || "");
    const hash = String(parsed.hash || "");
    if (email && salt && hash && (!targetEmail || email === targetEmail)) {
      return { email, salt, hash };
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveMasterAuthToSupabase(
  cred: StoredMasterCredential
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const now = new Date().toISOString();
  const cleanEmail = cred.email.trim().toLowerCase();

  try {
    const { error } = await client.from("app_auth_store").upsert(
      {
        id: "master",
        email: cleanEmail,
        salt: cred.salt,
        hash: cred.hash,
        updated_at: now,
      },
      { onConflict: "id" }
    );
    if (!error) return true;
    if (!isSchemaMissingError(error)) return false;
  } catch {
    // Fall through to office_docs fallback when app_auth_store table is not yet created
  }

  try {
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__master_auth_v1__",
        title: cleanEmail,
        category: "__system_auth__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({
          email: cleanEmail,
          salt: cred.salt,
          hash: cred.hash,
        }),
        updated_at: now,
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function deleteMasterAuthFromSupabase(): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  let ok = false;
  try {
    const { error } = await client.from("app_auth_store").delete().eq("id", "master");
    if (!error) ok = true;
  } catch {
    // Ignore when table absent
  }
  try {
    const { error } = await client.from("office_docs").delete().eq("id", "__master_auth_v1__");
    if (!error) ok = true;
  } catch {
    // Ignore fallback error
  }
  return ok;
}

export async function loadDeveloperAuthFromSupabase(
  expectedEmail = ""
): Promise<StoredMasterCredential | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const targetEmail = expectedEmail.trim().toLowerCase();

  try {
    const { data, error } = await client
      .from("app_auth_store")
      .select("id, email, salt, hash")
      .eq("id", "developer")
      .maybeSingle();

    if (!error && data) {
      const email = String(data.email || "").trim().toLowerCase();
      const salt = String(data.salt || "");
      const hash = String(data.hash || "");
      if (email && salt && hash && (!targetEmail || email === targetEmail)) {
        return { email, salt, hash };
      }
    }

    if (error && !isSchemaMissingError(error)) {
      return null;
    }
  } catch {
    // Fall through to legacy office_docs fallback
  }

  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, title, category, note")
      .eq("id", "__developer_auth_v1__")
      .maybeSingle();

    if (error || !data) return null;
    if (String(data.category || "") !== "__system_auth__") return null;
    const parsed = JSON.parse(String(data.note || "{}")) as Partial<StoredMasterCredential>;
    const email = String(parsed.email || data.title || "").trim().toLowerCase();
    const salt = String(parsed.salt || "");
    const hash = String(parsed.hash || "");
    if (email && salt && hash && (!targetEmail || email === targetEmail)) {
      return { email, salt, hash };
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveDeveloperAuthToSupabase(
  cred: StoredMasterCredential
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const now = new Date().toISOString();
  const cleanEmail = cred.email.trim().toLowerCase();

  try {
    const { error } = await client.from("app_auth_store").upsert(
      {
        id: "developer",
        email: cleanEmail,
        salt: cred.salt,
        hash: cred.hash,
        updated_at: now,
      },
      { onConflict: "id" }
    );
    if (!error) return true;
    if (!isSchemaMissingError(error)) return false;
  } catch {
    // Fall through to office_docs fallback when app_auth_store table is not yet created
  }

  try {
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__developer_auth_v1__",
        title: cleanEmail,
        category: "__system_auth__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({
          email: cleanEmail,
          salt: cred.salt,
          hash: cred.hash,
        }),
        updated_at: now,
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function deleteDeveloperAuthFromSupabase(): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  let ok = false;
  try {
    const { error } = await client.from("app_auth_store").delete().eq("id", "developer");
    if (!error) ok = true;
  } catch {
    // Ignore when table absent
  }
  try {
    const { error } = await client.from("office_docs").delete().eq("id", "__developer_auth_v1__");
    if (!error) ok = true;
  } catch {
    // Ignore fallback error
  }
  return ok;
}

export interface CredentialVaultData {
  masterEncPassword?: string;
  developerEncPassword?: string;
  updatedAt?: string;
}

export async function loadCredentialVaultFromSupabase(): Promise<CredentialVaultData> {
  const client = getSupabaseClient();
  if (!client) return {};
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__credential_vault_v1__")
      .maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_auth__") {
      return {};
    }
    const parsed = JSON.parse(String(data.note || "{}"));
    return parsed && typeof parsed === "object" ? (parsed as CredentialVaultData) : {};
  } catch {
    return {};
  }
}

export async function saveCredentialVaultToSupabase(vault: CredentialVaultData): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const now = new Date().toISOString();
    const clean: CredentialVaultData = {
      masterEncPassword: typeof vault.masterEncPassword === "string" ? vault.masterEncPassword : "",
      developerEncPassword: typeof vault.developerEncPassword === "string" ? vault.developerEncPassword : "",
      updatedAt: now,
    };
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__credential_vault_v1__",
        title: "Encrypted Auth Credential Vault",
        category: "__system_auth__",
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

export async function loadSessionSecretFromSupabase(): Promise<string> {
  const client = getSupabaseClient();
  if (!client) return "";

  try {
    const { data, error } = await client
      .from("app_auth_store")
      .select("id, hash")
      .eq("id", "session_secret")
      .maybeSingle();

    if (!error && data) {
      const s = String(data.hash || "").trim();
      if (s.length >= 32) return s;
    }
    if (error && !isSchemaMissingError(error)) {
      return "";
    }
  } catch {
    // Fall through to office_docs fallback
  }

  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__session_secret_v1__")
      .maybeSingle();

    if (error || !data) return "";
    if (String(data.category || "") !== "__system_auth__") return "";
    const parsed = JSON.parse(String(data.note || "{}")) as { sessionSecret?: string };
    const s = String(parsed.sessionSecret || "").trim();
    return s.length >= 32 ? s : "";
  } catch {
    return "";
  }
}

export async function saveSessionSecretToSupabase(secret: string): Promise<boolean> {
  const clean = String(secret || "").trim();
  if (clean.length < 32) return false;
  const client = getSupabaseClient();
  if (!client) return false;
  const now = new Date().toISOString();

  try {
    const { error } = await client.from("app_auth_store").upsert(
      {
        id: "session_secret",
        email: "__session_secret__",
        salt: "v1",
        hash: clean,
        updated_at: now,
      },
      { onConflict: "id" }
    );
    if (!error) return true;
    if (!isSchemaMissingError(error)) return false;
  } catch {
    // Fall through to office_docs fallback
  }

  try {
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__session_secret_v1__",
        title: "__session_secret__",
        category: "__system_auth__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ sessionSecret: clean }),
        updated_at: now,
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

async function loadTeacherMetaMapFromSupabase(
  client: SupabaseClient
): Promise<Record<string, Record<string, unknown>>> {
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__teacher_profiles_v1__")
      .maybeSingle();
    if (error || !data) return {};
    if (String(data.category || "") !== "__system_teacher_meta__") return {};
    const parsed = JSON.parse(String(data.note || "{}"));
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, Record<string, unknown>>)
      : {};
  } catch {
    return {};
  }
}

async function loadRoutineFromSupabase(
  client: SupabaseClient
): Promise<Record<string, unknown> | null> {
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__class_routine_v1__")
      .maybeSingle();
    if (error || !data) return null;
    if (String(data.category || "") !== "__system_routine__") return null;
    const parsed = JSON.parse(String(data.note || "null"));
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function saveRoutineToSupabase(
  client: SupabaseClient,
  routineObj: Record<string, unknown>
): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__class_routine_v1__",
      title: "Class Routine Master Data",
      category: "__system_routine__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(routineObj),
      updated_at: now,
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}

async function loadExamSeatPlansFromSupabase(
  client: SupabaseClient
): Promise<Record<string, unknown> | null> {
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__exam_seat_plans_v1__")
      .maybeSingle();
    if (error || !data) return null;
    if (String(data.category || "") !== "__system_exam_seat_plans__") return null;
    const parsed = JSON.parse(String(data.note || "null"));
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function saveExamSeatPlansToSupabase(
  client: SupabaseClient,
  seatPlansObj: Record<string, unknown>
): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__exam_seat_plans_v1__",
      title: "Exam Routine & Seat Plan Data",
      category: "__system_exam_seat_plans__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(seatPlansObj),
      updated_at: now,
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}

async function loadQuestionBankFromSupabase(
  client: SupabaseClient
): Promise<Record<string, unknown>[]> {
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__question_bank_v1__")
      .maybeSingle();
    if (error || !data) return [];
    if (String(data.category || "") !== "__system_question_bank__") return [];
    const parsed = JSON.parse(String(data.note || "[]"));
    return Array.isArray(parsed) ? (parsed as Record<string, unknown>[]) : [];
  } catch {
    return [];
  }
}

async function saveQuestionBankToSupabase(
  client: SupabaseClient,
  items: Record<string, unknown>[]
): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__question_bank_v1__",
      title: "Question Bank Archive",
      category: "__system_question_bank__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(items),
      updated_at: now,
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}

async function loadCircularsFromSupabase(
  client: SupabaseClient
): Promise<Record<string, unknown>[]> {
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__school_circulars_v1__")
      .maybeSingle();
    if (error || !data) return [];
    if (String(data.category || "") !== "__system_circulars__") return [];
    const parsed = JSON.parse(String(data.note || "[]"));
    return Array.isArray(parsed) ? (parsed as Record<string, unknown>[]) : [];
  } catch {
    return [];
  }
}

async function saveCircularsToSupabase(
  client: SupabaseClient,
  items: Record<string, unknown>[]
): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__school_circulars_v1__",
      title: "Institution Circulars Archive",
      category: "__system_circulars__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(items),
      updated_at: now,
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}

async function loadHomeworkFromSupabase(
  client: SupabaseClient
): Promise<Record<string, unknown>[]> {
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__school_homework_v1__")
      .maybeSingle();
    if (error || !data) return [];
    if (String(data.category || "") !== "__system_homework__") return [];
    const parsed = JSON.parse(String(data.note || "[]"));
    return Array.isArray(parsed) ? (parsed as Record<string, unknown>[]) : [];
  } catch {
    return [];
  }
}

async function saveHomeworkToSupabase(
  client: SupabaseClient,
  items: Record<string, unknown>[]
): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__school_homework_v1__",
      title: "School Homework Archive",
      category: "__system_homework__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(items),
      updated_at: now,
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}

async function loadAchievementsFromSupabase(
  client: SupabaseClient
): Promise<Record<string, unknown>[]> {
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__school_achievements_v1__")
      .maybeSingle();
    if (error || !data) return [];
    if (String(data.category || "") !== "__system_achievements__") return [];
    const parsed = JSON.parse(String(data.note || "[]"));
    return Array.isArray(parsed) ? (parsed as Record<string, unknown>[]) : [];
  } catch {
    return [];
  }
}

async function saveAchievementsToSupabase(
  client: SupabaseClient,
  items: Record<string, unknown>[]
): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__school_achievements_v1__",
      title: "School Achievements & Gallery Archive",
      category: "__system_achievements__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(items),
      updated_at: now,
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}

async function loadFinancialAccountsFromSupabase(
  client: SupabaseClient
): Promise<Record<string, unknown>[]> {
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__school_financial_accounts_v1__")
      .maybeSingle();
    if (error || !data) return [];
    if (String(data.category || "") !== "__system_financial_accounts__") return [];
    const parsed = JSON.parse(String(data.note || "[]"));
    return Array.isArray(parsed) ? (parsed as Record<string, unknown>[]) : [];
  } catch {
    return [];
  }
}

async function saveFinancialAccountsToSupabase(
  client: SupabaseClient,
  items: Record<string, unknown>[]
): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__school_financial_accounts_v1__",
      title: "School Financial Accounts Archive",
      category: "__system_financial_accounts__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(items),
      updated_at: now,
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}

async function loadYearStateFromSupabase(
  client: SupabaseClient
): Promise<Record<string, unknown> | null> {
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__school_years_v1__")
      .maybeSingle();
    if (error || !data) return null;
    if (String(data.category || "") !== "__system_years__") return null;
    const parsed = JSON.parse(String(data.note || "null"));
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

const PUBLIC_TEACHER_KEYS = [
  "id",
  "name",
  "nameBn",
  "nameEn",
  "shortCode",
  "teacherCode",
  "subject",
  "additionalSubjects",
  "subjects",
  "designation",
  "phone",
  "qualification",
  "joinDate",
  "classTeacherClass",
  "classTeacherSection",
  "teachingClasses",
  "teachingAssignments",
  "bloodGroup",
  "status",
  "photo",
];

function sanitizePublicTeacherForSnapshot(t: unknown): unknown {
  if (!t || typeof t !== "object") return t;
  const tr = t as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of PUBLIC_TEACHER_KEYS) {
    if (!(k in tr) || tr[k] === undefined) continue;
    if (k === "photo") {
      const p = typeof tr.photo === "string" ? tr.photo : "";
      out.photo = p.startsWith("data:") && p.length > 4000 ? "" : p;
    } else {
      out[k] = tr[k];
    }
  }
  return out;
}

export function sanitizePublicYearState(
  raw: Record<string, unknown> | null
): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object") return null;
  const rawSnaps =
    raw.yearSnapshots && typeof raw.yearSnapshots === "object"
      ? (raw.yearSnapshots as Record<string, Record<string, unknown>>)
      : {};
  const activeYr = String(raw.activeYear || "2026");
  const publicSnaps: Record<string, Record<string, unknown>> = {};
  for (const [yr, snap] of Object.entries(rawSnaps)) {
    if (!snap || typeof snap !== "object") continue;
    publicSnaps[yr] = {
      settings: snap.settings || null,
      classes: Array.isArray(snap.classes) ? snap.classes : [],
      subjects: Array.isArray(snap.subjects) ? snap.subjects : [],
      teachers: Array.isArray(snap.teachers)
        ? snap.teachers.map(sanitizePublicTeacherForSnapshot)
        : [],
      notices: Array.isArray(snap.notices) ? snap.notices : [],
      books: Array.isArray(snap.books) ? snap.books : [],
      routes: Array.isArray(snap.routes) ? snap.routes : [],
      costTypes: Array.isArray(snap.costTypes) ? snap.costTypes : [],
      // Keep routine only for the active year to cut public payload size sharply
      routine: yr === activeYr ? (snap.routine || null) : null,
      ...(snap.seed2026Done === true ? { seed2026Done: true } : {}),
      ...(snap._userModified2026 === true ? { _userModified2026: true } : {}),
    };
  }
  return {
    activeYear: activeYr,
    availableYears: Array.isArray(raw.availableYears) ? raw.availableYears : [],
    yearSnapshots: publicSnaps,
  };
}

interface ClassVisibilityStore {
  byId: Record<string, boolean>;
  byName: Record<string, boolean>;
  secById: Record<string, string[]>;
  secByName: Record<string, string[]>;
}

function normalizeSectionVisMap(raw: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const key = String(k || "").trim();
    if (!key || !Array.isArray(v)) continue;
    const cleaned = Array.from(
      new Set(v.map((item) => String(item || "").trim().replace(/\s+/g, " ")).filter(Boolean))
    );
    if (cleaned.length > 0) out[key] = cleaned;
  }
  return out;
}

async function loadClassVisibilityFromSupabase(
  client: SupabaseClient
): Promise<ClassVisibilityStore> {
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__class_visibility_v1__")
      .maybeSingle();
    if (error || !data) return { byId: {}, byName: {}, secById: {}, secByName: {} };
    if (String(data.category || "") !== "__system_class_visibility__") {
      return { byId: {}, byName: {}, secById: {}, secByName: {} };
    }
    const parsed = JSON.parse(String(data.note || "{}")) as Record<string, unknown>;
    return {
      byId: parsed?.byId && typeof parsed.byId === "object" ? (parsed.byId as Record<string, boolean>) : {},
      byName: parsed?.byName && typeof parsed.byName === "object" ? (parsed.byName as Record<string, boolean>) : {},
      secById: normalizeSectionVisMap(parsed?.secById),
      secByName: normalizeSectionVisMap(parsed?.secByName),
    };
  } catch {
    return { byId: {}, byName: {}, secById: {}, secByName: {} };
  }
}

async function saveClassVisibilityFromClassesToSupabase(
  client: SupabaseClient,
  classesList: Record<string, unknown>[]
): Promise<void> {
  try {
    const byId: Record<string, boolean> = {};
    const byName: Record<string, boolean> = {};
    const secById: Record<string, string[]> = {};
    const secByName: Record<string, string[]> = {};
    for (const c of classesList) {
      if (!c) continue;
      const cid = String(c.id || "").trim();
      const cname = String(c.name || "").trim().replace(/\s+/g, " ");
      if (c.hidden) {
        if (cid) byId[cid] = true;
        if (cname) byName[cname] = true;
      }
      const secs = Array.isArray(c.sectionDetails) ? (c.sectionDetails as Record<string, unknown>[]) : [];
      const hiddenSecNames = Array.from(
        new Set(
          secs
            .filter((s) => Boolean(s && s.hidden))
            .map((s) => String(s?.name || "").trim().replace(/\s+/g, " "))
            .filter(Boolean)
        )
      );
      if (hiddenSecNames.length > 0) {
        if (cid) secById[cid] = hiddenSecNames;
        if (cname) secByName[cname] = hiddenSecNames;
      }
    }
    const now = new Date().toISOString();
    await client.from("office_docs").upsert(
      {
        id: "__class_visibility_v1__",
        title: "Class Academic Visibility Map",
        category: "__system_class_visibility__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ byId, byName, secById, secByName }),
        updated_at: now,
      },
      { onConflict: "id" }
    );
  } catch {
    // Non-fatal fallback
  }
}

async function removeClassesFromVisibilityInSupabase(
  client: SupabaseClient,
  removedIds: string[]
): Promise<void> {
  try {
    const cur = await loadClassVisibilityFromSupabase(client);
    const nextById = { ...cur.byId };
    const nextSecById = { ...cur.secById };
    let changed = false;
    for (const rid of removedIds) {
      const k = String(rid || "").trim();
      if (k && nextById[k]) {
        delete nextById[k];
        changed = true;
      }
      if (k && nextSecById[k]) {
        delete nextSecById[k];
        changed = true;
      }
    }
    if (!changed) return;
    const now = new Date().toISOString();
    await client.from("office_docs").upsert(
      {
        id: "__class_visibility_v1__",
        title: "Class Academic Visibility Map",
        category: "__system_class_visibility__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ byId: nextById, byName: cur.byName, secById: nextSecById, secByName: cur.secByName }),
        updated_at: now,
      },
      { onConflict: "id" }
    );
  } catch {
    // Non-fatal
  }
}

async function saveYearStateToSupabase(
  client: SupabaseClient,
  yearStateObj: Record<string, unknown>
): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__school_years_v1__",
      title: "School Multi-Year State & Archives",
      category: "__system_years__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(yearStateObj),
      updated_at: now,
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}

async function saveTeacherMetaToSupabase(
  client: SupabaseClient,
  recs: Record<string, unknown>[],
  removedIds: string[]
): Promise<void> {
  try {
    const cur = await loadTeacherMetaMapFromSupabase(client);
    for (const rid of removedIds) {
      const k = String(rid || "").trim();
      if (k) delete cur[k];
    }
    for (const r of recs) {
      const id = String(r.id || "").trim();
      if (!id) continue;
      cur[id] = {
        teacherCode: String(r.teacherCode || ""),
        designation: String(r.designation || ""),
        joinDate: String(r.joinDate || ""),
        monthlySalary: Number(r.monthlySalary || 0),
        monthlyAllowance: Number(r.monthlyAllowance || 0),
        classTeacherClass: String(r.classTeacherClass || ""),
        classTeacherSection: String(r.classTeacherSection || ""),
        teachingClasses: Array.isArray(r.teachingClasses) ? r.teachingClasses : [],
        teachingAssignments: Array.isArray(r.teachingAssignments) ? r.teachingAssignments : [],
        salaryHistory: Array.isArray(r.salaryHistory) ? r.salaryHistory : [],
        additionalSubjects: Array.isArray(r.additionalSubjects) ? r.additionalSubjects : [],
        subjects: Array.isArray(r.subjects) ? r.subjects : [],
        email: String(r.email || ""),
        bloodGroup: String(r.bloodGroup || ""),
        address: String(r.address || ""),
        status: String(r.status || "সক্রিয়"),
      };
    }
    const now = new Date().toISOString();
    await client.from("office_docs").upsert(
      {
        id: "__teacher_profiles_v1__",
        title: "Teacher Extended Profiles",
        category: "__system_teacher_meta__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify(cur),
        updated_at: now,
      },
      { onConflict: "id" }
    );
  } catch {
    // Non-fatal fallback
  }
}

function mergeTeacherRow(
  r: Record<string, unknown>,
  meta: Record<string, unknown> | undefined,
  includeSalary: boolean
): Record<string, unknown> {
  const m = meta || {};
  const teachingClasses =
    Array.isArray(r.teaching_classes) && r.teaching_classes.length
      ? r.teaching_classes
      : Array.isArray(m.teachingClasses)
      ? m.teachingClasses
      : [];
  const teachingAssignments =
    Array.isArray(r.teaching_assignments) && r.teaching_assignments.length
      ? r.teaching_assignments
      : Array.isArray(m.teachingAssignments)
      ? m.teachingAssignments
      : [];
  const base: Record<string, unknown> = {
    id: String(r.id || ""),
    name: String(r.name || ""),
    teacherCode: String(r.teacher_code || m.teacherCode || ""),
    subject: String(r.subject || ""),
    additionalSubjects: Array.isArray(m.additionalSubjects)
      ? m.additionalSubjects
      : Array.isArray(r.additional_subjects)
      ? r.additional_subjects
      : [],
    subjects: Array.isArray(m.subjects) ? m.subjects : [],
    designation: String(r.designation || m.designation || ""),
    phone: String(r.phone || ""),
    qualification: String(r.qualification || ""),
    joinDate: String(r.join_date || m.joinDate || ""),
    classTeacherClass: String(r.class_teacher_class || m.classTeacherClass || ""),
    classTeacherSection: String(r.class_teacher_section || m.classTeacherSection || ""),
    teachingClasses,
    teachingAssignments,
    bloodGroup: String(r.blood_group || m.bloodGroup || ""),
    status: String(r.status || m.status || "সক্রিয়"),
    photo: String(r.photo || ""),
  };
  if (includeSalary) {
    base.email = String(r.email || m.email || "");
    base.address = String(r.address || m.address || "");
    base.monthlySalary = Number(r.monthly_salary || m.monthlySalary || 0);
    base.monthlyAllowance = Number(r.monthly_allowance || m.monthlyAllowance || 0);
    base.salaryHistory =
      Array.isArray(r.salary_history) && r.salary_history.length
        ? r.salary_history
        : Array.isArray(m.salaryHistory)
        ? m.salaryHistory
        : [];
  }
  return base;
}

function safeAdmissionImgRef(val: unknown): string {
  if (typeof val !== "string") return "";
  const s = val.trim();
  if (/^https?:\/\//i.test(s)) return s;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(s) && s.length <= 750000) return s;
  return "";
}

function extractAdmissionMeta(r: Record<string, unknown>): Record<string, unknown> {
  return {
    year: String(r.year || "").trim().slice(0, 16),
    studentUserId: String(r.studentUserId || "").trim().toUpperCase().slice(0, 48),
    nameEn: String(r.nameEn || "").trim().slice(0, 140),
    dob: String(r.dob || "").trim().slice(0, 40),
    dobInWords: String(r.dobInWords || "").trim().slice(0, 220),
    gender: String(r.gender || "").trim().slice(0, 32),
    nationality: String(r.nationality || r.fatherNationality || r.motherNationality || "").trim().slice(0, 100),
    fatherName: String(r.fatherName || "").trim().slice(0, 140),
    fatherNameEn: String(r.fatherNameEn || "").trim().slice(0, 140),
    fatherNationality: String(r.fatherNationality || r.nationality || "").trim().slice(0, 100),
    motherName: String(r.motherName || "").trim().slice(0, 140),
    motherNameEn: String(r.motherNameEn || "").trim().slice(0, 140),
    motherNationality: String(r.motherNationality || "").trim().slice(0, 100),
    birthPlace: String(r.birthPlace || "").trim().slice(0, 160),
    birthPlaceEn: String(r.birthPlaceEn || "").trim().slice(0, 160),
    presentAddress: String(r.presentAddress || "").trim().slice(0, 320),
    permanentAddress: String(r.permanentAddress || "").trim().slice(0, 320),
    permanentAddressEn: String(r.permanentAddressEn || "").trim().slice(0, 320),
    linkedStudentId: String(r.linkedStudentId || "").trim().slice(0, 80),
    assignedRoll: Number(r.assignedRoll) > 0 ? Math.round(Number(r.assignedRoll)) : 0,
    approvedAt: String(r.approvedAt || "").trim().slice(0, 40),
    paymentMethod: String(r.paymentMethod || "").trim().slice(0, 64),
    paymentAccount: String(r.paymentAccount || "").trim().slice(0, 140),
    paymentTxId: String(r.paymentTxId || "").trim().slice(0, 100),
    paymentAmount: Number(r.paymentAmount) > 0 ? Math.round(Number(r.paymentAmount)) : 0,
    paymentReceiptUrl: safeAdmissionImgRef(r.paymentReceiptUrl),
    paymentReceiptStoragePath: String(r.paymentReceiptStoragePath || "").trim().slice(0, 260),
    photo: safeAdmissionImgRef(r.photo || r.studentPhotoUrl),
    birthCertificateUrl: safeAdmissionImgRef(r.birthCertificateUrl),
    birthCertificateStoragePath: String(r.birthCertificateStoragePath || "").trim().slice(0, 260),
    studentPhotoUrl: safeAdmissionImgRef(r.studentPhotoUrl || r.photo),
    studentPhotoStoragePath: String(r.studentPhotoStoragePath || "").trim().slice(0, 260),
  };
}

async function uploadPublicAdmissionImage(
  client: SupabaseClient,
  source: string,
  subFolder: string
): Promise<{ url: string; storagePath: string }> {
  const s = String(source || "").trim();
  if (!s) return { url: "", storagePath: "" };
  if (/^https?:\/\//i.test(s)) return { url: s, storagePath: "" };
  const match = s.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (!match) return { url: "", storagePath: "" };

  const mime = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  if (!buffer.length || buffer.length > 6 * 1024 * 1024) {
    return { url: "", storagePath: "" };
  }

  const storagePath = `admissions/${subFolder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  try {
    const { error: uploadErr } = await client.storage
      .from(STORAGE_BUCKET)
      .upload(storagePath, buffer, {
        contentType: mime,
        upsert: false,
      });
    if (!uploadErr) {
      const { data: urlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
      if (urlData?.publicUrl) {
        return { url: urlData.publicUrl, storagePath };
      }
    }
  } catch {
    // Fall back to safe compact dataUrl below
  }
  return { url: s.length <= 750000 ? s : "", storagePath: "" };
}

async function loadAdmissionDetailsMapFromSupabase(
  client: SupabaseClient
): Promise<Record<string, Record<string, unknown>>> {
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__admission_details_v1__")
      .maybeSingle();
    if (error || !data) return {};
    if (String(data.category || "") !== "__system_admission_details__") return {};
    const parsed = JSON.parse(String(data.note || "{}"));
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, Record<string, unknown>>)
      : {};
  } catch {
    return {};
  }
}

async function saveAdmissionDetailsMapToSupabase(
  client: SupabaseClient,
  detailsMap: Record<string, Record<string, unknown>>
): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await client.from("office_docs").upsert(
    {
      id: "__admission_details_v1__",
      title: "Online Admission Extended Details & Documents",
      category: "__system_admission_details__",
      doc_date: now.slice(0, 10),
      note: JSON.stringify(detailsMap),
      updated_at: now,
    },
    { onConflict: "id" }
  );
  if (error) throw error;
}

export interface StudentAuthEntry {
  userId: string;
  salt: string;
  hash: string;
  encPassword?: string;
  admissionId: string;
  linkedStudentId?: string;
  name?: string;
  cls?: string;
  section?: string;
  year?: string;
  directActive?: boolean;
  createdAt?: string;
}

export interface StudentFeePaymentEntry {
  id: string;
  studentId: string;
  admissionId: string;
  studentUserId: string;
  studentName: string;
  year: string;
  cls: string;
  section: string;
  roll: number;
  feeHead: string;
  costItemId?: string;
  month: string;
  paymentDate?: string;
  amount: number;
  paymentMethod: string;
  paymentAccount: string;
  paymentTxId: string;
  note?: string;
  receiptUrl: string;
  receiptStoragePath?: string;
  status: "pending" | "approved" | "rejected";
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface RecruitmentEducationItem {
  id: string;
  level: string;
  department?: string;
  institution: string;
  board: string;
  result: string;
  year: string;
  certificateUrl?: string;
  certificateName?: string;
  certificateMime?: string;
  certificateStoragePath?: string;
}

export interface RecruitmentExperienceItem {
  id: string;
  organization: string;
  designation: string;
  duration: string;
  details?: string;
}

export interface RecruitmentApplicationEntry {
  id: string;
  applicationNo: string;
  designation: string;
  nameBn: string;
  nameEn: string;
  fatherName: string;
  motherName: string;
  phone: string;
  presentAddress: string;
  permanentAddress: string;
  sameAsPresent: boolean;
  educations: RecruitmentEducationItem[];
  experiences: RecruitmentExperienceItem[];
  photoUrl: string;
  photoStoragePath?: string;
  signatureUrl: string;
  signatureStoragePath?: string;
  status: "pending" | "provisional" | "approved";
  routedTo?: "" | "teachers" | "employees";
  linkedRecordId?: string;
  year?: string;
  submittedAt: string;
  provisionalAt?: string;
  provisionalBy?: string;
  approvedAt?: string;
  approvedBy?: string;
  updatedAt?: string;
}

export async function loadStudentAuthMapFromSupabase(): Promise<Record<string, StudentAuthEntry>> {
  const client = getSupabaseClient();
  if (!client) return {};
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__student_auth_v1__")
      .maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_student_auth__") return {};
    const parsed = JSON.parse(String(data.note || "{}"));
    return parsed && typeof parsed === "object" ? (parsed as Record<string, StudentAuthEntry>) : {};
  } catch {
    return {};
  }
}

export async function saveStudentAuthMapToSupabase(
  authMap: Record<string, StudentAuthEntry>
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const now = new Date().toISOString();
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__student_auth_v1__",
        title: "Student Portal Credentials",
        category: "__system_student_auth__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify(authMap),
        updated_at: now,
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function loadAdmissionByIdFromSupabase(
  admissionId: string
): Promise<Record<string, unknown> | null> {
  const client = getSupabaseClient();
  if (!client || !admissionId) return null;
  try {
    const { data: row, error } = await client
      .from("admissions")
      .select("*")
      .eq("id", admissionId)
      .maybeSingle();
    if (error || !row) return null;
    const detailsMap = await loadAdmissionDetailsMapFromSupabase(client);
    const extra = detailsMap[admissionId] && typeof detailsMap[admissionId] === "object" ? detailsMap[admissionId] : {};
    return {
      ...extra,
      id: String(row.id || ""),
      name: String(row.name || ""),
      cls: String(row.cls || ""),
      section: String(row.section || "ক"),
      guardian: String(row.guardian || ""),
      phone: String(row.phone || ""),
      address: String(row.address || ""),
      status: String(row.status || "pending"),
      date: String(row.apply_date || ""),
    };
  } catch {
    return null;
  }
}

export async function loadStudentFeePaymentsFromSupabase(): Promise<StudentFeePaymentEntry[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__student_fee_payments_v1__")
      .maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_student_fee_payments__") return [];
    const parsed = JSON.parse(String(data.note || "[]"));
    return Array.isArray(parsed) ? (parsed as StudentFeePaymentEntry[]) : [];
  } catch {
    return [];
  }
}

export async function saveStudentFeePaymentsToSupabase(
  list: StudentFeePaymentEntry[]
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const now = new Date().toISOString();
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__student_fee_payments_v1__",
        title: "Student Fee Payment Submissions",
        category: "__system_student_fee_payments__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify(list),
        updated_at: now,
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

export function enrichPaymentHistoryWithReceipts<T extends Record<string, unknown>>(
  historyRows: T[],
  feePayments: Record<string, unknown>[]
): T[] {
  if (!Array.isArray(historyRows) || !historyRows.length) return [];
  const validPays = (Array.isArray(feePayments) ? feePayments : []).filter(
    (p) => p && String(p.receiptUrl || "").trim() && String(p.status || "") !== "rejected"
  );
  if (!validPays.length) return historyRows;

  return historyRows.map((h) => {
    if (!h || String(h.receiptUrl || "").trim()) return h;
    const hPid = String(h.paymentId || "").trim();
    const hSid = String(h.studentId || "").trim();
    const hAmt = Math.round(Number(h.amount || 0));
    const hDate = String(h.date || "").slice(0, 10);
    const hHead = String(h.head || "").trim();
    const hNote = String(h.note || "");

    const matched =
      (hPid ? validPays.find((p) => String(p.id || "") === hPid) : undefined) ||
      validPays.find((p) => {
        const pSid = String(p.studentId || "").trim();
        if (hSid && pSid && pSid !== hSid) return false;
        if (!hSid && !pSid) return false;
        if (hSid && !pSid) return false;
        const pAmt = Math.round(Number(p.amount || 0));
        if (pAmt !== hAmt) return false;
        const pTx = String(p.paymentTxId || "").trim();
        if (pTx && hNote.includes(pTx)) return true;
        const pDate = String(p.paymentDate || p.submittedAt || "").slice(0, 10);
        const pHead = String(p.feeHead || "").trim();
        const sameDate = Boolean(hDate && pDate && hDate === pDate);
        const sameHead = Boolean(hHead && pHead && (hHead === pHead || hHead.startsWith(pHead)));
        return sameDate && sameHead;
      }) ||
      validPays.find((p) => {
        const pSid = String(p.studentId || "").trim();
        if (!hSid || pSid !== hSid) return false;
        const pAmt = Math.round(Number(p.amount || 0));
        if (pAmt !== hAmt) return false;
        const pDate = String(p.paymentDate || p.submittedAt || "").slice(0, 10);
        return Boolean(hDate && pDate && hDate === pDate);
      });

    if (!matched) return h;
    return {
      ...h,
      receiptUrl: String(matched.receiptUrl || ""),
      paymentId: hPid || String(matched.id || ""),
    };
  });
}

export async function uploadFeeReceiptImageToSupabase(
  receiptDataUrl: string
): Promise<{ url: string; storagePath: string }> {
  const client = getSupabaseClient();
  const s = String(receiptDataUrl || "").trim();
  if (!s) return { url: "", storagePath: "" };
  if (/^https?:\/\//i.test(s)) return { url: s, storagePath: "" };
  if (!client) return { url: s.length <= 750000 ? s : "", storagePath: "" };
  return uploadPublicAdmissionImage(client, s, "fee-receipts");
}

export async function loadRecruitmentApplicationsFromSupabase(): Promise<RecruitmentApplicationEntry[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__school_recruitment_v1__")
      .maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_recruitment__") return [];
    const parsed = JSON.parse(String(data.note || "[]"));
    return Array.isArray(parsed) ? (parsed as RecruitmentApplicationEntry[]) : [];
  } catch {
    return [];
  }
}

export async function saveRecruitmentApplicationsToSupabase(
  list: RecruitmentApplicationEntry[]
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const now = new Date().toISOString();
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__school_recruitment_v1__",
        title: "Recruitment Applications Archive",
        category: "__system_recruitment__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify(list),
        updated_at: now,
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function uploadRecruitmentAssetToSupabase(
  source: string,
  subFolder: "photos" | "signatures" | "certificates",
  allowPdf = false
): Promise<{ url: string; storagePath: string }> {
  const s = String(source || "").trim();
  if (!s) return { url: "", storagePath: "" };
  if (/^https?:\/\//i.test(s)) {
    try {
      const parsed = new URL(s);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return { url: parsed.toString(), storagePath: "" };
      }
    } catch {
      return { url: "", storagePath: "" };
    }
  }
  const match = s.match(/^data:((?:image\/(?:jpeg|jpg|png|webp))|(?:application\/pdf));base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (!match) return { url: "", storagePath: "" };
  const rawMime = match[1].toLowerCase();
  const mime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
  if (mime === "application/pdf" && !allowPdf) {
    return { url: "", storagePath: "" };
  }
  const ext =
    mime === "application/pdf"
      ? "pdf"
      : mime === "image/png"
      ? "png"
      : mime === "image/webp"
      ? "webp"
      : "jpg";
  const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  const maxBytes = mime === "application/pdf" ? 8 * 1024 * 1024 : 5 * 1024 * 1024;
  if (!buffer.length || buffer.length > maxBytes) {
    return { url: "", storagePath: "" };
  }

  const client = getSupabaseClient();
  if (client) {
    const storagePath = `recruitment/${subFolder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    try {
      const { error: uploadErr } = await client.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, buffer, {
          contentType: mime,
          upsert: false,
        });
      if (!uploadErr) {
        const { data: urlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
        if (urlData?.publicUrl) {
          return { url: urlData.publicUrl, storagePath };
        }
      }
    } catch {
      // Fallback below
    }
  }
  return { url: s.length <= 3_000_000 ? s : "", storagePath: "" };
}

export async function deleteRecruitmentStorageFilesFromSupabase(paths: string[]): Promise<void> {
  const client = getSupabaseClient();
  const cleanPaths = (paths || []).map((p) => String(p || "").trim()).filter(Boolean);
  if (!client || cleanPaths.length === 0) return;
  await client.storage.from(STORAGE_BUCKET).remove(cleanPaths).catch(() => {});
}

export async function loadStudentScopedBundleFromSupabase(params: {
  admissionId?: string;
  linkedStudentId?: string;
  studentUserId?: string;
}) {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const admissionId = String(params.admissionId || "").trim();
    const linkedStudentId = String(params.linkedStudentId || "").trim();
    const studentUserId = String(params.studentUserId || "").trim().toUpperCase();

    const [baseAdmObj, detailsMap, allAdmissionsRes, allStudentsRes, costsRes, payHistRes, resultsRes, feeSubs] = await Promise.all([
      admissionId ? loadAdmissionByIdFromSupabase(admissionId) : Promise.resolve(null),
      loadAdmissionDetailsMapFromSupabase(client),
      fetchAllRows(client, "admissions", "*", "id"),
      fetchAllRows(client, "students", "*", "id"),
      fetchAllRows(client, "student_costs", "*", "id"),
      fetchAllRows(client, "student_payment_history", "*", "id"),
      fetchAllRows(client, "results", "*", "id"),
      loadStudentFeePaymentsFromSupabase(),
    ]);

    const activeStudentIds = new Set(allStudentsRes.rows.map((r) => String(r.id || "")));
    let admObj: Record<string, unknown> | null = baseAdmObj;

    if (studentUserId) {
      const matchingAdmissions = allAdmissionsRes.rows
        .map((row) => {
          const id = String(row.id || "");
          const extra = detailsMap[id] && typeof detailsMap[id] === "object" ? detailsMap[id] : {};
          return {
            ...extra,
            id,
            name: String(row.name || ""),
            cls: String(row.cls || ""),
            section: String(row.section || "ক"),
            guardian: String(row.guardian || ""),
            phone: String(row.phone || ""),
            address: String(row.address || ""),
            status: String(row.status || "pending"),
            date: String(row.apply_date || ""),
          } as Record<string, unknown>;
        })
        .filter(
          (a) =>
            String(a.status || "") === "approved" &&
            String(a.studentUserId || "").trim().toUpperCase() === studentUserId
        );

      const activeYearMatch = matchingAdmissions.find((a) => activeStudentIds.has(String(a.linkedStudentId || "")));
      if (activeYearMatch) {
        admObj = activeYearMatch;
      } else if (!admObj && matchingAdmissions.length > 0) {
        matchingAdmissions.sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
        admObj = matchingAdmissions[0];
      }
    }

    let matchedStudentRow: Record<string, unknown> | undefined;
    const admLinkedId = admObj ? String(admObj.linkedStudentId || "") : "";
    if (admLinkedId) {
      matchedStudentRow = allStudentsRes.rows.find((r) => String(r.id || "") === admLinkedId);
    }
    if (!matchedStudentRow && linkedStudentId) {
      matchedStudentRow = allStudentsRes.rows.find((r) => String(r.id || "") === linkedStudentId);
    }
    if (!matchedStudentRow && admObj) {
      matchedStudentRow = allStudentsRes.rows.find(
        (r) =>
          String(r.name || "") === String(admObj!.name || "") &&
          String(r.cls || "") === String(admObj!.cls || "") &&
          String(r.phone || "") === String(admObj!.phone || "")
      );
    }

    const sid = matchedStudentRow ? String(matchedStudentRow.id || "") : (admLinkedId || linkedStudentId);
    const student = matchedStudentRow
      ? {
          id: sid,
          name: String(matchedStudentRow.name || ""),
          cls: String(matchedStudentRow.cls || ""),
          roll: Number(matchedStudentRow.roll || 0),
          section: String(matchedStudentRow.section || "ক"),
          guardian: String(matchedStudentRow.guardian || ""),
          phone: String(matchedStudentRow.phone || ""),
          payable: Number(matchedStudentRow.payable || 0),
          paid: Number(matchedStudentRow.paid || 0),
          photo: String(matchedStudentRow.photo || ""),
          admissionDate: String(matchedStudentRow.admission_date || ""),
        }
      : null;

    const costs = sid
      ? costsRes.rows
          .filter((r) => String(r.student_id || "") === sid)
          .map((r) => ({
            id: String(r.id || ""),
            studentId: sid,
            costTypeId: String(r.cost_type_id || ""),
            name: String(r.name || ""),
            amount: Number(r.amount || 0),
            paid: Number(r.paid || 0),
          }))
      : [];

    const paymentHistory = sid
      ? enrichPaymentHistoryWithReceipts(
          payHistRes.rows
            .filter((r) => String(r.student_id || "") === sid)
            .map((r) => ({
              id: String(r.id || ""),
              studentId: sid,
              date: String(r.pay_date || ""),
              time: String(r.pay_time || ""),
              head: String(r.head || ""),
              amount: Number(r.amount || 0),
              note: String(r.note || ""),
            }))
            .reverse(),
          feeSubs as unknown as Record<string, unknown>[]
        )
      : [];

    const resultRow = sid ? resultsRes.rows.find((r) => String(r.student_id || "") === sid) : undefined;
    const resolvedAdmId = admObj ? String(admObj.id || admissionId) : admissionId;
    const resolvedYear = admObj && admObj.year ? String(admObj.year) : "";
    const ownSubmissions = feeSubs.filter((f) => {
      const fYr = String(
        f.year ||
          (typeof f.paymentDate === "string" && /^\d{4}/.test(f.paymentDate) ? f.paymentDate.slice(0, 4) : "") ||
          (typeof f.submittedAt === "string" && /^\d{4}/.test(f.submittedAt) ? f.submittedAt.slice(0, 4) : "")
      ).trim();
      if (resolvedYear && fYr !== resolvedYear) return false;
      return Boolean(
        (resolvedAdmId && f.admissionId === resolvedAdmId) ||
          (studentUserId && f.studentUserId.toUpperCase() === studentUserId) ||
          (sid && f.studentId === sid)
      );
    });

    return {
      admission: admObj,
      student,
      costs,
      paymentHistory,
      feeSubmissions: ownSubmissions,
      results: resultRow && typeof resultRow.marks === "object" ? resultRow.marks : null,
    };
  } catch {
    return null;
  }
}

const SEED_2026_MARKER_ID = "__seed_2026_full10_v1__";
let seed2026CompletedInMem = false;
let seed2026InFlight: Promise<{
  ok: boolean;
  seeded: boolean;
  alreadySeeded?: boolean;
  students?: Record<string, unknown>[];
  admissions?: Record<string, unknown>[];
  studentCosts?: Record<string, unknown>[];
  paymentHistory?: Record<string, unknown>[];
  yearState?: Record<string, unknown>;
}> | null = null;

export async function ensure2026TenFullInfoSeedInSupabase(): Promise<{
  ok: boolean;
  seeded: boolean;
  alreadySeeded?: boolean;
  students?: Record<string, unknown>[];
  admissions?: Record<string, unknown>[];
  studentCosts?: Record<string, unknown>[];
  paymentHistory?: Record<string, unknown>[];
  yearState?: Record<string, unknown>;
}> {
  if (seed2026CompletedInMem) {
    return { ok: true, seeded: false, alreadySeeded: true };
  }
  if (seed2026InFlight) {
    return seed2026InFlight;
  }

  seed2026InFlight = (async () => {
    const client = getSupabaseClient();
    if (!client) {
      return { ok: false, seeded: false };
    }

    try {
      const { data: markerRow, error: markerErr } = await client
        .from("office_docs")
        .select("id")
        .eq("id", SEED_2026_MARKER_ID)
        .maybeSingle();

      if (markerErr && isSchemaMissingError(markerErr)) {
        return { ok: false, seeded: false };
      }

      if (markerRow && markerRow.id === SEED_2026_MARKER_ID) {
        seed2026CompletedInMem = true;
        return { ok: true, seeded: false, alreadySeeded: true };
      }

      const fullSnap = await loadFullSnapshot(true);
      if (!fullSnap.ok || !fullSnap.data) {
        return { ok: false, seeded: false };
      }

      const d = fullSnap.data as Record<string, unknown>;
      const rawYearState =
        d.yearState && typeof d.yearState === "object"
          ? (d.yearState as Record<string, unknown>)
          : {};
      const activeYr = String(rawYearState.activeYear || "2026").trim() || "2026";
      const availYears = Array.isArray(rawYearState.availableYears)
        ? (rawYearState.availableYears as string[])
        : ["2024", "2025", "2026", "2027", "2028"];
      const prevSnaps =
        rawYearState.yearSnapshots && typeof rawYearState.yearSnapshots === "object"
          ? ({ ...(rawYearState.yearSnapshots as Record<string, Record<string, unknown>>) })
          : {};

      const base2026Snap =
        prevSnaps["2026"] && typeof prevSnaps["2026"] === "object"
          ? { ...prevSnaps["2026"] }
          : {};

      const clsList =
        Array.isArray(base2026Snap.classes) && base2026Snap.classes.length
          ? base2026Snap.classes
          : Array.isArray(d.classes) && d.classes.length
          ? (d.classes as Record<string, unknown>[])
          : [];
      const costTypeList =
        Array.isArray(base2026Snap.costTypes) && base2026Snap.costTypes.length
          ? base2026Snap.costTypes
          : Array.isArray(d.costTypes) && d.costTypes.length
          ? (d.costTypes as Record<string, unknown>[])
          : [];

      if (!clsList.length) {
        return { ok: false, seeded: false };
      }

      const existing2026Students =
        Array.isArray(base2026Snap.students) && base2026Snap.students.length
          ? base2026Snap.students
          : activeYr === "2026" && Array.isArray(d.students)
          ? (d.students as Record<string, unknown>[])
          : [];
      const existing2026Admissions =
        Array.isArray(base2026Snap.admissions) && base2026Snap.admissions.length
          ? base2026Snap.admissions
          : Array.isArray(d.admissions)
          ? (d.admissions as Record<string, unknown>[]).filter(
              (a) => !a.year || String(a.year) === "2026"
            )
          : [];
      const existing2026Costs =
        Array.isArray(base2026Snap.studentCosts) && base2026Snap.studentCosts.length
          ? base2026Snap.studentCosts
          : activeYr === "2026" && Array.isArray(d.studentCosts)
          ? (d.studentCosts as Record<string, unknown>[])
          : [];
      const existing2026History =
        Array.isArray(base2026Snap.paymentHistory) && base2026Snap.paymentHistory.length
          ? base2026Snap.paymentHistory
          : activeYr === "2026" && Array.isArray(d.paymentHistory)
          ? (d.paymentHistory as Record<string, unknown>[])
          : [];

      const checkSnap = {
        classes: clsList,
        students: existing2026Students,
        admissions: existing2026Admissions,
        seed2026Done: Boolean(base2026Snap.seed2026Done),
        _userModified2026: Boolean(base2026Snap._userModified2026),
      };

      const needsSeed = Boolean(yearSnapshotNeeds2026TenFullInfoSeed(checkSnap, clsList));
      const now = new Date().toISOString();

      if (!needsSeed) {
        await client.from("office_docs").upsert(
          {
            id: SEED_2026_MARKER_ID,
            title: "2026 Full Info 10x Seed Marker",
            category: "__system_seed__",
            doc_date: now.slice(0, 10),
            note: JSON.stringify({ seededAt: now, count: existing2026Students.length }),
            updated_at: now,
          },
          { onConflict: "id" }
        );
        seed2026CompletedInMem = true;
        return { ok: true, seeded: false, alreadySeeded: true };
      }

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

      const next2026Snap: Record<string, unknown> = {
        ...base2026Snap,
        settings: base2026Snap.settings || d.settings || {},
        classes: clsList,
        costTypes: costTypeList,
        subjects: Array.isArray(base2026Snap.subjects) && base2026Snap.subjects.length ? base2026Snap.subjects : (d.subjects || []),
        teachers: Array.isArray(base2026Snap.teachers) && base2026Snap.teachers.length ? base2026Snap.teachers : (d.teachers || []),
        notices: Array.isArray(base2026Snap.notices) ? base2026Snap.notices : (d.notices || []),
        books: Array.isArray(base2026Snap.books) ? base2026Snap.books : (d.books || []),
        routes: Array.isArray(base2026Snap.routes) ? base2026Snap.routes : (d.routes || []),
        routine: base2026Snap.routine || d.routine || null,
        students: upgraded.students,
        admissions: upgraded.admissions,
        studentCosts: upgraded.studentCosts,
        paymentHistory: upgraded.paymentHistory,
      };

      const nextSnaps = {
        ...prevSnaps,
        "2026": next2026Snap,
      };
      const nextYearState: Record<string, unknown> = {
        activeYear: activeYr,
        availableYears: availYears.includes("2026") ? availYears : ["2026", ...availYears],
        yearSnapshots: nextSnaps,
      };

      const syncChanges: Record<string, unknown> = {
        admissions: upgraded.admissions,
        yearState: nextYearState,
      };
      if (activeYr === "2026") {
        syncChanges.students = upgraded.students;
        syncChanges.studentCosts = upgraded.studentCosts;
        syncChanges.paymentHistory = upgraded.paymentHistory;
      }

      const syncRes = await syncSlicesToSupabase(syncChanges, {}, { isMaster: true });
      if (!syncRes.ok) {
        return { ok: false, seeded: false };
      }

      await client.from("office_docs").upsert(
        {
          id: SEED_2026_MARKER_ID,
          title: "2026 Full Info 10x Seed Marker",
          category: "__system_seed__",
          doc_date: now.slice(0, 10),
          note: JSON.stringify({ seededAt: now, count: upgraded.students.length }),
          updated_at: now,
        },
        { onConflict: "id" }
      );
      seed2026CompletedInMem = true;

      return {
        ok: true,
        seeded: true,
        students: upgraded.students,
        admissions: upgraded.admissions,
        studentCosts: upgraded.studentCosts,
        paymentHistory: upgraded.paymentHistory,
        yearState: nextYearState,
      };
    } catch {
      return { ok: false, seeded: false };
    } finally {
      seed2026InFlight = null;
    }
  })();

  return seed2026InFlight;
}

export type StaffPermissionLevel = "view" | "view_edit" | "view_edit_delete";

export interface StaffAuthAccount {
  id: string;
  name: string;
  designation: string;
  email: string;
  phone: string;
  photoUrl: string;
  photoStoragePath?: string;
  salt: string;
  hash: string;
  encPassword?: string;
  active: boolean;
  modulePermissions?: Record<string, StaffPermissionLevel>;
  dashboardWidgets?: string[];
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

export async function loadStaffAccountsFromSupabase(): Promise<{
  ok: boolean;
  found: boolean;
  accounts: StaffAuthAccount[];
}> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, found: false, accounts: [] };
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__staff_auth_v1__")
      .maybeSingle();
    if (error) return { ok: false, found: false, accounts: [] };
    if (!data || String(data.category || "") !== "__system_staff_auth__") {
      return { ok: true, found: false, accounts: [] };
    }
    const parsed = JSON.parse(String(data.note || "[]"));
    return {
      ok: true,
      found: true,
      accounts: Array.isArray(parsed) ? (parsed as StaffAuthAccount[]) : [],
    };
  } catch {
    return { ok: false, found: false, accounts: [] };
  }
}

export async function saveStaffAccountsToSupabase(
  accounts: StaffAuthAccount[]
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const now = new Date().toISOString();
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__staff_auth_v1__",
        title: "Teacher & Staff Auth Accounts",
        category: "__system_staff_auth__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify(accounts),
        updated_at: now,
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function uploadStaffAccountPhotoToSupabase(
  source: string
): Promise<{ url: string; storagePath: string }> {
  const s = String(source || "").trim();
  if (!s) return { url: "", storagePath: "" };
  if (/^https?:\/\//i.test(s)) {
    try {
      const parsed = new URL(s);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return { url: parsed.toString(), storagePath: "" };
      }
    } catch {
      return { url: "", storagePath: "" };
    }
  }
  const match = s.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (!match) return { url: "", storagePath: "" };
  const rawMime = match[1].toLowerCase();
  const mime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
  const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  if (!buffer.length || buffer.length > 5 * 1024 * 1024) {
    return { url: "", storagePath: "" };
  }

  const client = getSupabaseClient();
  if (client) {
    const storagePath = `staff-accounts/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    try {
      const { error: uploadErr } = await client.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, buffer, {
          contentType: mime,
          upsert: false,
        });
      if (!uploadErr) {
        const { data: urlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
        if (urlData?.publicUrl) {
          return { url: urlData.publicUrl, storagePath };
        }
      }
    } catch {
      // Fallback to inline data URL below
    }
  }
  return { url: s.length <= 2_500_000 ? s : "", storagePath: "" };
}

export async function deleteStaffAccountPhotoFromSupabase(storagePath?: string): Promise<void> {
  const client = getSupabaseClient();
  const p = String(storagePath || "").trim();
  if (!client || !p) return;
  await client.storage.from(STORAGE_BUCKET).remove([p]).catch(() => {});
}

export const DEV_SETTING_KEYS = [
  "devPhoto",
  "devName",
  "devNameEn",
  "devTitleBn",
  "devTitleEn",
  "devAddress",
  "devAddressEn",
  "devMobile",
  "devEmail",
  "devFb",
  "devWa",
  "devYt",
  "devIg",
  "devTg",
  "devWeb",
] as const;

export const DEFAULT_DEV_PROFILE: Record<string, string> = {
  devPhoto: "",
  devName: "মোঃ সিজু আহমেদ",
  devNameEn: "Md. Sizu Ahmed",
  devTitleBn: "ফুল-স্ট্যাক ওয়েব ডেভেলপার",
  devTitleEn: "Full-Stack Web Developer",
  devAddress: "মিরপুর-১০, ঢাকা-১২১৬, বাংলাদেশ",
  devAddressEn: "Mirpur-10, Dhaka-1216, Bangladesh",
  devMobile: "01711-000100",
  devEmail: "sizu111@gmail.com",
  devFb: "https://www.facebook.com/",
  devWa: "https://wa.me/8801711000100",
  devYt: "https://www.youtube.com/",
  devIg: "https://www.instagram.com/",
  devTg: "https://t.me/",
  devWeb: "https://github.com/",
};

function sanitizeDevHttpUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const s = raw.trim().slice(0, 500);
  if (!s) return "";
  try {
    const parsed = new URL(s);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return "";
  }
  return "";
}

function sanitizeDevPhotoValue(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\r\n]+$/i.test(s)) {
    return s.length <= 2_600_000 ? s : "";
  }
  if (/^\/(?:assets|api\/media)\/[A-Za-z0-9._\-\/]+$/.test(s) && !s.includes("..")) {
    return s.slice(0, 600);
  }
  return sanitizeDevHttpUrl(s);
}

export function sanitizeDeveloperProfile(
  raw: unknown,
  fallbackBase?: Record<string, unknown> | null
): Record<string, string> {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const fb =
    fallbackBase && typeof fallbackBase === "object" && !Array.isArray(fallbackBase)
      ? fallbackBase
      : DEFAULT_DEV_PROFILE;
  const pickText = (k: string, maxLen = 240) => {
    const val = k in src ? src[k] : fb[k];
    return typeof val === "string" ? val.trim().slice(0, maxLen) : "";
  };
  const pickUrl = (k: string) => {
    const val = k in src ? src[k] : fb[k];
    return sanitizeDevHttpUrl(val);
  };
  return {
    devPhoto: sanitizeDevPhotoValue("devPhoto" in src ? src.devPhoto : fb.devPhoto),
    devName: pickText("devName", 160),
    devNameEn: pickText("devNameEn", 160),
    devTitleBn: pickText("devTitleBn", 160),
    devTitleEn: pickText("devTitleEn", 160),
    devAddress: pickText("devAddress", 300),
    devAddressEn: pickText("devAddressEn", 300),
    devMobile: pickText("devMobile", 60),
    devEmail: pickText("devEmail", 160),
    devFb: pickUrl("devFb"),
    devWa: pickUrl("devWa"),
    devYt: pickUrl("devYt"),
    devIg: pickUrl("devIg"),
    devTg: pickUrl("devTg"),
    devWeb: pickUrl("devWeb"),
  };
}

export async function loadDeveloperProfileFromSupabase(
  clientArg?: SupabaseClient | null
): Promise<Record<string, string> | null> {
  const client = clientArg || getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__developer_profile_v1__")
      .maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_developer_profile__") {
      return null;
    }
    const parsed = JSON.parse(String(data.note || "null"));
    if (!parsed || typeof parsed !== "object") return null;
    const rawProfile =
      (parsed as Record<string, unknown>).profile &&
      typeof (parsed as Record<string, unknown>).profile === "object"
        ? ((parsed as Record<string, unknown>).profile as Record<string, unknown>)
        : (parsed as Record<string, unknown>);
    return sanitizeDeveloperProfile(rawProfile, DEFAULT_DEV_PROFILE);
  } catch {
    return null;
  }
}

export async function saveDeveloperProfileToSupabase(
  profile: Record<string, string>
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const now = new Date().toISOString();
    const cleanProfile = sanitizeDeveloperProfile(profile, DEFAULT_DEV_PROFILE);
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__developer_profile_v1__",
        title: "Footer Developer Profile & Photo",
        category: "__system_developer_profile__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ configured: true, updatedAt: now, profile: cleanProfile }),
        updated_at: now,
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

export const LEADERSHIP_PROFILE_KEYS = [
  "founderName",
  "founderPhoto",
  "founderMsg",
  "principalPhoto",
  "vicePrincipalName",
  "vicePrincipalPhoto",
  "vicePrincipalMsg",
] as const;

export const DEFAULT_LEADERSHIP_PROFILES: Record<string, string> = {
  founderName: "",
  founderPhoto: "",
  founderMsg: "",
  principalPhoto: "",
  vicePrincipalName: "",
  vicePrincipalPhoto: "",
  vicePrincipalMsg: "",
};

export function sanitizeLeadershipProfiles(
  raw: unknown,
  fallbackBase?: Record<string, unknown> | null
): Record<string, string> {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const fb =
    fallbackBase && typeof fallbackBase === "object" && !Array.isArray(fallbackBase)
      ? fallbackBase
      : DEFAULT_LEADERSHIP_PROFILES;
  const pickText = (k: string, maxLen = 200) => {
    const val = k in src ? src[k] : fb[k];
    return typeof val === "string" ? val.trim().slice(0, maxLen) : "";
  };
  return {
    founderName: pickText("founderName", 180),
    founderPhoto: sanitizeDevPhotoValue("founderPhoto" in src ? src.founderPhoto : fb.founderPhoto),
    founderMsg: pickText("founderMsg", 2400),
    principalPhoto: sanitizeDevPhotoValue("principalPhoto" in src ? src.principalPhoto : fb.principalPhoto),
    vicePrincipalName: pickText("vicePrincipalName", 180),
    vicePrincipalPhoto: sanitizeDevPhotoValue("vicePrincipalPhoto" in src ? src.vicePrincipalPhoto : fb.vicePrincipalPhoto),
    vicePrincipalMsg: pickText("vicePrincipalMsg", 2400),
  };
}

export async function loadLeadershipProfilesFromSupabase(
  clientArg?: SupabaseClient | null
): Promise<Record<string, string> | null> {
  const client = clientArg || getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__leadership_profiles_v1__")
      .maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_leadership_profiles__") {
      return null;
    }
    const parsed = JSON.parse(String(data.note || "null"));
    if (!parsed || typeof parsed !== "object") return null;
    const rawProfiles =
      (parsed as Record<string, unknown>).profiles &&
      typeof (parsed as Record<string, unknown>).profiles === "object"
        ? ((parsed as Record<string, unknown>).profiles as Record<string, unknown>)
        : (parsed as Record<string, unknown>);
    return sanitizeLeadershipProfiles(rawProfiles, DEFAULT_LEADERSHIP_PROFILES);
  } catch {
    return null;
  }
}

export async function saveLeadershipProfilesToSupabase(
  profiles: Record<string, string>,
  clientArg?: SupabaseClient | null
): Promise<boolean> {
  const client = clientArg || getSupabaseClient();
  if (!client) return false;
  try {
    const now = new Date().toISOString();
    const clean = sanitizeLeadershipProfiles(profiles, DEFAULT_LEADERSHIP_PROFILES);
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__leadership_profiles_v1__",
        title: "Founder, Principal & Vice-Principal Profiles",
        category: "__system_leadership_profiles__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ configured: true, updatedAt: now, profiles: clean }),
        updated_at: now,
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

export const SITE_BRANDING_KEYS = [
  "faviconUrl",
  "headerLogo",
  "themeHeaderColor1",
  "themeHeaderColor2",
  "themeBodyColor1",
  "themeBodyColor2",
  "themeFooterColor1",
  "themeFooterColor2",
  "themeGlassAnimSpeed",
] as const;

export const DEFAULT_SITE_BRANDING: Record<string, string> = {
  faviconUrl: "",
  headerLogo: "",
  themeHeaderColor1: "",
  themeHeaderColor2: "",
  themeBodyColor1: "",
  themeBodyColor2: "",
  themeFooterColor1: "",
  themeFooterColor2: "",
  themeGlassAnimSpeed: "normal",
};

function sanitizeThemeHexValue(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  const short = s.match(/^#([0-9a-fA-F]{3})$/);
  if (short) {
    const h = short[1];
    return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`.toLowerCase();
  }
  return "";
}

function sanitizeThemeSpeedValue(raw: unknown): string {
  const v = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return v === "calm" || v === "vivid" ? v : "normal";
}

export function sanitizeFaviconValue(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=\r\n]+$/i.test(s)) {
    return s.length <= 1_500_000 ? s : "";
  }
  if (/^\/(?:assets|api\/media)\/[A-Za-z0-9._\-\/]+$/.test(s) && !s.includes("..")) {
    return s.slice(0, 600);
  }
  return sanitizeDevHttpUrl(s);
}

export function sanitizeSiteBranding(
  raw: unknown,
  fallbackBase?: Record<string, unknown> | null
): Record<string, string> {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const fb =
    fallbackBase && typeof fallbackBase === "object" && !Array.isArray(fallbackBase)
      ? fallbackBase
      : DEFAULT_SITE_BRANDING;
  return {
    faviconUrl: sanitizeFaviconValue("faviconUrl" in src ? src.faviconUrl : fb.faviconUrl),
    headerLogo: sanitizeFaviconValue("headerLogo" in src ? src.headerLogo : fb.headerLogo),
    themeHeaderColor1: sanitizeThemeHexValue("themeHeaderColor1" in src ? src.themeHeaderColor1 : fb.themeHeaderColor1),
    themeHeaderColor2: sanitizeThemeHexValue("themeHeaderColor2" in src ? src.themeHeaderColor2 : fb.themeHeaderColor2),
    themeBodyColor1: sanitizeThemeHexValue("themeBodyColor1" in src ? src.themeBodyColor1 : fb.themeBodyColor1),
    themeBodyColor2: sanitizeThemeHexValue("themeBodyColor2" in src ? src.themeBodyColor2 : fb.themeBodyColor2),
    themeFooterColor1: sanitizeThemeHexValue("themeFooterColor1" in src ? src.themeFooterColor1 : fb.themeFooterColor1),
    themeFooterColor2: sanitizeThemeHexValue("themeFooterColor2" in src ? src.themeFooterColor2 : fb.themeFooterColor2),
    themeGlassAnimSpeed: sanitizeThemeSpeedValue("themeGlassAnimSpeed" in src ? src.themeGlassAnimSpeed : fb.themeGlassAnimSpeed),
  };
}

export async function loadSiteBrandingFromSupabase(
  clientArg?: SupabaseClient | null
): Promise<Record<string, string> | null> {
  const client = clientArg || getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__site_branding_v1__")
      .maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_site_branding__") {
      return null;
    }
    const parsed = JSON.parse(String(data.note || "null"));
    if (!parsed || typeof parsed !== "object") return null;
    const rawBrand =
      (parsed as Record<string, unknown>).branding &&
      typeof (parsed as Record<string, unknown>).branding === "object"
        ? ((parsed as Record<string, unknown>).branding as Record<string, unknown>)
        : (parsed as Record<string, unknown>);
    return sanitizeSiteBranding(rawBrand, DEFAULT_SITE_BRANDING);
  } catch {
    return null;
  }
}

export async function saveSiteBrandingToSupabase(
  branding: Record<string, string>,
  clientArg?: SupabaseClient | null
): Promise<boolean> {
  const client = clientArg || getSupabaseClient();
  if (!client) return false;
  try {
    const now = new Date().toISOString();
    const clean = sanitizeSiteBranding(branding, DEFAULT_SITE_BRANDING);
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__site_branding_v1__",
        title: "Website Favicon & Branding",
        category: "__system_site_branding__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ configured: true, updatedAt: now, branding: clean }),
        updated_at: now,
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function uploadFaviconToSupabase(
  source: string
): Promise<{ url: string; storagePath: string }> {
  const s = sanitizeFaviconValue(source);
  if (!s) return { url: "", storagePath: "" };
  if (!s.startsWith("data:image/")) return { url: s, storagePath: "" };
  const match = s.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon));base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (!match) return { url: "", storagePath: "" };
  const rawMime = match[1].toLowerCase();
  const mime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
  const ext =
    mime === "image/x-icon" || mime === "image/vnd.microsoft.icon"
      ? "ico"
      : mime === "image/png"
      ? "png"
      : mime === "image/webp"
      ? "webp"
      : mime === "image/gif"
      ? "gif"
      : "jpg";
  const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  if (!buffer.length || buffer.length > 1_500_000) {
    return { url: "", storagePath: "" };
  }
  const client = getSupabaseClient();
  if (client) {
    const storagePath = `site-branding/favicon-${Date.now()}-${crypto.randomUUID().slice(0, 6)}.${ext}`;
    try {
      const { error: uploadErr } = await client.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, buffer, {
          contentType: mime,
          upsert: false,
        });
      if (!uploadErr) {
        const { data: urlData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
        if (urlData?.publicUrl) {
          return { url: urlData.publicUrl, storagePath };
        }
      }
    } catch {
      // Fallback to inline data URL below
    }
  }
  return { url: s, storagePath: "" };
}

export async function renameStudentUserIdInSupabase(
  oldUserId: string,
  newUserId: string,
  admissionId?: string
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const oldUid = oldUserId.trim().toUpperCase();
  const newUid = newUserId.trim().toUpperCase();
  if (!oldUid || !newUid || oldUid === newUid) return;
  try {
    const admMap = await loadAdmissionDetailsMapFromSupabase(client);
    let dirty = false;
    for (const [k, v] of Object.entries(admMap)) {
      if (!v || typeof v !== "object") continue;
      if (
        (admissionId && k === admissionId) ||
        String(v.studentUserId || "").trim().toUpperCase() === oldUid
      ) {
        admMap[k] = { ...v, studentUserId: newUid };
        dirty = true;
      }
    }
    if (dirty) {
      await saveAdmissionDetailsMapToSupabase(client, admMap);
    }
  } catch {
    // Non-fatal
  }
}

export interface SiteBillingControl {
  billingNotice: boolean;
  finalLock: boolean;
  updatedAt: string;
  updatedBy: string;
}

export const DEFAULT_SITE_BILLING_CONTROL: SiteBillingControl = {
  billingNotice: false,
  finalLock: false,
  updatedAt: "",
  updatedBy: "",
};

export function sanitizeSiteBillingControl(
  raw: unknown,
  fallbackBase?: Partial<SiteBillingControl> | null
): SiteBillingControl {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const fb =
    fallbackBase && typeof fallbackBase === "object"
      ? fallbackBase
      : DEFAULT_SITE_BILLING_CONTROL;
  return {
    billingNotice: "billingNotice" in src ? Boolean(src.billingNotice) : Boolean(fb.billingNotice),
    finalLock: "finalLock" in src ? Boolean(src.finalLock) : Boolean(fb.finalLock),
    updatedAt:
      typeof src.updatedAt === "string"
        ? src.updatedAt.trim().slice(0, 64)
        : String(fb.updatedAt || ""),
    updatedBy:
      typeof src.updatedBy === "string"
        ? src.updatedBy.trim().slice(0, 160)
        : String(fb.updatedBy || ""),
  };
}

export async function loadSiteBillingControlFromSupabase(
  clientArg?: SupabaseClient | null
): Promise<SiteBillingControl | null> {
  const client = clientArg || getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__site_billing_control_v1__")
      .maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_site_billing_control__") {
      return null;
    }
    const parsed = JSON.parse(String(data.note || "null"));
    if (!parsed || typeof parsed !== "object") return null;
    const rawCtrl =
      (parsed as Record<string, unknown>).control &&
      typeof (parsed as Record<string, unknown>).control === "object"
        ? ((parsed as Record<string, unknown>).control as Record<string, unknown>)
        : (parsed as Record<string, unknown>);
    return sanitizeSiteBillingControl(rawCtrl, DEFAULT_SITE_BILLING_CONTROL);
  } catch {
    return null;
  }
}

export async function saveSiteBillingControlToSupabase(
  control: Partial<SiteBillingControl>,
  clientArg?: SupabaseClient | null
): Promise<boolean> {
  const client = clientArg || getSupabaseClient();
  if (!client) return false;
  try {
    const now = new Date().toISOString();
    const clean = sanitizeSiteBillingControl({
      ...control,
      updatedAt: control.updatedAt || now,
    });
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__site_billing_control_v1__",
        title: "Developer Website Billing & Read-Only Lock Control",
        category: "__system_site_billing_control__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ configured: true, updatedAt: now, control: clean }),
        updated_at: now,
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

export interface AuditChangedField {
  field: string;
  label: string;
  before: string;
  after: string;
}

export interface AuditLogEntry {
  id: string;
  kind: "edit" | "delete";
  moduleId: string;
  collectionKey: string;
  recordId: string;
  recordLabel: string;
  summary: string;
  changedFields: AuditChangedField[];
  beforeData: unknown;
  afterData: unknown;
  actorId: string;
  actorRole: string;
  actorName: string;
  timestamp: string;
  status: "pending" | "approved" | "disapproved";
  reviewedBy: string;
  reviewedRole: string;
  reviewedAt: string;
  signature: string;
  reviewNote: string;
  year?: string;
}

function sanitizeAuditChangedFields(raw: unknown): AuditChangedField[] {
  if (!Array.isArray(raw)) return [];
  const out: AuditChangedField[] = [];
  for (const item of raw.slice(0, 40)) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const field = typeof obj.field === "string" ? obj.field.trim().slice(0, 80) : "";
    if (!field) continue;
    out.push({
      field,
      label: typeof obj.label === "string" ? obj.label.trim().slice(0, 120) : field,
      before: typeof obj.before === "string" ? obj.before.slice(0, 600) : String(obj.before ?? "").slice(0, 600),
      after: typeof obj.after === "string" ? obj.after.slice(0, 600) : String(obj.after ?? "").slice(0, 600),
    });
  }
  return out;
}

function stripSensitiveAuditFields(val: unknown): unknown {
  if (!val || typeof val !== "object") return val;
  if (Array.isArray(val)) return val.map(stripSensitiveAuditFields);
  const obj = val as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k === "salt" || k === "hash" || k === "encPassword" || k === "passwordPlain" || k === "password") {
      continue;
    }
    out[k] = v;
  }
  return out;
}

export function sanitizeAuditLogEntry(raw: unknown): AuditLogEntry | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const s = raw as Record<string, unknown>;
  const id = typeof s.id === "string" && s.id.trim() ? s.id.trim().slice(0, 120) : "";
  const kind = s.kind === "delete" ? "delete" : "edit";
  const collectionKey = typeof s.collectionKey === "string" ? s.collectionKey.trim().slice(0, 80) : "";
  const recordId = typeof s.recordId === "string" ? s.recordId.trim().slice(0, 180) : "";
  if (!id || !collectionKey || !recordId) return null;
  const statusRaw = String(s.status || "pending").trim();
  const status: "pending" | "approved" | "disapproved" =
    statusRaw === "approved" || statusRaw === "disapproved" ? statusRaw : "pending";
  return {
    id,
    kind,
    moduleId: typeof s.moduleId === "string" ? s.moduleId.trim().slice(0, 80) : collectionKey,
    collectionKey,
    recordId,
    recordLabel: typeof s.recordLabel === "string" ? s.recordLabel.trim().slice(0, 220) : recordId,
    summary: typeof s.summary === "string" ? s.summary.trim().slice(0, 400) : "",
    changedFields: sanitizeAuditChangedFields(s.changedFields),
    beforeData: s.beforeData !== undefined ? stripSensitiveAuditFields(s.beforeData) : null,
    afterData: s.afterData !== undefined ? stripSensitiveAuditFields(s.afterData) : null,
    actorId: typeof s.actorId === "string" ? s.actorId.trim().slice(0, 160) : "",
    actorRole: typeof s.actorRole === "string" ? s.actorRole.trim().slice(0, 40) : "",
    actorName: typeof s.actorName === "string" ? s.actorName.trim().slice(0, 160) : "",
    timestamp: typeof s.timestamp === "string" && s.timestamp.trim() ? s.timestamp.trim().slice(0, 64) : new Date().toISOString(),
    status,
    reviewedBy: typeof s.reviewedBy === "string" ? s.reviewedBy.trim().slice(0, 160) : "",
    reviewedRole: typeof s.reviewedRole === "string" ? s.reviewedRole.trim().slice(0, 40) : "",
    reviewedAt: typeof s.reviewedAt === "string" ? s.reviewedAt.trim().slice(0, 64) : "",
    signature: typeof s.signature === "string" ? s.signature.trim().slice(0, 200) : "",
    reviewNote: typeof s.reviewNote === "string" ? s.reviewNote.trim().slice(0, 400) : "",
    year: typeof s.year === "string" ? s.year.trim().slice(0, 16) : "",
  };
}

export function sanitizeAuditLogs(raw: unknown): AuditLogEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: AuditLogEntry[] = [];
  for (const item of raw) {
    const clean = sanitizeAuditLogEntry(item);
    if (!clean || seen.has(clean.id)) continue;
    seen.add(clean.id);
    out.push(clean);
    if (out.length >= 1200) break;
  }
  return out;
}

export async function loadAuditLogsFromSupabase(
  clientArg?: SupabaseClient | null
): Promise<AuditLogEntry[] | null> {
  const client = clientArg || getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", "__audit_logs_v1__")
      .maybeSingle();
    if (error || !data || String(data.category || "") !== "__system_audit_logs__") {
      return null;
    }
    const parsed = JSON.parse(String(data.note || "null"));
    if (!parsed || typeof parsed !== "object") return [];
    const list = Array.isArray((parsed as Record<string, unknown>).logs)
      ? (parsed as Record<string, unknown>).logs
      : [];
    return sanitizeAuditLogs(list);
  } catch {
    return null;
  }
}

export async function saveAuditLogsToSupabase(
  logs: AuditLogEntry[],
  clientArg?: SupabaseClient | null,
  alreadySanitized = false
): Promise<boolean> {
  const client = clientArg || getSupabaseClient();
  if (!client) return false;
  try {
    const now = new Date().toISOString();
    const clean = alreadySanitized ? logs.slice(0, 1200) : sanitizeAuditLogs(logs);
    const { error } = await client.from("office_docs").upsert(
      {
        id: "__audit_logs_v1__",
        title: "System Edit History Logs & Recycle Bin",
        category: "__system_audit_logs__",
        doc_date: now.slice(0, 10),
        note: JSON.stringify({ updatedAt: now, logs: clean }),
        updated_at: now,
      },
      { onConflict: "id" }
    );
    return !error;
  } catch {
    return false;
  }
}

/* ---------------- Live Chat + WhatsApp Store (office_docs row) ---------------- */

export interface LiveChatConfig {
  enabled: boolean;
  whatsappNumber: string;
  welcomeMsgBn: string;
  welcomeMsgEn: string;
}

export interface LiveChatMessage {
  id: string;
  sender: "visitor" | "admin";
  senderName: string;
  text: string;
  createdAt: string;
}

export interface LiveChatThread {
  id: string;
  name: string;
  phone: string;
  visitorToken: string;
  unreadAdmin: number;
  unreadVisitor: number;
  createdAt: string;
  updatedAt: string;
  messages: LiveChatMessage[];
}

export interface LiveChatStore {
  config: LiveChatConfig;
  threads: LiveChatThread[];
  updatedAt: string;
}

export const DEFAULT_LIVE_CHAT_CONFIG: LiveChatConfig = {
  enabled: true,
  whatsappNumber: "",
  welcomeMsgBn: "আসসালামু আলাইকুম! আমাদের স্কুল সম্পর্কে যেকোনো প্রশ্ন এখানে লিখুন—আমরা দ্রুত উত্তর দেব।",
  welcomeMsgEn: "Hello! Ask anything about our school here — we will reply shortly.",
};

const LIVE_CHAT_ROW_ID = "__live_chat_v1__";
const LIVE_CHAT_CATEGORY = "__system_live_chat__";
const LIVE_CHAT_MAX_THREADS = 150;
const LIVE_CHAT_MAX_MESSAGES = 100;

function clipText(raw: unknown, maxLen: number): string {
  return String(raw ?? "").replace(/\r\n/g, "\n").trim().slice(0, maxLen);
}

export function sanitizeLiveChatConfig(
  raw: unknown,
  fallback: LiveChatConfig = DEFAULT_LIVE_CHAT_CONFIG
): LiveChatConfig {
  const src = raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
  const enabled = typeof src.enabled === "boolean" ? src.enabled : fallback.enabled;
  const rawWa = typeof src.whatsappNumber === "string"
    ? src.whatsappNumber
    : fallback.whatsappNumber;
  const waDigits = rawWa.replace(/\D+/g, "").slice(0, 18);
  const welcomeMsgBn = typeof src.welcomeMsgBn === "string"
    ? (clipText(src.welcomeMsgBn, 300) || DEFAULT_LIVE_CHAT_CONFIG.welcomeMsgBn)
    : fallback.welcomeMsgBn;
  const welcomeMsgEn = typeof src.welcomeMsgEn === "string"
    ? (clipText(src.welcomeMsgEn, 300) || DEFAULT_LIVE_CHAT_CONFIG.welcomeMsgEn)
    : fallback.welcomeMsgEn;
  return {
    enabled,
    whatsappNumber: waDigits,
    welcomeMsgBn,
    welcomeMsgEn,
  };
}

function sanitizeLiveChatMessage(raw: unknown): LiveChatMessage | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const m = raw as Record<string, unknown>;
  const id = clipText(m.id, 64);
  const text = clipText(m.text, 1000);
  if (!id || !text) return null;
  const sender = m.sender === "admin" ? "admin" : "visitor";
  const senderName = clipText(m.senderName, 80) || (sender === "admin" ? "স্কুল কর্তৃপক্ষ" : "অতিথি");
  const createdAt = typeof m.createdAt === "string" && !Number.isNaN(Date.parse(m.createdAt))
    ? new Date(m.createdAt).toISOString()
    : new Date().toISOString();
  return { id, sender, senderName, text, createdAt };
}

function sanitizeLiveChatThread(raw: unknown): LiveChatThread | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const t = raw as Record<string, unknown>;
  const id = clipText(t.id, 64);
  const visitorToken = clipText(t.visitorToken, 128);
  if (!id || !visitorToken) return null;
  const name = clipText(t.name, 80) || "অতিথি";
  const phone = clipText(t.phone, 25);
  const unreadAdmin = Math.max(0, Math.min(999, Math.floor(Number(t.unreadAdmin) || 0)));
  const unreadVisitor = Math.max(0, Math.min(999, Math.floor(Number(t.unreadVisitor) || 0)));
  const rawMsgs = Array.isArray(t.messages) ? t.messages : [];
  const messages: LiveChatMessage[] = [];
  for (const item of rawMsgs) {
    const clean = sanitizeLiveChatMessage(item);
    if (clean) messages.push(clean);
  }
  const trimmedMsgs = messages.slice(-LIVE_CHAT_MAX_MESSAGES);
  const nowIso = new Date().toISOString();
  const createdAt = typeof t.createdAt === "string" && !Number.isNaN(Date.parse(t.createdAt))
    ? new Date(t.createdAt).toISOString()
    : nowIso;
  const updatedAt = typeof t.updatedAt === "string" && !Number.isNaN(Date.parse(t.updatedAt))
    ? new Date(t.updatedAt).toISOString()
    : (trimmedMsgs[trimmedMsgs.length - 1]?.createdAt || createdAt);
  return {
    id,
    name,
    phone,
    visitorToken,
    unreadAdmin,
    unreadVisitor,
    createdAt,
    updatedAt,
    messages: trimmedMsgs,
  };
}

export function sanitizeLiveChatStore(raw: unknown): LiveChatStore {
  const src = raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
  const config = sanitizeLiveChatConfig(src.config, DEFAULT_LIVE_CHAT_CONFIG);
  const rawThreads = Array.isArray(src.threads) ? src.threads : [];
  const threads: LiveChatThread[] = [];
  const seen = new Set<string>();
  for (const item of rawThreads) {
    const clean = sanitizeLiveChatThread(item);
    if (clean && !seen.has(clean.id)) {
      seen.add(clean.id);
      threads.push(clean);
    }
  }
  threads.sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0));
  const updatedAt = typeof src.updatedAt === "string" && !Number.isNaN(Date.parse(src.updatedAt))
    ? new Date(src.updatedAt).toISOString()
    : new Date().toISOString();
  return {
    config,
    threads: threads.slice(0, LIVE_CHAT_MAX_THREADS),
    updatedAt,
  };
}

export async function loadLiveChatStoreFromSupabase(
  clientArg?: SupabaseClient | null
): Promise<LiveChatStore | null> {
  const client = clientArg || getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from("office_docs")
      .select("id, category, note")
      .eq("id", LIVE_CHAT_ROW_ID)
      .maybeSingle();
    if (error || !data || String(data.category || "") !== LIVE_CHAT_CATEGORY) {
      return null;
    }
    const parsed = JSON.parse(String(data.note || "null"));
    if (!parsed || typeof parsed !== "object") return null;
    return sanitizeLiveChatStore(parsed);
  } catch {
    return null;
  }
}

export async function saveLiveChatStoreToSupabase(
  store: LiveChatStore,
  clientArg?: SupabaseClient | null
): Promise<boolean> {
  const client = clientArg || getSupabaseClient();
  if (!client) return false;
  try {
    const clean = sanitizeLiveChatStore(store);
    const now = new Date().toISOString();
    clean.updatedAt = now;
    const { error } = await client.from("office_docs").upsert(
      {
        id: LIVE_CHAT_ROW_ID,
        title: "Homepage Live Chat & WhatsApp Store",
        category: LIVE_CHAT_CATEGORY,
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






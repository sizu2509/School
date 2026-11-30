import express from "express";
import type { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

import {
  loadDotEnvFile,
  getSupabaseStatus,
  loadPublicSnapshot,
  loadFullSnapshot,
  syncSlicesToSupabase,
  createPublicAdmissionInSupabase,
  uploadMediaToSupabase,
  deleteMediaFromSupabase,
  registerSseClient,
  loadMasterAuthFromSupabase,
  saveMasterAuthToSupabase,
} from "./supabaseSync.ts";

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
  "media",
  "achievements",
  "employees",
  "departments",
  "office-attendance",
  "leaves",
  "payroll",
  "tasks",
  "expenses",
  "student-costs",
  "office-docs",
  "settings",
];

const STAFF_MODULES = [
  "dashboard",
  "students",
  "teachers",
  "classes",
  "attendance",
  "results",
  "exam-seat-plan",
  "question-bank",
  "notices",
  "circulars",
  "homework",
  "routine",
  "library",
  "transport",
  "media",
  "achievements",
];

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

const AUTH_DATA_DIR = path.resolve(process.cwd(), ".data");
const AUTH_STORE_FILE = path.join(AUTH_DATA_DIR, "master-auth.json");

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

const initialStore = readAuthStore();
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  (typeof initialStore.sessionSecret === "string" && initialStore.sessionSecret.length >= 32
    ? initialStore.sessionSecret
    : crypto.randomBytes(32).toString("hex"));
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

interface AuthUser {
  id: string;
  role: "master" | "admin" | "student";
  year?: string;
  isSuper: boolean;
  isMasterAdmin: boolean;
  allowedModules: string[];
  via: string;
}

interface TokenPayload extends AuthUser {
  jti: string;
  exp: number;
}

interface AuthedRequest extends Request {
  authUser?: TokenPayload;
}

let claimedMaster: ClaimedMaster | null =
  typeof initialStore.email === "string" &&
  initialStore.email.trim().toLowerCase() === MASTER_ADMIN_EMAIL &&
  typeof initialStore.salt === "string" &&
  typeof initialStore.hash === "string" &&
  initialStore.salt &&
  initialStore.hash
    ? {
        email: MASTER_ADMIN_EMAIL,
        salt: initialStore.salt,
        hash: initialStore.hash,
      }
    : null;
const revokedTokens = new Set<string>();

function getEnvMasterPassword(): string {
  return (process.env.MASTER_ADMIN_PASSWORD || "").trim();
}

async function resolveClaimedMaster(): Promise<ClaimedMaster | null> {
  if (claimedMaster) return claimedMaster;

  const store = readAuthStore();
  if (
    typeof store.email === "string" &&
    store.email.trim().toLowerCase() === MASTER_ADMIN_EMAIL &&
    typeof store.salt === "string" &&
    typeof store.hash === "string" &&
    store.salt &&
    store.hash
  ) {
    claimedMaster = {
      email: MASTER_ADMIN_EMAIL,
      salt: store.salt,
      hash: store.hash,
    };
    return claimedMaster;
  }

  const fromDb = await loadMasterAuthFromSupabase(MASTER_ADMIN_EMAIL);
  if (fromDb) {
    claimedMaster = fromDb;
    try {
      writeAuthStore({
        email: fromDb.email,
        salt: fromDb.salt,
        hash: fromDb.hash,
        sessionSecret: SESSION_SECRET,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      // Ignore read-only filesystem errors on serverless platforms (e.g. Vercel)
    }
    return claimedMaster;
  }

  return null;
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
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

function signToken(user: AuthUser): string {
  const payload: TokenPayload = {
    ...user,
    jti: crypto.randomUUID(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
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

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({
      error: "UNAUTHORIZED",
      message: "অনুগ্রহ করে পুনরায় লগইন করুন।",
    });
  }
  req.authUser = payload;
  next();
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
      req.path === "/api/school/admissions"
    ) {
      return next();
    }
    return smallJsonParser(req, res, next);
  });

  app.get("/api/auth/status", async (req: Request, res: Response) => {
    const envPw = getEnvMasterPassword();
    const resolvedMaster = envPw ? null : await resolveClaimedMaster();
    const masterConfigured = Boolean(envPw || resolvedMaster);
    const needsMasterSetup = !masterConfigured;
    const token = extractBearerToken(req);
    const user = token ? verifyToken(token) : null;

    res.json({
      masterAdminEmail: MASTER_ADMIN_EMAIL,
      masterConfigured,
      needsMasterSetup,
      authenticated: Boolean(user),
      user: user
        ? {
            id: user.id,
            role: user.role,
            year: user.year,
            isSuper: user.isSuper,
            isMasterAdmin: user.isMasterAdmin,
            allowedModules: user.allowedModules,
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
    try {
      writeAuthStore({
        email: MASTER_ADMIN_EMAIL,
        salt,
        hash,
        sessionSecret: SESSION_SECRET,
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

    const user: AuthUser = {
      id: MASTER_ADMIN_EMAIL,
      role: "master",
      isSuper: true,
      isMasterAdmin: true,
      allowedModules: ALL_MODULES,
      via: "master",
    };

    const token = signToken(user);
    return res.json({ token, user });
  });

  app.post("/api/auth/login", async (req: Request, res: Response) => {
    const rawRole = typeof req.body?.role === "string" ? req.body.role.trim() : "";
    const rawId = typeof req.body?.id === "string" ? req.body.id.trim() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const year = typeof req.body?.year === "string" ? req.body.year.trim() : "২০২৬";

    if (!rawId || !password) {
      return res.status(400).json({
        error: "MISSING_FIELDS",
        message: "ইউজার আইডি ও পাসওয়ার্ড উভয়ই দিন।",
      });
    }

    const normalizedId = rawId.toLowerCase();
    const isMasterAttempt =
      rawRole === "master" || normalizedId === MASTER_ADMIN_EMAIL;

    if (isMasterAttempt) {
      if (normalizedId !== MASTER_ADMIN_EMAIL) {
        return res.status(401).json({
          error: "INVALID_CREDENTIALS",
          message: "মাস্টার অ্যাডমিন আইডি বা পাসওয়ার্ড সঠিক নয়।",
        });
      }

      const envPw = getEnvMasterPassword();
      const resolvedMaster = envPw ? null : await resolveClaimedMaster();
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
        id: MASTER_ADMIN_EMAIL,
        role: "master",
        year,
        isSuper: true,
        isMasterAdmin: true,
        allowedModules: ALL_MODULES,
        via: "master",
      };
      const token = signToken(user);
      return res.json({ token, user });
    }

    if (rawRole === "admin") {
      const user: AuthUser = {
        id: rawId,
        role: "admin",
        year,
        isSuper: false,
        isMasterAdmin: false,
        allowedModules: STAFF_MODULES,
        via: "demo",
      };
      const token = signToken(user);
      return res.json({ token, user });
    }

    if (rawRole === "student") {
      const user: AuthUser = {
        id: rawId,
        role: "student",
        year,
        isSuper: false,
        isMasterAdmin: false,
        allowedModules: STUDENT_MODULES,
        via: "demo",
      };
      const token = signToken(user);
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
        isSuper: u.isSuper,
        isMasterAdmin: u.isMasterAdmin,
        allowedModules: u.allowedModules,
        via: u.via,
      },
    });
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    const payload = token ? verifyToken(token) : null;
    if (payload?.jti) {
      revokedTokens.add(payload.jti);
    }
    res.json({ ok: true });
  });

  app.get("/api/console/access", requireAuth, (req: AuthedRequest, res: Response) => {
    const u = req.authUser!;
    res.json({
      isMasterAdmin: u.isMasterAdmin,
      allowedModules: u.allowedModules,
    });
  });

  // ============================================================
  // Supabase ডাটাবেস, ফটো/ভিডিও স্টোরেজ ও লাইভ রিয়েলটাইম API
  // ============================================================

  app.get("/api/school/status", async (_req: Request, res: Response) => {
    const status = await getSupabaseStatus();
    res.json(status);
  });

  app.get("/api/school/public", async (_req: Request, res: Response) => {
    const snap = await loadPublicSnapshot();
    res.json(snap);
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
        "4. নাম (nameBn) and Name (nameEn)",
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
                nameBn: { type: Type.STRING, description: "Child's name in Bengali after নাম." },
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
          typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";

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
      const b = req.body || {};
      const name = typeof b.name === "string" ? b.name.trim() : "";
      const cls = typeof b.cls === "string" ? b.cls.trim() : "";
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
      const result = await createPublicAdmissionInSupabase({
        ...b,
        id: typeof b.id === "string" ? b.id : undefined,
        name,
        cls,
        section: typeof b.section === "string" ? b.section : "ক",
        guardian,
        phone,
        address:
          typeof b.address === "string" && b.address.trim()
            ? b.address.trim()
            : typeof b.permanentAddress === "string"
            ? b.permanentAddress.trim()
            : "",
        date: typeof b.date === "string" ? b.date : undefined,
      });
      if (!result.ok) {
        return res.status(result.schemaReady ? 500 : 503).json(result);
      }
      return res.json(result);
    }
  );

  app.get(
    "/api/school/bootstrap",
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      const includeOfficeSensitive = Boolean(
        u.isMasterAdmin || u.role === "master" || u.role === "admin"
      );
      const snap = await loadFullSnapshot(includeOfficeSensitive);
      res.json(snap);
    }
  );

  app.post(
    "/api/school/sync",
    requireAuth,
    express.json({ limit: "15mb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (u.role === "student") {
        return res.status(403).json({
          ok: false,
          message: "শিক্ষার্থী অ্যাকাউন্ট থেকে ডেটা পরিবর্তন অনুমোদিত নয়।",
        });
      }
      const changes =
        req.body?.changes && typeof req.body.changes === "object"
          ? req.body.changes
          : {};
      const removals =
        req.body?.removals && typeof req.body.removals === "object"
          ? req.body.removals
          : {};
      const result = await syncSlicesToSupabase(changes, removals, {
        isMaster: Boolean(u.isMasterAdmin || u.role === "master"),
      });
      if (!result.ok) {
        return res.status(result.schemaReady ? 500 : 503).json(result);
      }
      return res.json(result);
    }
  );

  app.post(
    "/api/media/upload",
    requireAuth,
    express.json({ limit: "60mb" }),
    async (req: AuthedRequest, res: Response) => {
      const u = req.authUser!;
      if (u.role === "student") {
        return res.status(403).json({
          ok: false,
          message: "ফটো বা ভিডিও আপলোডের অনুমতি নেই।",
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
        saveToGallery: b.saveToGallery !== false,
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
      if (u.role === "student") {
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

  return app;
}

const DB_NAME = "amar_school_offline_db";
const STORE_NAME = "kv";
const QUEUE_KEY = "offline_sync_queue_v1";
const PUBLIC_CACHE_KEY = "public_snapshot_v1";
const LS_QUEUE_FALLBACK = "amar_school_offline_queue_v1";

const listeners = new Set();

function notifyListeners(count) {
  for (const fn of listeners) {
    try {
      fn(count);
    } catch {
      // ignore listener errors
    }
  }
}

export function subscribeOfflineQueue(fn) {
  if (typeof fn !== "function") return () => {};
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IndexedDB open failed"));
  });
}

async function idbGet(key) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return undefined;
  }
}

async function idbSet(key, value) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const req = tx.objectStore(STORE_NAME).put(value, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
    return true;
  } catch {
    return false;
  }
}

export async function savePublicOfflineCache(publicData) {
  if (!publicData || typeof publicData !== "object") return false;
  return idbSet(PUBLIC_CACHE_KEY, {
    savedAt: Date.now(),
    data: publicData,
  });
}

export async function loadPublicOfflineCache() {
  const cached = await idbGet(PUBLIC_CACHE_KEY);
  return cached && cached.data && typeof cached.data === "object" ? cached.data : null;
}

function readLsQueueFallback() {
  try {
    const raw = localStorage.getItem(LS_QUEUE_FALLBACK);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLsQueueFallback(items) {
  try {
    if (!items || items.length === 0) {
      localStorage.removeItem(LS_QUEUE_FALLBACK);
    } else {
      localStorage.setItem(LS_QUEUE_FALLBACK, JSON.stringify(items));
    }
  } catch {
    // ignore storage quota errors
  }
}

export async function getOfflineSyncQueue() {
  const dbVal = await idbGet(QUEUE_KEY);
  if (Array.isArray(dbVal)) return dbVal;
  return readLsQueueFallback();
}

async function setOfflineSyncQueue(items) {
  const clean = Array.isArray(items) ? items : [];
  const saved = await idbSet(QUEUE_KEY, clean);
  if (!saved) {
    writeLsQueueFallback(clean);
  } else {
    writeLsQueueFallback([]);
  }
  notifyListeners(clean.length);
  return clean;
}

export async function getOfflineSyncCount() {
  const q = await getOfflineSyncQueue();
  return q.length;
}

export async function enqueueOfflineSync(changes = {}, removals = {}) {
  const hasChanges = changes && typeof changes === "object" && Object.keys(changes).length > 0;
  const hasRemovals = removals && typeof removals === "object" && Object.keys(removals).length > 0;
  if (!hasChanges && !hasRemovals) return 0;

  const existing = await getOfflineSyncQueue();
  const entry = {
    id: `off-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    queuedAt: Date.now(),
    changes: hasChanges ? changes : {},
    removals: hasRemovals ? removals : {},
  };
  // Keep queue bounded so storage never overflows
  const next = [...existing, entry].slice(-50);
  await setOfflineSyncQueue(next);
  return next.length;
}

export async function clearOfflineSyncQueue() {
  await setOfflineSyncQueue([]);
}

let flushingPromise = null;

export async function flushOfflineSyncQueue(authToken) {
  if (!authToken || typeof navigator !== "undefined" && !navigator.onLine) {
    return { synced: 0, remaining: await getOfflineSyncCount(), authFailed: false };
  }
  if (flushingPromise) return flushingPromise;

  flushingPromise = (async () => {
    const queue = await getOfflineSyncQueue();
    if (!queue.length) return { synced: 0, remaining: 0, authFailed: false };

    let synced = 0;
    const remaining = [];
    let stopSync = false;
    let authFailed = false;

    for (const item of queue) {
      if (stopSync) {
        remaining.push(item);
        continue;
      }
      try {
        const res = await fetch("/api/school/sync", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + authToken,
          },
          body: JSON.stringify({
            changes: item.changes || {},
            removals: item.removals || {},
          }),
        });
        if (res.status === 401 || res.status === 403) {
          authFailed = true;
          stopSync = true;
          remaining.push(item);
          continue;
        }
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.ok) {
          synced += 1;
        } else {
          remaining.push(item);
        }
      } catch {
        stopSync = true;
        remaining.push(item);
      }
    }

    await setOfflineSyncQueue(remaining);
    return { synced, remaining: remaining.length, authFailed };
  })().finally(() => {
    flushingPromise = null;
  });

  return flushingPromise;
}

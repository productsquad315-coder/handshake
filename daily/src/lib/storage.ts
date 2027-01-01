/**
 * Everything the user does lives here, on the device, in IndexedDB.
 * No server. Phase 4 adds export/import backup.
 */

export type DayState = {
  dayId: string;
  /** Screen index to resume at. */
  position: number;
  /** Screen indexes the user saved. */
  saved: number[];
  /** True once "Use it" is tapped: tomorrow opens with the follow-up. */
  useIt: boolean;
  drillChoices: Record<number, number>;
  branchPaths: Record<number, string[]>;
  checklists: Record<number, boolean[]>;
  reflections: Record<number, string[]>;
  tasksDone: Record<number, boolean>;
  coreDoneAt?: string;
  /** First time the user reached Master (i.e. finished Deep). */
  deepDoneAt?: string;
  dayDoneAt?: string;
  /** When "Use it" was last switched on. The follow-up appears on a later calendar day. */
  useItAt?: string;
  followUp?: { status: "tried" | "dropped" | "snoozed"; at: string; snoozeUntil?: string };
  updatedAt: string;
};

export function emptyDayState(dayId: string): DayState {
  return {
    dayId,
    position: 0,
    saved: [],
    useIt: false,
    drillChoices: {},
    branchPaths: {},
    checklists: {},
    reflections: {},
    tasksDone: {},
    updatedAt: new Date(0).toISOString(),
  };
}

const DB_NAME = "daily-founder-skills";
const DB_VERSION = 2;
const DAYS = "days";
const RECORDINGS = "recordings";
const META = "meta";
export const CARDS = "cards";
export const USES = "uses";
export const NOTES = "notes";
export const ALL_STORES = [DAYS, RECORDINGS, META, CARDS, USES, NOTES] as const;

let dbPromise: Promise<IDBDatabase> | null = null;

/**
 * "strict": the write is on disk before the transaction reports complete.
 * Chrome's default ("relaxed") can lose a just-saved note if the app closes at once.
 */
const STRICT: IDBTransactionOptions = { durability: "strict" };

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DAYS)) db.createObjectStore(DAYS, { keyPath: "dayId" });
      if (!db.objectStoreNames.contains(RECORDINGS)) db.createObjectStore(RECORDINGS);
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
      // Version 2 (Phase 4): reviews, real-life uses, notes.
      if (!db.objectStoreNames.contains(CARDS)) db.createObjectStore(CARDS, { keyPath: "id" });
      if (!db.objectStoreNames.contains(USES)) db.createObjectStore(USES, { keyPath: "id" });
      if (!db.objectStoreNames.contains(NOTES)) db.createObjectStore(NOTES, { keyPath: "id" });
    };
    req.onsuccess = () => {
      const db = req.result;
      replayWal(db).then(() => resolve(db), () => resolve(db));
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

/** For tests: forget the cached connection. */
export function _resetDbForTests() {
  dbPromise = null;
}

function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode, mode === "readwrite" ? STRICT : undefined);
        const req = fn(tx.objectStore(store));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

/*
 * IndexedDB writes are asynchronous. If the app is closed in the same instant
 * as a tap, the write can be lost. So every write also goes, synchronously, to a
 * small localStorage mirror; on read we take whichever copy is newer.
 */
const MIRROR = "daily:day:";

function readMirror(dayId: string): DayState | undefined {
  try {
    const raw = globalThis.localStorage?.getItem(MIRROR + dayId);
    return raw ? (JSON.parse(raw) as DayState) : undefined;
  } catch {
    return undefined;
  }
}

function writeMirror(state: DayState) {
  try {
    globalThis.localStorage?.setItem(MIRROR + state.dayId, JSON.stringify(state));
  } catch {
    // Storage full or unavailable: IndexedDB is still the main copy.
  }
}

/** `stored` is from IndexedDB, `mirror` from localStorage. The mirror is written last, so it wins ties. */
function newer(stored?: DayState, mirror?: DayState): DayState | undefined {
  if (!stored) return mirror;
  if (!mirror) return stored;
  return stored.updatedAt > mirror.updatedAt ? stored : mirror;
}

export async function getDayState(dayId: string): Promise<DayState> {
  const found = await run<DayState | undefined>(DAYS, "readonly", (s) => s.get(dayId));
  return { ...emptyDayState(dayId), ...(newer(found, readMirror(dayId)) ?? {}) };
}

export async function putDayState(state: DayState): Promise<DayState> {
  const stamped = { ...state, updatedAt: new Date().toISOString() };
  writeMirror(stamped);
  await run(DAYS, "readwrite", (s) => s.put(stamped));
  return stamped;
}

/** Read-modify-write in one call. */
export async function updateDayState(dayId: string, fn: (s: DayState) => DayState): Promise<DayState> {
  const next = fn(await getDayState(dayId));
  await putDayState(next);
  return next;
}

export async function allDayStates(): Promise<DayState[]> {
  const stored = await run<DayState[]>(DAYS, "readonly", (s) => s.getAll());
  const byId = new Map(stored.map((d) => [d.dayId, d]));
  try {
    const ls = globalThis.localStorage;
    for (let i = 0; ls && i < ls.length; i++) {
      const k = ls.key(i);
      if (!k?.startsWith(MIRROR)) continue;
      const m = readMirror(k.slice(MIRROR.length));
      const best = newer(byId.get(k.slice(MIRROR.length)), m);
      if (best) byId.set(best.dayId, best);
    }
  } catch {
    // ignore
  }
  return [...byId.values()];
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return run<T | undefined>(META, "readonly", (s) => s.get(key));
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
  walAppend({ store: META, op: "put", key, value });
  await run(META, "readwrite", (s) => s.put(value, key));
}

export async function saveRecording(key: string, blob: Blob): Promise<void> {
  await run(RECORDINGS, "readwrite", (s) => s.put(blob, key));
}

export async function getRecording(key: string): Promise<Blob | undefined> {
  return run<Blob | undefined>(RECORDINGS, "readonly", (s) => s.get(key));
}

/** Ask the browser not to evict our data when space is low. Android Chrome may grant it for installed apps. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

/* ---------- Write-ahead log ----------
 * IndexedDB can lose a write that is cut off by the app closing, even after
 * reporting success. Small writes (notes, uses, cards, meta) are also appended,
 * synchronously, to a log in localStorage. The log is replayed into IndexedDB
 * on every start, and entries expire after ten minutes. Replays are safe:
 * every entry is a keyed put or delete, applied in order.
 */
const WAL = "daily:wal";
const WAL_TTL_MS = 10 * 60 * 1000;
type WalEntry = { t: number; store: string; op: "put" | "del"; key?: IDBValidKey; value?: unknown };

function readWal(): WalEntry[] {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(WAL) ?? "[]") as WalEntry[];
  } catch {
    return [];
  }
}

function writeWal(entries: WalEntry[]) {
  try {
    globalThis.localStorage?.setItem(WAL, JSON.stringify(entries));
  } catch {
    // Full or unavailable: IndexedDB remains the main copy.
  }
}

function walAppend(e: Omit<WalEntry, "t">) {
  const now = Date.now();
  writeWal([...readWal().filter((x) => now - x.t < WAL_TTL_MS), { ...e, t: now }]);
}

async function replayWal(db: IDBDatabase): Promise<void> {
  const entries = readWal();
  if (!entries.length) return;
  const stores = [...new Set(entries.map((e) => e.store))].filter((st) => db.objectStoreNames.contains(st));
  if (stores.length) {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(stores, "readwrite", STRICT);
      for (const e of entries) {
        if (!stores.includes(e.store)) continue;
        const os = tx.objectStore(e.store);
        const inline = os.keyPath !== null;
        if (e.op === "del") os.delete(e.key!);
        else if (inline) os.put(e.value);
        else os.put(e.value, e.key);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
  const now = Date.now();
  writeWal(readWal().filter((x) => now - x.t < WAL_TTL_MS));
}

/* ---------- Generic record stores (cards, uses, notes) ---------- */

export function getAll<T>(store: string): Promise<T[]> {
  return run<T[]>(store, "readonly", (s) => s.getAll());
}

export async function putRecord<T>(store: string, value: T): Promise<void> {
  walAppend({ store, op: "put", value });
  await run(store, "readwrite", (s) => s.put(value));
}

export async function putRecords<T>(store: string, values: T[]): Promise<void> {
  if (!values.length) return;
  // Big batches (restores) aren't logged; they're re-runnable from the backup file.
  if (values.length <= 20) for (const value of values) walAppend({ store, op: "put", value });
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, "readwrite", STRICT);
    const os = tx.objectStore(store);
    for (const v of values) os.put(v);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteRecord(store: string, key: IDBValidKey): Promise<void> {
  walAppend({ store, op: "del", key });
  await run(store, "readwrite", (s) => s.delete(key));
}

export async function allRecordings(): Promise<{ key: string; blob: Blob }[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const out: { key: string; blob: Blob }[] = [];
    const req = db.transaction(RECORDINGS, "readonly").objectStore(RECORDINGS).openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (!c) return resolve(out);
      out.push({ key: String(c.key), blob: c.value as Blob });
      c.continue();
    };
    req.onerror = () => reject(req.error);
  });
}

/** Wipes everything on this device. Used only by backup import (replace). */
export async function clearEverything(): Promise<void> {
  writeWal([]);
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([...ALL_STORES], "readwrite", STRICT);
    for (const st of ALL_STORES) tx.objectStore(st).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  try {
    const ls = globalThis.localStorage;
    const keys: string[] = [];
    for (let i = 0; ls && i < ls.length; i++) {
      const k = ls.key(i);
      if (k?.startsWith(MIRROR)) keys.push(k);
    }
    keys.forEach((k) => ls.removeItem(k));
  } catch {
    // ignore
  }
}

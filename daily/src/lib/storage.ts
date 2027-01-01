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
  dayDoneAt?: string;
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
const DB_VERSION = 1;
const DAYS = "days";
const RECORDINGS = "recordings";
const META = "meta";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DAYS)) db.createObjectStore(DAYS, { keyPath: "dayId" });
      if (!db.objectStoreNames.contains(RECORDINGS)) db.createObjectStore(RECORDINGS);
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
    };
    req.onsuccess = () => resolve(req.result);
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
        const tx = db.transaction(store, mode);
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

function newer(a?: DayState, b?: DayState): DayState | undefined {
  if (!a) return b;
  if (!b) return a;
  return a.updatedAt >= b.updatedAt ? a : b;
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

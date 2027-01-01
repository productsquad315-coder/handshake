import { z } from "zod";
import {
  allDayStates,
  allRecordings,
  CARDS,
  clearEverything,
  getAll,
  NOTES,
  putDayState,
  putRecords,
  saveRecording,
  setMeta,
  USES,
  type DayState,
} from "./storage";

export const BACKUP_APP = "daily-founder-skills";
export const BACKUP_VERSION = 1;

const Recording = z.object({ key: z.string(), type: z.string(), base64: z.string() });

export const Backup = z.object({
  app: z.literal(BACKUP_APP),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.string(),
  days: z.array(z.looseObject({ dayId: z.string(), position: z.number(), updatedAt: z.string() })),
  cards: z.array(z.looseObject({ id: z.string(), dayId: z.string() })),
  uses: z.array(z.looseObject({ id: z.string(), dayId: z.string() })),
  notes: z.array(z.looseObject({ id: z.string() })),
  recordings: z.array(Recording),
});
export type Backup = z.infer<typeof Backup>;

async function blobToBase64(b: Blob): Promise<string> {
  const bytes = new Uint8Array(await b.arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function base64ToBlob(b64: string, type: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

export async function buildBackup(now = new Date()): Promise<Backup> {
  const recs = await allRecordings();
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    days: (await allDayStates()) as Backup["days"],
    cards: await getAll(CARDS),
    uses: await getAll(USES),
    notes: await getAll(NOTES),
    recordings: await Promise.all(recs.map(async (r) => ({ key: r.key, type: r.blob.type || "audio/webm", base64: await blobToBase64(r.blob) }))),
  };
}

/** Parses and checks a backup file. Throws a plain-English error if it isn't one. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("That file isn't a backup: it isn't valid JSON.");
  }
  const r = Backup.safeParse(raw);
  if (!r.success) throw new Error("That file isn't a backup from this app, or it's damaged.");
  return r.data;
}

/** Replaces everything on this device with the backup. */
export async function restoreBackup(b: Backup): Promise<void> {
  await clearEverything();
  for (const d of b.days) await putDayState(d as unknown as DayState);
  await putRecords(CARDS, b.cards);
  await putRecords(USES, b.uses);
  await putRecords(NOTES, b.notes);
  for (const r of b.recordings) await saveRecording(r.key, base64ToBlob(r.base64, r.type));
  await setMeta("restoredAt", new Date().toISOString());
}

export function backupFileName(now = new Date()) {
  return `daily-backup-${now.toISOString().slice(0, 10)}.json`;
}

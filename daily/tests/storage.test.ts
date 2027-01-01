import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { allDayStates, getDayState, getMeta, getRecording, saveRecording, setMeta, updateDayState } from "@/lib/storage";
import { pickToday } from "@/components/Today";
import type { DaySummary } from "@/lib/summary";

describe("storage", () => {
  it("returns an empty state for a new day", async () => {
    const s = await getDayState("w9-d9");
    expect(s.position).toBe(0);
    expect(s.saved).toEqual([]);
  });

  it("persists position and answers (resume)", async () => {
    await updateDayState("w1-d1", (s) => ({ ...s, position: 17, drillChoices: { 20: 1 }, saved: [3] }));
    const s = await getDayState("w1-d1");
    expect(s.position).toBe(17);
    expect(s.drillChoices[20]).toBe(1);
    expect(s.saved).toEqual([3]);
    expect((await allDayStates()).map((x) => x.dayId)).toContain("w1-d1");
  });

  it("stores recordings and meta", async () => {
    await saveRecording("w1-d1:5", new Blob(["abc"], { type: "audio/webm" }));
    const b = await getRecording("w1-d1:5");
    expect(b).toBeDefined();
    await setMeta("x", { a: 1 });
    expect(await getMeta("x")).toEqual({ a: 1 });
  });
});

describe("pickToday", () => {
  const mk = (id: string): DaySummary => ({ id, week: 1, day: Number(id.slice(-1)), track: "sales", skill: id, hook: "", useIt: "", status: "approved", screens: 1, minutes: { core: 1, deep: 1, master: 1 } });
  const days = [mk("w1-d1"), mk("w1-d2")];
  const st = (dayId: string, coreDoneAt?: string) => ({ dayId, coreDoneAt }) as never;

  it("starts at day 1", () => expect(pickToday(days, [])!.id).toBe("w1-d1"));
  it("moves on only after Core is done", () => {
    expect(pickToday(days, [st("w1-d1")])!.id).toBe("w1-d1");
    expect(pickToday(days, [st("w1-d1", "2027-01-01T09:00:00")], new Date("2027-01-02T09:00:00"))!.id).toBe("w1-d2");
  });
  it("keeps today's finished day until tomorrow", () => {
    const done = [st("w1-d1", "2027-01-01T09:00:00")];
    expect(pickToday(days, done, new Date("2027-01-01T20:00:00"))!.id).toBe("w1-d1");
    expect(pickToday(days, done, new Date("2027-01-02T07:00:00"))!.id).toBe("w1-d2");
  });
});

describe("fast close", () => {
  it("keeps the latest state even if the IndexedDB write never lands", async () => {
    const store = new Map<string, string>();
    (globalThis as unknown as { localStorage: Storage }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
      key: (i: number) => [...store.keys()][i] ?? null,
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
    };
    await updateDayState("w1-d2", (s) => ({ ...s, position: 4 }));
    // Simulate a newer write that only reached the synchronous mirror.
    const mirror = JSON.parse(store.get("daily:day:w1-d2")!);
    store.set("daily:day:w1-d2", JSON.stringify({ ...mirror, saved: [4], updatedAt: "9999-01-01T00:00:00.000Z" }));
    const s = await getDayState("w1-d2");
    expect(s.saved).toEqual([4]);
    expect((await allDayStates()).find((d) => d.dayId === "w1-d2")!.saved).toEqual([4]);
  });
});

describe("write-ahead log", () => {
  it("replays a logged write that never reached IndexedDB", async () => {
    const { NOTES, getAll, _resetDbForTests } = await import("@/lib/storage");
    const value = { id: "note-lost", idea: "saved just before closing" };
    globalThis.localStorage.setItem("daily:wal", JSON.stringify([{ t: Date.now(), store: NOTES, op: "put", value }]));
    _resetDbForTests(); // a fresh start of the app
    const notes = await getAll<{ id: string }>(NOTES);
    expect(notes.map((n) => n.id)).toContain("note-lost");
  });
});

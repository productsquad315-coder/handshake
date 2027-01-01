import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { buildBackup, parseBackup, restoreBackup } from "@/lib/backup";
import { CARDS, getAll, getDayState, getRecording, NOTES, putRecord, saveRecording, updateDayState, USES } from "@/lib/storage";
import { newReview } from "@/lib/reviews";

describe("backup", () => {
  it("round-trips everything, recordings included", async () => {
    await updateDayState("w1-d1", (s) => ({ ...s, position: 12, saved: [3, 7], reflections: { 70: ["asked about last Monday"] } }));
    await putRecord(CARDS, newReview("w1-d1", 0, new Date()));
    await putRecord(USES, { id: "use-1", dayId: "w1-d1", skill: "x", track: "sales", at: "2027-01-02T00:00:00Z", outcome: "worked", whatHappened: "She told me about last week" });
    await putRecord(NOTES, { id: "note-1", track: "", source: "Mom Test", idea: "past, not future", where: "", happened: "", createdAt: "a", updatedAt: "a" });
    await saveRecording("w1-d1:60", new Blob([new Uint8Array([1, 2, 3, 250])], { type: "audio/webm" }));

    const text = JSON.stringify(await buildBackup());
    const b = parseBackup(text);

    // Wipe by restoring an empty backup, then restore the real one.
    await restoreBackup({ ...b, days: [], cards: [], uses: [], notes: [], recordings: [] });
    expect((await getDayState("w1-d1")).position).toBe(0);
    expect(await getAll(USES)).toEqual([]);

    await restoreBackup(b);
    const s = await getDayState("w1-d1");
    expect(s.position).toBe(12);
    expect(s.saved).toEqual([3, 7]);
    expect(s.reflections[70]).toEqual(["asked about last Monday"]);
    expect(await getAll(CARDS)).toHaveLength(1);
    expect(await getAll(USES)).toHaveLength(1);
    expect(await getAll(NOTES)).toHaveLength(1);
    const rec = await getRecording("w1-d1:60");
    expect([...new Uint8Array(await rec!.arrayBuffer())]).toEqual([1, 2, 3, 250]);
  });

  it("rejects files that aren't backups", () => {
    expect(() => parseBackup("not json")).toThrow(/isn't valid JSON/);
    expect(() => parseBackup(JSON.stringify({ hello: 1 }))).toThrow(/isn't a backup/);
  });
});

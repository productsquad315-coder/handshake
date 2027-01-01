"use client";

import { useEffect, useRef, useState } from "react";
import type { DaySummary } from "@/lib/summary";
import { allDayStates, getAll, getMeta, setMeta, USES, type DayState } from "@/lib/storage";
import { OUTCOME_LABEL, runStats, type UseRecord } from "@/lib/habit";
import { TRACK_INFO } from "@/lib/tracks";
import { shortDate, daysBetween, localDay } from "@/lib/dates";
import { backupFileName, buildBackup, parseBackup, restoreBackup } from "@/lib/backup";

type Used = { key: string; dayId: string; skill: string; track: DaySummary["track"]; at: string; label: string; text: string };

export default function ProgressView({ days }: { days: DaySummary[] }) {
  const [states, setStates] = useState<DayState[] | null>(null);
  const [uses, setUses] = useState<UseRecord[]>([]);
  const [lastExport, setLastExport] = useState<string | undefined>();
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function load() {
    setStates(await allDayStates());
    setUses(await getAll<UseRecord>(USES));
    setLastExport(await getMeta<string>("lastExportAt"));
  }
  useEffect(() => {
    load();
  }, []);

  if (!states) return <main className="list-page" aria-busy="true" />;

  const now = new Date();
  const { daysDone, run } = runStats(states, now);

  // Real-life uses: follow-up answers, plus Master reflections that have text.
  const used: Used[] = [
    ...uses.map((u) => ({ key: u.id, dayId: u.dayId, skill: u.skill, track: u.track, at: u.at, label: OUTCOME_LABEL[u.outcome], text: u.whatHappened })),
    ...states.flatMap((s) => {
      const d = days.find((x) => x.id === s.dayId);
      if (!d) return [];
      return Object.entries(s.reflections)
        .filter(([, v]) => v.some((x) => x?.trim()))
        .map(([i, v]) => ({ key: `${s.dayId}:r${i}`, dayId: s.dayId, skill: d.skill, track: d.track, at: s.updatedAt, label: "Reflection", text: v.filter(Boolean).join(" · ") }));
    }),
  ].sort((a, b) => b.at.localeCompare(a.at));

  async function exportNow() {
    const b = await buildBackup();
    const blob = new Blob([JSON.stringify(b)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = backupFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    await setMeta("lastExportAt", b.exportedAt);
    setLastExport(b.exportedAt);
    setMsg(`Backup saved as ${backupFileName()}. Keep it somewhere safe, like Google Drive.`);
  }

  async function importFile(f: File) {
    try {
      const b = parseBackup(await f.text());
      const ok = window.confirm(`Replace everything on this phone with the backup from ${shortDate(b.exportedAt)}? This can't be undone.`);
      if (!ok) return;
      await restoreBackup(b);
      await load();
      setMsg("Backup restored.");
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const exportAge = lastExport ? daysBetween(localDay(lastExport), localDay(now)) : null;

  return (
    <main className="list-page">
      <h1>Progress</h1>

      <section aria-labelledby="used-h">
        <h2 id="used-h" className="sub">
          Used in real life <span className="count">{uses.length}</span>
        </h2>
        {used.length === 0 ? (
          <p className="muted">Nothing yet. Tap "Use it" in a lesson. The next day asks how it went.</p>
        ) : (
          <ul className="used-list">
            {used.map((u) => (
              <li key={u.key} style={{ ["--track" as string]: TRACK_INFO[u.track].color }}>
                <p className="saved-meta">
                  {shortDate(u.at)} · {u.skill} · <strong>{u.label}</strong>
                </p>
                {u.text && <p>{u.text}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="skills-h">
        <h2 id="skills-h" className="sub">
          Skills
        </h2>
        <table className="skills">
          <thead>
            <tr>
              <th scope="col">Skill</th>
              <th scope="col">Core</th>
              <th scope="col">Deep</th>
              <th scope="col">Master</th>
              <th scope="col">Used</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => {
              const s = states.find((x) => x.dayId === d.id);
              const mark = (b: boolean) => (b ? <span aria-label="yes">✓</span> : <span aria-label="no" className="muted">·</span>);
              return (
                <tr key={d.id} style={{ ["--track" as string]: TRACK_INFO[d.track].color }}>
                  <th scope="row">{d.skill}</th>
                  <td>{mark(!!s?.coreDoneAt)}</td>
                  <td>{mark(!!s?.deepDoneAt)}</td>
                  <td>{mark(!!s?.dayDoneAt)}</td>
                  <td>{mark(uses.some((u) => u.dayId === d.id))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="muted">
          {daysDone} {daysDone === 1 ? "day" : "days"} done · current run {run}. One missed day doesn't break a run.
        </p>
      </section>

      <section aria-labelledby="backup-h">
        <h2 id="backup-h" className="sub">
          Backup
        </h2>
        <p className="muted">
          Everything lives only on this phone: progress, notes, recordings.{" "}
          {lastExport ? `Last backup: ${shortDate(lastExport)}.` : "No backup yet."}
          {exportAge !== null && exportAge >= 7 && " It's been a week. Back up again."}
        </p>
        <div className="fu-actions">
          <button className="primary" onClick={exportNow}>
            Export backup
          </button>
          <button className="secondary" onClick={() => fileRef.current?.click()}>
            Import backup
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden data-testid="import-file" onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
        </div>
        {msg && (
          <p className="note" role="status">
            {msg}
          </p>
        )}
      </section>
    </main>
  );
}

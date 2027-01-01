"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { allDayStates, type DayState } from "@/lib/storage";
import type { DaySummary } from "@/lib/summary";
import { TRACK_INFO } from "@/lib/tracks";

/** The next day is the first one whose Core isn't finished. A missed calendar day just waits. */
export function pickToday(days: DaySummary[], states: DayState[]): DaySummary | undefined {
  const byId = new Map(states.map((s) => [s.dayId, s]));
  return days.find((d) => !byId.get(d.id)?.coreDoneAt) ?? days[days.length - 1];
}

export default function Today({ days }: { days: DaySummary[] }) {
  const [states, setStates] = useState<DayState[] | null>(null);
  useEffect(() => {
    allDayStates().then(setStates).catch(() => setStates([]));
  }, []);

  if (days.length === 0) {
    return (
      <main className="today">
        <h1>Today</h1>
        <p>No approved lessons yet.</p>
      </main>
    );
  }
  if (!states) return <main className="today" aria-busy="true" />;

  const day = pickToday(days, states)!;
  const st = states.find((s) => s.dayId === day.id);
  const started = !!st && st.position > 0;
  const coreDone = !!st?.coreDoneAt;
  const track = TRACK_INFO[day.track];
  const total = Math.round(day.minutes.core + day.minutes.deep + day.minutes.master);

  return (
    <main className="today" style={{ ["--track" as string]: track.color }}>
      <p className="eyebrow">
        Week {day.week} · Day {day.day} · <span style={{ color: "var(--track)" }}>{track.name}</span>
        {day.status !== "approved" && <span className="draft">Draft</span>}
      </p>
      <h1>{day.skill}</h1>
      <p className="hook">{day.hook}</p>
      <Link className="primary start" href={`/lesson/${day.id}/`}>
        {coreDone ? "Continue: Deep and Master" : started ? "Resume" : "Start"}
      </Link>
      <dl className="levels">
        <div>
          <dt>Core</dt>
          <dd>{Math.round(day.minutes.core)} min · a full day</dd>
        </div>
        <div>
          <dt>Deep</dt>
          <dd>+{Math.round(day.minutes.deep)} min</dd>
        </div>
        <div>
          <dt>Master</dt>
          <dd>+{Math.round(day.minutes.master)} min · {total} min total</dd>
        </div>
      </dl>
      {coreDone && <p className="note">Core done. Today counts.</p>}
    </main>
  );
}

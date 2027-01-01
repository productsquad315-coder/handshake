"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { allDayStates, CARDS, getAll, type DayState } from "@/lib/storage";
import { followUpDue } from "@/lib/habit";
import { localDay } from "@/lib/dates";
import { isDue, type ReviewRecord } from "@/lib/reviews";
import FollowUp from "./FollowUp";
import type { DaySummary } from "@/lib/summary";
import { TRACK_INFO } from "@/lib/tracks";

/**
 * The next day is the first one whose Core isn't finished. A missed calendar day just waits.
 * A day whose Core was finished today stays on Today until tomorrow: every day has a clear end.
 */
export function pickToday(days: DaySummary[], states: DayState[], now: Date = new Date()): DaySummary | undefined {
  const byId = new Map(states.map((s) => [s.dayId, s]));
  const today = localDay(now);
  const doneToday = states
    .filter((s) => s.coreDoneAt && localDay(s.coreDoneAt) === today && days.some((d) => d.id === s.dayId))
    .sort((a, b) => b.coreDoneAt!.localeCompare(a.coreDoneAt!))[0];
  if (doneToday) return days.find((d) => d.id === doneToday.dayId);
  return days.find((d) => !byId.get(d.id)?.coreDoneAt) ?? days[days.length - 1];
}

export default function Today({ days }: { days: DaySummary[] }) {
  const [states, setStates] = useState<DayState[] | null>(null);
  const [due, setDue] = useState(0);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    allDayStates().then(setStates).catch(() => setStates([]));
    getAll<ReviewRecord>(CARDS)
      .then((cs) => setDue(cs.filter((c) => isDue(c, new Date())).length))
      .catch(() => {});
  }, [tick]);

  if (days.length === 0) {
    return (
      <main className="today">
        <h1>Today</h1>
        <p>No approved lessons yet.</p>
      </main>
    );
  }
  if (!states) return <main className="today" aria-busy="true" />;

  // The follow-up comes first: the day after "Use it", before anything new.
  const now = new Date();
  const pending = states.find((s) => followUpDue(s, now) && days.some((d) => d.id === s.dayId));
  if (pending) {
    return (
      <main className="today">
        <FollowUp day={days.find((d) => d.id === pending.dayId)!} onDone={() => setTick((t) => t + 1)} />
      </main>
    );
  }

  const day = pickToday(days, states, now)!;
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
      {due > 0 && (
        <Link className="review-nudge" href="/review/">
          {due} review {due === 1 ? "card" : "cards"} due · about {Math.max(1, Math.round(due * 0.3))} min
        </Link>
      )}
    </main>
  );
}

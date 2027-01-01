"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { DeckDay, ScreenRef } from "@/lib/pageData";
import { GRADES, grade, isDue, missingReviews, previewIntervals, type ReviewRecord } from "@/lib/reviews";
import { allDayStates, CARDS, getAll, putRecord, putRecords, updateDayState, type DayState } from "@/lib/storage";
import { TRACK_INFO } from "@/lib/tracks";
import { shortDate } from "@/lib/dates";

export default function ReviewDeck({ deck, screens }: { deck: DeckDay[]; screens: Record<string, ScreenRef> }) {
  const [records, setRecords] = useState<ReviewRecord[] | null>(null);
  const [states, setStates] = useState<DayState[]>([]);
  const [shown, setShown] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    (async () => {
      const st = await allDayStates();
      setStates(st);
      const existing = await getAll<ReviewRecord>(CARDS);
      const done = deck.filter((d) => st.find((s) => s.dayId === d.dayId)?.coreDoneAt).map((d) => ({ dayId: d.dayId, cardCount: d.cards.length }));
      const add = missingReviews(done, existing, new Date());
      await putRecords(CARDS, add);
      setRecords([...existing, ...add]);
      // New cards are stamped "due now": measure after creating them.
      setNow(new Date());
    })();
  }, [deck]);

  if (!records) return <main className="list-page" aria-busy="true" />;

  const content = (r: ReviewRecord) => {
    const d = deck.find((x) => x.dayId === r.dayId);
    const i = Number(r.id.split("#")[1]);
    return d && d.cards[i] ? { ...d.cards[i], skill: d.skill, track: d.track } : null;
  };
  const due = records.filter((r) => isDue(r, now) && content(r)).sort((a, b) => a.card.due.localeCompare(b.card.due));
  const current = due[0];
  const c = current ? content(current)! : null;
  const upcoming = records.filter((r) => !isDue(r, now) && content(r)).sort((a, b) => a.card.due.localeCompare(b.card.due))[0];

  async function rate(g: (typeof GRADES)[number]["grade"]) {
    const t = new Date();
    const next = grade(current!, g, t);
    await putRecord(CARDS, next);
    setRecords((rs) => rs!.map((r) => (r.id === next.id ? next : r)));
    setShown(false);
    setNow(t);
  }

  const saved = states.flatMap((s) => s.saved.map((i) => ({ key: `${s.dayId}:${i}`, dayId: s.dayId, index: i }))).filter((x) => screens[x.key]);

  return (
    <main className="list-page">
      <h1>Review</h1>
      {records.length === 0 ? (
        <p className="muted">Cards arrive here when you finish a day's Core.</p>
      ) : current && c ? (
        <section className="review-card" style={{ ["--track" as string]: TRACK_INFO[c.track].color }} aria-live="polite">
          <p className="eyebrow">
            {due.length} due · <span style={{ color: "var(--track)" }}>{c.skill}</span>
          </p>
          <p className="big-ish review-front">{c.front}</p>
          {!shown ? (
            <button className="primary wide" onClick={() => setShown(true)}>
              Show answer
            </button>
          ) : (
            <>
              <p className="review-back">{c.back}</p>
              <p className="note">How well did you remember it?</p>
              <div className="grades" role="group" aria-label="Rate your recall">
                {GRADES.map((g) => (
                  <button key={g.grade} className="grade" onClick={() => rate(g.grade)}>
                    {g.label}
                    <small>{previewIntervals(current, now)[g.grade]}</small>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      ) : (
        <section className="review-card done">
          <h2>Nothing due. You're done here.</h2>
          {upcoming && <p className="muted">Next card: {shortDate(upcoming.card.due)}.</p>}
        </section>
      )}

      <h2 className="sub">Saved</h2>
      {saved.length === 0 ? (
        <p className="muted">Tap ☆ Save on any screen, or double-tap a post in a feed.</p>
      ) : (
        <ul className="saved-list">
          {saved.map((x) => {
            const ref = screens[x.key];
            return (
              <li key={x.key} style={{ ["--track" as string]: TRACK_INFO[ref.track].color }}>
                <p className="saved-meta">
                  {ref.skill} · {ref.section}
                </p>
                <p>{ref.text}</p>
                <div className="saved-actions">
                  <Link href={`/lesson/${x.dayId}/?at=${x.index}`}>Open in lesson</Link>
                  <button
                    className="link-button"
                    onClick={async () => {
                      const st = await updateDayState(x.dayId, (s) => ({ ...s, saved: s.saved.filter((i) => i !== x.index) }));
                      setStates((ss) => ss.map((s) => (s.dayId === st.dayId ? st : s)));
                    }}
                  >
                    Remove
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

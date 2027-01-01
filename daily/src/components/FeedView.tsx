"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FeedPost } from "@/lib/feed";
import { pickBatch } from "@/lib/feed";
import type { Track } from "@/lib/schema";
import { TRACK_INFO } from "@/lib/tracks";
import { allDayStates, getAll, getMeta, setMeta, updateDayState, USES, type DayState } from "@/lib/storage";
import { OUTCOME_LABEL, type UseRecord } from "@/lib/habit";
import { shortDate } from "@/lib/dates";
import { DrillScreen, RewriteScreen, ScriptScreen, SortScreen, SwapScreen } from "./screens";

const SEEN_KEY = "feedSeen";

/**
 * A track's feed: full-height posts you scroll through, like Reels, cut from
 * approved lessons plus your own "what happened" notes. A fixed batch, then it ends.
 */
export default function FeedView({ track, posts, todayHref }: { track: Track; posts: FeedPost[]; todayHref: string }) {
  const info = TRACK_INFO[track];
  const [batch, setBatch] = useState<FeedPost[] | null>(null);
  const [mine, setMine] = useState<UseRecord[]>([]);
  const [states, setStates] = useState<DayState[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [heart, setHeart] = useState<string | null>(null);
  const lastTap = useRef<{ id: string; t: number } | null>(null);

  useEffect(() => {
    (async () => {
      const seen = (await getMeta<Record<string, string>>(SEEN_KEY)) ?? {};
      setBatch(pickBatch(posts, seen));
      setStates(await allDayStates());
      setMine((await getAll<UseRecord>(USES)).filter((u) => u.track === track).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 2));
    })();
  }, [posts, track]);

  // Mark posts seen as they scroll into view, so the next visit starts with new ones.
  useEffect(() => {
    if (!batch?.length) return;
    const io = new IntersectionObserver(
      async (entries) => {
        const ids = entries.filter((e) => e.isIntersecting).map((e) => (e.target as HTMLElement).dataset.postId!).filter(Boolean);
        if (!ids.length) return;
        const seen = (await getMeta<Record<string, string>>(SEEN_KEY)) ?? {};
        const t = new Date().toISOString();
        ids.forEach((id) => (seen[id] = t));
        await setMeta(SEEN_KEY, seen);
      },
      { threshold: 0.6 },
    );
    document.querySelectorAll("[data-post-id]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [batch]);

  const savedSet = useMemo(() => new Set(states.flatMap((s) => s.saved.map((i) => `${s.dayId}:${i}`))), [states]);

  async function toggleSave(p: FeedPost) {
    const st = await updateDayState(p.dayId, (s) => ({
      ...s,
      saved: s.saved.includes(p.index) ? s.saved.filter((i) => i !== p.index) : [...s.saved, p.index],
    }));
    setStates((ss) => [...ss.filter((s) => s.dayId !== st.dayId), st]);
    if (st.saved.includes(p.index)) {
      setHeart(p.id);
      setTimeout(() => setHeart(null), 700);
    }
  }

  function onPostPointerUp(p: FeedPost, e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest("button, a, input, label")) return;
    const t = performance.now();
    if (lastTap.current && lastTap.current.id === p.id && t - lastTap.current.t < 350) {
      lastTap.current = null;
      if (!savedSet.has(p.id)) toggleSave(p);
    } else lastTap.current = { id: p.id, t };
  }

  function body(p: FeedPost) {
    const s = p.screen;
    switch (s.kind) {
      case "hook":
        return <p className="big feed-hook">{s.body}</p>;
      case "text":
        return (
          <div className="screen">
            {s.heading && <h2>{s.heading}</h2>}
            <p className="big">{s.body}</p>
          </div>
        );
      case "script":
        return <ScriptScreen s={s} />;
      case "swap":
        return <SwapScreen s={s} />;
      case "drill":
        return <DrillScreen s={s} choice={answers[p.id]} onChoose={(c) => setAnswers((a) => ({ ...a, [p.id]: c }))} />;
      case "sort":
        return <SortScreen s={s} choice={answers[p.id]} onChoose={(c) => setAnswers((a) => ({ ...a, [p.id]: c }))} />;
      case "rewrite":
        return <RewriteScreen s={s} revealed={!!revealed[p.id]} onReveal={() => setRevealed((r) => ({ ...r, [p.id]: true }))} />;
      default:
        return null;
    }
  }

  return (
    <div className="feed" style={{ ["--track" as string]: info.color }}>
      <header className="feed-top">
        <Link href="/library/" aria-label="Back to Library" className="close">
          ←
        </Link>
        <h1>{info.name}</h1>
      </header>
      <main className="feed-scroll" aria-label={`${info.name} feed`} tabIndex={0}>
        {batch === null ? null : batch.length === 0 && mine.length === 0 ? (
          <section className="post end">
            <p className="big">Nothing here yet.</p>
            <p className="muted">Posts appear once a {info.name} lesson is approved.</p>
            <Link className="primary" href={todayHref}>
              Go to today's lesson
            </Link>
          </section>
        ) : (
          <>
            {mine.map((u) => (
              <section key={u.id} className="post mine">
                <p className="post-meta">You · {shortDate(u.at)} · {u.skill}</p>
                <p className="eyebrow">What happened · {OUTCOME_LABEL[u.outcome]}</p>
                <p className="big">{u.whatHappened || "No notes written."}</p>
              </section>
            ))}
            {batch.map((p, i) => {
              const saved = savedSet.has(p.id);
              return (
                <section key={p.id} className="post" data-post-id={p.id} onPointerUp={(e) => onPostPointerUp(p, e)} aria-label={`Post ${i + 1} of ${batch.length}`}>
                  <p className="post-meta">
                    Week {p.week} · {p.skill} · {p.section}
                  </p>
                  <div className="post-body">{body(p)}</div>
                  {heart === p.id && (
                    <span className="heart" aria-hidden>
                      ★
                    </span>
                  )}
                  <div className="post-actions">
                    <button className={saved ? "post-btn on" : "post-btn"} aria-pressed={saved} onClick={() => toggleSave(p)}>
                      {saved ? "★ Saved" : "☆ Save"}
                    </button>
                    <Link className="post-btn" href={`/lesson/${p.dayId}/?at=${p.index}`}>
                      Open in lesson
                    </Link>
                  </div>
                </section>
              );
            })}
            <section className="post end" data-testid="feed-end">
              <p className="eyebrow">End of feed</p>
              <p className="big">You're caught up.</p>
              <p className="muted">That's this visit's {batch.length} posts. Next visit starts with ones you haven't seen.</p>
              <Link className="primary" href={todayHref}>
                Go to today's lesson
              </Link>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

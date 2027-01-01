"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Day } from "@/lib/schema";
import { flattenDay, isScreen, minutesLeftInLevel, sectionSegments, type Item } from "@/lib/flatten";
import { levelMinutes } from "@/lib/time";
import { LEVEL_NAME, TRACK_INFO } from "@/lib/tracks";
import { emptyDayState, getDayState, putDayState, requestPersistence, type DayState } from "@/lib/storage";
import { useSwipe } from "./useSwipe";
import {
  BranchScreen,
  DrillScreen,
  HookScreen,
  RecordScreen,
  ReflectScreen,
  RewriteScreen,
  SortScreen,
  ScriptScreen,
  SourceScreen,
  SwapScreen,
  TaskScreen,
  TextScreen,
} from "./screens";

function fmtMin(m: number) {
  const r = Math.max(1, Math.round(m));
  return `${r} min`;
}

export default function LessonPlayer({ day }: { day: Day }) {
  const items = useMemo(() => flattenDay(day), [day]);
  const segments = useMemo(() => sectionSegments(items), [items]);
  const [state, setState] = useState<DayState>(() => emptyDayState(day.id));
  const [loaded, setLoaded] = useState(false);
  const [index, setIndex] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const stateRef = useRef(state);
  const track = TRACK_INFO[day.track];

  // Resume exactly where the user stopped.
  useEffect(() => {
    let alive = true;
    getDayState(day.id).then((s) => {
      if (!alive) return;
      stateRef.current = s;
      setState(s);
      // ?at=N opens a specific screen (from Saved or a feed post); otherwise resume.
      const at = Number(new URLSearchParams(window.location.search).get("at"));
      const start = Number.isInteger(at) && at > 0 ? at : s.position;
      setIndex(Math.min(start, items.length - 1));
      setLoaded(true);
    });
    requestPersistence();
    return () => {
      alive = false;
    };
  }, [day.id, items.length]);

  // stateRef is the source of truth, so rapid taps never build on stale state.
  const update = useCallback((fn: (s: DayState) => DayState) => {
    const next = { ...fn(stateRef.current), updatedAt: new Date().toISOString() };
    stateRef.current = next;
    setState(next);
    putDayState(next);
  }, []);

  // Save position on every move; mark Core and day completion.
  useEffect(() => {
    if (!loaded) return;
    const it = items[index];
    update((s) => {
      const next = { ...s, position: index };
      if ("kind" in it && it.kind === "core-done" && !s.coreDoneAt) next.coreDoneAt = new Date().toISOString();
      if ("kind" in it && it.kind === "day-done" && !s.dayDoneAt) next.dayDoneAt = new Date().toISOString();
      if (it.level === "master" && !s.deepDoneAt) next.deepDoneAt = new Date().toISOString();
      return next;
    });
  }, [index, loaded, items, update]);

  const go = useCallback(
    (delta: number) => setIndex((i) => Math.min(items.length - 1, Math.max(0, i + delta))),
    [items.length],
  );
  const next = useCallback(() => go(1), [go]);
  const prev = useCallback(() => go(-1), [go]);
  const canNext = index < items.length - 1;
  const canPrev = index > 0;
  const { drag, dragging, handlers } = useSwipe({ onNext: next, onPrev: prev, canNext, canPrev });

  // Keyboard: arrows, Page keys, space, j/k.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (t.closest("textarea, input, select")) return;
      if (["ArrowDown", "ArrowRight", "PageDown", "j"].includes(e.key) || (e.key === " " && !t.closest("button, a"))) {
        e.preventDefault();
        next();
      } else if (["ArrowUp", "ArrowLeft", "PageUp", "k"].includes(e.key)) {
        e.preventDefault();
        prev();
      } else if (e.key === "Escape") {
        window.location.href = "/";
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev]);

  const current = items[index];
  const level = current.level;
  const minutesLeft = minutesLeftInLevel(items, index);
  const saved = state.saved.includes(index);

  function renderItem(it: Item) {
    if (!isScreen(it)) {
      if (it.kind === "core-done") {
        return (
          <div className="screen screen-done">
            <p className="eyebrow">Core done</p>
            <h2 className="big">That's a full day.</h2>
            <p>You can stop here. Deep adds about {fmtMin(levelMinutes(day, "deep"))}: a second case, where it fails, a conversation and a recording.</p>
            <div className="done-actions">
              <button className="primary" onClick={next}>
                Keep going: Deep
              </button>
              <a className="secondary" href="/">
                Finish for today
              </a>
            </div>
          </div>
        );
      }
      return (
        <div className="screen screen-done">
          <p className="eyebrow">Day complete</p>
          <h2 className="big">Done. Nothing more today.</h2>
          <p>{state.useIt ? "Tomorrow starts by asking how it went." : "Tap \"Use it\" if you plan to try this with someone."}</p>
          <a className="primary" href="/">
            Back to Today
          </a>
        </div>
      );
    }
    const s = it.screen;
    const i = it.index;
    switch (s.kind) {
      case "hook":
        return <HookScreen s={s} skill={day.skill} />;
      case "text":
        return <TextScreen s={s} />;
      case "source":
        return <SourceScreen s={s} />;
      case "script":
        return <ScriptScreen s={s} />;
      case "swap":
        return <SwapScreen s={s} />;
      case "drill":
        return (
          <DrillScreen
            s={s}
            choice={state.drillChoices[i]}
            onChoose={(c) =>
              update((st) => {
                const drillChoices = { ...st.drillChoices };
                if (c < 0) delete drillChoices[i];
                else drillChoices[i] = c;
                return { ...st, drillChoices };
              })
            }
          />
        );
      case "branch":
        return (
          <BranchScreen
            s={s}
            path={state.branchPaths[i] ?? []}
            onPath={(p) => update((st) => ({ ...st, branchPaths: { ...st.branchPaths, [i]: p } }))}
          />
        );
      case "record":
        return (
          <RecordScreen
            s={s}
            recKey={`${day.id}:${i}`}
            checks={state.checklists[i] ?? []}
            onChecks={(c) => update((st) => ({ ...st, checklists: { ...st.checklists, [i]: c } }))}
          />
        );
      case "task":
        return (
          <TaskScreen
            s={s}
            done={!!state.tasksDone[i]}
            onDone={(d) => update((st) => ({ ...st, tasksDone: { ...st.tasksDone, [i]: d } }))}
          />
        );
      case "sort":
        return (
          <SortScreen
            s={s}
            choice={state.drillChoices[i]}
            onChoose={(c) => update((st) => ({ ...st, drillChoices: { ...st.drillChoices, [i]: c } }))}
          />
        );
      case "rewrite":
        return (
          <RewriteScreen
            s={s}
            revealed={!!state.tasksDone[i]}
            onReveal={() => update((st) => ({ ...st, tasksDone: { ...st.tasksDone, [i]: true } }))}
          />
        );
      case "reflect":
        return (
          <ReflectScreen
            s={s}
            values={state.reflections[i] ?? []}
            onChange={(v) => update((st) => ({ ...st, reflections: { ...st.reflections, [i]: v } }))}
          />
        );
    }
  }

  const sectionLabel = isScreen(current) ? current.sectionTitle : current.kind === "core-done" ? "Core done" : "Done";

  return (
    <div className="player" style={{ ["--track" as string]: track.color }} data-level={level}>
      <header className="player-top">
        <a className="close" href="/" aria-label="Close lesson and go to Today">
          ✕
        </a>
        <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={items.length} aria-valuenow={index + 1} aria-label="Lesson progress">
          {segments.map((seg) => {
            const fill = index > seg.end ? 1 : index < seg.start ? 0 : (index - seg.start + 1) / (seg.end - seg.start + 1);
            return (
              <span key={seg.sectionIndex} className={`seg seg-${seg.level}`}>
                <span className="seg-fill" style={{ transform: `scaleX(${fill})` }} />
              </span>
            );
          })}
        </div>
        <div className="meta">
          <span className={`level level-${level}`}>{LEVEL_NAME[level]}</span>
          <span className="time-left" data-testid="time-left">
            {minutesLeft > 0 ? `${fmtMin(minutesLeft)} left` : LEVEL_NAME[level] + " done"}
          </span>
          {day.status !== "approved" && <span className="draft">Draft</span>}
        </div>
        <p className="section-title">
          <span style={{ color: "var(--track)" }}>{track.name}</span> · {sectionLabel}
        </p>
      </header>

      <main
        className={`stage${dragging ? " dragging" : ""}`}
        {...handlers}
        aria-roledescription="carousel"
        aria-label={`${day.skill}. Swipe up or tap the right side for next, tap the left side for back.`}
      >
        {loaded &&
          [-1, 0, 1].map((offset) => {
            const it = items[index + offset];
            if (!it) return null;
            return (
              <section
                key={it.index}
                className="slide"
                data-testid={offset === 0 ? "current-slide" : undefined}
                data-current={offset === 0 ? "true" : undefined}
                data-index={it.index}
                aria-hidden={offset !== 0}
                inert={offset !== 0}
                aria-roledescription="slide"
                aria-label={`Screen ${it.index + 1} of ${items.length}`}
                style={{ transform: `translate3d(0, calc(${offset * 100}% + ${drag}px), 0)` }}
              >
                {renderItem(it)}
              </section>
            );
          })}
      </main>

      <p className="sr-only" aria-live="polite">
        {`Screen ${index + 1} of ${items.length}. ${sectionLabel}.`}
      </p>

      <nav className="thumb" aria-label="Lesson actions">
        <button
          className={saved ? "thumb-btn on" : "thumb-btn"}
          aria-pressed={saved}
          disabled={!loaded}
          onClick={() =>
            update((s) => ({
              ...s,
              saved: s.saved.includes(index) ? s.saved.filter((x) => x !== index) : [...s.saved, index],
            }))
          }
        >
          <span aria-hidden>{saved ? "★" : "☆"}</span>
          <span className="thumb-label">Save</span>
        </button>
        <button
          className={state.useIt ? "thumb-btn on" : "thumb-btn"}
          aria-pressed={state.useIt}
          disabled={!loaded}
          onClick={() => {
            const on = !state.useIt;
            // Turning it on (again) restarts the follow-up for a later day.
            update((s) => ({ ...s, useIt: on, useItAt: on ? new Date().toISOString() : s.useItAt, followUp: on ? undefined : s.followUp }));
            setToast(on ? `Your task: ${day.useIt}` : "Removed. No follow-up tomorrow.");
            window.setTimeout(() => setToast(null), 4500);
          }}
          title={day.useIt}
        >
          <span aria-hidden>✓</span>
          <span className="thumb-label">Use it</span>
        </button>
        <button className="thumb-btn next" onClick={next} disabled={!canNext} aria-label="Next screen">
          <span aria-hidden>↓</span>
          <span className="thumb-label">Next</span>
        </button>
      </nav>
      {toast && (
        <p className="toast" role="status">
          {toast}
        </p>
      )}
    </div>
  );
}

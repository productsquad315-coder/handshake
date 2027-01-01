"use client";

import { useEffect, useRef, useState } from "react";
import type { Screen } from "@/lib/schema";
import { getRecording, saveRecording } from "@/lib/storage";

type Of<K extends Screen["kind"]> = Extract<Screen, { kind: K }>;

export function PracticeTag() {
  return <p className="practice-tag">Practice · invented people</p>;
}

export function HookScreen({ s, skill }: { s: Of<"hook">; skill: string }) {
  return (
    <div className="screen screen-hook">
      <p className="eyebrow">Today · {skill}</p>
      <p className="big">{s.body}</p>
    </div>
  );
}

export function TextScreen({ s }: { s: Of<"text"> }) {
  return (
    <div className="screen">
      {s.heading && <h2>{s.heading}</h2>}
      <p className="big">{s.body}</p>
    </div>
  );
}

export function SourceScreen({ s }: { s: Of<"source"> }) {
  return (
    <div className="screen screen-source">
      <p className="eyebrow">Source</p>
      <p>{s.body}</p>
    </div>
  );
}

export function ScriptScreen({ s }: { s: Of<"script"> }) {
  return (
    <div className="screen">
      <p className="eyebrow">Say this</p>
      <h2>{s.heading}</h2>
      <ul className="script">
        {s.lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      {s.note && <p className="note">{s.note}</p>}
    </div>
  );
}

export function SwapScreen({ s }: { s: Of<"swap"> }) {
  return (
    <div className="screen">
      {s.heading && <h2>{s.heading}</h2>}
      <div className="swap">
        <p className="swap-bad">
          <span className="swap-label">Instead of</span>
          {s.bad}
        </p>
        <p className="swap-good">
          <span className="swap-label">Ask</span>
          {s.good}
        </p>
      </div>
      {s.note && <p className="note">{s.note}</p>}
    </div>
  );
}

export function DrillScreen({
  s,
  choice,
  onChoose,
}: {
  s: Of<"drill">;
  choice: number | undefined;
  onChoose: (i: number) => void;
}) {
  const picked = choice !== undefined ? s.options[choice] : undefined;
  const best = s.options.find((o) => o.best)!;
  return (
    <div className="screen screen-drill">
      <PracticeTag />
      <p className="situation">{s.situation}</p>
      {!picked ? (
        <div className="options" role="group" aria-label="Choose what you'd say">
          {s.options.map((o, i) => (
            <button key={i} className="option" onClick={() => onChoose(i)}>
              {o.text}
            </button>
          ))}
        </div>
      ) : (
        <div className="result" aria-live="polite">
          <p className="you-said">You: {picked.text}</p>
          <p className={picked.best ? "reaction good" : "reaction"}>{picked.reaction}</p>
          <p className="why">
            <strong>{picked.best ? "Best choice. " : "Why it misses: "}</strong>
            {picked.why}
          </p>
          {!picked.best && (
            <p className="why">
              <strong>Stronger: </strong>
              {best.text}
            </p>
          )}
          <button className="link-button" onClick={() => onChoose(-1)}>
            Try again
          </button>
        </div>
      )}
    </div>
  );
}

export function BranchScreen({
  s,
  path,
  onPath,
}: {
  s: Of<"branch">;
  path: string[];
  onPath: (p: string[]) => void;
}) {
  const started = path.length > 0;
  const current = path[path.length - 1] ?? s.start;
  const node = s.nodes.find((n) => n.id === current);
  const ending = s.endings.find((e) => e.id === current);
  const prevNode = path.length > 1 ? s.nodes.find((n) => n.id === path[path.length - 2]) : undefined;
  const lastChoice = prevNode?.choices.find((c) => c.next === current);

  if (!started) {
    return (
      <div className="screen">
        <PracticeTag />
        <p className="big-ish">{s.setup}</p>
        <button className="primary" onClick={() => onPath([s.start])}>
          Start the conversation
        </button>
      </div>
    );
  }

  return (
    <div className="screen screen-branch">
      <PracticeTag />
      {lastChoice && (
        <div className="last-move">
          <p className="you-said">You: {lastChoice.text}</p>
          {lastChoice.why && <p className="why">{lastChoice.why}</p>}
        </div>
      )}
      {node && (
        <>
          <p className="line" aria-live="polite">
            {node.line}
          </p>
          <div className="options" role="group" aria-label="Choose your reply">
            {node.choices.map((c, i) => (
              <button key={i} className="option" onClick={() => onPath([...path, c.next])}>
                {c.text}
              </button>
            ))}
          </div>
        </>
      )}
      {ending && (
        <div className={ending.good ? "ending good" : "ending"} aria-live="polite">
          <h2>{ending.title}</h2>
          <p>{ending.body}</p>
          <button className="link-button" onClick={() => onPath([s.start])}>
            Play again
          </button>
        </div>
      )}
      {!ending && path.length > 1 && (
        <button className="link-button" onClick={() => onPath(path.slice(0, -1))}>
          Undo last reply
        </button>
      )}
    </div>
  );
}

export function RecordScreen({
  s,
  recKey,
  checks,
  onChecks,
}: {
  s: Of<"record">;
  recKey: string;
  checks: boolean[];
  onChecks: (c: boolean[]) => void;
}) {
  const [state, setState] = useState<"idle" | "recording" | "unsupported" | "denied">("idle");
  const [url, setUrl] = useState<string | null>(null);
  const [showModel, setShowModel] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    let revoke: string | null = null;
    getRecording(recKey).then((b) => {
      if (b) {
        revoke = URL.createObjectURL(b);
        setUrl(revoke);
      }
    });
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) setState("unsupported");
    return () => {
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [recKey]);

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => chunks.push(e.data);
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
        await saveRecording(recKey, blob);
        setUrl(URL.createObjectURL(blob));
        setState("idle");
        setShowModel(true);
      };
      rec.current = mr;
      mr.start();
      setState("recording");
    } catch {
      setState("denied");
    }
  }

  return (
    <div className="screen screen-record">
      <PracticeTag />
      <p className="situation">{s.prompt}</p>
      <div className="record-controls">
        {state === "recording" ? (
          <button className="primary recording" onClick={() => rec.current?.stop()}>
            ■ Stop
          </button>
        ) : state === "unsupported" ? (
          <p className="note">This browser can't record. Say your answer out loud, then compare.</p>
        ) : (
          <button className="primary" onClick={start}>
            ● {url ? "Record again" : "Record"}
          </button>
        )}
        {state === "denied" && <p className="note">Microphone blocked. Say it out loud instead, then compare.</p>}
        {url && <audio controls src={url} aria-label="Your recording" />}
      </div>
      {!showModel ? (
        <button className="link-button" onClick={() => setShowModel(true)}>
          Show model answer
        </button>
      ) : (
        <div className="model">
          <p className="eyebrow">Model answer</p>
          <p>{s.modelAnswer}</p>
          <fieldset className="checklist">
            <legend>Check yourself</legend>
            {s.checklist.map((c, i) => (
              <label key={i}>
                <input
                  type="checkbox"
                  checked={!!checks[i]}
                  onChange={(e) => {
                    const next = [...checks];
                    next[i] = e.target.checked;
                    onChecks(next);
                  }}
                />
                {c}
              </label>
            ))}
          </fieldset>
        </div>
      )}
    </div>
  );
}

export function TaskScreen({ s, done, onDone }: { s: Of<"task">; done: boolean; onDone: (d: boolean) => void }) {
  return (
    <div className="screen screen-task">
      <p className="eyebrow">Outside the app</p>
      <h2>{s.heading}</h2>
      <p>{s.body}</p>
      {s.steps && (
        <ol className="steps">
          {s.steps.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
      )}
      {s.link && (
        <a className="ext" href={s.link.url} target="_blank" rel="noopener noreferrer">
          {s.link.label} ↗
        </a>
      )}
      <label className="done-toggle">
        <input type="checkbox" checked={done} onChange={(e) => onDone(e.target.checked)} />
        Done
      </label>
    </div>
  );
}

export function ReflectScreen({
  s,
  values,
  onChange,
}: {
  s: Of<"reflect">;
  values: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <div className="screen screen-reflect">
      <h2>{s.heading}</h2>
      {s.prompts.map((p, i) => (
        <label key={p} className="reflect-field">
          <span>{p}</span>
          <textarea
            rows={2}
            value={values[i] ?? ""}
            onChange={(e) => {
              const next = [...values];
              next[i] = e.target.value;
              onChange(next);
            }}
          />
        </label>
      ))}
      <p className="note">Saved on this phone as you type.</p>
    </div>
  );
}

export function SortScreen({ s, choice, onChoose }: { s: Of<"sort">; choice: number | undefined; onChoose: (i: number) => void }) {
  const answered = choice !== undefined;
  const right = choice === s.answer;
  return (
    <div className="screen screen-drill">
      <PracticeTag />
      <p className="eyebrow">What is this?</p>
      <p className="big-ish statement">{s.statement}</p>
      <div className="sort-grid" role="group" aria-label="Choose a category">
        {s.categories.map((c, i) => (
          <button
            key={c}
            className={`option sort-option${answered && i === s.answer ? " correct" : ""}${answered && i === choice && !right ? " wrong" : ""}`}
            onClick={() => onChoose(i)}
            aria-pressed={choice === i}
          >
            {c}
          </button>
        ))}
      </div>
      {answered && (
        <p className={right ? "reaction good" : "reaction"} aria-live="polite">
          <strong>{right ? "Right. " : `It's ${s.categories[s.answer].toLowerCase()}. `}</strong>
          {s.why}
        </p>
      )}
    </div>
  );
}

export function RewriteScreen({ s, revealed, onReveal }: { s: Of<"rewrite">; revealed: boolean; onReveal: () => void }) {
  return (
    <div className="screen">
      <PracticeTag />
      <div className="swap">
        <p className="swap-bad">
          <span className="swap-label">Weak question</span>
          {s.bad}
        </p>
      </div>
      {!revealed ? (
        <>
          <p className="big-ish">Say a better one out loud.</p>
          <button className="primary" onClick={onReveal}>
            Compare
          </button>
        </>
      ) : (
        <div className="swap" aria-live="polite">
          <p className="swap-good">
            <span className="swap-label">One good version</span>
            {s.model}
          </p>
          {s.note && <p className="note">{s.note}</p>}
          <p className="note">Yours counts if it asks about a real, recent event.</p>
        </div>
      )}
    </div>
  );
}

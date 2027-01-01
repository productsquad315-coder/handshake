"use client";

import { useState } from "react";
import { OUTCOME_LABEL, newId, snoozeUntilTomorrow, type Outcome, type UseRecord } from "@/lib/habit";
import { putRecord, updateDayState, USES } from "@/lib/storage";
import type { DaySummary } from "@/lib/summary";

/** "Did you try it? What happened?" shown on the day after a "Use it" tap. */
export default function FollowUp({ day, onDone }: { day: DaySummary; onDone: () => void }) {
  const [step, setStep] = useState<"ask" | "tell">("ask");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [text, setText] = useState("");

  async function answer(status: "tried" | "dropped" | "snoozed") {
    const now = new Date();
    if (status === "tried") {
      const rec: UseRecord = { id: newId("use"), dayId: day.id, skill: day.skill, track: day.track, at: now.toISOString(), outcome: outcome ?? "mixed", whatHappened: text.trim() };
      await putRecord(USES, rec);
    }
    await updateDayState(day.id, (s) => ({
      ...s,
      followUp: { status, at: now.toISOString(), snoozeUntil: status === "snoozed" ? snoozeUntilTomorrow(now) : undefined },
    }));
    onDone();
  }

  return (
    <section className="followup" aria-labelledby="fu-title">
      <p className="eyebrow">Follow-up</p>
      <h2 id="fu-title">Did you try it? What happened?</h2>
      <p className="muted">{day.useIt}</p>
      {step === "ask" ? (
        <div className="fu-actions">
          <button className="primary" onClick={() => setStep("tell")}>
            Yes, I tried it
          </button>
          <button className="secondary" onClick={() => answer("snoozed")}>
            Not yet, ask tomorrow
          </button>
          <button className="link-button" onClick={() => answer("dropped")}>
            I'm not going to
          </button>
        </div>
      ) : (
        <form
          className="fu-form"
          onSubmit={(e) => {
            e.preventDefault();
            answer("tried");
          }}
        >
          <fieldset className="chips">
            <legend>How did it go?</legend>
            {(Object.keys(OUTCOME_LABEL) as Outcome[]).map((o) => (
              <label key={o} className={outcome === o ? "chip on" : "chip"}>
                <input type="radio" name="outcome" value={o} checked={outcome === o} onChange={() => setOutcome(o)} />
                {OUTCOME_LABEL[o]}
              </label>
            ))}
          </fieldset>
          <label className="reflect-field">
            <span>What happened? What did they say?</span>
            <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <p className="note">Saved only on this phone. Leave out anything you wouldn't want in a backup file.</p>
          <button className="primary" type="submit" disabled={!outcome}>
            Save
          </button>
        </form>
      )}
    </section>
  );
}

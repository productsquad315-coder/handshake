"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deleteRecord, getAll, NOTES, putRecord } from "@/lib/storage";
import { newId, type NoteRecord } from "@/lib/habit";
import { TRACKS } from "@/lib/schema";
import { TRACK_INFO } from "@/lib/tracks";
import { shortDate } from "@/lib/dates";

const FIELDS: { key: "source" | "idea" | "where" | "happened"; label: string }[] = [
  { key: "source", label: "Source" },
  { key: "idea", label: "Idea in my words" },
  { key: "where", label: "Where I could use it" },
  { key: "happened", label: "What happened" },
];

function blank(): NoteRecord {
  const t = new Date().toISOString();
  return { id: newId("note"), track: "", source: "", idea: "", where: "", happened: "", createdAt: t, updatedAt: t };
}

export default function NotesView() {
  const [notes, setNotes] = useState<NoteRecord[] | null>(null);
  const [editing, setEditing] = useState<NoteRecord | null>(null);

  useEffect(() => {
    getAll<NoteRecord>(NOTES).then((n) => setNotes(n.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))));
  }, []);

  async function save(n: NoteRecord) {
    const next = { ...n, updatedAt: new Date().toISOString() };
    await putRecord(NOTES, next);
    setNotes((ns) => [next, ...(ns ?? []).filter((x) => x.id !== n.id)]);
    setEditing(null);
  }

  async function remove(n: NoteRecord) {
    if (!window.confirm("Delete this note?")) return;
    await deleteRecord(NOTES, n.id);
    setNotes((ns) => (ns ?? []).filter((x) => x.id !== n.id));
    setEditing(null);
  }

  if (editing) {
    return (
      <main className="list-page">
        <h1>{notes?.some((n) => n.id === editing.id) ? "Edit note" : "New note"}</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(editing);
          }}
        >
          <label className="reflect-field">
            <span>Track</span>
            <select value={editing.track} onChange={(e) => setEditing({ ...editing, track: e.target.value as NoteRecord["track"] })}>
              <option value="">None</option>
              {TRACKS.map((t) => (
                <option key={t} value={t}>
                  {TRACK_INFO[t].name}
                </option>
              ))}
            </select>
          </label>
          {FIELDS.map((f) => (
            <label key={f.key} className="reflect-field">
              <span>{f.label}</span>
              <textarea rows={f.key === "idea" || f.key === "happened" ? 4 : 2} value={editing[f.key]} onChange={(e) => setEditing({ ...editing, [f.key]: e.target.value })} />
            </label>
          ))}
          <div className="fu-actions">
            <button className="primary" type="submit">
              Save note
            </button>
            <button className="secondary" type="button" onClick={() => setEditing(null)}>
              Cancel
            </button>
            {notes?.some((n) => n.id === editing.id) && (
              <button className="link-button" type="button" onClick={() => remove(editing)}>
                Delete
              </button>
            )}
          </div>
        </form>
      </main>
    );
  }

  return (
    <main className="list-page">
      <p>
        <Link href="/library/">← Library</Link>
      </p>
      <h1>My notes</h1>
      <p className="muted">Notes from books, courses and conversations. Stored only on this phone, and included in backups.</p>
      <button className="primary wide" onClick={() => setEditing(blank())}>
        New note
      </button>
      {notes && notes.length === 0 && <p className="muted">No notes yet.</p>}
      <ul className="used-list">
        {(notes ?? []).map((n) => (
          <li key={n.id} style={{ ["--track" as string]: n.track ? TRACK_INFO[n.track].color : "var(--line)" }}>
            <button className="note-item" onClick={() => setEditing(n)}>
              <span className="saved-meta">
                {shortDate(n.updatedAt)}
                {n.track && ` · ${TRACK_INFO[n.track].name}`}
                {n.source && ` · ${n.source}`}
              </span>
              <span>{n.idea || n.happened || "(empty note)"}</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}

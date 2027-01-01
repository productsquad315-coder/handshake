import { createEmptyCard, fsrs, Rating, type Card, type Grade } from "ts-fsrs";

/** A review card's schedule. Text comes from content, so edits to a day reach existing cards. */
export type ReviewRecord = {
  id: string; // `${dayId}#${cardIndex}`
  dayId: string;
  addedAt: string;
  card: StoredCard;
};

type StoredCard = Omit<Card, "due" | "last_review"> & { due: string; last_review?: string };

const scheduler = fsrs();

export function cardId(dayId: string, i: number) {
  return `${dayId}#${i}`;
}

function store(c: Card): StoredCard {
  return { ...c, due: c.due.toISOString(), last_review: c.last_review ? new Date(c.last_review).toISOString() : undefined };
}

function revive(c: StoredCard): Card {
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined } as Card;
}

export function newReview(dayId: string, i: number, now: Date): ReviewRecord {
  return { id: cardId(dayId, i), dayId, addedAt: now.toISOString(), card: store(createEmptyCard(now)) };
}

/** Cards join the deck once a day's Core is done. Returns only the ones that are missing. */
export function missingReviews(
  done: { dayId: string; cardCount: number }[],
  existing: ReviewRecord[],
  now: Date,
): ReviewRecord[] {
  const have = new Set(existing.map((r) => r.id));
  const out: ReviewRecord[] = [];
  for (const d of done) for (let i = 0; i < d.cardCount; i++) if (!have.has(cardId(d.dayId, i))) out.push(newReview(d.dayId, i, now));
  return out;
}

export function isDue(r: ReviewRecord, now: Date) {
  return new Date(r.card.due).getTime() <= now.getTime();
}

export const GRADES: { grade: Grade; label: string }[] = [
  { grade: Rating.Again, label: "Forgot" },
  { grade: Rating.Hard, label: "Hard" },
  { grade: Rating.Good, label: "Good" },
  { grade: Rating.Easy, label: "Easy" },
];

export function grade(r: ReviewRecord, g: Grade, now: Date): ReviewRecord {
  const next = scheduler.next(revive(r.card), now, g);
  return { ...r, card: store(next.card) };
}

/** Short human label for when the card comes back after each grade. */
export function previewIntervals(r: ReviewRecord, now: Date): Record<number, string> {
  const out: Record<number, string> = {};
  for (const { grade: g } of GRADES) {
    const due = scheduler.next(revive(r.card), now, g).card.due;
    const mins = Math.round((due.getTime() - now.getTime()) / 60000);
    out[g] = mins < 60 ? `${Math.max(1, mins)} min` : mins < 60 * 24 ? `${Math.round(mins / 60)} h` : `${Math.round(mins / 1440)} d`;
  }
  return out;
}

import type { DayTrack } from "./schema";

export const TRACK_INFO: Record<DayTrack, { name: string; color: string }> = {
  sales: { name: "Sales", color: "var(--track-sales)" },
  communication: { name: "Communication", color: "var(--track-communication)" },
  eq: { name: "Emotional intelligence", color: "var(--track-eq)" },
  street: { name: "Street smarts", color: "var(--track-street)" },
  ai: { name: "AI", color: "var(--track-ai)" },
  mixed: { name: "Week mix", color: "var(--track-mixed)" },
};

export const LEVEL_NAME = { core: "Core", deep: "Deep", master: "Master" } as const;

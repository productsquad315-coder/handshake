import Link from "next/link";
import TabBar from "@/components/TabBar";
import { publishedDays } from "@/lib/content";
import { TRACKS } from "@/lib/schema";
import { TRACK_INFO } from "@/lib/tracks";

export default function Page() {
  const days = publishedDays();
  return (
    <div className="tab-page">
      <main className="list-page">
        <h1>Library</h1>
        <p className="note">Track feeds arrive in Phase 4, once there's enough content to fill them.</p>
        {TRACKS.map((t) => {
          const ds = days.filter((d) => d.track === t);
          return (
            <section key={t} className="track-block" style={{ ["--track" as string]: TRACK_INFO[t].color }}>
              <h2>{TRACK_INFO[t].name}</h2>
              {ds.length === 0 ? (
                <p className="muted">Nothing yet.</p>
              ) : (
                <ul>
                  {ds.map((d) => (
                    <li key={d.id}>
                      <Link href={`/lesson/${d.id}/`}>
                        Week {d.week} · {d.skill}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </main>
      <TabBar active="Library" />
    </div>
  );
}

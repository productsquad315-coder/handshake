import Link from "next/link";
import TabBar from "@/components/TabBar";
import { publishedDays } from "@/lib/content";
import { feedPosts } from "@/lib/feed";
import { TRACKS } from "@/lib/schema";
import { TRACK_INFO } from "@/lib/tracks";

export default function Page() {
  const days = publishedDays();
  const weekend = days.filter((d) => d.track === "mixed");
  return (
    <div className="tab-page">
      <main className="list-page">
        <h1>Library</h1>
        <ul className="track-cards">
          {TRACKS.map((t) => {
            const n = feedPosts(days, t).length;
            const ds = days.filter((d) => d.track === t);
            return (
              <li key={t} className="track-block" style={{ ["--track" as string]: TRACK_INFO[t].color }}>
                <Link className="track-link" href={`/library/${t}/`}>
                  <span className="track-name">{TRACK_INFO[t].name}</span>
                  <span className="muted">{n ? `Feed · ${n} posts` : "Nothing yet"}</span>
                </Link>
                {ds.length > 0 && (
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
              </li>
            );
          })}
          {weekend.length > 0 && (
            <li className="track-block" style={{ ["--track" as string]: TRACK_INFO.mixed.color }}>
              <span className="track-link">
                <span className="track-name">Weekends</span>
                <span className="muted">Simulations and reviews</span>
              </span>
              <ul>
                {weekend.map((d) => (
                  <li key={d.id}>
                    <Link href={`/lesson/${d.id}/`}>
                      Week {d.week} · {d.kind === "simulation" ? "Saturday" : "Sunday"} · {d.skill.replace(/^(Simulation|Review): /, "")}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          )}
        </ul>
        <Link className="secondary wide" href="/notes/">
          My notes
        </Link>
      </main>
      <TabBar active="Library" />
    </div>
  );
}

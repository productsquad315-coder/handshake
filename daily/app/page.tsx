import Today from "@/components/Today";
import TabBar from "@/components/TabBar";
import { publishedDays } from "@/lib/content";
import { summarise } from "@/lib/summary";

export default function Page() {
  const days = publishedDays().map(summarise);
  return (
    <div className="tab-page">
      <Today days={days} />
      <TabBar active="Today" />
    </div>
  );
}

import TabBar from "@/components/TabBar";
import ProgressView from "@/components/ProgressView";
import { publishedDays } from "@/lib/content";
import { summarise } from "@/lib/summary";

export default function Page() {
  return (
    <div className="tab-page">
      <ProgressView days={publishedDays().map(summarise)} />
      <TabBar active="Progress" />
    </div>
  );
}

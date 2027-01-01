import TabBar from "@/components/TabBar";
import ReviewDeck from "@/components/ReviewDeck";
import { publishedDays } from "@/lib/content";
import { deckDays, screenIndex } from "@/lib/pageData";

export default function Page() {
  const days = publishedDays();
  return (
    <div className="tab-page">
      <ReviewDeck deck={deckDays(days)} screens={screenIndex(days)} />
      <TabBar active="Review" />
    </div>
  );
}

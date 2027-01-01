import TabBar from "@/components/TabBar";
import NotesView from "@/components/NotesView";

export default function Page() {
  return (
    <div className="tab-page">
      <NotesView />
      <TabBar active="Library" />
    </div>
  );
}

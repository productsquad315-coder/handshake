import TabBar from "@/components/TabBar";

export default function Page() {
  return (
    <div className="tab-page">
      <main className="list-page">
        <h1>Progress</h1>
        <p>Skills used in real life, and what happened, arrive in Phase 4.</p>
      </main>
      <TabBar active="Progress" />
    </div>
  );
}

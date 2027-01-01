import TabBar from "@/components/TabBar";

export default function Page() {
  return (
    <div className="tab-page">
      <main className="list-page">
        <h1>Review</h1>
        <p>Spaced review cards arrive in Phase 4.</p>
      </main>
      <TabBar active="Review" />
    </div>
  );
}

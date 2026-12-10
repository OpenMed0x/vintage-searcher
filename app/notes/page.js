import MyNotesClient from "@/components/MyNotesClient";

export const metadata = {
  title: "My tasting notes",
  description: "Notes and scores you have written for the wines you taste.",
};

export default function NotesPage() {
  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">Tasting diary</span>
          <h1>Your tasting notes</h1>
          <p>
            A private diary that also feeds the community notes on each wine
            page — one record, two uses.
          </p>
        </div>
      </section>

      <section className="container section-block">
        <MyNotesClient />
      </section>
    </main>
  );
}

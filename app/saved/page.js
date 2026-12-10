import SavedWinesClient from "@/components/SavedWinesClient";

export const metadata = {
  title: "My cellar",
  description: "The bottles you have saved, with scores and drinking windows.",
};

export default function SavedPage() {
  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">My cellar</span>
          <h1>Your saved bottles</h1>
          <p>
            Everything you star is kept with its score, region and indicative
            price — ready for the next shopping trip.
          </p>
        </div>
      </section>

      <section className="container section-block">
        <SavedWinesClient />
      </section>
    </main>
  );
}

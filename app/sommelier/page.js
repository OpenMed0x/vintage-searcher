import Link from "next/link";
import SommelierChat from "@/components/SommelierChat";
import { getWine } from "@/lib/wine-api";

export const metadata = {
  title: "AI sommelier",
  description:
    "Ask a local language model about pairings, regions and what to open tonight.",
};

export default async function SommelierPage({ searchParams }) {
  const params = await searchParams;
  const wineId = params?.wine || "";
  const wine = wineId ? await getWine(wineId) : null;

  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">AI sommelier</span>
          <h1>Ask before you open the bottle</h1>
          <p>
            Pairings, regions, drinking windows and straight answers — run by a
            language model on your own machine, not a cloud service.
          </p>
          {wine ? (
            <p className="sommelier-wine-context">
              正在讨论：<Link href={`/wines/${wine.id}`}>{wine.name}</Link>
            </p>
          ) : null}
        </div>
      </section>

      <section className="container section-block">
        <SommelierChat wineId={wine?.id} wineName={wine?.name} />
      </section>
    </main>
  );
}

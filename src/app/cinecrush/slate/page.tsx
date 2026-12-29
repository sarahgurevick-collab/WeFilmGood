import type { Metadata } from "next";
import Tableau, { type ParamsTableau } from "./Tableau";

export const metadata: Metadata = { title: "CinéCrush Line-up — WeFilmGood" };

/** Le palmarès d'un mois fini (27/12/2026, Sarah) : le dernier, ou celui de ?mois=. */
export default async function SlatePage({ searchParams }: { searchParams: Promise<ParamsTableau> }) {
  return <Tableau params={await searchParams} titre="CinéCrush Line-up" />;
}

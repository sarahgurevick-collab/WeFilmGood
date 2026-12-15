import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageShell from "@/components/PageShell";
import { FESTIVALS, anneesDuFestival, festivalParId } from "@/data/festivals";
import { nombrePhotosParFestival, photosDuFestivalParAnnee as photosArchivesDuFestival } from "@/lib/photos-archives";
import { createClient } from "@/lib/supabase/server";
import { photosDuFestivalParAnnee } from "../photos";
import { rapprocherSelections, type LiensSelection } from "../rapprochement";
import VueFestival from "./VueFestival";

export async function generateMetadata({ params }: { params: Promise<{ festival: string }> }): Promise<Metadata> {
  const { festival } = await params;
  const f = festivalParId(festival);
  return { title: `${f?.nom ?? "Festival"} — Notre histoire — WeFilmGood` };
}

export default async function FestivalPage({
  params,
  searchParams,
}: {
  params: Promise<{ festival: string }>;
  searchParams: Promise<{ annee?: string }>;
}) {
  const { festival } = await params;
  const f = festivalParId(festival);
  if (!f) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // La frise de « Notre histoire » arrive sur une année précise
  // (?annee=2014#programme-…).
  const { annee } = await searchParams;
  // Le tambour : les années des sélections et celles qui n'ont que des
  // photos (Locarno n'a pas de sélection), de la plus récente à la plus ancienne.
  const nombrePhotos = await nombrePhotosParFestival(FESTIVALS);
  const anneesDe = (x: (typeof FESTIVALS)[number]) =>
    [...new Set([...anneesDuFestival(x), ...Object.keys(nombrePhotos[x.id] ?? {}).map(Number)])].sort((a, b) => b - a);
  const annees = anneesDe(f);
  const anneeDemandee = Number(annee);
  const anneeInitiale = annees.includes(anneeDemandee) ? anneeDemandee : annees[0];

  // Les titres et les auteurs reliés aux fiches et aux profils, pour les
  // membres connectés seulement (rien n'est visible sans compte).
  const liens: LiensSelection = user ? await rapprocherSelections(supabase, f.selections) : {};

  // La bande de photos à côté du logo : les photos déposées dans
  // public/histoire, puis toutes celles de l'archive (cochées ou non,
  // dans un ordre tiré au hasard).
  const deposees = photosDuFestivalParAnnee(f);
  const archives = await photosArchivesDuFestival(f.motsPhotos);
  const photosParAnnee: Record<number, { vignette: string; grand: string; alt: string }[]> = {};
  for (const [a, liste] of Object.entries(deposees)) {
    photosParAnnee[Number(a)] = liste.map((p) => ({ vignette: p.src, grand: p.src, alt: p.alt }));
  }
  for (const [a, liste] of Object.entries(archives)) {
    (photosParAnnee[Number(a)] ??= []).push(...liste.map((p) => ({ vignette: p.vignette, grand: p.grand, alt: p.alt })));
  }

  return (
    <PageShell title={f.nom} enTeteAnime connecte={!!user}>
      {/* key : en passant d'un festival à l'autre, la page repart de l'année demandée. */}
      <VueFestival
        key={`${f.id}-${anneeInitiale ?? ""}`}
        id={f.id}
        festivals={FESTIVALS.filter((x) => x.selections.length > 0 || anneesDe(x).length > 0).map((x) => ({
          id: x.id,
          nom: x.nom,
          logo: x.logo ?? null,
          logoRond: x.logoRond ?? false,
          logoClair: x.logoClair ?? false,
          annees: anneesDe(x),
        }))}
        nom={f.nom}
        logo={f.logo ?? null}
        logoRond={f.logoRond ?? false}
        logoClair={f.logoClair ?? false}
        annees={annees}
        anneeInitiale={anneeInitiale}
        selections={f.selections}
        liens={liens}
        photosParAnnee={photosParAnnee}
      />
    </PageShell>
  );
}

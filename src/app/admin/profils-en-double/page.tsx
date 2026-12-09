import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { photoNette } from "@/lib/photo";
import { estAdresseFictive } from "@/lib/sans-adresse";
import { createClient } from "@/lib/supabase/server";
import NavAdmin from "../NavAdmin";
import Groupe, { type ProfilDouble } from "./Groupe";

/**
 * Les profils en double (06/12/2026, Sarah : « une page en admin où je
 * pourrais voir ces "doubles", les vérifier et un bouton les réunir »).
 * Un double = plusieurs profils au même nom (accents et majuscules mis à
 * part), comptes lecteurs exclus. La liste vient de profils_en_double (0376).
 *
 * Le profil proposé à garder suit les règles du 27/11 : producteur d'abord,
 * puis adhérent, puis le plus de projets, la photo, la bio, la connexion la
 * plus récente. Sarah peut en choisir un autre d'un clic.
 * Le profil qu'elle garde conserve SA catégorie (09/12, 0394) : garder
 * l'auteur plutôt que le producteur ne le transforme plus en producteur.
 */

type Ligne = {
  cle: string;
  id: string;
  full_name: string | null;
  category: string | null;
  email: string | null;
  projets: number;
  avatar_url: string | null;
  bio: boolean;
  created_at: string;
  last_sign_in_at: string | null;
  legacy_user_id: number | null;
  adherent: boolean;
};

const CATEGORIES: Record<string, string> = {
  auteur: "Auteur",
  talent: "Talent",
  producteur: "Producteur",
  cinephile: "CinéFan",
};

const date = (d: string) =>
  new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Paris" });

/** La base ne renvoie que 1 000 lignes par demande : on lit par tranches. */
async function toutLire(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Ligne[]> {
  const lignes: Ligne[] = [];
  for (let debut = 0; ; debut += 1000) {
    const { data } = await supabase.rpc("profils_en_double").range(debut, debut + 999);
    const lot = (data ?? []) as Ligne[];
    lignes.push(...lot);
    if (lot.length < 1000) return lignes;
  }
}

const rang = (l: Ligne) => [
  l.category === "producteur" ? 0 : 1,
  l.adherent ? 0 : 1,
  -l.projets,
  l.avatar_url ? 0 : 1,
  l.bio ? 0 : 1,
  -(l.last_sign_in_at ? Date.parse(l.last_sign_in_at) : 0),
  Date.parse(l.created_at),
];

function avant(a: Ligne, b: Ligne) {
  const ra = rang(a);
  const rb = rang(b);
  for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i];
  return 0;
}

export default async function ProfilsEnDoublePage() {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) redirect("/");

  const parCle = new Map<string, Ligne[]>();
  for (const l of await toutLire(supabase)) parCle.set(l.cle, [...(parCle.get(l.cle) ?? []), l]);

  const groupes = [...parCle.entries()]
    .map(([cle, lignes]) => ({ cle, lignes: [...lignes].sort(avant) }))
    .sort((a, b) => {
      const pa = a.lignes.some((l) => l.projets > 0) ? 0 : 1;
      const pb = b.lignes.some((l) => l.projets > 0) ? 0 : 1;
      return pa - pb || a.cle.localeCompare(b.cle, "fr");
    });
  const avecProjets = groupes.filter((g) => g.lignes.some((l) => l.projets > 0)).length;

  return (
    <PageShell nav="admin" avantTitre={<NavAdmin />} title="Profils en double" theme="clair">
      <p className={formStyles.hint}>
        {groupes.length} noms en double, dont {avecProjets} où un profil a des projets.
      </p>
      {groupes.map((g) => (
        <Groupe
          key={g.cle}
          cle={g.cle}
          nom={g.lignes[0].full_name ?? g.cle}
          profils={g.lignes.map(
            (l): ProfilDouble => ({
              id: l.id,
              initiale: (l.full_name ?? "?").trim().charAt(0).toUpperCase(),
              photo: photoNette(l.avatar_url),
              categorie: l.category ? (CATEGORIES[l.category] ?? l.category) : null,
              projets: l.projets,
              email: l.email && !estAdresseFictive(l.email) ? l.email : null,
              origine: l.legacy_user_id ? "WFG 1" : `WFG 2, ${date(l.created_at)}`,
              connexion: l.last_sign_in_at ? date(l.last_sign_in_at) : null,
              adherent: l.adherent,
              bio: l.bio,
            }),
          )}
        />
      ))}
    </PageShell>
  );
}

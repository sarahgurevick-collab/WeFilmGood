import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import LogoComplet from "@/components/LogoComplet";
import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import styles from "@/app/galaxies/projets.module.css";
import gravityStyles from "@/app/projet/[id]/gravity.module.css";
import { basculerFavori } from "@/app/projet/[id]/gravity-actions";
import { adhesionEnCours } from "@/lib/adhesion-en-cours";
import { GRAVITY } from "@/lib/gravity-textes";
import recap from "./recap.module.css";
import { createClient } from "@/lib/supabase/server";
import { clientProfils } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Mes favoris — WeFilmGood" };

type Projet = {
  id: string;
  title: string;
  tagline: string | null;
  status: string;
  genre: { label_fr: string } | null;
  files: { storage_path: string; kind: string }[];
};

/**
 * Les favoris (12/11/2026) : les projets ouverts avec un Gravity — ils le
 * restent — et ceux mis de côté avec le cœur, pour les ouvrir un autre jour.
 * (« Enregistre le projet dans tes favoris et contacte les Talents le moment
 * venu », page d'adhésion.)
 */
export default async function FavorisPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion?next=/favoris");

  const [{ data: ouvertures }, { data: favoris }] = await Promise.all([
    supabase
      .from("gravity_ouvertures")
      .select("project_id, ouvert_le")
      .eq("profile_id", user.id)
      .order("ouvert_le", { ascending: false })
      .returns<{ project_id: string; ouvert_le: string }[]>(),
    supabase
      .from("favoris")
      .select("project_id, ajoute_le")
      .eq("profile_id", user.id)
      .order("ajoute_le", { ascending: false })
      .returns<{ project_id: string; ajoute_le: string }[]>(),
  ]);
  // Les talents ouverts avec un soleil, depuis la recherche de Talents (16/11).
  const { data: profilsOuverts } = await supabase
    .from("soleil_profils")
    .select("membre_id, ouvert_le")
    .eq("profile_id", user.id)
    .order("ouvert_le", { ascending: false })
    .returns<{ membre_id: string; ouvert_le: string }[]>();
  const { data: nomsTalents } = (profilsOuverts ?? []).length
    ? await clientProfils(supabase)
        .from("profiles")
        .select("id, display_name, full_name")
        .in("id", (profilsOuverts ?? []).map((o) => o.membre_id))
        .returns<{ id: string; display_name: string | null; full_name: string | null }[]>()
    : { data: [] };
  const nomDe = new Map((nomsTalents ?? []).map((n) => [n.id, n.display_name ?? n.full_name ?? "Membre"]));
  const idsOuverts = (ouvertures ?? []).map((o) => o.project_id);
  // Un projet mis de côté puis ouvert n'apparaît plus que parmi les ouverts.
  const idsDeCote = (favoris ?? []).map((f) => f.project_id).filter((id) => !idsOuverts.includes(id));
  const ids = [...idsOuverts, ...idsDeCote];

  const { data: projets } = ids.length
    ? await supabase
        .from("projects")
        .select("id, title, tagline, status, genre:genres(label_fr), files:project_files(storage_path, kind)")
        .in("id", ids)
        .returns<Projet[]>()
    : { data: [] as Projet[] };
  const parId = new Map((projets ?? []).map((p) => [p.id, p]));
  const chemins = (projets ?? [])
    .map((p) => (p.files ?? []).find((f) => f.kind === "vignette")?.storage_path)
    .filter((c): c is string => Boolean(c));
  const { data: signes } = chemins.length
    ? await supabase.storage.from("project-media").createSignedUrls(chemins, 60 * 60)
    : { data: [] };
  const urlDe = new Map((signes ?? []).map((s) => [s.path, s.signedUrl]));
  const dateOuverture = new Map((ouvertures ?? []).map((o) => [o.project_id, o.ouvert_le]));

  // Le récapitulatif en haut de la page (02/12/2026, Sarah : « on aurait un
  // récapitulatif quand on clique sur le soleil », la page était vide pour
  // qui n'a encore rien ouvert). Mêmes comptes que le soleil de la barre,
  // mêmes mots que ceux déjà en ligne. Il remplace la ligne « Adhésion »
  // du Menu pour un adhérent : le lien vers l'adhésion est ici.
  const { data: adherent } = await supabase.rpc("a_une_adhesion_active", { p_profile_id: user.id });
  // Le bloc est au « tu » (02/12, Sarah : « tout le bloc au tu ») ; les
  // mêmes phrases restent au « vous » ailleurs tant qu'elle ne l'a pas demandé.
  const [{ data: jour }, { data: pack }, adhesion, { count: factures }] = await Promise.all([
    adherent === true ? supabase.rpc("gravity_du_jour_disponible") : Promise.resolve({ data: false }),
    supabase.rpc("soleils_pack_restants"),
    adherent === true ? adhesionEnCours(supabase, user.id) : Promise.resolve(null),
    // « Mes factures » seulement pour qui en a : l'achat d'un Pack n'en émet pas.
    supabase.from("membership_invoices").select("id", { count: "exact", head: true }),
  ]);
  // Le dernier mois : la phrase de renouvellement (validée par Sarah le 02/12).
  const aRenouveler = adhesion?.fin && adhesion.joursRestants !== null && adhesion.joursRestants <= 31;
  const restePack = typeof pack === "number" ? pack : 0;
  const avecRecap = adherent === true || restePack > 0;

  const carte = (id: string, deCote: boolean) => {
    const p = parId.get(id);
    if (!p) return null;
    const chemin = (p.files ?? []).find((f) => f.kind === "vignette")?.storage_path;
    const vignette = chemin ? (urlDe.get(chemin) ?? null) : null;
    const le = dateOuverture.get(id);
    return (
      <li key={id}>
        <Link href={`/projet/${p.id}`} className={styles.carte}>
          <div className={styles.vignette}>
            {vignette ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={vignette} alt="" loading="lazy" />
            ) : (
              <span className={styles.sansImage}>Sans vignette</span>
            )}
          </div>
          <div className={styles.legende}>
            <strong>
              {p.title}
              {p.status === "labellise" && (
                <span className={styles.label} title="Projet labellisé WeFilmGood">
                  <LogoComplet hauteur={22} />
                </span>
              )}
            </strong>
            {p.genre?.label_fr && <span className={styles.genre}>{p.genre.label_fr}</span>}
            {p.tagline && <p className={styles.logline}>{p.tagline}</p>}
          </div>
        </Link>
        {le && (
          <p className={formStyles.hint}>
            {GRAVITY.ouvertLe}{" "}
            {new Date(le).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" })}
          </p>
        )}
        {deCote && (
          <form action={basculerFavori}>
            <input type="hidden" name="projet" value={p.id} />
            <input type="hidden" name="retour" value="favoris" />
            <button type="submit" className={gravityStyles.coeur}>
              {GRAVITY.favoris.retirer}
            </button>
          </form>
        )}
      </li>
    );
  };

  return (
    <PageShell title={GRAVITY.favoris.titre} connecte nav="favoris">
      {avecRecap && (
        <section className={recap.bloc}>
          <p className={recap.compte}>
            <span className={recap.soleil} aria-hidden="true">☀</span>
            {(jour === true ? 1 : 0) + restePack}
          </p>
          <div className={recap.lignes}>
            {adhesion && (
              <p className={recap.fort}>
                Tu es adhérent·e{adhesion.annuelle ? " annuel·le" : ""}
                {adhesion.fin ? ` jusqu’au ${adhesion.fin}` : ""}.
              </p>
            )}
            {aRenouveler && (
              <p className={recap.renouveler}>
                Ton adhésion se termine le {adhesion!.fin}.{" "}
                <Link href="/adhesion">Renouvelle-la dès maintenant</Link> : tu ne perds aucun jour.
              </p>
            )}
            {adherent === true && <p>{jour === true ? "Soleil du jour disponible" : "Soleil du jour utilisé"}</p>}
            {restePack > 0 && (
              <p>{restePack > 1 ? `Il te reste ${restePack} soleils dans ton pack.` : "Il te reste 1 soleil dans ton pack."}</p>
            )}
            <p className={recap.liens}>
              <Link href="/adhesion#pack-soleils">Pack Soleils</Link>
              {(factures ?? 0) > 0 && <Link href="/profil/compte">Mes factures</Link>}
              <Link href="/adhesion">Adhésion</Link>
            </p>
          </div>
        </section>
      )}
      <h2>{GRAVITY.favoris.ouverts}</h2>
      {idsOuverts.length === 0 ? (
        <p className={formStyles.hint}>{GRAVITY.favoris.aucunOuvert}</p>
      ) : (
        <ul className={styles.grille}>{idsOuverts.map((id) => carte(id, false))}</ul>
      )}
      {(profilsOuverts ?? []).length > 0 && (
        <>
          <h2>{GRAVITY.favoris.talentsOuverts}</h2>
          <ul>
            {(profilsOuverts ?? []).map((o) => (
              <li key={o.membre_id} className={formStyles.hint}>
                <Link href={`/membres/${o.membre_id}`}>{nomDe.get(o.membre_id) ?? "Membre"}</Link>
                {" — "}
                {GRAVITY.ouvertLe.toLowerCase().replace("projet ", "")}{" "}
                {new Date(o.ouvert_le).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" })}
              </li>
            ))}
          </ul>
        </>
      )}
      <h2>{GRAVITY.favoris.deCote}</h2>
      {idsDeCote.length === 0 ? (
        <p className={formStyles.hint}>{GRAVITY.favoris.aucunDeCote}</p>
      ) : (
        <ul className={styles.grille}>{idsDeCote.map((id) => carte(id, true))}</ul>
      )}
    </PageShell>
  );
}

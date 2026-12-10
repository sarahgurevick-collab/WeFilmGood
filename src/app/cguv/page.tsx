import PageShell from "@/components/PageShell";
import formStyles from "@/components/form.module.css";
import { createClient } from "@/lib/supabase/server";

export default async function CguvPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: doc } = await supabase
    .from("legal_documents")
    .select("title, content, updated_at")
    .eq("slug", "cguv")
    .maybeSingle();

  return (
    <PageShell
      eyebrow="Mentions légales"
      title={doc?.title ?? "Conditions Générales d'Utilisation et de Vente"}
      theme="clair"
      enTeteAnime
      connecte={!!user}
    >
      {doc?.content ? (
        <div style={{ fontSize: 14, lineHeight: 1.7 }}>
          {mettreEnForme(doc.content)}
        </div>
      ) : (
        <p className={formStyles.hint}>
          Le texte des conditions n&apos;a pas encore été rédigé. Un membre de
          l&apos;équipe de la Maison des Scénaristes/WeFilmGood peut le saisir
          depuis l&apos;espace d&apos;administration.
        </p>
      )}
    </PageShell>
  );
}

// Le texte est saisi en clair : « # » ouvre une partie, « Article … » un
// article, « - » un élément de liste ; toute autre ligne est un paragraphe.
function mettreEnForme(texte: string) {
  const blocs: React.ReactNode[] = [];
  let liste: string[] = [];
  const fermerListe = () => {
    if (liste.length) {
      blocs.push(
        <ul key={`l${blocs.length}`} style={{ margin: "0 0 12px", paddingLeft: 22 }}>
          {liste.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>,
      );
      liste = [];
    }
  };
  for (const brute of texte.split("\n")) {
    const ligne = brute.trim();
    if (ligne.startsWith("- ")) {
      liste.push(ligne.slice(2));
      continue;
    }
    fermerListe();
    if (!ligne) continue;
    const k = `b${blocs.length}`;
    if (ligne.startsWith("# ")) {
      blocs.push(
        <h2 key={k} style={{ fontSize: 20, margin: "36px 0 8px" }}>
          {ligne.slice(2)}
        </h2>,
      );
    } else if (/^Article \d+/.test(ligne)) {
      blocs.push(
        <h3 key={k} style={{ fontSize: 16, margin: "24px 0 6px" }}>
          {ligne}
        </h3>,
      );
    } else {
      blocs.push(
        <p key={k} style={{ margin: "0 0 10px" }}>
          {ligne}
        </p>,
      );
    }
  }
  fermerListe();
  return blocs;
}

import { consignesAssistant } from "@/lib/assistant/connaissances";
import { claudeDisponible, reponseClaude } from "@/lib/assistant/claude";
import { MODELES_OPENROUTER } from "@/lib/assistant/modele";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { SITE } from "@/lib/adresse-du-site";

/**
 * L'assistant des membres : relaie la conversation à un modèle
 * d'OpenRouter (voir `modele.ts`) et renvoie la réponse au fil de l'eau,
 * en texte brut.
 *
 * Ouvert aux membres connectés et aux visiteurs de l'accueil — pas aux
 * lecteurs, qui restent à part. Un plafond quotidien (par membre, ou par
 * adresse IP pour un visiteur) protège la facture.
 */

// Pas de limite pour un membre connecté pendant le lancement (25/12, Sarah :
// « pas de limite Question Réponse pour Mira pendant cette période de
// lancement »). Avant : 60 questions par jour.
const PLAFOND_JOUR = Infinity;
/** Un visiteur non connecté, compté par adresse IP. */
const PLAFOND_VISITEUR = 20;
const HISTORIQUE = 16;
const LONGUEUR_MAX = 2000;

// Compteur en mémoire, remis à zéro au redémarrage : suffisant comme
// garde-fou, sans table en base.
const compteurs = new Map<string, { jour: string; n: number }>();

type Message = { role: "user" | "assistant"; content: string };

/**
 * Le membre connecté a-t-il droit au tchat ? Sinon, formulaire de contact.
 * Le tchat s'affiche même sans clé OpenRouter : les messages partent alors
 * directement à l'équipe (voir `ia` dans GET).
 */
async function membreAutorise() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return null;
  const [{ data: lecteur }, { data: isAdmin }, { data: profil }] = await Promise.all([
    supabase
      .from("profile_roles")
      .select("role_slug")
      .eq("profile_id", user.id)
      .eq("role_slug", "lecteur")
      .maybeSingle(),
    supabase.rpc("is_admin"),
    supabase.from("profiles").select("full_name, first_name").eq("id", user.id).maybeSingle(),
  ]);
  if (lecteur && !isAdmin) return null;
  const nom = (profil?.full_name as string | null) ?? null;
  const prenom = (profil?.first_name as string | null)?.trim() || nom?.split(" ")[0] || null;
  return { id: user.id, email: user.email, nom, prenom };
}

export async function GET() {
  const membre = await membreAutorise();
  // Sans assistant, le formulaire de contact a besoin de savoir si la
  // personne est connectée : « pas besoin de créer un profil » ne
  // s'adresse qu'aux visiteurs.
  // Un membre connecté y trouve aussi son nom et son email déjà remplis.
  let visiteur: { connecte: boolean; nom?: string | null; email?: string | null } = {
    connecte: !!membre,
  };
  if (!membre) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: profil } = await supabase
        .from("profiles")
        .select("full_name, first_name, last_name")
        .eq("id", user.id)
        .maybeSingle();
      const nom =
        [profil?.first_name, profil?.last_name].filter(Boolean).join(" ").trim() ||
        profil?.full_name ||
        null;
      visiteur = { connecte: true, nom, email: user.email ?? null };
    }
  }
  // Un visiteur (personne de connecté) a lui aussi le tchat : c'est une
  // des nouveautés de WFG 2, visible dès l'accueil. On ne connaît pas son
  // email : le tchat le lui demande.
  if (!membre && !visiteur.connecte) {
    return Response.json(
      {
        actif: true,
        visiteur: true,
        nom: null,
        prenom: null,
        email: "",
        ia: claudeDisponible() || !!process.env.OPENROUTER_API_KEY,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  return Response.json(
    membre
      ? {
          actif: true,
          nom: membre.nom,
          prenom: membre.prenom,
          email: membre.email,
          // Sans clé, pas de réponse automatique : le tchat transmet à l'équipe.
          ia: claudeDisponible() || !!process.env.OPENROUTER_API_KEY,
        }
      : { actif: false, ...visiteur },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const cle = process.env.OPENROUTER_API_KEY;
  if (!cle && !claudeDisponible()) return Response.json({ erreur: "indisponible" }, { status: 503 });

  const membre = await membreAutorise();
  let compte: string;
  let plafond: number;
  let contexte: string;
  if (membre) {
    contexte = `Tu parles à un membre connecté${membre.prenom ? `, qui s'appelle ${membre.prenom}` : ""}.`;
    compte = membre.id;
    plafond = PLAFOND_JOUR;
  } else {
    // Connecté sans droit au tchat (un lecteur) : refusé. Pas connecté du
    // tout : un visiteur, compté par adresse IP, avec un plafond plus bas.
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) return Response.json({ erreur: "refusé" }, { status: 403 });
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "inconnue";
    compte = `ip:${ip}`;
    plafond = PLAFOND_VISITEUR;
    contexte = "Tu parles à un visiteur qui n'a pas encore de compte sur WeFilmGood.";
  }

  // La date du jour, à l'heure de Paris : Mira en a besoin pour dire si un
  // appel à projets est encore ouvert.
  contexte += ` Nous sommes le ${new Date().toLocaleDateString("fr-FR", {
    timeZone: "Europe/Paris",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  })}.`;

  const jour = new Date().toISOString().slice(0, 10);
  const c = compteurs.get(compte);
  const n = c?.jour === jour ? c.n : 0;
  if (n >= plafond) return Response.json({ erreur: "plafond" }, { status: 429 });
  compteurs.set(compte, { jour, n: n + 1 });

  let messages: Message[];
  try {
    const corps = (await request.json()) as { messages?: Message[] };
    messages = (corps.messages ?? [])
      .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .slice(-HISTORIQUE)
      .map((m) => ({ role: m.role, content: m.content.slice(0, LONGUEUR_MAX) }));
  } catch {
    return Response.json({ erreur: "requête" }, { status: 400 });
  }
  if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
    return Response.json({ erreur: "requête" }, { status: 400 });
  }

  // Les informations sur le site viennent de /admin/tchat, modifiables
  // par l'administration ; à défaut, la version de départ du code.
  const { data: informations } = await (await createClient()).rpc("connaissances_tchat");

  // La question et la réponse sont gardées pour l'administration, qui les
  // lit dans /admin/tchat (25/12, Sarah). Une seule fois, à la fin de la
  // réponse ou si la personne ferme le tchat avant. Rien qui identifie un
  // visiteur sans compte.
  const question = messages[messages.length - 1].content;
  let texteReponse = "";
  let garde = false;
  const garderEchange = () => {
    if (garde) return;
    garde = true;
    const admin = createAdminClient();
    if (!admin) return;
    admin
      .from("assistant_echanges")
      .insert({ profile_id: membre?.id ?? null, visiteur: !membre, question, reponse: texteReponse })
      .then(({ error }) => {
        if (error) console.error("assistant échange non gardé", error.message);
      });
  };

  const encodeur = new TextEncoder();
  const consignes = consignesAssistant(informations as string | null);

  // Claude d'abord, quand sa clé est là (25/12, Sarah). S'il ne peut rien
  // écrire, les modèles gratuits d'OpenRouter prennent le relais.
  const claude = await reponseClaude(consignes, contexte, messages);
  if (claude) {
    const fluxClaude = new ReadableStream<Uint8Array>({
      async pull(controleur) {
        const { value, done } = await claude.textes.next();
        if (done) {
          garderEchange();
          controleur.close();
          return;
        }
        texteReponse += value;
        controleur.enqueue(encodeur.encode(value));
      },
      cancel() {
        garderEchange();
        claude.arreter();
      },
    });
    return new Response(fluxClaude, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  if (!cle) return Response.json({ erreur: "modèle" }, { status: 502 });

  const reponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cle}`,
      "Content-Type": "application/json",
      "HTTP-Referer": SITE,
      "X-Title": "WeFilmGood",
    },
    body: JSON.stringify({
      models: MODELES_OPENROUTER,
      stream: true,
      temperature: 0.3,
      // Les modèles de secours réfléchissent avant d'écrire, et cette réflexion
      // compte dans le plafond : à 800, la réponse pouvait rester vide (25/12).
      max_tokens: 2500,
      messages: [
        // Une seule consigne : certains modèles (Gemma) n'en acceptent qu'une.
        { role: "system", content: `${consignes}\n\n${contexte}` },
        ...messages,
      ],
    }),
  });

  if (!reponse.ok || !reponse.body) {
    console.error("assistant OpenRouter", reponse.status, await reponse.text().catch(() => ""));
    return Response.json({ erreur: "modèle" }, { status: 502 });
  }

  // OpenRouter répond en « server-sent events » : on n'en garde que le texte.
  const lecture = reponse.body.getReader();
  const decodeur = new TextDecoder();
  let reste = "";

  const flux = new ReadableStream<Uint8Array>({
    async pull(controleur) {
      // On lit jusqu'à avoir du texte à transmettre (ou la fin) : certains
      // morceaux ne portent que des métadonnées.
      for (;;) {
        const { value, done } = await lecture.read();
        if (done) {
          garderEchange();
          controleur.close();
          return;
        }
        reste += decodeur.decode(value, { stream: true });
        const lignes = reste.split("\n");
        reste = lignes.pop() ?? "";
        let transmis = false;
        for (const ligne of lignes) {
          const donnee = ligne.startsWith("data:") ? ligne.slice(5).trim() : "";
          if (!donnee || donnee === "[DONE]") continue;
          try {
            const morceau = JSON.parse(donnee).choices?.[0]?.delta?.content;
            if (morceau) {
              texteReponse += morceau;
              controleur.enqueue(encodeur.encode(morceau));
              transmis = true;
            }
          } catch {
            // Ligne de maintien de connexion ou morceau incomplet : ignoré.
          }
        }
        if (transmis) return;
      }
    },
    cancel() {
      garderEchange();
      lecture.cancel().catch(() => {});
    },
  });

  return new Response(flux, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

import "server-only";

import Anthropic from "@anthropic-ai/sdk";

/**
 * Mira sur Claude (25/12/2026, Sarah : « tu pourrais mettre Mira dessus.
 * C'est vraiment important qu'il n'y ait pas de bug pendant cette période de
 * lancement »). Les modèles gratuits d'OpenRouter tombaient en panne plusieurs
 * fois par semaine ; ils restent en secours si Claude ne répond pas.
 *
 * Éteint tant que la clé ANTHROPIC_API_KEY n'est pas dans .env.local : Sarah
 * la crée elle-même dans la Console de Claude et l'enregistre elle-même.
 * MIRA_MODELE choisit le modèle (à défaut, Claude Opus 5.6).
 */
export const MODELE_CLAUDE = process.env.MIRA_MODELE || "claude-opus-5-6";

export function claudeDisponible(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

type Message = { role: "user" | "assistant"; content: string };

/**
 * La réponse de Claude, morceau de texte par morceau. Rend null s'il n'y a
 * pas de clé, ou si rien n'a pu être écrit (panne, crédit épuisé, refus) :
 * l'appelant passe alors aux modèles de secours.
 *
 * Les consignes (longues, les mêmes pour tout le monde) sont mises en cache
 * une heure ; le contexte (prénom, date du jour) vient après, hors du cache.
 */
export async function reponseClaude(
  consignes: string,
  contexte: string,
  messages: Message[],
): Promise<{ textes: AsyncGenerator<string>; arreter: () => void } | null> {
  if (!claudeDisponible()) return null;

  const client = new Anthropic({ maxRetries: 1, timeout: 60_000 });
  // Si le modèle décline une question, l'API la confie d'elle-même à un
  // autre modèle Claude. Haiku ne connaît pas ce relais.
  const relais = !MODELE_CLAUDE.includes("haiku");

  try {
    const flux = client.beta.messages.stream({
      model: MODELE_CLAUDE,
      // Des réponses courtes ; la réflexion du modèle compte dans ce plafond.
      max_tokens: 4000,
      output_config: { effort: "low" },
      system: [
        { type: "text", text: consignes, cache_control: { type: "ephemeral", ttl: "1h" } },
        { type: "text", text: contexte },
      ],
      messages,
      ...(relais ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    });

    const evenements = flux[Symbol.asyncIterator]();
    const prochain = async (): Promise<string | null> => {
      for (;;) {
        const { value, done } = await evenements.next();
        if (done) return null;
        if (value.type === "content_block_delta" && value.delta.type === "text_delta" && value.delta.text) {
          return value.delta.text;
        }
      }
    };

    // On attend le premier mot avant de s'engager : sans lui, place au secours.
    const premier = await prochain();
    if (premier === null) {
      console.error("assistant Claude : réponse vide");
      return null;
    }

    async function* textes() {
      yield premier as string;
      try {
        for (;;) {
          const morceau = await prochain();
          if (morceau === null) return;
          yield morceau;
        }
      } catch (erreur) {
        console.error("assistant Claude : coupure en cours de réponse", erreur instanceof Error ? erreur.message : erreur);
      }
    }
    return { textes: textes(), arreter: () => flux.abort() };
  } catch (erreur) {
    if (erreur instanceof Anthropic.AuthenticationError) {
      console.error("assistant Claude : clé refusée");
    } else if (erreur instanceof Anthropic.RateLimitError) {
      console.error("assistant Claude : trop de demandes");
    } else if (erreur instanceof Anthropic.APIError) {
      console.error("assistant Claude :", erreur.status, erreur.message);
    } else {
      console.error("assistant Claude :", erreur instanceof Error ? erreur.message : erreur);
    }
    return null;
  }
}

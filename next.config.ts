import type { NextConfig } from "next";
import { RENVOIS_ANCIEN_SITE } from "./src/data/anciennes-adresses";

const nextConfig: NextConfig = {
  // Le site en marche et la version en construction ont chacun leur dossier
  // (scripts/construire.sh et demarrer.sh). Sans la variable : le dossier habituel.
  distDir: process.env.DOSSIER_VERSION || ".next",
  // Le modèle des vecteurs de sens (src/lib/vecteurs.ts) tourne dans Node,
  // pas dans le paquet du site : Next ne doit pas essayer de l'empaqueter.
  serverExternalPackages: ["@huggingface/transformers", "onnxruntime-node", "sharp", "pdfkit"],
  // Les photos sortent du téléphone à 3-20 Mo ; au-delà de 1 Mo (la limite
  // par défaut), l'envoi échouait sans rien dire. Elles sont allégées
  // ensuite sur le serveur avant d'être stockées.
  experimental: {
    serverActions: {
      bodySizeLimit: "25mb",
    },
    // src/proxy.ts passe avant chaque page et coupait tout envoi à 10 Mo (sa
    // limite par défaut) : le formulaire arrivait tronqué et rien n'était
    // enregistré (27/12, projet « Pardonner »). Un peu plus que 25 Mo, pour
    // que ce soit la limite du dessus qui refuse, pas une coupure.
    proxyClientMaxBodySize: "26mb",
  },
  // Les adresses de WFG 1 mènent à leur page ici (13/12/2026).
  async redirects() {
    return [
      ...RENVOIS_ANCIEN_SITE,
      // Le portrait chinois s'appelle CinéVibe (13/12/2026, Sarah) : l'ancienne
      // adresse, gardée en favori et dans d'anciens emails, mène à la nouvelle.
      { source: "/cinematch", destination: "/cinevibe", permanent: true },
      { source: "/cinematch/:reste*", destination: "/cinevibe/:reste*", permanent: true },
      { source: "/profil/cinematch", destination: "/profil/cinevibe", permanent: true },
    ];
  },
  // Pages renommées pendant la construction de WFG 2 (07/11/2026, Sarah) : WFG 2
  // n'étant pas encore ouvert, les pages renommées (/pitchotheque devenue
  // /galaxies, /projets, /deposer…) ont changé d'adresse sans renvoi.
  // Le service worker ne doit jamais être gardé en cache : chaque
  // nouvelle version du site doit pouvoir le remplacer aussitôt.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;

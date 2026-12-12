import { join } from "node:path";
import PDFDocument from "pdfkit";
import { TITRES, type FactureLue } from "./lire";

/** Les polices sont dans le dépôt : elles savent écrire tous les titres. */
const POLICES = join(process.cwd(), "polices");
const MARGE = 56;

/** La facture d'un lecteur en PDF (A4), avec ce que montre sa page. */
export function dessinerFacture(lue: FactureLue): Promise<Buffer> {
  const { facture, profil, prive, toutes, nb, total, euros } = lue;
  const titre = TITRES[facture.type_document] ?? TITRES.facture;

  const doc = new PDFDocument({
    size: "A4",
    margin: MARGE,
    font: join(POLICES, "DejaVuSans.ttf"),
    info: { Title: titre, Author: profil?.full_name ?? "" },
  });
  doc.registerFont("normal", join(POLICES, "DejaVuSans.ttf"));
  doc.registerFont("gras", join(POLICES, "DejaVuSans-Bold.ttf"));

  const morceaux: Buffer[] = [];
  const fini = new Promise<Buffer>((ok, rate) => {
    doc.on("data", (m: Buffer) => morceaux.push(m));
    doc.on("end", () => ok(Buffer.concat(morceaux)));
    doc.on("error", rate);
  });

  const largeur = doc.page.width - 2 * MARGE;
  const bas = doc.page.height - MARGE;
  const droite = MARGE + largeur;
  const moitie = largeur / 2 - 10;

  doc.font("gras").fontSize(20).text(titre, MARGE, MARGE, { width: largeur });
  const haut = doc.y + 24;

  // À gauche le lecteur, à droite l'association.
  doc.fontSize(10).font("gras").text(profil?.full_name ?? "—", MARGE, haut, { width: moitie, lineGap: 3 });
  doc.font("normal");
  for (const ligne of [
    prive?.address,
    [prive?.postal_code, profil?.city].filter(Boolean).join(" "),
    profil?.country,
  ]) {
    if (ligne) doc.text(ligne.replace(/\r\n?/g, "\n"), { width: moitie, lineGap: 3 });
  }
  const finGauche = doc.y;

  const aDroite = { width: moitie, align: "right" as const, lineGap: 3 };
  doc.fillColor("#666").text("Facturé à", droite - moitie, haut, aDroite);
  doc.fillColor("#000").font("gras").text("La Maison des Scénaristes", aDroite);
  doc.font("normal");
  for (const ligne of ["WeFilmGood", "Association loi 1901", "33 avenue Laplace", "94110 Arcueil"]) {
    doc.text(ligne, aDroite);
  }

  const etablie = new Date(facture.created_at).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Paris",
  });
  doc.text(`Établie le ${etablie}`, MARGE, Math.max(finGauche, doc.y) + 24, { width: largeur });

  // Le tableau : titre, date de la fiche, montant.
  const xDate = MARGE + largeur - 210;
  const xMontant = droite - 90;
  let y = doc.y + 18;
  const trait = (couleur: string, epaisseur: number) =>
    doc.moveTo(MARGE, y).lineTo(droite, y).lineWidth(epaisseur).strokeColor(couleur).stroke();
  const rangee = (police: string, gauche: string, date: string, montant: string) => {
    doc.font(police);
    const colonne = (date ? xDate : xMontant) - MARGE - 12;
    const hauteur = doc.heightOfString(gauche, { width: colonne });
    if (y + hauteur + 16 > bas) {
      doc.addPage();
      y = MARGE;
    }
    doc.text(gauche, MARGE, y + 8, { width: colonne });
    if (date) doc.text(date, xDate, y + 8, { width: 115 });
    doc.text(montant, xMontant, y + 8, { width: 90, align: "right" });
    y += hauteur + 16;
  };

  rangee("gras", "Projet analysé", "Fiche rendue le", "Montant");
  trait("#999", 0.8);
  for (const l of toutes) {
    rangee(
      "normal",
      l.titre,
      l.date ? new Date(l.date).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "—",
      `${euros(facture.tarif_cents)} €`,
    );
    trait("#ddd", 0.5);
  }
  trait("#000", 1.2);
  rangee(
    "gras",
    `Total — ${nb} fiche${nb > 1 ? "s" : ""} de lecture`,
    "",
    `${euros(total * 100)} €`,
  );

  doc
    .font("normal")
    .fontSize(9)
    .text("(Non assujetti à la TVA conformément à l’article 293B du CGI)", MARGE, y + 4, {
      width: largeur,
      align: "right",
    });
  if (facture.note) {
    doc.fontSize(10).text(facture.note.replace(/\r\n?/g, "\n"), MARGE, doc.y + 20, {
      width: largeur,
      lineGap: 3,
    });
  }

  doc.end();
  return fini;
}

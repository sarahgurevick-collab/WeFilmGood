import BlocProjet from "../../BlocProjet";
import { chargerProjetAModifier } from "../../blocs";
import ListePersonnages from "./ListePersonnages";

/** Bloc 3 : les personnages (la liste elle-même est dans ListePersonnages, partagée avec « Mes projets »). */
export default async function PersonnagesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erreur?: string; enregistre?: string }>;
}) {
  const { id } = await params;
  const { erreur, enregistre } = await searchParams;
  const { projet } = await chargerProjetAModifier(id, "personnages");

  return (
    <BlocProjet actif="personnages" projet={projet}>
      <ListePersonnages projectId={id} erreur={erreur} enregistre={enregistre} />
    </BlocProjet>
  );
}

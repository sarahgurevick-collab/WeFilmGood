import ListeSansImage from "../projets-sans-image/ListeSansImage";

/** Les projets sélectionnés (ou à bandeau) sans image : l'onglet de travail de Sarah (27/11). */
export default async function SelectionnesSansImagePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <ListeSansImage seulementSelectionnes q={q ?? ""} />;
}

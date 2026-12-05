import ListeSansImage from "./ListeSansImage";

export default async function ProjetsSansImagePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <ListeSansImage q={q ?? ""} />;
}

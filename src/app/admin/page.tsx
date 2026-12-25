import { redirect } from "next/navigation";

/** L'administration s'ouvre sur l'état des lieux. */
export default function AdminPage() {
  // Le premier onglet : le suivi (25/12, Sarah : « c'est la page à mettre en
  // 1er »), à la place des projets en attente (28/09).
  redirect("/admin/suivi");
}

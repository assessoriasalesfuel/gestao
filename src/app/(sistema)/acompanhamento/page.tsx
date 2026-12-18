import { redirect } from "next/navigation";

/** Abre a primeira aba (Tarefas). */
export default function PaginaAcompanhamento() {
  redirect("/acompanhamento/tarefas");
}

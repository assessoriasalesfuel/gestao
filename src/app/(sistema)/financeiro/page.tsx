import { redirect } from "next/navigation";

/** Abre a primeira aba. */
export default function PaginaFinanceiro() {
  redirect("/financeiro/visao-geral");
}

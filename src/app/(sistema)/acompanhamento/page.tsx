import { redirect } from "next/navigation";

/** Abre a primeira aba. */
export default function PaginaAcompanhamento() {
  redirect("/acompanhamento/onboarding");
}

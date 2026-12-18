import { redirect } from "next/navigation";

/** Endereço antigo (antes de 18/12/2026): os modelos agora ficam na aba Modelos. */
export default function Pagina() {
  redirect("/acompanhamento/modelos?fase=implantacao");
}

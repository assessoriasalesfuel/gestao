import { redirect } from "next/navigation";

/** Endereço antigo (antes de 18/12/2026): a lista da fase agora fica na aba Clientes. */
export default function Pagina() {
  redirect("/acompanhamento/clientes?fase=implantacao");
}

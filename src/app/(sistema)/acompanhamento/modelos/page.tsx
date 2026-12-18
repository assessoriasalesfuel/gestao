import { PaginaModelo } from "@/modulos/acompanhamento/paginas";
import { ehFase } from "@/modulos/acompanhamento/opcoes";

export default async function Pagina({ searchParams }: PageProps<"/acompanhamento/modelos">) {
  const { fase } = await searchParams;
  return <PaginaModelo fase={typeof fase === "string" && ehFase(fase) ? fase : undefined} />;
}

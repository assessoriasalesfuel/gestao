import { PaginaClientes } from "@/modulos/acompanhamento/paginas";
import { ehFase } from "@/modulos/acompanhamento/opcoes";

export default async function Pagina({ searchParams }: PageProps<"/acompanhamento/clientes">) {
  const { fase } = await searchParams;
  return <PaginaClientes fase={typeof fase === "string" && ehFase(fase) ? fase : undefined} />;
}

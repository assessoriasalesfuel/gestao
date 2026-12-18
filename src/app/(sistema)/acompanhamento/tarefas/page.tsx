import { PaginaTarefas } from "@/modulos/acompanhamento/paginas";
import { ehFase } from "@/modulos/acompanhamento/opcoes";

export default async function Pagina({ searchParams }: PageProps<"/acompanhamento/tarefas">) {
  const { fase } = await searchParams;
  return <PaginaTarefas fase={typeof fase === "string" && ehFase(fase) ? fase : undefined} />;
}

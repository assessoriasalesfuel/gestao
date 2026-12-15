import { PaginaPainel } from "@/modulos/painel/pagina";

export default async function Pagina({ searchParams }: PageProps<"/">) {
  const p = await searchParams;
  return <PaginaPainel janela={typeof p.janela === "string" ? p.janela : undefined} />;
}

import { PaginaChecklist } from "@/modulos/acompanhamento/paginas";

type Props = { params: Promise<{ id: string }> };

export default async function Pagina({ params }: Props) {
  const { id } = await params;
  return <PaginaChecklist fase="implantacao" id={id} />;
}

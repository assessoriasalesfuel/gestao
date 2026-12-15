import { CircleAlertIcon, CircleCheckIcon, InfoIcon } from "lucide-react";

const ESTILOS_AVISO = {
  erro: { classe: "border-negativo/30 bg-negativo/5 text-negativo-texto", Icone: CircleAlertIcon },
  sucesso: {
    classe: "border-positivo/30 bg-positivo/5 text-positivo-texto",
    Icone: CircleCheckIcon,
  },
  info: { classe: "border-primary/20 bg-accent text-accent-foreground", Icone: InfoIcon },
};

/** Aviso dentro do formulário (erro, sucesso ou informação). */
export function AvisoFormulario({
  tipo,
  children,
}: {
  tipo: keyof typeof ESTILOS_AVISO;
  children: React.ReactNode;
}) {
  const { classe, Icone } = ESTILOS_AVISO[tipo];
  return (
    <div
      role={tipo === "erro" ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm ${classe}`}
    >
      <Icone className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>{children}</p>
    </div>
  );
}

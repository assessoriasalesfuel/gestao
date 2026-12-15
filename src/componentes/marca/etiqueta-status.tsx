import { cn } from "cn";

import { INFO_STATUS_CLIENTE, type StatusCliente } from "@/lib/status-cliente";

/**
 * Etiqueta colorida (pílula com ponto). `cor` é o nome de um grupo de cores de status em
 * src/estilos/marca.css (ex.: "ativo", "cancelado").
 */
export function Etiqueta({
  cor,
  rotulo,
  complemento,
  className,
}: {
  cor: string;
  rotulo: string;
  /** Texto curto depois do nome (ex.: "8 dias"). */
  complemento?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-2 rounded-full px-3 text-sm font-semibold whitespace-nowrap",
        className,
      )}
      style={{
        backgroundColor: `var(--status-${cor}-fundo)`,
        color: `var(--status-${cor}-texto)`,
      }}
    >
      <span
        aria-hidden
        className="size-2 rounded-full"
        style={{ backgroundColor: `var(--status-${cor}-ponto)` }}
      />
      {rotulo}
      {complemento ? <span className="font-medium">· {complemento}</span> : null}
    </span>
  );
}

/** Etiqueta com o status do cliente. */
export function EtiquetaStatus({
  status,
  complemento,
  className,
}: {
  status: StatusCliente;
  complemento?: string;
  className?: string;
}) {
  const { rotulo, cor } = INFO_STATUS_CLIENTE[status];
  return <Etiqueta cor={cor} rotulo={rotulo} complemento={complemento} className={className} />;
}

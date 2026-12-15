import Image from "next/image";

import logoCompleto from "../../../public/marca/logo-completo.png";
import logoCompletoBranco from "../../../public/marca/logo-completo-branco.png";
import logoSimbolo from "../../../public/marca/logo-simbolo.png";
import logoSimboloBranco from "../../../public/marca/logo-simbolo-branco.png";

const ARQUIVOS = {
  completo: { colorido: logoCompleto, branco: logoCompletoBranco },
  simbolo: { colorido: logoSimbolo, branco: logoSimboloBranco },
};

/**
 * Logo da Sales Fuel, sempre sem fundo.
 * Regras da marca: colorido em fundo claro, branco em fundo escuro/azul; nunca esticar.
 */
export function Logo({
  tipo = "completo",
  versao = "colorido",
  altura = 40,
  prioridade = false,
  className,
}: {
  tipo?: "completo" | "simbolo";
  versao?: "colorido" | "branco";
  /** Altura em pixels; a largura acompanha a proporção original. */
  altura?: number;
  /** Use em logos visíveis logo ao abrir a página (ex.: tela de login). */
  prioridade?: boolean;
  className?: string;
}) {
  const arquivo = ARQUIVOS[tipo][versao];
  const largura = Math.round((arquivo.width / arquivo.height) * altura);

  return (
    <Image
      src={arquivo}
      alt="Assessoria Sales Fuel"
      width={largura}
      height={altura}
      preload={prioridade}
      className={className}
    />
  );
}

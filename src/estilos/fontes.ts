import localFont from "next/font/local";

/**
 * Fontes da marca, servidas pelo próprio sistema (sem depender do Google).
 * Outfit: títulos e números · Inter: textos, tabelas e formulários.
 *
 * Arquivos WOFF2 só com as letras usadas em português (acentos, ç, €, travessões): ~7× menores
 * que os originais em TTF (que ficam em C:\Edição com IA\Estilo). Como foram gerados:
 * docs/notas/ambiente-e-verificacao.md ("Peças e fontes").
 */
export const fonteTitulo = localFont({
  src: "./fontes/Outfit.woff2",
  variable: "--fonte-outfit",
  weight: "100 900",
  display: "swap",
});

export const fonteTexto = localFont({
  src: "./fontes/Inter.woff2",
  variable: "--fonte-inter",
  weight: "100 900",
  display: "swap",
});

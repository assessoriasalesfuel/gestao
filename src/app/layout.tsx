import type { Metadata } from "next";
import { connection } from "next/server";

import { ProvedorDicas } from "@/componentes/ui/dica";
import { Toaster } from "@/componentes/ui/sonner";
import { fonteTexto, fonteTitulo } from "@/estilos/fontes";

import "./globals.css";

export const metadata: Metadata = {
  // Nome fixo na aba do navegador em todas as telas (pedido do dono).
  title: "Sales Fuel",
  description: "Sistema de gestão interno da Assessoria Sales Fuel.",
  // Sistema interno: não deve aparecer em buscadores.
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Toda página é montada na hora do pedido: necessário para a CSP com nonce (ver src/proxy.ts).
  await connection();

  return (
    <html lang="pt-BR" className={`${fonteTitulo.variable} ${fonteTexto.variable} h-full`}>
      {/* suppressHydrationWarning: extensões do navegador (ex.: ColorZilla) mexem no <body>. */}
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        <ProvedorDicas>{children}</ProvedorDicas>
        <Toaster />
      </body>
    </html>
  );
}

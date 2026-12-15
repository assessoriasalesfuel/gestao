import type { NextConfig } from "next";

const cabecalhosDeSeguranca = [
  // A política de conteúdo (CSP) é montada em src/proxy.ts, com um código novo (nonce) a cada visita.
  // Impede que o sistema seja aberto dentro de outro site (golpe de clique).
  { key: "X-Frame-Options", value: "DENY" },
  // Impede o navegador de "adivinhar" o tipo de arquivo.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Não envia o endereço completo das páginas para outros sites.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Bloqueia acesso a câmera, microfone, localização etc.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  // Sistema interno: fora dos buscadores.
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  // Sem "cacheComponents": a CSP com nonce exige que toda página seja montada na hora
  // (o pré-carregamento parcial não recebe o nonce). Sistema interno com login: não pesa.
  // Não anuncia "feito com Next.js" nas respostas.
  poweredByHeader: false,
  // O servidor de construção escuta só em 127.0.0.1; o navegador abre por "localhost".
  // Sem isto, a atualização ao vivo (HMR) é recusada como "outra origem".
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  // Indicador do Next.js (só em desenvolvimento) no canto direito, para não cobrir o menu.
  devIndicators: { position: "bottom-right" },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/(.*)", headers: cabecalhosDeSeguranca }];
  },
};

export default nextConfig;

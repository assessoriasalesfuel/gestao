import { NextResponse, type NextRequest } from "next/server";

/**
 * O "porteiro" do sistema. Roda antes de toda página: cria um código novo (nonce) a cada visita e monta a política de segurança (CSP): só rodam
 *    os scripts do próprio sistema que levam esse código.
 * Entrada com senha (Parte 28): sem o cookie de sessão, qualquer tela leva para /entrar. Aqui é
 * só a primeira barreira (rápida); cada página, ação e rota confere a sessão no banco de verdade
 * (`exigirUsuario`). O sistema também só aceita conexões deste computador (127.0.0.1).
 */

const COOKIE_SESSAO = "sf_sessao";

const emDesenvolvimento = process.env.NODE_ENV === "development";

function politicaDeConteudo(nonce: string) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${emDesenvolvimento ? " 'unsafe-eval'" : ""}`,
    // Estilos em linha continuam liberados: as peças visuais usam atributos "style".
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const publica = pathname === "/entrar";
  if (!publica && !request.cookies.has(COOKIE_SESSAO) && request.method === "GET") {
    const destino = new URL("/entrar", request.url);
    if (pathname !== "/") destino.searchParams.set("voltar", `${pathname}${search}`);
    return NextResponse.redirect(destino);
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = politicaDeConteudo(nonce);

  const cabecalhosPedido = new Headers(request.headers);
  cabecalhosPedido.set("x-nonce", nonce);
  cabecalhosPedido.set("Content-Security-Policy", csp);

  const resposta = NextResponse.next({ request: { headers: cabecalhosPedido } });
  resposta.headers.set("Content-Security-Policy", csp);
  // Páginas com dados nunca ficam guardadas no navegador (sempre mostram o dado atual).
  resposta.headers.set("Cache-Control", "private, no-store");
  return resposta;
}

export const config = {
  matcher: [
    {
      // Tudo, menos arquivos estáticos (scripts, imagens, ícone, logos).
      source: "/((?!_next/static|_next/image|favicon.ico|icon.png|marca/).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};

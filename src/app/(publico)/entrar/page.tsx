import { redirect } from "next/navigation";

import { Logo } from "@/componentes/marca/logo";
import { AvisoFormulario } from "@/componentes/ui/aviso-formulario";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/componentes/ui/card";
import { obterUsuario } from "@/lib/dono";
import { obterDono, temSenha } from "@/lib/sessao";

import { FormularioCriarSenha, FormularioEntrar } from "./formularios";

/**
 * Tela Entrar (Parte 28): e-mail e senha do dono (único usuário). Sem senha cadastrada
 * (primeiro acesso ou depois do atalho "Trocar senha"), pede para criar uma.
 */

const AVISOS: Record<string, string> = {
  saiu: "Você saiu do sistema.",
};

export default async function PaginaEntrar({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { usuario } = await obterUsuario();
  if (usuario) redirect("/");

  const { motivo, voltar } = await searchParams;
  const dono = await obterDono();
  const criar = dono ? !(await temSenha(dono.id)) : false;
  const aviso = typeof motivo === "string" ? AVISOS[motivo] : undefined;

  return (
    <div className="flex flex-col items-center gap-7">
      <Logo altura={56} prioridade />
      <Card className="w-full">
        <CardHeader>
          <CardTitle>
            <h1 className="font-titulo text-2xl font-bold">{criar ? "Criar senha" : "Entrar"}</h1>
          </CardTitle>
          <CardDescription>
            {criar
              ? "Primeiro acesso: confirme seu e-mail e crie sua senha."
              : "Acesse com seu e-mail e senha."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {!dono ? (
            <AvisoFormulario tipo="erro">
              O sistema ainda não tem usuário. No computador, rode: npm run usuario:criar
            </AvisoFormulario>
          ) : null}
          {aviso && !criar ? <AvisoFormulario tipo="info">{aviso}</AvisoFormulario> : null}
          {dono ? (
            criar ? (
              <FormularioCriarSenha emailAtual={dono.email.endsWith(".local") ? "" : dono.email} />
            ) : (
              <FormularioEntrar voltar={typeof voltar === "string" ? voltar : undefined} />
            )
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

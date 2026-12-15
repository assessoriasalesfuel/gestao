"use client";

import { useActionState, useState } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";

import { AvisoFormulario } from "@/componentes/ui/aviso-formulario";
import { Button } from "@/componentes/ui/button";
import { ariaDoCampo, Campo } from "@/componentes/ui/campo";
import { Input } from "@/componentes/ui/input";
import { criarSenha, entrar } from "@/lib/acoes-entrada";

function ManterConectado() {
  return (
    <label className="flex items-center gap-2.5 text-sm text-muted-foreground">
      <input
        type="checkbox"
        name="manter"
        defaultChecked
        className="size-4 accent-[var(--primary)]"
      />
      Manter conectado por 30 dias neste computador
    </label>
  );
}

/** Campo de senha com o olho para mostrar ou esconder o que foi digitado. */
function InputSenha(props: Omit<React.ComponentProps<typeof Input>, "type">) {
  const [visivel, setVisivel] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visivel ? "text" : "password"} className="pr-11" />
      <button
        type="button"
        onClick={() => setVisivel((v) => !v)}
        aria-label={visivel ? "Esconder senha" : "Mostrar senha"}
        aria-pressed={visivel}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        {visivel ? (
          <EyeOffIcon className="size-4" aria-hidden />
        ) : (
          <EyeIcon className="size-4" aria-hidden />
        )}
      </button>
    </div>
  );
}

export function FormularioEntrar({ voltar }: { voltar?: string }) {
  const [estado, enviar, pendente] = useActionState(entrar, {});
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-5">
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      {voltar ? <input type="hidden" name="voltar" value={voltar} /> : null}
      <Campo id="email" rotulo="E-mail">
        <Input
          name="email"
          type="email"
          autoComplete="username"
          defaultValue={estado.valores?.email}
          autoFocus={!estado.valores?.email}
          required
          {...ariaDoCampo("email")}
        />
      </Campo>
      <Campo id="senha" rotulo="Senha">
        <InputSenha
          name="senha"
          autoComplete="current-password"
          autoFocus={!!estado.valores?.email}
          required
          {...ariaDoCampo("senha")}
        />
      </Campo>
      <ManterConectado />
      <Button type="submit" variant="marca" size="lg" className="w-full" carregando={pendente}>
        {pendente ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}

export function FormularioCriarSenha({ emailAtual }: { emailAtual: string }) {
  const [estado, enviar, pendente] = useActionState(criarSenha, {});
  const e = estado.campos ?? {};
  const ajuda = "Pelo menos 8 caracteres. Misture letras, números e símbolos.";
  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-5">
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      <Campo id="email" rotulo="E-mail de acesso" erro={e.email}>
        <Input
          name="email"
          type="email"
          autoComplete="username"
          defaultValue={estado.valores?.email ?? emailAtual}
          required
          {...ariaDoCampo("email", e.email)}
        />
      </Campo>
      <Campo id="senha" rotulo="Nova senha" erro={e.senha} ajuda={ajuda}>
        <InputSenha
          name="senha"
          autoComplete="new-password"
          autoFocus
          required
          minLength={8}
          {...ariaDoCampo("senha", e.senha, ajuda)}
        />
      </Campo>
      <Campo id="repetir" rotulo="Repita a senha" erro={e.repetir}>
        <InputSenha
          name="repetir"
          autoComplete="new-password"
          required
          {...ariaDoCampo("repetir", e.repetir)}
        />
      </Campo>
      <ManterConectado />
      <Button type="submit" variant="marca" size="lg" className="w-full" carregando={pendente}>
        {pendente ? "Salvando…" : "Criar senha e entrar"}
      </Button>
    </form>
  );
}

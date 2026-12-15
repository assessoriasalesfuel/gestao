"use client";

import { useActionState, useCallback, useState } from "react";
import { PencilIcon, PlusIcon } from "lucide-react";

import { AvisoFormulario } from "@/componentes/ui/aviso-formulario";
import { Button } from "@/componentes/ui/button";
import { ariaDoCampo, Campo, InputComMascara } from "@/componentes/ui/campo";
import { Dialogo, FecharDialogo, useConcluirAoSalvar } from "@/componentes/ui/dialogo";
import { Input } from "@/componentes/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/componentes/ui/select";
import { Textarea } from "@/componentes/ui/textarea";
import { hojeIso } from "@/lib/formatacao";
import { INFO_STATUS_CLIENTE, STATUS_DA_JORNADA } from "@/lib/status-cliente";
import { formatarDocumento, formatarWhatsapp, UFS } from "@/lib/validacao-br";

import { salvarCliente } from "./acoes";
import { CIDADES_PADRAO, OPCOES_ORIGEM, SEGMENTOS_PADRAO, UF_PADRAO } from "./opcoes";

export type ValoresFormularioCliente = Partial<Record<string, string>>;

/** Listas para escolher (as prontas + as já usadas nos clientes). */
export type ListasCliente = { segmentos: string[]; cidades: string[] };

const SEM_SEGMENTO = "__nenhum__";

const juntar = (padrao: readonly string[], usadas: string[]) =>
  [...new Set([...padrao, ...usadas])].sort((a, b) => a.localeCompare(b, "pt-BR"));

/**
 * Campos do cliente, dentro da janela de cadastro (sem `id`) ou de edição (com `id`) — Parte 21.
 * Cadastrar abre a ficha do cliente novo; editar fecha a janela e atualiza a ficha.
 */
function FormularioCliente({
  id,
  iniciais,
  listas,
  aoConcluir,
}: {
  id?: string;
  iniciais: ValoresFormularioCliente;
  listas: ListasCliente;
  aoConcluir: () => void;
}) {
  const [estado, enviar, pendente] = useActionState(salvarCliente, {});
  useConcluirAoSalvar(estado, aoConcluir);
  const v = estado.valores ?? iniciais;
  const e = estado.campos ?? {};
  const segmentos = juntar([...SEGMENTOS_PADRAO, "Outro"], listas.segmentos);
  const cidades = juntar(CIDADES_PADRAO, listas.cidades);
  const [segmento, setSegmento] = useState(v.segmento || SEM_SEGMENTO);

  return (
    // key: depois de um erro, o formulário volta com o que foi digitado.
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-5">
      {id ? <input type="hidden" name="id" value={id} /> : null}
      <input type="hidden" name="segmento" value={segmento === SEM_SEGMENTO ? "" : segmento} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}

      <div className="grid grid-cols-3 gap-x-4 gap-y-3.5 max-md:grid-cols-1">
        <Campo id="empresa" rotulo="Empresa" erro={e.empresa} obrigatorio>
          <Input
            name="empresa"
            defaultValue={v.empresa}
            maxLength={150}
            autoFocus
            required
            {...ariaDoCampo("empresa", e.empresa)}
          />
        </Campo>
        <Campo id="responsavel" rotulo="Responsável" erro={e.responsavel} obrigatorio>
          <Input
            name="responsavel"
            defaultValue={v.responsavel}
            maxLength={120}
            required
            {...ariaDoCampo("responsavel", e.responsavel)}
          />
        </Campo>
        <Campo id="whatsapp" rotulo="WhatsApp" erro={e.whatsapp} obrigatorio>
          <InputComMascara
            name="whatsapp"
            defaultValue={v.whatsapp}
            formatar={formatarWhatsapp}
            inputMode="tel"
            placeholder="(81) 99999-9999"
            maxLength={15}
            required
            {...ariaDoCampo("whatsapp", e.whatsapp)}
          />
        </Campo>

        <Campo id="segmento-escolha" rotulo="Segmento" erro={e.segmento}>
          <Select value={segmento} onValueChange={setSegmento}>
            <SelectTrigger className="w-full" {...ariaDoCampo("segmento-escolha", e.segmento)}>
              <SelectValue>{segmento === SEM_SEGMENTO ? "Escolha…" : segmento}</SelectValue>
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value={SEM_SEGMENTO}>Sem segmento</SelectItem>
              {segmentos.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Campo>
        <Campo id="origem" rotulo="Origem" erro={e.origem} obrigatorio>
          <Select name="origem" defaultValue={v.origem || "indicacao"}>
            <SelectTrigger className="w-full" {...ariaDoCampo("origem", e.origem)}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OPCOES_ORIGEM.map((o) => (
                <SelectItem key={o.valor} value={o.valor}>
                  {o.rotulo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Campo>
        {id ? (
          <Campo id="dataEntrada" rotulo="Data de entrada" erro={e.dataEntrada} obrigatorio>
            <Input
              name="dataEntrada"
              type="date"
              defaultValue={v.dataEntrada}
              required
              {...ariaDoCampo("dataEntrada", e.dataEntrada)}
            />
          </Campo>
        ) : (
          <Campo id="status" rotulo="Status" erro={e.status} obrigatorio>
            <Select name="status" defaultValue={v.status || "onboarding"}>
              <SelectTrigger className="w-full" {...ariaDoCampo("status", e.status)}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_DA_JORNADA.map((valor) => (
                  <SelectItem key={valor} value={valor}>
                    {INFO_STATUS_CLIENTE[valor].rotulo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Campo>
        )}

        <div className="grid grid-cols-[1fr_5.5rem] gap-3">
          <Campo id="cidade" rotulo="Cidade" erro={e.cidade}>
            <Input
              name="cidade"
              defaultValue={v.cidade}
              list="cidades-sugeridas"
              maxLength={80}
              autoComplete="off"
              {...ariaDoCampo("cidade", e.cidade)}
            />
            <datalist id="cidades-sugeridas">
              {cidades.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Campo>
          <Campo id="uf" rotulo="UF" erro={e.uf}>
            <Select name="uf" defaultValue={v.uf || undefined}>
              <SelectTrigger className="w-full" {...ariaDoCampo("uf", e.uf)}>
                <SelectValue placeholder="—" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {UFS.map((uf) => (
                  <SelectItem key={uf} value={uf}>
                    {uf}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Campo>
        </div>
        <Campo id="instagram" rotulo="Instagram" erro={e.instagram}>
          <Input
            name="instagram"
            defaultValue={v.instagram ? `@${v.instagram.replace(/^@/, "")}` : ""}
            placeholder="@perfil"
            maxLength={120}
            {...ariaDoCampo("instagram", e.instagram)}
          />
        </Campo>
        {id ? (
          <Campo id="documento" rotulo="CNPJ ou CPF" erro={e.documento}>
            <InputComMascara
              name="documento"
              defaultValue={v.documento}
              formatar={formatarDocumento}
              inputMode="numeric"
              maxLength={18}
              {...ariaDoCampo("documento", e.documento)}
            />
          </Campo>
        ) : (
          <Campo id="dataEntrada" rotulo="Data de entrada" erro={e.dataEntrada} obrigatorio>
            <Input
              name="dataEntrada"
              type="date"
              defaultValue={v.dataEntrada}
              required
              {...ariaDoCampo("dataEntrada", e.dataEntrada)}
            />
          </Campo>
        )}

        {id ? null : (
          <Campo id="documento" rotulo="CNPJ ou CPF" erro={e.documento}>
            <InputComMascara
              name="documento"
              defaultValue={v.documento}
              formatar={formatarDocumento}
              inputMode="numeric"
              maxLength={18}
              {...ariaDoCampo("documento", e.documento)}
            />
          </Campo>
        )}
        <Campo
          id="email"
          rotulo="E-mail"
          erro={e.email}
          className={id ? "col-span-3 max-md:col-span-1" : "col-span-2 max-md:col-span-1"}
        >
          <Input
            name="email"
            type="email"
            defaultValue={v.email}
            maxLength={320}
            {...ariaDoCampo("email", e.email)}
          />
        </Campo>

        <Campo
          id="observacoes"
          rotulo="Observações"
          erro={e.observacoes}
          className="col-span-3 max-md:col-span-1"
        >
          <Textarea
            name="observacoes"
            defaultValue={v.observacoes}
            rows={2}
            maxLength={2000}
            className="min-h-16 resize-y"
            {...ariaDoCampo("observacoes", e.observacoes)}
          />
        </Campo>
      </div>

      <div className="flex justify-end gap-2 max-md:flex-col-reverse max-md:[&>*]:h-11 max-md:[&>*]:w-full">
        <FecharDialogo asChild>
          <Button type="button" variant="ghost">
            Cancelar
          </Button>
        </FecharDialogo>
        <Button type="submit" carregando={pendente}>
          {pendente ? "Salvando…" : id ? "Salvar alterações" : "Cadastrar cliente"}
        </Button>
      </div>
    </form>
  );
}

/** Botão "Novo cliente" que abre a janela de cadastro. */
export function BotaoNovoCliente({
  listas,
  rotulo = "Novo cliente",
  variante = "default",
}: {
  listas: ListasCliente;
  rotulo?: string;
  variante?: "default" | "outline";
}) {
  const [aberto, setAberto] = useState(false);
  const fechar = useCallback(() => setAberto(false), []);
  return (
    <>
      <Button variant={variante} onClick={() => setAberto(true)}>
        <PlusIcon aria-hidden />
        {rotulo}
      </Button>
      <Dialogo aberto={aberto} aoMudarAberto={setAberto} titulo="Novo cliente" largura="max-w-4xl">
        <FormularioCliente
          iniciais={{
            dataEntrada: hojeIso(),
            origem: "indicacao",
            status: "onboarding",
            uf: UF_PADRAO,
          }}
          listas={listas}
          aoConcluir={fechar}
        />
      </Dialogo>
    </>
  );
}

/** Botão "Editar" da ficha, que abre a mesma janela já preenchida. */
export function BotaoEditarCliente({
  id,
  empresa,
  iniciais,
  listas,
}: {
  id: string;
  empresa: string;
  iniciais: ValoresFormularioCliente;
  listas: ListasCliente;
}) {
  const [aberto, setAberto] = useState(false);
  const fechar = useCallback(() => setAberto(false), []);
  return (
    <>
      <Button variant="outline" onClick={() => setAberto(true)}>
        <PencilIcon aria-hidden />
        Editar
      </Button>
      <Dialogo
        aberto={aberto}
        aoMudarAberto={setAberto}
        titulo={`Editar ${empresa}`}
        largura="max-w-4xl"
      >
        <FormularioCliente id={id} iniciais={iniciais} listas={listas} aoConcluir={fechar} />
      </Dialogo>
    </>
  );
}

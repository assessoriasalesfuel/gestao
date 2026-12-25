"use client";

import { useActionState, useState } from "react";

import { AvisoFormulario } from "@/componentes/ui/aviso-formulario";
import { Button } from "@/componentes/ui/button";
import { ariaDoCampo, Campo, InputReais } from "@/componentes/ui/campo";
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
import { centavosParaCampo, formatarReais } from "@/lib/dinheiro";
import { hojeIso } from "@/lib/formatacao";

import { salvarContrato } from "../acoes";

export type PlanoDaLista = { id: string; nome: string; precoCentavos: number | null };

export type ContratoAtual = {
  planoId: string;
  valorCentavos: number;
  diaVencimento: number;
  inicio: string;
  usuariosExtras: number;
  valorUsuarioExtraCentavos: number;
  investimentoAnunciosCentavos: number | null;
  observacoes: string | null;
  /** Já há cobrança paga neste contrato? (sem pagamento, corrigir pode mudar até a data). */
  temPagamento?: boolean;
};

/** Parte 27: corrigir o contrato (cadastrado errado) ou mudar de plano a partir de uma data. */
type Modo = "corrigir" | "mudar";
const ROTULO_MODO: Record<Modo, string> = {
  corrigir: "Corrigir este contrato (foi cadastrado errado)",
  mudar: "Mudar de plano a partir de uma data (guarda o histórico)",
};

function FormularioContrato({
  clienteId,
  planos,
  valorExtraPadrao,
  atual,
  aoConcluir,
}: {
  clienteId: string;
  planos: PlanoDaLista[];
  valorExtraPadrao: number;
  atual?: ContratoAtual;
  aoConcluir: () => void;
}) {
  const [estado, enviar, pendente] = useActionState(salvarContrato, {});
  useConcluirAoSalvar(estado, aoConcluir);
  const v = estado.valores;
  const e = estado.campos ?? {};
  const [planoId, setPlanoId] = useState<string>(v?.planoId ?? atual?.planoId ?? "");
  const [modo, setModo] = useState<Modo>(
    (v?.modo as Modo | undefined) ?? (atual?.temPagamento ? "mudar" : "corrigir"),
  );
  const corrigir = !!atual && modo === "corrigir";
  const [extrasTexto, setExtrasTexto] = useState<string>(
    String(v?.usuariosExtras ?? atual?.usuariosExtras ?? 0),
  );
  const extras = Number(extrasTexto) || 0;
  const plano = planos.find((p) => p.id === planoId);
  // Trocar o plano preenche o valor com o preço da tabela (se for outro plano que não o atual).
  const valorInicial =
    v?.valor ??
    (atual && planoId === atual.planoId
      ? centavosParaCampo(atual.valorCentavos)
      : centavosParaCampo(plano?.precoCentavos));

  return (
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="clienteId" value={clienteId} />
      {atual ? <input type="hidden" name="modo" value={modo} /> : null}
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}
      {atual ? (
        <Campo id="modo" rotulo="O que você quer fazer?" obrigatorio>
          <Select value={modo} onValueChange={(m) => setModo(m as Modo)}>
            <SelectTrigger className="w-full" {...ariaDoCampo("modo")}>
              <SelectValue>{ROTULO_MODO[modo]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="corrigir">{ROTULO_MODO.corrigir}</SelectItem>
              <SelectItem value="mudar">{ROTULO_MODO.mudar}</SelectItem>
            </SelectContent>
          </Select>
        </Campo>
      ) : null}
      <div className="grid grid-cols-2 gap-4">
        <Campo id="planoId" rotulo="Plano" erro={e.planoId} obrigatorio>
          <Select name="planoId" value={planoId} onValueChange={setPlanoId}>
            <SelectTrigger className="w-full" {...ariaDoCampo("planoId", e.planoId)}>
              <SelectValue placeholder="Escolha o plano">{plano?.nome}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {planos.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.nome}
                  {p.precoCentavos !== null ? ` · ${formatarReais(p.precoCentavos)}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Campo>
        <Campo id="valor" rotulo="Valor combinado (mês)" erro={e.valor} obrigatorio>
          <InputReais
            key={planoId}
            name="valor"
            defaultValue={valorInicial}
            {...ariaDoCampo("valor", e.valor)}
          />
        </Campo>
        <Campo id="diaVencimento" rotulo="Dia de vencimento" erro={e.diaVencimento} obrigatorio>
          <Input
            name="diaVencimento"
            type="number"
            min={1}
            max={28}
            defaultValue={v?.diaVencimento ?? atual?.diaVencimento ?? 10}
            {...ariaDoCampo("diaVencimento", e.diaVencimento)}
          />
        </Campo>
        <Campo
          id="inicio"
          rotulo={atual && !corrigir ? "Data da mudança" : "Início"}
          erro={e.inicio}
          ajuda={
            corrigir
              ? atual?.temPagamento
                ? "Já há pagamento: a data fica a mesma"
                : "Pode corrigir a data (ex.: ano digitado errado)"
              : atual
                ? "O contrato atual termina na véspera desta data"
                : undefined
          }
          obrigatorio
        >
          <Input
            key={modo}
            name="inicio"
            type="date"
            defaultValue={v?.inicio ?? (corrigir ? atual!.inicio : hojeIso())}
            readOnly={corrigir && !!atual?.temPagamento}
            {...ariaDoCampo("inicio", e.inicio)}
          />
        </Campo>
        <Campo
          id="usuariosExtras"
          rotulo="Usuários extras no CRM"
          erro={e.usuariosExtras}
          ajuda={extras > 0 ? undefined : "Deixe 0 se o cliente não usa o CRM: nada é cobrado."}
          className={extras > 0 ? undefined : "col-span-2"}
        >
          <Input
            name="usuariosExtras"
            type="number"
            min={0}
            value={extrasTexto}
            onChange={(ev) => setExtrasTexto(ev.target.value)}
            {...ariaDoCampo(
              "usuariosExtras",
              e.usuariosExtras,
              extras > 0 ? undefined : "Deixe 0 se o cliente não usa o CRM: nada é cobrado.",
            )}
          />
        </Campo>
        {/* O valor do usuário extra só aparece (e só é cobrado) quando há usuários extras. */}
        {extras > 0 ? (
          <Campo id="valorUsuarioExtra" rotulo="Valor por usuário extra" erro={e.valorUsuarioExtra}>
            <InputReais
              name="valorUsuarioExtra"
              defaultValue={
                v?.valorUsuarioExtra ??
                centavosParaCampo(atual?.valorUsuarioExtraCentavos || valorExtraPadrao)
              }
              {...ariaDoCampo("valorUsuarioExtra", e.valorUsuarioExtra)}
            />
          </Campo>
        ) : null}
      </div>
      <Campo
        id="investimentoAnuncios"
        rotulo="Investimento em anúncios (mês)"
        erro={e.investimentoAnuncios}
        ajuda="Pago pelo cliente direto à Meta. Só referência: não entra no seu financeiro."
      >
        <InputReais
          name="investimentoAnuncios"
          defaultValue={
            v?.investimentoAnuncios ?? centavosParaCampo(atual?.investimentoAnunciosCentavos)
          }
          {...ariaDoCampo(
            "investimentoAnuncios",
            e.investimentoAnuncios,
            "Pago pelo cliente direto à Meta. Só referência: não entra no seu financeiro.",
          )}
        />
      </Campo>
      <Campo id="observacoes" rotulo="Observações" erro={e.observacoes}>
        <Textarea
          name="observacoes"
          rows={2}
          maxLength={1000}
          defaultValue={v?.observacoes ?? atual?.observacoes ?? ""}
          className="min-h-16 resize-y"
          {...ariaDoCampo("observacoes", e.observacoes)}
        />
      </Campo>
      <div className="flex justify-end gap-2 max-md:flex-col-reverse max-md:[&>*]:h-11 max-md:[&>*]:w-full">
        <FecharDialogo asChild>
          <Button type="button" variant="ghost" disabled={pendente}>
            Cancelar
          </Button>
        </FecharDialogo>
        <Button type="submit" carregando={pendente}>
          {pendente ? "Salvando…" : "Salvar contrato"}
        </Button>
      </div>
    </form>
  );
}

/** "Criar contrato" (sem contrato ativo) ou "Mudar plano" (com contrato ativo). */
export function BotaoContrato({
  cliente,
  planos,
  valorExtraPadrao,
  atual,
}: {
  cliente: { id: string; empresa: string };
  planos: PlanoDaLista[];
  valorExtraPadrao: number;
  atual?: ContratoAtual;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Button size="sm" variant={atual ? "outline" : "default"} onClick={() => setAberto(true)}>
        {atual ? "Editar contrato" : "Criar contrato"}
      </Button>
      <Dialogo
        aberto={aberto}
        aoMudarAberto={setAberto}
        largura="max-w-2xl"
        titulo={atual ? "Editar contrato" : "Criar contrato"}
        descricao={cliente.empresa}
      >
        <FormularioContrato
          clienteId={cliente.id}
          planos={planos}
          valorExtraPadrao={valorExtraPadrao}
          atual={atual}
          aoConcluir={() => setAberto(false)}
        />
      </Dialogo>
    </>
  );
}

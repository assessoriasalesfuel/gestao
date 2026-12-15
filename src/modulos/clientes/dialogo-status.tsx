"use client";

import { useActionState, useState } from "react";

import { AvisoFormulario } from "@/componentes/ui/aviso-formulario";
import { Button } from "@/componentes/ui/button";
import { Dialogo, FecharDialogo, useConcluirAoSalvar } from "@/componentes/ui/dialogo";
import { ariaDoCampo, Campo } from "@/componentes/ui/campo";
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
import { INFO_STATUS_CLIENTE, STATUS_EM_USO, type StatusCliente } from "@/lib/status-cliente";

import { mudarStatus } from "./acoes";
import { MOTIVOS_SAIDA, ROTULO_MOTIVO_SAIDA, STATUS_DE_SAIDA, type MotivoSaida } from "./opcoes";

export type ClienteDoDialogo = { id: string; empresa: string; status: StatusCliente };

export type PreenchimentoStatus = {
  statusNovo?: StatusCliente;
  data?: string;
  motivoTipo?: MotivoSaida | null;
  motivo?: string | null;
};

const ehSaida = (s: string) => (STATUS_DE_SAIDA as readonly string[]).includes(s);

/**
 * Janelinha para mudar o status (data e motivo). Usada na ficha (botão) e no quadro (arrastar).
 * Ao salvar: aviso rápido, fecha e atualiza a tela.
 */
export function DialogoStatus({
  cliente,
  aberto,
  aoMudarAberto,
  preenchimento,
  titulo = "Mudar status",
}: {
  cliente: ClienteDoDialogo;
  aberto: boolean;
  aoMudarAberto: (aberto: boolean) => void;
  preenchimento?: PreenchimentoStatus;
  titulo?: string;
}) {
  return (
    <Dialogo
      aberto={aberto}
      aoMudarAberto={aoMudarAberto}
      titulo={titulo}
      descricao={`${cliente.empresa} · hoje: ${INFO_STATUS_CLIENTE[cliente.status].rotulo}`}
    >
      <FormularioStatus
        cliente={cliente}
        preenchimento={preenchimento}
        aoConcluir={() => aoMudarAberto(false)}
      />
    </Dialogo>
  );
}

function FormularioStatus({
  cliente,
  preenchimento,
  aoConcluir,
}: {
  cliente: ClienteDoDialogo;
  preenchimento?: PreenchimentoStatus;
  aoConcluir: () => void;
}) {
  const [estado, enviar, pendente] = useActionState(mudarStatus, {});
  const opcoes = STATUS_EM_USO.filter((s) => s !== cliente.status);
  const [statusNovo, setStatusNovo] = useState<string>(
    estado.valores?.statusNovo ?? preenchimento?.statusNovo ?? "",
  );
  const [motivoTipo, setMotivoTipo] = useState<string>(
    estado.valores?.motivoTipo ?? preenchimento?.motivoTipo ?? "",
  );
  const e = estado.campos ?? {};
  const v = estado.valores;

  useConcluirAoSalvar(estado, aoConcluir);

  const saida = ehSaida(statusNovo);
  const textoObrigatorio = statusNovo === "pausado" || (saida && motivoTipo === "outro");

  return (
    // key: depois de um erro, o formulário volta com o que foi digitado.
    <form key={JSON.stringify(estado)} action={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="clienteId" value={cliente.id} />
      {estado.erro ? <AvisoFormulario tipo="erro">{estado.erro}</AvisoFormulario> : null}

      <div className="grid grid-cols-2 gap-4">
        <Campo id="statusNovo" rotulo="Novo status" erro={e.statusNovo} obrigatorio>
          <Select name="statusNovo" value={statusNovo} onValueChange={setStatusNovo}>
            <SelectTrigger className="w-full" {...ariaDoCampo("statusNovo", e.statusNovo)}>
              <SelectValue placeholder="Escolha">
                {statusNovo ? INFO_STATUS_CLIENTE[statusNovo as StatusCliente].rotulo : null}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {opcoes.map((s) => (
                <SelectItem key={s} value={s}>
                  {INFO_STATUS_CLIENTE[s].rotulo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Campo>
        <Campo id="data" rotulo="Data" erro={e.data} obrigatorio>
          <Input
            name="data"
            type="date"
            max={hojeIso()}
            defaultValue={v?.data ?? preenchimento?.data ?? hojeIso()}
            required
            {...ariaDoCampo("data", e.data)}
          />
        </Campo>
      </div>

      {saida ? (
        <Campo id="motivoTipo" rotulo="Motivo" erro={e.motivoTipo} obrigatorio>
          <Select name="motivoTipo" value={motivoTipo} onValueChange={setMotivoTipo}>
            <SelectTrigger className="w-full" {...ariaDoCampo("motivoTipo", e.motivoTipo)}>
              <SelectValue placeholder="Escolha o motivo">
                {motivoTipo ? ROTULO_MOTIVO_SAIDA[motivoTipo as MotivoSaida] : null}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {MOTIVOS_SAIDA.map((m) => (
                <SelectItem key={m} value={m}>
                  {ROTULO_MOTIVO_SAIDA[m]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Campo>
      ) : null}

      <Campo
        id="motivo"
        rotulo={saida ? "Detalhe do motivo" : "Motivo"}
        erro={e.motivo}
        obrigatorio={textoObrigatorio}
      >
        <Textarea
          name="motivo"
          rows={2}
          maxLength={500}
          defaultValue={v?.motivo ?? preenchimento?.motivo ?? ""}
          className="min-h-16 resize-y"
          {...ariaDoCampo("motivo", e.motivo)}
        />
      </Campo>

      <div className="flex justify-end gap-2 max-md:flex-col-reverse max-md:[&>*]:h-11 max-md:[&>*]:w-full">
        <FecharDialogo asChild>
          <Button type="button" variant="ghost" disabled={pendente}>
            Cancelar
          </Button>
        </FecharDialogo>
        <Button type="submit" carregando={pendente}>
          {pendente ? "Salvando…" : "Salvar"}
        </Button>
      </div>
    </form>
  );
}

/** Botão que abre a janelinha (ficha do cliente). */
export function BotaoMudarStatus({
  cliente,
  rotulo = "Mudar status",
  titulo,
  preenchimento,
  variante = "outline",
}: {
  cliente: ClienteDoDialogo;
  rotulo?: string;
  titulo?: string;
  preenchimento?: PreenchimentoStatus;
  variante?: "outline" | "default" | "destructive";
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Button variant={variante} size="sm" onClick={() => setAberto(true)}>
        {rotulo}
      </Button>
      <DialogoStatus
        cliente={cliente}
        aberto={aberto}
        aoMudarAberto={setAberto}
        preenchimento={preenchimento}
        titulo={titulo}
      />
    </>
  );
}

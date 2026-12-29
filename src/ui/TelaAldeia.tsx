import type { ReactNode } from "react";
import { BALANCE } from "../core/balance";
import { comFome } from "../core/ajudantes";
import { type PassoTutorial } from "../core/game";
import { presentePronto, type Acao } from "../core/jogada";
import type { Formato } from "../canvas";
import { AldeiaViva } from "./AldeiaViva";
import { FichaDoHeroi } from "./HeroisDaVila";
import { JanelaDoPredio } from "./JanelaDoPredio";
import type { Janelas } from "./Janela";
import type { RespostaDoJogo } from "./servico";
import { alvoDoPasso } from "./Tutorial";
import type { Jogo } from "./useJogo";
import "./jogo.css";

interface Props extends Janelas {
  jogo: Jogo;
  jogada(acao: Acao): Promise<RespostaDoJogo | null>;
  passo: PassoTutorial;
  formato: Formato;
  /** Avisos que valem para qualquer tela, como marcha a caminho. */
  avisos: ReactNode;
}

/** A vila na tela inteira. Tudo se faz tocando no lugar: prédio, herói ou a caixa do presente. */
export function TelaAldeia({ jogo, jogada, passo, formato, avisos, janela, abrir }: Props) {
  const { game, ocupado } = jogo;
  const fechar = () => abrir(null);

  return (
    <>
      <AldeiaViva
        game={game}
        escolhido={janela?.tipo === "heroi" ? janela.quem : janela?.tipo === "predio" ? janela.id : null}
        temPresente={() => passo === "fim" && !game.battle && presentePronto(game, jogo.agora())}
        onPredio={(id) => abrir({ tipo: "predio", id })}
        onHeroi={(quem) => abrir({ tipo: "heroi", quem })}
        onPresente={() => { if (!ocupado) void jogada({ tipo: "presenteDoDia" }); }}
        onEscalarAjudante={(ajudante, lugar) => { if (!ocupado) void jogada({ tipo: "mandarAjudante", ajudante, lugar }); }}
        onNada={fechar}
      />

      {!janela && (
        <div className="wb-faixas">
          {avisos}
          {comFome(game) && (
            <div className="wb-alerta" role="alert">
              <p>
                <strong>A vila está com fome!</strong>
                <span>Os ajudantes trazem metade e o bando bate {Math.round((1 - BALANCE.base.fomeForca) * 100)}% mais fraco. Mande alguém para a Fazenda.</span>
              </p>
              <button type="button" className="wb-btn forte" onClick={() => abrir({ tipo: "predio", id: "farm" })}>Ir para a Fazenda</button>
            </div>
          )}
        </div>
      )}

      {janela?.tipo === "predio" && (
        <JanelaDoPredio key={janela.id} id={janela.id} jogo={jogo} alvo={alvoDoPasso(passo)} formato={formato} jogada={jogada} onFechar={fechar} />
      )}
      {janela?.tipo === "heroi" && (
        <FichaDoHeroi quem={janela.quem} game={game} ocupado={ocupado} ensinar={passo === "treinar"} onQuem={(quem) => abrir({ tipo: "heroi", quem })} jogada={jogada} onFechar={fechar} />
      )}
    </>
  );
}

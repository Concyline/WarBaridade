import { BALANCE } from "../core/balance";
import { getQueues, SPECIES_IDS, type GameState, type PassoTutorial } from "../core/game";
import { passoAtual } from "../core/jogada";
import type { Aba } from "./Jogo";
import { RetratoDoBicho } from "./RetratoDoBicho";
import "./jogo.css";

interface Licao {
  titulo: string;
  texto: string;
  aba: Aba;
  /** Elemento que a tela acende neste passo. */
  alvo: string;
}

export const LICOES: Record<Exclude<PassoTutorial, "fim">, Licao> = {
  trabalhar: {
    titulo: "Bota esse povo para trabalhar!",
    texto: `Bicho trabalhando gera Patacas a cada turno. Deixe ${BALANCE.tutorial.trabalhando} no batente e olhe o número lá em cima.`,
    aba: "aldeia", alvo: "trabalhar-galinha",
  },
  construir: {
    titulo: "Hora da obra!",
    texto: "Gaste as Patacas: evolua a Fazenda. Exército anda com a barriga.",
    aba: "aldeia", alvo: "building-farm",
  },
  treinar: {
    titulo: "Mais uma recruta!",
    texto: "Treine uma Galinha Guerreira no Quartel. É barata, brava e barulhenta.",
    aba: "aldeia", alvo: "treinar-galinha",
  },
  turno: {
    titulo: "Passe o turno!",
    texto: "Aqui ninguém espera relógio. Quando terminar suas ordens, passe o turno: a vila produz, a obra anda e os rivais jogam.",
    aba: "aldeia", alvo: "passar-turno",
  },
  batalhar: {
    titulo: "Sua primeira batalha!",
    texto: "Já marquei o alvo mais fácil no mapa. Arrume os heróis nas casas azuis e, na luta, mande um deles soltar o superpoder.",
    aba: "mapa", alvo: "preparar",
  },
  diplomacia: {
    titulo: "Conheça os vizinhos",
    texto: "Terra conquistada, cofre cheio! Agora fale com um chefe: um presente ou uma troca já quebra o gelo.",
    aba: "diplomacia", alvo: "dip-title",
  },
};

const PASSOS = Object.keys(LICOES) as Array<keyof typeof LICOES>;

/** Leva a página até um elemento. */
export function mostrar(id: string) {
  const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const alvo = document.getElementById(id);
  // Escondido em outra aba da vila: abre a aba antes. Cada painel aponta para o botão dele.
  const painel = alvo?.closest<HTMLElement>("[role=tabpanel][hidden]");
  if (painel) document.getElementById(painel.getAttribute("aria-labelledby")!)?.click();
  window.requestAnimationFrame(() => alvo?.scrollIntoView({ behavior: calmo ? "auto" : "smooth", block: "center" }));
}

export function GuiaDoTutorial({ game, aba, ocupado, onAba, onTutorial }: {
  game: GameState;
  aba: Aba;
  ocupado: boolean;
  onAba(aba: Aba): void;
  onTutorial(ir: "proximo" | "pular"): void;
}) {
  const passo = passoAtual(game);
  if (passo === "fim") return null;
  const licao = LICOES[passo];
  const n = PASSOS.indexOf(passo) + 2; // o passo 1 foi dar nome à vila
  const trabalhando = SPECIES_IDS.reduce((soma, id) => soma + game.troops[id].working, 0);
  const andamento = passo === "trabalhar" ? ` Agora: ${trabalhando} de ${BALANCE.tutorial.trabalhando}.`
    : passo === "batalhar" && getQueues(game).train.length > 0 ? " A recruta fica pronta no próximo turno." : "";

  return (
    <aside className="wb-guia" aria-label="Tutorial" aria-live="polite">
      <span className="wb-guia-cara" aria-hidden="true"><RetratoDoBicho id="galinha" altura={92} /></span>
      <div>
        <p className="wb-guia-passo">Passo {n} de {PASSOS.length + 1} · Cocó, a conselheira</p>
        <strong>{licao.titulo}</strong>
        <p>{licao.texto}{andamento}</p>
        <div className="wb-linha">
          <button
            type="button"
            className="wb-btn forte"
            onClick={() => {
              if (aba !== licao.aba) onAba(licao.aba);
              window.setTimeout(() => mostrar(licao.alvo), 60); // espera a outra tela aparecer
            }}
          >
            Me mostra
          </button>
          <button type="button" className="wb-btn" disabled={ocupado} onClick={() => onTutorial("proximo")}>Já sei</button>
          <button type="button" className="wb-btn" disabled={ocupado} onClick={() => onTutorial("pular")}>Pular tutorial</button>
        </div>
      </div>
    </aside>
  );
}

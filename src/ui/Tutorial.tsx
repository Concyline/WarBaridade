import { BALANCE } from "../core/balance";
import { SPECIES_IDS, type GameState, type PassoTutorial } from "../core/game";
import { hasWorld } from "../core/diplomacy";
import { alvoDoTutorial, passoAtual } from "../core/jogada";
import type { Aba, JanelaAberta } from "./Janela";
import { RetratoDoBicho } from "./RetratoDoBicho";
import "./jogo.css";

interface Licao {
  titulo: string;
  texto: string;
  /** Onde fica o que a lição ensina. O botão do turno está em todas as telas. */
  aba: Aba | null;
  /** Janela que precisa estar aberta para o alvo aparecer. */
  janela(game: GameState): JanelaAberta | null;
  /** `id` do elemento que a tela acende neste passo. */
  alvo: string;
}

/** A terra mais fácil de atacar, para a primeira batalha. */
export function alvoFacil(game: GameState): JanelaAberta | null {
  const terra = hasWorld(game) ? alvoDoTutorial(game) : null;
  return terra ? { tipo: "terra", id: terra.id } : null;
}

export const LICOES: Record<Exclude<PassoTutorial, "fim">, Licao> = {
  trabalhar: {
    titulo: "Bota esse povo para trabalhar!",
    texto: `Bicho trabalhando gera Patacas a cada turno. Abra o Alojamento, ponha ${BALANCE.tutorial.trabalhando} no batente e olhe o número lá em cima.`,
    aba: "aldeia", janela: () => ({ tipo: "predio", id: "housing" }), alvo: "todos-trabalhando",
  },
  construir: {
    titulo: "Hora da obra!",
    texto: "Gaste as Patacas: toque na Fazenda e evolua. A seta verde mostra o que já dá para evoluir.",
    aba: "aldeia", janela: () => ({ tipo: "predio", id: "farm" }), alvo: "building-farm",
  },
  treinar: {
    titulo: "Treine um herói!",
    texto: "Quem luta são os seus seis heróis. Toque em um deles e treine a Força com Patacas. Comida treina Vida, e madeira treina Guarda.",
    aba: "aldeia", janela: () => ({ tipo: "heroi", quem: "galinha" }), alvo: "treinar-forca",
  },
  turno: {
    titulo: "Passe o turno!",
    texto: "Aqui ninguém espera relógio. Quando terminar suas ordens, passe o turno: a vila produz, a obra anda e os rivais jogam.",
    aba: null, janela: () => null, alvo: "passar-turno",
  },
  batalhar: {
    titulo: "Sua primeira batalha!",
    texto: "Já marquei o alvo mais fácil no mapa. Arrume os heróis nas casas azuis. Eles brigam sozinhos, e você tem gritos para soltar os superpoderes na hora certa.",
    aba: "mapa", janela: alvoFacil, alvo: "preparar",
  },
  diplomacia: {
    titulo: "Conheça os vizinhos",
    texto: "Terra conquistada, cofre cheio! Agora fale com um chefe: presente quebra o gelo, e aliado ajuda o bando nas lutas.",
    aba: "diplomacia", janela: () => null, alvo: "dip-title",
  },
};

const PASSOS = Object.keys(LICOES) as Array<keyof typeof LICOES>;

/** O elemento que a lição de agora acende, ou null com o tutorial acabado. */
export const alvoDoPasso = (passo: PassoTutorial): string | null => (passo === "fim" ? null : LICOES[passo].alvo);

/** Rola a janela aberta até um elemento. Espera um quadro: a janela pode ter acabado de abrir. */
export function mostrar(id: string) {
  const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: calmo ? "auto" : "smooth", block: "center" }));
}

export function GuiaDoTutorial({ game, ocupado, onMostrar, onTutorial }: {
  game: GameState;
  ocupado: boolean;
  /** Vai para a tela certa e abre a janela da lição. */
  onMostrar(aba: Aba | null, janela: JanelaAberta | null): void;
  onTutorial(ir: "proximo" | "pular"): void;
}) {
  const passo = passoAtual(game);
  if (passo === "fim") return null;
  const licao = LICOES[passo];
  const n = PASSOS.indexOf(passo) + 2; // o passo 1 foi dar nome à vila
  const trabalhando = SPECIES_IDS.reduce((soma, id) => soma + game.troops[id].working, 0);

  return (
    <aside className="wb-guia" aria-label="Tutorial" aria-live="polite">
      <span className="wb-guia-cara" aria-hidden="true"><RetratoDoBicho id="galinha" altura={92} /></span>
      <div>
        <p className="wb-guia-passo">Passo {n} de {PASSOS.length + 1}, com Cocó, a conselheira</p>
        <strong>{licao.titulo}</strong>
        <p className="wb-guia-texto">{licao.texto}</p>
        {passo === "trabalhar" && <p>Agora: {trabalhando} de {BALANCE.tutorial.trabalhando}.</p>}
        <div className="wb-linha">
          <button
            type="button"
            className="wb-btn forte"
            onClick={() => {
              onMostrar(licao.aba, licao.janela(game));
              window.setTimeout(() => mostrar(licao.alvo), 60); // espera a janela aparecer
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

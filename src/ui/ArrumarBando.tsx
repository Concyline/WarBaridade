import { useEffect, useMemo, useRef, useState } from "react";
import { criarCenaTabuleiro, type CenaTabuleiro } from "../canvas";
import { atributosDoHeroi, comHerois, nivelDoHeroi, premioDaLuta } from "../core/base";
import type { GameWithWorld } from "../core/diplomacy";
import { SPECIES_IDS, type SpeciesId } from "../core/game";
import { DUPLAS, HEROIS, parceiroDe } from "../core/herois";
import { bandoSugerido, inimigoEm, preparoEm, terraDaLuta, type LugarDoHeroi, type OndeLutar } from "../core/invasao";
import type { Acao } from "../core/jogada";
import { casaDoJogador, casasAoAlcance, criarLuta, emPe, escolherJogada, pecaEm, PLANOS, TODAS_AS_CASAS, type Plano } from "../core/tabuleiro";
import { amizadeDe, sonhoDe } from "../core/sonhos";
import { eVilao, SERVOS, VILOES, type CorpoId } from "../core/viloes";
import { getAi, getTerritory, JOGADOR, pactBetween } from "../core/world";
import { Custo } from "./Icone";
import { Rosto } from "./Rosto";
import { TERRENOS } from "./textos";
import "./cenas.css";
import "./jogo.css";
import "./tabuleiro.css";

export const NOME_DO_PLANO: Record<Plano, { nome: string; faz: string }> = {
  avancar: { nome: "Avançar", faz: "Vai até o melhor alvo e bate." },
  proteger: { nome: "Proteger", faz: "Fica perto da casa dele e apanha menos." },
  flanquear: { nome: "Flanquear", faz: "Anda uma casa a mais e procura o arqueiro e o capitão." },
};

interface Props {
  mundo: GameWithWorld;
  onde: OndeLutar;
  ocupado: boolean;
  /** Primeira batalha: explica o que fazer aqui. */
  tutorial: boolean;
  onBack(): void;
  onBattle(acao: Acao): Promise<void>;
}

/** Antes da luta: quem vai, em que casa e com que plano. As setas mostram quem cada inimigo vai procurar. */
export function ArrumarBando({ mundo, onde, ocupado, tutorial, onBack, onBattle }: Props) {
  const terra = useMemo(() => terraDaLuta(mundo, onde), [mundo, onde]);
  const preparo = useMemo(() => preparoEm(mundo, onde), [mundo, onde]);
  const [bando, setBando] = useState<LugarDoHeroi[]>(() => bandoSugerido(mundo, terra, preparo.vagas));
  const [escolhido, setEscolhido] = useState<SpeciesId | null>(null);
  /** Inimigo que a pessoa tocou para espiar. */
  const [espiado, setEspiado] = useState<string | null>(null);

  const luta = useMemo(
    () => criarLuta(terra, bando.map((m) => ({ ...m, reforco: preparo.reforcos[m.heroi] })), preparo.opcoes),
    [terra, bando, preparo],
  );
  const t = getTerritory(mundo.world, onde.territorio);
  const contra = inimigoEm(mundo, onde);
  const chefe = contra === null ? null : getAi(mundo.world, contra);
  const { herois } = comHerois(mundo);
  const meu = bando.find((m) => m.heroi === escolhido);
  const inimigo = luta.pecas.find((p) => p.id === espiado);
  const alvoDele = inimigo && escolherJogada(luta, inimigo)?.alvo;
  const surpresa = onde.marcha === null && chefe && pactBetween(mundo.world, chefe.id, JOGADOR)?.tipo !== "guerra";
  const cheio = bando.length >= preparo.vagas;
  const vaiJunto = (id: SpeciesId) => bando.some((m) => m.heroi === id);
  const duplas = Object.values(DUPLAS).filter((d) => d.herois.every(vaiJunto));

  const escolher = (heroi: SpeciesId | null) => {
    setEscolhido(heroi);
    setEspiado(null);
  };

  function chamar(heroi: SpeciesId, casa = bandoSugerido(mundo, terra, SPECIES_IDS.length).find((m) => m.heroi === heroi)!.casa) {
    const livres = TODAS_AS_CASAS.filter((c) => casaDoJogador(terra, c) && !bando.some((m) => m.casa === c));
    setBando([...bando, { heroi, casa: livres.includes(casa) ? casa : livres[0]!, plano: heroi === "lobo" ? "flanquear" : "avancar" }]);
    escolher(heroi);
  }

  function tocar(casa: number) {
    const peca = pecaEm(luta, casa);
    if (peca?.time === "inimigo") {
      setEscolhido(null);
      return setEspiado(peca.id === espiado ? null : peca.id);
    }
    const dono = bando.find((m) => m.casa === casa);
    // Tocar num amigo com outro já escolhido troca os dois de lugar.
    if (dono && meu && dono !== meu) return setBando(bando.map((m) => (m === dono ? { ...m, casa: meu.casa } : m === meu ? { ...m, casa } : m)));
    if (dono) return escolher(dono.heroi === escolhido ? null : dono.heroi);
    if (!escolhido || !casaDoJogador(terra, casa)) return;
    if (meu) setBando(bando.map((m) => (m === meu ? { ...m, casa } : m)));
    else if (!cheio) chamar(escolhido, casa);
  }

  const canvas = useRef<HTMLCanvasElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const cena = useRef<CenaTabuleiro | null>(null);
  const primeira = useRef({ luta, terreno: t.terreno });
  const aoTocar = useRef(tocar);
  useEffect(() => { aoTocar.current = tocar; });
  useEffect(() => {
    const nova = criarCenaTabuleiro(canvas.current!, primeira.current.luta, {
      terreno: primeira.current.terreno, rolagem: caixa.current, aoTocar: (casa) => aoTocar.current(casa),
    });
    cena.current = nova;
    return () => {
      nova.destruir();
      cena.current = null;
    };
  }, []);
  useEffect(() => {
    const peca = luta.pecas.find((p) => (espiado ? p.id === espiado : p.time === "jogador" && p.especie === escolhido));
    cena.current?.mostrar(luta, {
      setas: emPe(luta, "inimigo").flatMap((p) => {
        const j = espiado && espiado !== p.id ? null : escolherJogada(luta, p);
        return j ? [{ de: p.casa, para: j.alvo.casa, bate: j.bate }] : [];
      }),
      escolhida: peca?.casa ?? null,
      alcance: peca ? [...casasAoAlcance(luta, peca).keys()] : [],
      porNoCampo: escolhido !== null,
    });
  }, [luta, escolhido, espiado]);

  // A tela cobre o jogo inteiro: a página de trás não rola junto.
  useEffect(() => {
    document.documentElement.classList.add("wb-tela-cheia");
    return () => document.documentElement.classList.remove("wb-tela-cheia");
  }, []);

  const botaoDeLutar = (
    <button
      type="button" id="lutar" className="wb-btn forte grande" disabled={ocupado || bando.length === 0}
      onClick={() => void onBattle(onde.marcha === null
        ? { tipo: "atacar", territorio: onde.territorio, bando }
        : { tipo: "defender", marcha: onde.marcha, bando })}
    >
      {onde.marcha === null ? "Atacar!" : "Defender!"}
    </button>
  );

  return (
    <section className="wb-arrumar" aria-labelledby="prep-title">
      <header className="wb-arrumar-topo">
        <button type="button" className="wb-btn" onClick={onBack}>← Mapa</button>
        <div>
          <h2 id="prep-title">{onde.marcha === null ? `Atacar ${t.nome}` : `Defender ${t.nome}`}</h2>
          <p>
            {chefe ? chefe.vila : "Bichos da região"} · {TERRENOS[t.terreno].nome} · <span className="wb-estrelinhas" role="img" aria-label={`dificuldade ${t.nivel} de 5`}>{"★".repeat(t.nivel)}{"☆".repeat(5 - t.nivel)}</span>
          </p>
        </div>
      </header>

      <div className="wb-arrumar-corpo">
        <div className="wb-moldura">
          <div className="wb-rola" ref={caixa}>
            <div className="cena wb-campo-de-luta">
              <canvas ref={canvas} role="img" aria-label="Campo da luta. Seu bando fica nas casas azuis, à esquerda, e as setas mostram quem cada inimigo vai procurar primeiro." />
            </div>
          </div>
        </div>

        <div className="wb-arrumar-lado">
          <p className="wb-dica"><Rosto id="galinha" /><span>{tutorial ? "O bando já se arrumou sozinho. Toque num herói e depois numa casa azul para mudar, ou vá direto para a luta!" : terra.dica}</span></p>
          <h3>Seu bando <small>{bando.length} de {preparo.vagas}</small></h3>
          <div className="wb-cartas">
            {SPECIES_IDS.map((id) => {
              const vai = bando.find((m) => m.heroi === id);
              return (
                <button
                  key={id} type="button" className={`wb-carta${vai ? " vai" : ""}${id === escolhido ? " escolhida" : ""}`}
                  aria-pressed={id === escolhido} onClick={() => escolher(id === escolhido ? null : id)}
                >
                  <Rosto id={id} />
                  {vai && vaiJunto(parceiroDe(id)) && <span className="wb-coracao" role="img" aria-label="vai com a dupla">♥</span>}
                  <strong>{HEROIS[id].nome}</strong>
                  <small>Nv {nivelDoHeroi(herois[id])} · {vai ? NOME_DO_PLANO[vai.plano].nome : "na vila"}</small>
                </button>
              );
            })}
          </div>

          <div className="wb-detalhe">
            {inimigo ? (
              <p>
                <strong>{inimigo.nome}</strong>: vida {inimigo.vidaMax}, força {Math.round(inimigo.forca)}.
                {" "}{alvoDele ? `Vai primeiro em ${alvoDele.nome}.` : ""}{inimigo.capitao && " É quem manda: derrube ele e os outros perdem a coragem!"}
                {inimigo.corpo && oQueFaz(inimigo.corpo).map((x) => <span key={x.nome} className="wb-truque"><b>{x.nome}:</b> {x.faz}.</span>)}
              </p>
            ) : escolhido ? (
              <>
                <p><strong>{HEROIS[escolhido].papel}.</strong> Vida {atributosDoHeroi(escolhido, herois[escolhido]).vida}, força {atributosDoHeroi(escolhido, herois[escolhido]).forca}.
                  {sonhoDe(mundo, escolhido).realizado && ` ★ Com o sonho realizado, ${HEROIS[escolhido].premio}.`}</p>
                {meu ? (
                  <>
                    <div className="wb-linha">
                      <span className="wb-nota">Toque numa casa azul para mudar.</span>
                      <button type="button" className="wb-btn" onClick={() => setBando(bando.filter((m) => m !== meu))}>Deixar na vila</button>
                    </div>
                    <Planos atual={meu.plano} onPlano={(plano) => setBando(bando.map((m) => (m === meu ? { ...m, plano } : m)))} />
                  </>
                ) : (
                  <button type="button" className="wb-btn forte" disabled={cheio} onClick={() => chamar(escolhido)}>
                    {cheio ? "Bando cheio: tire alguém antes" : "Chamar para a luta"}
                  </button>
                )}
              </>
            ) : <p>As setas mostram o primeiro alvo de cada inimigo. Toque num herói para trocar o lugar ou o plano, ou num inimigo para espiar.</p>}
          </div>

          {duplas.map((d) => (
            <p key={d.id} className="wb-dupla-vai"><span aria-hidden="true">♥</span> <strong>{d.nome}:</strong> se {d.herois.map((h) => HEROIS[h].nome).join(" e ")} baterem no mesmo inimigo na mesma rodada, o segundo golpe sai {Math.round((amizadeDe(mundo, d.id).golpe - 1) * 100)}% mais forte.</p>
          ))}
          {preparo.avisos.length > 0 && <ul className="wb-avisos-da-luta">{preparo.avisos.map((a) => <li key={a}>{a}</li>)}</ul>}
          {surpresa && (
            <p className="wb-cuidado">Atacar sem declarar guerra a {chefe.vila} derruba sua reputação. Se preferir, declare guerra antes, na Diplomacia.</p>
          )}
          <div className="wb-arrumar-pe">
            <p>Se vencer: <Custo custo={premioDaLuta(mundo, { saque: t.saque, dono: contra }, true)} /></p>
            {botaoDeLutar}
          </div>
        </div>
      </div>
    </section>
  );
}

/** O truque do servo, ou o jeito e a habilidade do vilão. */
const oQueFaz = (corpo: CorpoId) => (eVilao(corpo) ? [VILOES[corpo].jeito, VILOES[corpo].poder] : [SERVOS[corpo].truque]);

/** Os três planos, com o que cada um faz. */
export function Planos({ atual, onPlano, problema }: { atual: Plano; onPlano(plano: Plano): void; problema?(plano: Plano): string | null }) {
  return (
    <div className="wb-planos" role="group" aria-label="Plano">
      {PLANOS.map((p) => {
        const nao = p === atual ? null : problema?.(p) ?? null;
        return (
          <button key={p} type="button" className={`wb-plano${atual === p ? " atual" : ""}`} aria-pressed={atual === p} disabled={nao !== null} title={nao ?? undefined} onClick={() => onPlano(p)}>
            <strong>{NOME_DO_PLANO[p].nome}</strong>
            <small>{NOME_DO_PLANO[p].faz}</small>
          </button>
        );
      })}
    </div>
  );
}

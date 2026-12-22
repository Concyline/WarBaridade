import { useEffect, useMemo, useRef, useState } from "react";
import { criarCenaTabuleiro, type CenaTabuleiro } from "../canvas";
import { nivelDoHeroi, premioDaLuta, comHerois } from "../core/base";
import type { GameWithWorld } from "../core/diplomacy";
import { SPECIES_IDS, type SpeciesId } from "../core/game";
import { HEROIS } from "../core/herois";
import { bandoSugerido, inimigoEm, preparoEm, terraDaLuta, type LugarDoHeroi, type OndeLutar } from "../core/invasao";
import type { Acao } from "../core/jogada";
import { casaDoJogador, casasAoAlcance, criarLuta, emPe, escolherJogada, PLANOS, type Plano } from "../core/tabuleiro";
import { getAi, getTerritory, JOGADOR, pactBetween } from "../core/world";
import { Custo } from "./Icone";
import { RetratoDoBicho } from "./RetratoDoBicho";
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

  const luta = useMemo(
    () => criarLuta(terra, bando.map((m) => ({ ...m, reforco: preparo.reforcos[m.heroi] })), preparo.opcoes),
    [terra, bando, preparo],
  );
  const t = getTerritory(mundo.world, onde.territorio);
  const contra = inimigoEm(mundo, onde);
  const chefe = contra === null ? null : getAi(mundo.world, contra);
  const { herois } = comHerois(mundo);
  const meu = bando.find((m) => m.heroi === escolhido);
  const surpresa = onde.marcha === null && chefe && pactBetween(mundo.world, chefe.id, JOGADOR)?.tipo !== "guerra";

  const livres = Array.from({ length: 77 }, (_, casa) => casa)
    .filter((casa) => casaDoJogador(terra, casa) && !bando.some((m) => m.casa === casa));

  function chamar(heroi: SpeciesId, casa = bandoSugerido(mundo, terra, SPECIES_IDS.length).find((m) => m.heroi === heroi)!.casa) {
    const lugar = livres.includes(casa) ? casa : livres[0]!;
    setBando([...bando, { heroi, casa: lugar, plano: heroi === "lobo" ? "flanquear" : "avancar" }]);
    setEscolhido(heroi);
  }

  function tocar(casa: number) {
    const dono = bando.find((m) => m.casa === casa);
    if (dono) return setEscolhido(dono.heroi === escolhido ? null : dono.heroi);
    if (!escolhido || !casaDoJogador(terra, casa)) return;
    if (meu) setBando(bando.map((m) => (m.heroi === escolhido ? { ...m, casa } : m)));
    else if (bando.length < preparo.vagas) chamar(escolhido, casa);
  }

  const canvas = useRef<HTMLCanvasElement>(null);
  const cena = useRef<CenaTabuleiro | null>(null);
  const primeira = useRef(luta);
  const aoTocar = useRef(tocar);
  useEffect(() => { aoTocar.current = tocar; });
  useEffect(() => {
    const nova = criarCenaTabuleiro(canvas.current!, primeira.current, { aoTocar: (casa) => aoTocar.current(casa) });
    cena.current = nova;
    return () => {
      nova.destruir();
      cena.current = null;
    };
  }, []);
  useEffect(() => {
    const peca = luta.pecas.find((p) => p.time === "jogador" && p.especie === escolhido);
    cena.current?.mostrar(luta, {
      setas: emPe(luta, "inimigo").flatMap((p) => {
        const j = escolherJogada(luta, p);
        return j ? [{ de: p.casa, para: j.alvo.casa, bate: j.bate }] : [];
      }),
      escolhida: peca?.casa ?? null,
      alcance: peca ? [...casasAoAlcance(luta, peca).keys()] : [],
    });
  }, [luta, escolhido]);

  return (
    <section className="wb-cartao wb-arrumar" aria-labelledby="prep-title">
      <div className="wb-linha">
        <button type="button" className="wb-btn" onClick={onBack}>← Voltar ao mapa</button>
        <h2 id="prep-title">{onde.marcha === null ? `Atacar ${t.nome}` : `Defender ${t.nome}`}</h2>
      </div>
      {tutorial && <p className="wb-cuidado">O bando já se arrumou sozinho. Toque num herói e depois numa casa azul para mudar, ou vá direto para a luta!</p>}
      <p><strong>{chefe ? chefe.vila : "Bichos da região"}, dificuldade {t.nivel} de 5.</strong> {terra.dica}</p>

      <div className="wb-arrumar-campo">
        <div className="cena cena-tabuleiro">
          <canvas ref={canvas} role="img" aria-label="Campo da luta. Seu bando fica nas casas azuis, e as setas mostram quem cada inimigo vai procurar primeiro." />
        </div>
        <div className="wb-arrumar-lado">
          <h3>Seu bando <small>{bando.length} de {preparo.vagas}</small></h3>
          <div className="wb-bando">
            {SPECIES_IDS.map((id) => {
              const vai = bando.some((m) => m.heroi === id);
              return (
                <button
                  key={id} type="button" className={`wb-heroi${vai ? " vai" : ""}${id === escolhido ? " escolhido" : ""}`}
                  aria-pressed={id === escolhido} onClick={() => setEscolhido(id === escolhido ? null : id)}
                >
                  <RetratoDoBicho id={id} altura={44} />
                  <span><strong>{HEROIS[id].nome}</strong><small>nível {nivelDoHeroi(herois[id])}{vai ? "" : " · ficou na vila"}</small></span>
                </button>
              );
            })}
          </div>
          {escolhido ? (
            <div className="wb-plano">
              <p><strong>{HEROIS[escolhido].papel}.</strong> {HEROIS[escolhido].poder}: {HEROIS[escolhido].poderFaz}.</p>
              {meu ? (
                <>
                  <div className="wb-planos" role="group" aria-label="Plano">
                    {PLANOS.map((p) => (
                      <button key={p} type="button" className={`wb-btn${meu.plano === p ? " forte" : ""}`} aria-pressed={meu.plano === p}
                        onClick={() => setBando(bando.map((m) => (m.heroi === escolhido ? { ...m, plano: p } : m)))}>
                        {NOME_DO_PLANO[p].nome}
                      </button>
                    ))}
                  </div>
                  <p className="wb-nota">{NOME_DO_PLANO[meu.plano].faz} Toque numa casa azul para mudar de lugar.</p>
                  <button type="button" className="wb-btn" onClick={() => setBando(bando.filter((m) => m.heroi !== escolhido))}>Deixar na vila</button>
                </>
              ) : (
                <button type="button" className="wb-btn forte" disabled={bando.length >= preparo.vagas} onClick={() => chamar(escolhido)}>
                  {bando.length >= preparo.vagas ? "Bando cheio: tire alguém antes" : "Chamar para a luta"}
                </button>
              )}
            </div>
          ) : <p className="wb-nota">Toque num herói para ver o plano e mudar de casa. As setas vermelhas são o primeiro alvo de cada inimigo.</p>}
        </div>
      </div>

      {preparo.avisos.length > 0 && <ul className="wb-nota">{preparo.avisos.map((a) => <li key={a}>{a}</li>)}</ul>}
      <p>
        <strong>Se vencer:</strong> <Custo custo={premioDaLuta(mundo, { saque: t.saque, dono: contra }, true)} />{" "}
        {onde.marcha === null ? "e a terra é sua." : "e a terra continua sua."} <span className="wb-nota">{TERRENOS[t.terreno].nome}.</span>
      </p>
      {surpresa && (
        <p className="wb-cuidado">
          Atacar sem declarar guerra a {chefe.vila} derruba sua reputação. Se preferir, declare guerra antes, na Diplomacia.
        </p>
      )}
      <button
        type="button" id="lutar" className="wb-btn forte grande" disabled={ocupado || bando.length === 0}
        onClick={() => void onBattle(onde.marcha === null
          ? { tipo: "atacar", territorio: onde.territorio, bando }
          : { tipo: "defender", marcha: onde.marcha, bando })}
      >
        {onde.marcha === null ? "Atacar!" : "Defender a terra!"}
      </button>
    </section>
  );
}

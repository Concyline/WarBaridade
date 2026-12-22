import { useCallback, useEffect, useRef, useState } from "react";
import { criarCenaMapa, type CenaMapa } from "../canvas";
import { attackStatus, prepareAttack, prepareDefense } from "../core/ai";
import { BALANCE } from "../core/balance";
import { deFolga, prontosPara } from "../core/descanso";
import { troopSlots, type Lado, type Tropa } from "../core/battle";
import { askAllies, type GameWithWorld } from "../core/diplomacy";
import { SPECIES, SPECIES_IDS } from "../core/game";
import { alvoDoTutorial, preverRisco, type Acao, type Risco } from "../core/jogada";
import { dayOrNight, getAi, getTerritory, JOGADOR, pactBetween, relation, type Marcha, type Territorio } from "../core/world";
import { costSummary, duracao, listarTropa, RELACOES, TERRENOS } from "./textos";
import { ajustarMarcha, marchaSugerida, maximoNaMarcha, VAGAS } from "./treino";
import type { Jogo } from "./useJogo";
import { Custo } from "./Icone";
import { RetratoDoBicho } from "./RetratoDoBicho";
import "./cenas.css";
import "./jogo.css";

interface Props {
  jogo: Jogo;
  /** Primeira batalha: já escolhe o alvo mais fácil. */
  tutorial: boolean;
  onBattle(acao: Acao): Promise<void>;
  jogada(acao: Acao): Promise<unknown>;
  onDiplomacia(): void;
}

type Plano = { territorio: string; marcha: number | null };

export function MapaDeGuerra({ jogo, tutorial, onBattle, jogada, onDiplomacia }: Props) {
  // Mapa e turnos vêm do estado confirmado; a tropa, do estado que anda (treino que acabou de sair).
  const mundo = jogo.game as GameWithWorld;
  const vivo = { ...mundo, troops: jogo.vivo.troops, folgas: jogo.vivo.folgas };
  const facil = tutorial ? (alvoDoTutorial(mundo)?.id ?? null) : null;
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [plano, setPlano] = useState<Plano | null>(null);
  const alvo = escolhido ?? facil;

  const escolher = useCallback((id: string | null) => setEscolhido(id), []);
  const marcha = plano?.marcha == null ? undefined : mundo.world.marchas.find((m) => m.id === plano.marcha);

  // O mundo pode mudar com a tela aberta: marcha que voltou para casa ou terra que virou de aliado.
  const planoVale = plano && (plano.marcha === null ? attackStatus(mundo, plano.territorio) === null : marcha !== undefined);
  if (plano && planoVale) {
    return (
      <Preparacao
        jogo={jogo}
        mundo={vivo}
        territorio={getTerritory(mundo.world, plano.territorio)}
        marcha={marcha}
        tutorial={tutorial}
        onBack={() => setPlano(null)}
        onBattle={onBattle}
      />
    );
  }

  return (
    <section className="wb-tela" aria-labelledby="map-title">
      <h2 id="map-title">Mapa de guerra</h2>
      {mundo.world.marchas.map((m) => (
        <div className="wb-alerta" role="alert" key={m.id}>
          <p>
            <strong>{getAi(mundo.world, m.ia).vila} marcha contra {getTerritory(mundo.world, m.alvo).nome}!</strong>{" "}
            Chega em {emMinutos(m.chegaNoTurno - mundo.world.turno)}. Sem você, a tropa pronta defende sozinha.
          </p>
          <button type="button" className="wb-btn forte" onClick={() => setPlano({ territorio: m.alvo, marcha: m.id })}>Defender</button>
        </div>
      ))}
      <Mapa mundo={mundo} alvo={alvo} onPick={escolher} />
      <label className="cena-lista">
        Território
        <select value={alvo ?? ""} onChange={(event) => escolher(event.target.value || null)}>
          <option value="">Toque no mapa ou escolha aqui</option>
          {mundo.world.territorios.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
        </select>
      </label>
      {alvo && (
        <Ficha
          mundo={mundo}
          territorio={getTerritory(mundo.world, alvo)}
          destaque={alvo === facil}
          onPrepare={() => setPlano({ territorio: alvo, marcha: null })}
          onDiplomacia={onDiplomacia}
          ocupado={jogo.ocupado}
          onGuarda={() => void jogada({ tipo: "chamarGuarda", territorio: alvo })}
        />
      )}
    </section>
  );
}

const emMinutos = (turnos: number) => `até ${Math.max(1, turnos) * BALANCE.mundo.turnoMin} min`;

function Mapa({ mundo, alvo, onPick }: { mundo: GameWithWorld; alvo: string | null; onPick(id: string | null): void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cena = useRef<CenaMapa | null>(null);
  const primeiro = useRef(mundo);

  useEffect(() => {
    const nova = criarCenaMapa(canvas.current!, primeiro.current, { aoEscolher: onPick });
    cena.current = nova;
    return () => {
      nova.destruir();
      cena.current = null;
    };
  }, [onPick]);
  useEffect(() => cena.current?.atualizar(mundo), [mundo]);
  useEffect(() => cena.current?.escolher(alvo), [alvo]);

  return (
    <div className="cena cena-mapa">
      <canvas ref={canvas} role="img" aria-label="Mapa dos territórios. A lista abaixo tem os mesmos lugares." />
    </div>
  );
}

function Ficha({ mundo, territorio: t, destaque, ocupado, onPrepare, onGuarda, onDiplomacia }: {
  mundo: GameWithWorld;
  territorio: Territorio;
  destaque: boolean;
  ocupado: boolean;
  onPrepare(): void;
  /** Traz a guarda de uma terra sua para a vila. */
  onGuarda(): void;
  onDiplomacia(): void;
}) {
  const motivo = attackStatus(mundo, t.id);
  const daIa = t.dono !== null && t.dono !== JOGADOR ? getAi(mundo.world, t.dono) : null;
  const guarda = listarTropa(t.guarnicao);
  return (
    <article className="cena-ficha" aria-live="polite">
      <Fileira tropa={t.guarnicao} />
      <div>
      <h3>{t.nome}</h3>
      <p>
        {t.dono === JOGADOR ? "É seu" : daIa ? `Dono: ${daIa.vila} (${RELACOES[relation(mundo.world, daIa.id)]})` : "Terra sem dono"}
        {" · "}{TERRENOS[t.terreno].nome}
        {!t.capital && ` · Dificuldade ${t.nivel} de 5`}
      </p>
      {guarda && <p><strong>De guarda:</strong> {guarda}</p>}
      {!t.capital && t.dono !== JOGADOR && <p><strong>Saque:</strong> <Custo custo={t.saque} /></p>}
      {!t.capital && <p><strong>Produz por minuto:</strong> <Custo custo={t.bonus} /></p>}
      {motivo ? <p><strong>{motivo}</strong></p> : (
        <button type="button" id="preparar" className={`wb-btn forte${destaque ? " wb-alvo" : ""}`} onClick={onPrepare}>Preparar ataque</button>
      )}
      {t.dono === JOGADOR && guarda && (
        <>
          <p className="wb-nota">Eles não couberam no Alojamento. Aqui não comem da vila e ajudam a defender a terra.</p>
          <button type="button" className="wb-btn" disabled={ocupado} onClick={onGuarda}>Chamar a guarda para a vila</button>
        </>
      )}
      {daIa && <button type="button" className="wb-btn" onClick={onDiplomacia}>Conversar com {daIa.chefe}</button>}
      </div>
    </article>
  );
}

/** A tropa desenhada, com o número de cada um. O texto ao lado diz a mesma coisa. */
function Fileira({ tropa, virado = false }: { tropa: Tropa; virado?: boolean }) {
  const ids = SPECIES_IDS.filter((id) => (tropa[id] ?? 0) > 0);
  if (ids.length === 0) return null;
  return (
    <div className="cena-tropa" aria-hidden="true">
      {ids.map((id) => <span key={id}><RetratoDoBicho id={id} altura={84} virado={virado} /><b>{tropa[id]}</b></span>)}
    </div>
  );
}

// ───────────────────────────── Preparação de batalha ─────────────────────────────

const RISCOS: Record<Risco, { nome: string; frase: string }> = {
  facil: { nome: "Fácil", frase: "Dá até para levar um lanche." },
  equilibrado: { nome: "Equilibrado", frase: "Quem usar o superpoder na hora certa leva." },
  perigoso: { nome: "Perigoso", frase: "Só com um plano muito maluco. Ou mais bichos." },
};

function Preparacao({ jogo, mundo, territorio: t, marcha: contra, tutorial, onBack, onBattle }: {
  jogo: Jogo;
  mundo: GameWithWorld;
  territorio: Territorio;
  marcha: Marcha | undefined;
  tutorial: boolean;
  onBack(): void;
  onBattle(acao: Acao): Promise<void>;
}) {
  const [escolha, setEscolha] = useState<Tropa | null>(null);
  const lado: Lado = contra ? "defesa" : "ataque";
  const marcha = ajustarMarcha(mundo, escolha ?? marchaSugerida(mundo, lado), lado);
  const vagas = troopSlots(marcha);
  const prontos = prontosPara(mundo, lado);
  const fora = SPECIES_IDS.some((id) => mundo.troops[id].working > 0 || mundo.troops[id].standbyMode === "reserve");
  const agora = jogo.agora().getTime();
  const folgas = SPECIES.flatMap((s) => (["trocou", ...(contra ? [] : ["lutou" as const])] as const).flatMap((motivo) => {
    const f = deFolga(mundo, s.id, motivo);
    return f.ate === null || f.quantos === 0 ? []
      : [`${f.quantos} ${s.name} ${motivo === "lutou" ? "descansando do último ataque" : "procurando o elmo"}: ${duracao(Date.parse(f.ate) - agora)}`];
  }));

  const respostas = vagas === 0 ? [] : contra
    ? askAllies(mundo, { tipo: "defesa", marchaId: contra.id })
    : askAllies(mundo, { tipo: "ataque", territorioId: t.id, enviados: marcha });
  const reforcos = respostas.flatMap((r) => r.reforco ?? []);
  const batalha = vagas === 0 ? null : contra
    ? prepareDefense(mundo, contra.id, marcha, reforcos)
    : prepareAttack(mundo, t.id, marcha, reforcos);
  const previsao = batalha && preverRisco(batalha, lado);
  const noite = dayOrNight(mundo.world) === "noite";
  const dono = t.dono !== null && t.dono !== JOGADOR ? getAi(mundo.world, t.dono) : null;
  const surpresa = !contra && dono && pactBetween(mundo.world, dono.id, JOGADOR)?.tipo !== "guerra";

  const chamarTodos = () => {
    jogo.alocar(Object.fromEntries(SPECIES_IDS.map((id) => [id, { working: 0, standbyMode: "ready" as const }])));
    setEscolha(null);
  };

  return (
    <section className="wb-cartao wb-preparo" aria-labelledby="prep-title">
      <button type="button" className="wb-btn" onClick={onBack}>← Voltar ao mapa</button>
      <h2 id="prep-title">{contra ? `Defender ${t.nome}` : `Atacar ${t.nome}`}</h2>
      <p><strong>{TERRENOS[t.terreno].nome}, {noite ? "de noite" : "de dia"}.</strong> {TERRENOS[t.terreno].dica} {noite ? "A Coruja está acordadíssima." : "A Coruja está caindo de sono."}</p>

      <div className="wb-colunas">
        <section>
          <h3>Quem vai? <small>{vagas} de {VAGAS} vagas</small></h3>
          {SPECIES.filter((s) => prontos[s.id] > 0).map((s) => {
            const n = marcha[s.id] ?? 0;
            const mudar = (valor: number) => setEscolha({ ...marcha, [s.id]: valor });
            return (
              <div className="cena-escolha" key={s.id}>
                <RetratoDoBicho id={s.id} altura={50} />
                <span>{s.name} <small>{prontos[s.id]} {prontos[s.id] === 1 ? "pronto" : "prontos"}</small></span>
                <button type="button" aria-label={`Menos ${s.name}`} disabled={n === 0} onClick={() => mudar(n - 1)}>−</button>
                <strong>{n}</strong>
                <button type="button" aria-label={`Mais ${s.name}`} disabled={n >= maximoNaMarcha(mundo, marcha, s.id, lado)} onClick={() => mudar(n + 1)}>+</button>
              </div>
            );
          })}
          {vagas === 0 && <p>Ninguém escolhido ainda.</p>}
          {fora && (
            <>
              <button type="button" className="wb-btn" onClick={chamarTodos}>Chamar todo mundo do trabalho</button>
              <p className="wb-nota">
                Quem sai do trabalho para de produzir na hora
                {tutorial ? "." : ` e demora ${BALANCE.descanso.largarTrabalhoMin} min para ficar pronto.`}
              </p>
            </>
          )}
          {folgas.length > 0 && <ul className="wb-nota">{folgas.map((f) => <li key={f}>{f}</li>)}</ul>}
          {!contra && <p className="wb-nota">Quem ataca descansa {BALANCE.descanso.depoisDoAtaqueMin} min antes do próximo ataque. Enquanto isso, pode trabalhar e defender.</p>}
        </section>

        <section>
          <h3>Do outro lado</h3>
          <Fileira tropa={contra ? contra.tropa : t.guarnicao} virado />
          <p>{listarTropa(contra ? contra.tropa : t.guarnicao)}</p>
          {previsao ? (
            <div className={`wb-risco ${previsao.risco}`} role="status">
              <strong>{RISCOS[previsao.risco].nome}</strong>
              <span>{RISCOS[previsao.risco].frase}</span>
              <div className="wb-balanca" aria-hidden="true">
                <i style={{ flexGrow: previsao.minhaForca }} /><i style={{ flexGrow: previsao.forcaDeles }} />
              </div>
              <small>Sua força {previsao.minhaForca} · força deles {previsao.forcaDeles}</small>
            </div>
          ) : <p>Escolha a tropa para ver o risco.</p>}
          {batalha?.opcoes.envergonhados?.includes(lado) && <p>Sua tropa ainda está com vergonha da última vez.</p>}
          {batalha?.opcoes.famintos?.includes(lado) && (
            <p className="wb-cuidado">A comida acabou: de barriga vazia, a tropa luta {Math.round((1 - BALANCE.descanso.fomeForca) * 100)}% mais fraca.</p>
          )}
          {contra && listarTropa(t.guarnicao) && <p><strong>A guarda da terra ajuda:</strong> {listarTropa(t.guarnicao)}</p>}
          {respostas.map((r) => (
            <p key={r.ia}><strong>{getAi(mundo.world, r.ia).chefe}:</strong> “{r.fala}”{r.reforco && ` (${listarTropa(r.reforco.tropa)})`}</p>
          ))}
          {!contra && <p><strong>Se vencer:</strong> {costSummary(t.saque)}, e os sobreviventes mudam para o seu lado. Sem cama livre, ficam de guarda na terra.</p>}
          {surpresa && (
            <p className="wb-cuidado">
              Atacar sem declarar guerra a {dono.vila} derruba sua reputação. Se preferir, declare guerra antes, na Diplomacia.
            </p>
          )}
        </section>
      </div>

      <button
        type="button"
        id="lutar"
        className="wb-btn forte grande"
        disabled={vagas === 0 || jogo.ocupado}
        onClick={() => void onBattle(contra
          ? { tipo: "defender", marcha: contra.id, tropa: marcha }
          : { tipo: "atacar", territorio: t.id, tropa: marcha })}
      >
        {contra ? "Defender a terra!" : "Atacar!"}
      </button>
    </section>
  );
}

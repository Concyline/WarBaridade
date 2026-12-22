import { useEffect, useRef, useState } from "react";
import { audio } from "../audio/audio";
import type { EfeitoId } from "../audio/sons";
import { criarCenaTabuleiro, type CenaTabuleiro } from "../canvas";
import { COR_ESPECIE } from "../canvas/visual";
import type { SpeciesId } from "../core/game";
import { HEROIS } from "../core/herois";
import {
  emPe, gritar, PLANOS, problemaDoGrito, proximoLance, RODADAS, type EventoDoTabuleiro, type Grito, type GritoDado, type Luta,
} from "../core/tabuleiro";
import { NOME_DO_PLANO } from "./ArrumarBando";
import { RetratoDoBicho } from "./RetratoDoBicho";
import "./cenas.css";
import "./jogo.css";
import "./tabuleiro.css";

interface Props {
  /** A luta no ponto em que parou. Esta tela é quem a faz andar. */
  luta: Luta;
  lugar: string;
  /** Primeira batalha: para na segunda rodada e pede um grito. */
  ensinar: boolean;
  /** Conta ao servidor até onde a pessoa viu. */
  onMarcar(gritos: GritoDado[], lance: number): void;
  /** A luta acabou, ou a pessoa pulou. Quem dá o resultado oficial é o servidor. */
  onEnd(gritos: GritoDado[]): void;
}

/** De quanto em quanto tempo a luta conta onde está. Todo grito também conta na hora. */
const MARCAR_A_CADA_MS = 4_000;

function somDe(e: EventoDoTabuleiro): EfeitoId | null {
  switch (e.tipo) {
    case "golpe": return e.motivos.includes("casulo") ? "boing" : e.deLonge ? "flecha" : e.motivos.includes("abraco") ? "abraco" : "golpe";
    case "caiu": return "caiu";
    case "empurrado": return "boing";
    case "perdeuVez": return e.motivo === "medo" ? "panico" : e.motivo === "sono" ? "sono" : e.motivo === "mel" ? "comendo" : null;
    case "fim": return e.fim.venceu ? "vitoria" : "derrota";
    default: return null;
  }
}

export function LutaNoTabuleiro({ luta, lugar, ensinar, onMarcar, onEnd }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cena = useRef<CenaTabuleiro | null>(null);
  const fim = useRef(onEnd);
  const recado = useRef(onMarcar);
  /** Lido entre um lance e outro. */
  const parada = useRef(false);
  const licaoDada = useRef(!ensinar || luta.historico.length > 0);
  const [pausada, setPausada] = useState(false);
  const [rapida, setRapida] = useState(false);
  const [licao, setLicao] = useState(false);
  const [aberto, setAberto] = useState<SpeciesId | null>(null);
  const [, redesenhar] = useState(0);

  useEffect(() => {
    fim.current = onEnd;
    recado.current = onMarcar;
  }, [onEnd, onMarcar]);

  const parar = (sim: boolean) => {
    parada.current = sim;
    setPausada(sim);
  };

  useEffect(() => {
    let vivo = true;
    let marcado = luta.lances;
    const marcar = () => {
      if (luta.lances === marcado || luta.fim) return;
      marcado = luta.lances;
      recado.current([...luta.historico], luta.lances);
    };
    const nova = criarCenaTabuleiro(canvas.current!, luta, {
      aoContar: (e) => {
        const som = somDe(e);
        if (som) audio.efeito(som);
        const quem = e.tipo === "poder" ? luta.pecas.find((p) => p.id === e.peca) : undefined;
        if (quem) audio.especie(quem.especie);
      },
    });
    cena.current = nova;
    const espera = (ms: number) => new Promise((pronto) => window.setTimeout(pronto, ms));
    void (async () => {
      await espera(500); // dá tempo de olhar o campo (e o modo de desenvolvimento do React monta a tela duas vezes)
      while (vivo && !luta.fim) {
        if (parada.current) {
          await espera(80);
          continue;
        }
        const eventos = proximoLance(luta);
        redesenhar((n) => n + 1);
        await nova.contar(eventos, luta);
        if (vivo && !licaoDada.current && luta.rodada === 2 && !luta.fim) {
          licaoDada.current = true;
          setLicao(true);
          parada.current = true;
          setPausada(true);
        }
      }
      if (!vivo) return;
      await espera(900);
      if (vivo) fim.current([...luta.historico]);
    })();
    const diario = window.setInterval(marcar, MARCAR_A_CADA_MS);
    document.addEventListener("visibilitychange", marcar);
    return () => {
      vivo = false;
      window.clearInterval(diario);
      document.removeEventListener("visibilitychange", marcar);
      nova.destruir();
      cena.current = null;
    };
  }, [luta]);

  function grito(g: Grito) {
    if (!gritar(luta, g)) return void audio.efeito("negado");
    audio.especie(g.heroi);
    recado.current([...luta.historico], luta.lances);
    setAberto(null);
    if (licao) {
      setLicao(false);
      parar(false);
    }
    redesenhar((n) => n + 1);
  }

  const time = luta.pecas.filter((p) => p.time === "jogador");
  const vida = (qual: "jogador" | "inimigo") => {
    const lista = luta.pecas.filter((p) => p.time === qual);
    return lista.reduce((s, p) => s + p.vida, 0) / Math.max(1, lista.reduce((s, p) => s + p.vidaMax, 0));
  };
  const escolhido = aberto && time.find((p) => p.especie === aberto);

  return (
    <section className="wb-luta" aria-label={`Batalha em ${lugar}`}>
      <div className="wb-placar">
        <div className="wb-vida"><span>Seu bando ({emPe(luta, "jogador").length})</span><div><i style={{ width: `${vida("jogador") * 100}%` }} /></div></div>
        <p>{lugar}<small>Rodada {Math.max(1, luta.rodada)} de {RODADAS}</small></p>
        <div className="wb-vida rival"><span>Eles ({emPe(luta, "inimigo").length})</span><div><i style={{ width: `${vida("inimigo") * 100}%` }} /></div></div>
      </div>
      <div className="wb-arena">
        <div className="cena cena-batalha">
          <canvas ref={canvas} role="img" aria-label="A luta no campo. Os botões abaixo são os gritos do chefe." />
          {licao && (
            <div className="wb-licao" role="status">
              <strong>Agora é com você, chefe!</strong> Toque num herói e mande ele soltar o superpoder. São {luta.gritos} gritos por luta: guarde para a hora certa.
            </div>
          )}
        </div>
        {escolhido && (
          <div className="wb-grito-aberto">
            <GritoBotao luta={luta} grito={{ tipo: "poder", heroi: escolhido.especie }} forte onGrito={grito}>{HEROIS[escolhido.especie].poder}</GritoBotao>
            {PLANOS.filter((p) => p !== escolhido.plano).map((plano) => (
              <GritoBotao key={plano} luta={luta} grito={{ tipo: "plano", heroi: escolhido.especie, plano }} onGrito={grito}>{NOME_DO_PLANO[plano].nome}</GritoBotao>
            ))}
            <p className="wb-nota">{HEROIS[escolhido.especie].poderFaz[0]!.toUpperCase() + HEROIS[escolhido.especie].poderFaz.slice(1)}.</p>
          </div>
        )}
      </div>
      <div className="wb-gritos">
        {time.map((p) => {
          const { nome, poder } = HEROIS[p.especie];
          const pronto = problemaDoGrito(luta, { tipo: "poder", heroi: p.especie }) === null;
          return (
            <button
              key={p.id} type="button" className={`wb-poder${pronto ? " pronto" : ""}${aberto === p.especie ? " aberto" : ""}`}
              style={{ "--especie": COR_ESPECIE[p.especie], "--carga": `${Math.round((p.vida / p.vidaMax) * 100)}%` } as React.CSSProperties}
              disabled={!p.vida || luta.fim !== null} aria-expanded={aberto === p.especie} onClick={() => setAberto(aberto === p.especie ? null : p.especie)}
            >
              <span className="wb-poder-cara"><span><RetratoDoBicho id={p.especie} altura={52} /></span></span>
              <span><strong>{nome}</strong><small>{!p.vida ? "vendo estrelas" : p.usouPoder ? "já usou o poder" : p.chamado ? "ouviu o grito!" : poder}</small></span>
            </button>
          );
        })}
      </div>
      <p className="wb-nota">{luta.gritos > 0 ? `Gritos do chefe: ${luta.gritos}. Toque num herói.` : "O chefe ficou sem voz. Agora é com eles!"}</p>
      <div className="wb-linha centro">
        <button type="button" className="wb-btn" disabled={licao} onClick={() => parar(!pausada)}>{pausada ? "Continuar" : "Pausar"}</button>
        <button type="button" className="wb-btn" aria-pressed={rapida} onClick={() => {
          setRapida(!rapida);
          cena.current?.velocidade(rapida ? 1 : 2);
        }}>{rapida ? "Mais devagar" : "Mais rápido"}</button>
        <button type="button" className="wb-btn" onClick={() => fim.current([...luta.historico])}>Pular para o fim</button>
      </div>
    </section>
  );
}

function GritoBotao({ luta, grito, forte, onGrito, children }: { luta: Luta; grito: Grito; forte?: boolean; onGrito(g: Grito): void; children: string }) {
  const problema = problemaDoGrito(luta, grito);
  return <button type="button" className={`wb-btn${forte ? " forte" : ""}`} disabled={problema !== null} title={problema ?? undefined} onClick={() => onGrito(grito)}>{children}</button>;
}

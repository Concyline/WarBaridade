import { useEffect, useMemo, useRef, useState } from "react";
import { audio } from "../audio/audio";
import type { EfeitoId } from "../audio/sons";
import { carregarMovimentos, corpoDe, criarCenaTabuleiro, type CenaTabuleiro } from "../canvas";
import type { Terreno } from "../core/tropa";
import type { SpeciesId } from "../core/game";
import { SOLTAS, SOLTAS_DE, type HabilidadeId } from "../core/habilidades";
import { HEROIS } from "../core/herois";
import {
  gritar, ordemDaRodada, pecaDe, problemaDoGrito, proximoLance, RODADAS,
  type EventoDoTabuleiro, type Grito, type GritoDado, type Luta, type Peca, type Time,
} from "../core/tabuleiro";
import { eVilao } from "../core/viloes";
import { NOME_DO_PLANO, Planos } from "./ArrumarBando";
import { TEM_CENA } from "./CenaDaHabilidade";
import { adiantarIcones, ImagemDaHabilidade } from "./ImagemDaHabilidade";
import { Rosto } from "./Rosto";
import "./cenas.css";
import "./jogo.css";
import "./tabuleiro.css";

interface Props {
  /** A luta no ponto em que parou. Esta tela é quem a faz andar. */
  luta: Luta;
  lugar: string;
  terreno: Terreno;
  /** Primeira batalha: para na segunda rodada e pede um grito. */
  ensinar: boolean;
  /** Conta ao servidor até onde a pessoa viu. */
  onMarcar(gritos: GritoDado[], lance: number): void;
  /** A luta acabou, ou a pessoa pulou. Quem dá o resultado oficial é o servidor. */
  onEnd(gritos: GritoDado[], viuOFim: boolean): void;
}

/** De quanto em quanto tempo a luta conta onde está. Todo grito também conta na hora. */
const MARCAR_A_CADA_MS = 4_000;

const SOM_DA_HABILIDADE: Partial<Record<HabilidadeId, EfeitoId>> = {
  escudada: "parede", ovoNaCara: "boing", noDeTrico: "boing", cobertorzinho: "moeda", flechaNoPe: "flecha", duasFlechas: "flecha",
  desafinada: "panico", lambuzada: "comendo", agouro: "aviso", abracoApertado: "abraco",
};

function somDe(e: EventoDoTabuleiro): EfeitoId | null {
  switch (e.tipo) {
    case "golpe": return e.motivos.includes("casulo") ? "boing" : e.deLonge ? "flecha" : e.motivos.includes("abraco") ? "abraco" : "golpe";
    case "caiu": return "caiu";
    case "empurrado":
    case "chegou": return "boing";
    case "avisou": return "aviso";
    case "roubou": return "negado";
    case "habilidade": return SOM_DA_HABILIDADE[e.habilidade] ?? "golpe";
    case "quebrou": return "parede";
    case "comeu": return "comendo";
    case "perdeuVez": return e.motivo === "medo" ? "panico" : e.motivo === "sono" ? "sono" : e.motivo === "mel" ? "comendo" : null;
    default: return null;
  }
}

export function LutaNoTabuleiro({ luta, lugar, terreno, ensinar, onMarcar, onEnd }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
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
  const [tick, redesenhar] = useState(0);
  /** A luta já está um lance à frente: as barras seguem o que a cena mostrou. */
  const [vidas, setVidas] = useState<Record<string, number>>(() => Object.fromEntries(luta.pecas.map((p) => [p.id, p.vida])));
  const [vez, setVez] = useState<string | null>(null);
  /** A habilidade que acabou de sair: a imagem dela aparece no canto do campo e some sozinha. */
  const [saiu, setSaiu] = useState<{ id: string; time: Time; vez: number } | null>(null);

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
    // A música cresce com a luta e nunca volta atrás.
    let tensao = 0;
    const subir = (n: 1 | 2 | 3 | 4) => {
      if (n <= tensao) return;
      tensao = n;
      audio.intensidade(n);
    };
    audio.musica("batalha");
    subir(1);
    const vidaNaCena = new Map(luta.pecas.map((p) => [p.id, p.vida]));
    const nova = criarCenaTabuleiro(canvas.current!, luta, {
      terreno, rolagem: caixa.current,
      aoContar: (e) => {
        const som = somDe(e);
        if (som) audio.efeito(som);
        const quem = e.tipo === "poder" ? luta.pecas.find((p) => p.id === e.peca) : undefined;
        if (quem && (!quem.corpo || eVilao(quem.corpo))) audio.especie(quem.corpo ?? quem.especie);
        const imagem = e.tipo === "habilidade" ? e.habilidade : quem ? `poder-${quem.corpo ?? quem.especie}` : null;
        const dono = imagem && TEM_CENA(imagem) && luta.pecas.find((p) => p.id === (e as { peca: string }).peca);
        if (dono) setSaiu((antes) => ({ id: imagem, time: dono.time, vez: (antes?.vez ?? 0) + 1 }));
        if (e.tipo === "chegou") vidaNaCena.set(e.peca, e.quem.vida);
        if (e.tipo === "vez") setVez(e.peca);
        if (e.tipo === "golpe") {
          vidaNaCena.set(e.alvo, e.vida);
          subir(2);
          const dePe = (time: Time) => luta.pecas.filter((p) => p.time === time && (vidaNaCena.get(p.id) ?? 0) > 0);
          const dePeJogador = dePe("jogador");
          if (dePeJogador.some((p) => vidaNaCena.get(p.id)! < p.vidaMax / 2)) subir(3);
          if (dePeJogador.length <= 1 || dePe("inimigo").length <= 1) subir(4);
        }
        if (e.tipo === "fim") audio.fimDeLuta(e.fim.venceu ? "vitoria" : "derrota");
        if (e.tipo === "golpe") setVidas((v) => ({ ...v, [e.alvo]: e.vida }));
        if (e.tipo === "cura") setVidas((v) => ({ ...v, [e.peca]: e.vida }));
      },
    });
    cena.current = nova;
    const espera = (ms: number) => new Promise((pronto) => window.setTimeout(pronto, ms));
    void (async () => {
      adiantarIcones(luta.pecas.map((p) => p.corpo ?? p.especie));
      // Dá tempo de olhar o campo, e os heróis só entram em cena quando os desenhos chegam (sem esperar para sempre).
      await Promise.all([espera(500), Promise.race([carregarMovimentos(luta.pecas.map(corpoDe)), espera(8_000)])]);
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
      if (vivo) fim.current([...luta.historico], true);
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
  }, [luta, terreno]);

  function grito(g: Grito) {
    if (!gritar(luta, g)) return void audio.efeito("negado");
    audio.especie(g.heroi);
    audio.motivo(g.heroi);
    recado.current([...luta.historico], luta.lances);
    setAberto(null);
    if (licao) {
      setLicao(false);
      parar(false);
    }
    redesenhar((n) => n + 1);
  }

  // A luta muda por dentro (proximoLance e gritar mexem no mesmo objeto, cuja referência não muda):
  // quem sinaliza a mudança é o tick, que sobe a cada lance — depois do lance — e a cada grito,
  // mais vidas/vez nos valores que a cena contou. Sem isto, abrir um herói ou pausar refazia tudo.
  const time = useMemo(() => luta.pecas.filter((p) => p.time === "jogador"), [luta, tick]);
  const vidaDe = (p: Peca) => vidas[p.id] ?? p.vida;
  const placar = useMemo(() => {
    const parte = (qual: Time) => {
      const lista = luta.pecas.filter((p) => p.time === qual);
      return lista.reduce((s, p) => s + (vidas[p.id] ?? p.vida), 0) / Math.max(1, lista.reduce((s, p) => s + p.vidaMax, 0));
    };
    const dePe = (qual: Time) => luta.pecas.filter((p) => p.time === qual && (vidas[p.id] ?? p.vida) > 0).length;
    return {
      jogador: { parte: parte("jogador"), dePe: dePe("jogador") },
      inimigo: { parte: parte("inimigo"), dePe: dePe("inimigo") },
    };
  }, [luta, vidas, tick]);
  const escolhido = useMemo(
    () => aberto && time.find((p) => p.especie === aberto && (vidas[p.id] ?? p.vida) > 0),
    [aberto, time, vidas],
  );
  const ordem = useMemo(() => {
    const agindo = luta.pecas.find((p) => p.id === vez);
    const faltam = luta.fila.flatMap((id) => pecaDe(luta, id) ?? []).filter((p) => p.vida > 0 && p !== agindo);
    const depois = ordemDaRodada(luta).filter((p) => p !== agindo && !faltam.includes(p));
    return { agindo, faltam, depois };
  }, [luta, vez, tick]);
  const { agindo, faltam, depois } = ordem;
  const problemas = useMemo(() => {
    const mapa = new Map<string, string | null>();
    for (const p of time) mapa.set(p.id, problemaDoGrito(luta, { tipo: "poder", heroi: p.especie }));
    return mapa;
  }, [luta, time, tick]);

  return (
    <section className="wb-luta" aria-label={`Batalha em ${lugar}`}>
      <div className="wb-placar">
        <div className="wb-vida"><span>Seu bando ({placar.jogador.dePe})</span><div><i style={{ width: `${placar.jogador.parte * 100}%` }} /></div></div>
        <p>{lugar}<small>Rodada {Math.max(1, luta.rodada)} de {RODADAS}</small></p>
        <div className="wb-vida rival"><span>Eles ({placar.inimigo.dePe})</span><div><i style={{ width: `${placar.inimigo.parte * 100}%` }} /></div></div>
      </div>
      <div className="wb-moldura">
        <div className="wb-rola" ref={caixa}>
          <div className="cena wb-campo-de-luta">
            <canvas ref={canvas} role="img" aria-label="A luta no campo. Os botões abaixo são os gritos do chefe." />
          </div>
        </div>
        {saiu && !escolhido && <div key={saiu.vez} className={`wb-saiu ${saiu.time}`} aria-hidden="true"><ImagemDaHabilidade id={saiu.id} nome="" /></div>}
        {licao && (
          <div className="wb-licao" role="status">
            <strong>Agora é com você, chefe!</strong> Toque num botão amarelo e o herói solta o superpoder na vez dele. São {luta.gritos} gritos por luta: guarde para a hora certa.
          </div>
        )}
        {escolhido && (
          <div className="wb-grito-aberto">
            <ImagemDaHabilidade id={`poder-${escolhido.especie}`} nome={HEROIS[escolhido.especie].poder} />
            <p>
              <strong>{HEROIS[escolhido.especie].poder}:</strong> {HEROIS[escolhido.especie].poderFaz}.
              {" "}Sozinho, às vezes solta {SOLTAS_DE[escolhido.especie].map((id) => SOLTAS[id].nome).join(" ou ")}.
              {" "}{escolhido.sonho ? <b>★ Sonho realizado: {HEROIS[escolhido.especie].premio}.</b> : <em>{HEROIS[escolhido.especie].fraqueza}.</em>}
            </p>
            <Planos
              atual={escolhido.plano}
              problema={(plano) => problemaDoGrito(luta, { tipo: "plano", heroi: escolhido.especie, plano })}
              onPlano={(plano) => plano !== escolhido.plano && grito({ tipo: "plano", heroi: escolhido.especie, plano })}
            />
            <p className="wb-nota">Trocar o plano gasta 1 grito.</p>
          </div>
        )}
      </div>

      <div className="wb-ordem" aria-hidden="true">
        <span>Vez de</span>
        {agindo && <Rosto key={agindo.id} id={corpoDe(agindo)} jeito={`${agindo.time} vez`} />}
        {faltam.map((p) => <Rosto key={p.id} id={corpoDe(p)} jeito={p.time} />)}
        {depois.length > 0 && <span>Depois</span>}
        {depois.map((p) => <Rosto key={p.id} id={corpoDe(p)} jeito={`${p.time} depois`} />)}
      </div>

      <div className={`wb-gritos de-${time.length}`}>
        {time.map((p) => {
          const { nome, poder } = HEROIS[p.especie];
          const g: Grito = { tipo: "poder", heroi: p.especie };
          const problema = problemas.get(p.id) ?? null;
          const vida = vidaDe(p);
          return (
            <div key={p.id} className={`wb-lutador${vida > 0 ? "" : " fora"}${aberto === p.especie ? " aberto" : ""}`}>
              <button type="button" className="wb-quem" disabled={vida <= 0 || luta.fim !== null} aria-expanded={aberto === p.especie} onClick={() => setAberto(aberto === p.especie ? null : p.especie)}>
                <Rosto id={p.especie} />
                {p.sonho && <span className="wb-estrela" role="img" aria-label="sonho realizado">★</span>}
                <span><strong>{nome}</strong><small>{vida > 0 ? NOME_DO_PLANO[p.plano].nome : "vendo estrelas"}</small></span>
              </button>
              <span className="wb-vidinha"><i style={{ width: `${(vida / p.vidaMax) * 100}%` }} /></span>
              <button type="button" className={`wb-poder${problema === null ? " pronto" : ""}`} disabled={problema !== null} title={problema ?? undefined} aria-label={`${nome}: ${poder}`} onClick={() => grito(g)}>
                {p.chamado ? "Já vai!" : p.usouPoder ? "Usado" : poder}
              </button>
            </div>
          );
        })}
      </div>

      <div className="wb-luta-pe">
        <p>{luta.gritos > 0 ? <><strong>Gritos do chefe: {luta.gritos}</strong><small>Cada um solta um superpoder ou troca um plano.</small></> : <strong>O chefe ficou sem voz. Agora é com eles!</strong>}</p>
        <button type="button" className="wb-btn" disabled={licao} onClick={() => parar(!pausada)}>{pausada ? "Continuar" : "Pausar"}</button>
        <button type="button" className="wb-btn" aria-pressed={rapida} onClick={() => {
          setRapida(!rapida);
          cena.current?.velocidade(rapida ? 1 : 2);
        }}>{rapida ? "Normal" : "Rápido"}</button>
        <button type="button" className="wb-btn" onClick={() => fim.current([...luta.historico], luta.fim !== null)}>Pular</button>
      </div>
    </section>
  );
}

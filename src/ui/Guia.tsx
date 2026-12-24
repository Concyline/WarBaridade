import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AJUDANTES } from "../core/ajudantes";
import { BALANCE } from "../core/balance";
import { comHerois, nivelDoHeroi } from "../core/base";
import { AJUDANTE_IDS, BUILDINGS, BUILDING_IDS, DUPLA_IDS, SPECIES_IDS, type BuildingId, type GameState, type SpeciesId } from "../core/game";
import { habilidadesDe } from "../core/habilidades";
import { classesDe, DUPLAS, HEROIS, parceiroDe } from "../core/herois";
import { RODADAS } from "../core/tabuleiro";
import { TURNOS_DA_TEMPORADA } from "../core/temporada";
import { classeDoCorpo, eVilao, nomeDoCorpo, SERVOS, VILAO_IDS, VILOES, vilaoDoChefe, type CorpoId } from "../core/viloes";
import { maiuscula } from "../core/world";
import { fonteDoPredio } from "../canvas/predios";
import { NOME_DO_PLANO } from "./ArrumarBando";
import { Habilidades, QUANDO_SAI } from "./Habilidade";
import { Icone } from "./Icone";
import { Janela } from "./Janela";
import { RetratoDoBicho } from "./RetratoDoBicho";
import { Rosto } from "./Rosto";
import { emTurnos, nomeCurto, PERSONALIDADES, RELACOES, TERRENOS } from "./textos";
import "./guia.css";

/**
 * O guia do jogo, em formato de wiki. Os textos de herói, vilão, prédio e habilidade vêm do core: mudou a regra, mudou o guia.
 * O poder secreto (BALANCE.poder) não é citado aqui de propósito.
 */
export const PAGINAS = {
  comeco: "Começo", vila: "Vila", ajudantes: "Ajudantes", herois: "Heróis", luta: "Luta", vantagens: "Vantagens", viloes: "Vilões",
  mapa: "Mapa", diplomacia: "Diplomacia", temporada: "Temporada", creditos: "Créditos",
} as const;
export type PaginaDoGuia = keyof typeof PAGINAS;
const PAGINA_IDS = Object.keys(PAGINAS) as PaginaDoGuia[];

const T = BALANCE.tabuleiro;
const A = BALANCE.ajudantes;
const I = BALANCE.ia;
const pct = (n: number) => `${Math.round(Math.abs(n) * 100)}%`;

// Na luta, herói só enfrenta vilão e servo: o guia nunca fala de freguês entre heróis.
const INIMIGOS: readonly CorpoId[] = VILAO_IDS.flatMap((v) => [v, ...VILOES[v].servos]);
const nomeDoInimigo = (c: CorpoId) => (eVilao(c) ? VILOES[c].bicho : SERVOS[c].nome).toLowerCase();
/** Os vilões e servos contra quem este herói tem vantagem. */
export const freguesesDe = (id: SpeciesId): CorpoId[] => INIMIGOS.filter((c) => classeDoCorpo(c) === BALANCE.especies[id].fregues);
/** O herói contra quem este vilão ou servo tem vantagem. */
export const heroiQueApanha = (c: CorpoId): SpeciesId => BALANCE.especies[classeDoCorpo(c)].fregues;
const emLista = (l: readonly string[]) => l.join(", ").replace(/, ([^,]*)$/, " e $1");
const comMaiuscula = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** O que dá vantagem e o que atrapalha: nome e explicação. */
const VANTAGENS: ReadonlyArray<readonly [string, string]> = [
  ["Alvo cercado", "tem um amigo do outro lado do alvo, e ele fica no meio dos dois"],
  ["Freguês", "cada herói assusta mais alguns vilões e servos, e o contrário também. A lista está logo abaixo"],
  ["Do morro", "quem bate está no morro, e o alvo não"],
  ["Alvo caído", "ele está no chão, e o golpe é de perto"],
  ["Alvo preso", "ele está amarrado e não consegue desviar"],
  ["Sem a lã", "a Lãzinha ficou tosquiada depois do casulo"],
  ["Em dupla", `a dupla bate no mesmo inimigo na mesma rodada. Aqui é mais ainda: de ${pct(T.duplas.golpe[0] - 1)} a ${pct(T.duplas.golpe[2] - 1)}, conforme a amizade`],
  ["Ouviu o uivo", `o Uivo da Matilha dá ${pct(T.dano.uivo - 1)} a mais, e nenhuma desvantagem tira`],
];
const DESVANTAGENS: ReadonlyArray<readonly [string, string]> = [
  ["Acuado", "quem bate levou um susto há pouco"],
  ["Inimigo colado", "atirou de longe com um inimigo do lado"],
  ["Contra o morro", "o alvo está no morro, e quem bate está embaixo"],
  ["Na mata", "atirou em quem está escondido na mata"],
  ["Alvo deitado", "atirou em quem está caído no chão"],
  ["Alvo na defesa", "o alvo está no plano Proteger"],
];
const CONDICOES: ReadonlyArray<readonly [string, string]> = [
  ["Tonto", "perde a vez"],
  ["Caído", "levanta devagar e anda só metade. De perto, é fácil de acertar. De longe, é difícil"],
  ["Preso", "não anda, e quem bate nele tem vantagem"],
  ["Lento", "só anda uma casa"],
  ["Acuado", "ataca com desvantagem"],
  ["Tosquiada", "só a Lãzinha: sem a lã, quem bate nela tem vantagem"],
  ["Marcado", "só os heróis: o próximo golpe do inimigo tem vantagem"],
];
const CHAO: ReadonlyArray<readonly [string, string]> = [
  ["Morro", "dá vantagem contra quem está embaixo, e uma casa a mais de alcance para quem atira"],
  ["Mata", "quem está dentro é difícil de acertar de longe"],
  ["Lama", "gruda no pé: quem entra para ali"],
  ["Pedra", "ninguém passa. No Forte, ela vira muro, com alguns portões"],
  ["Mel", "o Barão Melado não resiste: se passa perto, para e come"],
];
const ACORDOS: ReadonlyArray<readonly [string, string]> = [
  ["Presente", "melhora a opinião do chefe. Muitos seguidos enjoam e valem menos"],
  ["Troca", "o chefe troca um recurso por outro. Quem gosta de você cobra menos"],
  ["Aliança", `o aliado não ataca você e ajuda o bando nas lutas. Você pode ter ${BALANCE.base.maxAliancas}`],
  ["Guerra", "declarar antes custa pouca fama. Atacar sem avisar custa muito mais"],
  ["Paz", "acaba com a guerra e abre uma trégua. Às vezes o chefe cobra por ela"],
  ["Traição", "rouba o aliado, mas toda a ilha fica sabendo, e ele vem atrás de você"],
];
const AJUDA_DO_ALIADO = {
  amistoso: "o bando entra com mais vida", comerciante: "o saque rende mais", agressivo: "os inimigos entram com menos vida", oportunista: "você ganha um grito a mais",
} as const;

/** Um verbete da busca: onde está e o que tem escrito. */
export interface Verbete {
  titulo: string;
  pagina: PaginaDoGuia;
  /** `id` do pedaço da página, ou de quem a página mostra. */
  parte?: string;
  texto: string;
}
const lista = (pagina: PaginaDoGuia, parte: string, itens: ReadonlyArray<readonly [string, string]>): Verbete[] =>
  itens.map(([titulo, texto]) => ({ titulo, pagina, parte, texto }));
const daLuta = (pagina: PaginaDoGuia, quem: SpeciesId | CorpoId, dono: string): Verbete[] =>
  habilidadesDe(quem).map((h) => ({ titulo: `${h.nome} (${dono})`, pagina, parte: quem, texto: `${h.faz}. ${h.lore}` }));

export const VERBETES: readonly Verbete[] = [
  { titulo: "Como jogar", pagina: "comeco", texto: "turno, ordens, recursos, patacas, madeira, comida, fome" },
  { titulo: "Teclado", pagina: "comeco", parte: "teclas", texto: "teclas, atalhos" },
  ...BUILDINGS.map((b): Verbete => ({ titulo: b.name, pagina: "vila", parte: b.id, texto: `${b.description} ${b.effect}` })),
  { titulo: "Treino e classes", pagina: "vila", parte: "treino", texto: "vida, força, guarda, treinar, melhorar herói, classe, quartel" },
  ...AJUDANTE_IDS.map((id): Verbete => ({ titulo: `${AJUDANTES[id].nome}, ${AJUDANTES[id].bicho.toLowerCase()}`, pagina: "ajudantes", parte: id, texto: `${AJUDANTES[id].jeito.nome}: ${AJUDANTES[id].jeito.faz}` })),
  { titulo: "Cerca", pagina: "ajudantes", parte: "cerca", texto: "defesa, terra, madeira, degraus, proteger" },
  { titulo: "Invasão", pagina: "ajudantes", parte: "invasao", texto: "ajudante foge, perde a colheita, susto" },
  { titulo: "Hora extra e montes", pagina: "ajudantes", parte: "render", texto: "render mais, risco, ofício, experiência" },
  ...SPECIES_IDS.flatMap((id): Verbete[] => [
    { titulo: HEROIS[id].nome, pagina: "herois", parte: id, texto: `${nomeCurto(id)}. ${HEROIS[id].papel}. ${HEROIS[id].fraqueza}` },
    ...daLuta("herois", id, HEROIS[id].nome),
    ...classesDe(id).map((c): Verbete => ({ titulo: `Classe ${c.nome}`, pagina: "herois", parte: id, texto: c.faz })),
  ]),
  { titulo: "Gritos do chefe", pagina: "luta", parte: "gritos", texto: "superpoder, trocar plano" },
  { titulo: "Planos", pagina: "luta", parte: "planos", texto: "avançar, proteger, flanquear" },
  { titulo: "Duplas", pagina: "luta", parte: "duplas", texto: "amizade, golpe em dupla" },
  { titulo: "Freguês", pagina: "vantagens", parte: "fregues", texto: "heróis contra vilões e servos" },
  ...lista("vantagens", "vantagem", VANTAGENS), ...lista("vantagens", "desvantagem", DESVANTAGENS),
  ...lista("vantagens", "condicoes", CONDICOES), ...lista("vantagens", "chao", CHAO),
  ...VILAO_IDS.flatMap((id): Verbete[] => [
    { titulo: VILOES[id].bicho, pagina: "viloes", parte: id, texto: `vilão, servos ${VILOES[id].servos.map((s) => SERVOS[s].plural).join(" e ")}` },
    ...daLuta("viloes", id, VILOES[id].bicho),
    ...VILOES[id].servos.flatMap((s) => daLuta("viloes", s, SERVOS[s].nome)),
  ]),
  ...Object.values(TERRENOS).map((t): Verbete => ({ titulo: t.nome, pagina: "mapa", parte: "terrenos", texto: t.papel })),
  { titulo: "Rivais no mapa", pagina: "mapa", parte: "rivais", texto: "marcha, ataque, defender, união, reagem" },
  { titulo: "Passagem", pagina: "mapa", parte: "terrenos", texto: "caminho estreito, avisa antes" },
  ...lista("diplomacia", "acordos", ACORDOS),
  { titulo: "Jeito de cada chefe", pagina: "diplomacia", parte: "chefes", texto: Object.values(PERSONALIDADES).join(", ") },
  { titulo: "Temporada", pagina: "temporada", texto: "fim, festa, placar, prêmio" },
  { titulo: "Créditos", pagina: "creditos", texto: "SRD 5.1, licença, regras" },
];

const simples = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
/** Verbetes com todas as palavras da busca. O que tem a palavra no título vem primeiro. */
export function procurar(busca: string): Verbete[] {
  const palavras = simples(busca).split(/\s+/).filter(Boolean);
  if (!palavras.length) return [];
  const noTitulo = (v: Verbete) => palavras.every((p) => simples(v.titulo).includes(p));
  const achados = VERBETES.filter((v) => palavras.every((p) => simples(`${v.titulo} ${v.texto} ${PAGINAS[v.pagina]}`).includes(p)));
  return [...achados.filter(noTitulo), ...achados.filter((v) => !noTitulo(v))];
}

export interface LugarDoGuia {
  pagina: PaginaDoGuia;
  parte?: string;
}

export function Guia({ game, inicio, onFechar }: { game: GameState; inicio?: LugarDoGuia; onFechar(): void }) {
  const [onde, setOnde] = useState<LugarDoGuia>(inicio ?? { pagina: "comeco" });
  const [busca, setBusca] = useState("");
  const texto = useRef<HTMLDivElement>(null);
  const achados = useMemo(() => procurar(busca), [busca]);

  const ir = (pagina: PaginaDoGuia, parte?: string) => {
    setOnde({ pagina, parte });
    setBusca("");
  };
  const indice = useRef<HTMLElement>(null);
  // Página nova começa do começo, ou já no pedaço que a pessoa procurou.
  useEffect(() => {
    indice.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    const rola = texto.current;
    if (!rola) return;
    const alvo = onde.parte ? rola.querySelector(`#guia-${onde.parte}`) : null;
    if (alvo) alvo.scrollIntoView({ block: "start" });
    else rola.scrollTo(0, 0);
  }, [onde]);

  return (
    <Janela titulo="Guia da ilha" sub="Tudo sobre o jogo, num lugar só" figura={<RetratoDoBicho id="coruja" pose="festa" altura={104} />} lado="meio" larga onFechar={onFechar}>
      <div className="wb-guia-do-jogo">
        <div className="wb-indice">
          <input type="search" className="wb-campo-de-texto" placeholder="Procurar no guia" aria-label="Procurar no guia" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <nav ref={indice} aria-label="Páginas do guia">
            {PAGINA_IDS.map((id) => (
              <button key={id} type="button" aria-current={!busca && id === onde.pagina ? "page" : undefined} onClick={() => ir(id)}>{PAGINAS[id]}</button>
            ))}
          </nav>
        </div>
        <div className="wb-verbete" ref={texto} tabIndex={0} role="region" aria-label={busca ? "O que o guia achou" : PAGINAS[onde.pagina]}>
          {busca.trim() ? (
            <>
              <h3>{achados.length ? `${achados.length} ${achados.length === 1 ? "resposta" : "respostas"}` : "Nada por aqui"}</h3>
              {!achados.length && <p>O Sargento Pestana procurou de olho fechado e não achou. Tente outra palavra.</p>}
              <ul className="wb-lista">
                {achados.map((v) => (
                  <li key={`${v.pagina}-${v.titulo}`}><button type="button" onClick={() => ir(v.pagina, v.parte)}><strong>{v.titulo}</strong><small>{PAGINAS[v.pagina]}</small></button></li>
                ))}
              </ul>
            </>
          ) : <Pagina onde={onde} game={game} ir={ir} />}
        </div>
      </div>
    </Janela>
  );
}

type Ir = (pagina: PaginaDoGuia, parte?: string) => void;

function Pagina({ onde, game, ir }: { onde: LugarDoGuia; game: GameState; ir: Ir }) {
  switch (onde.pagina) {
    case "comeco": return <Comeco ir={ir} />;
    case "vila": return <Vila game={game} />;
    case "ajudantes": return <PaginaDosAjudantes />;
    case "herois": return <PaginaDoHeroi game={game} quem={SPECIES_IDS.find((id) => id === onde.parte) ?? "galinha"} ir={ir} />;
    case "luta": return <PaginaDaLuta ir={ir} />;
    case "vantagens": return <PaginaDasVantagens />;
    case "viloes": return <PaginaDoVilao game={game} quem={VILAO_IDS.find((id) => id === onde.parte || VILOES[id].servos.some((s) => s === onde.parte)) ?? "ganso"} ir={ir} />;
    case "mapa": return <PaginaDoMapa />;
    case "diplomacia": return <PaginaDaDiplomacia game={game} />;
    case "temporada": return <PaginaDaTemporada />;
    case "creditos": return <Creditos />;
  }
}

const Parte = ({ id, titulo, children }: { id?: string; titulo: string; children: ReactNode }) => <section id={id && `guia-${id}`}><h3>{titulo}</h3>{children}</section>;
const Regras = ({ itens }: { itens: ReadonlyArray<readonly [string, string]> }) => <dl className="wb-regras">{itens.map(([nome, faz]) => <div key={nome}><dt>{nome}</dt><dd>{maiuscula(faz)}.</dd></div>)}</dl>;
const Link = ({ para, parte, ir, children }: { para: PaginaDoGuia; parte?: string; ir: Ir; children: ReactNode }) => <button type="button" className="wb-link" onClick={() => ir(para, parte)}>{children}</button>;

function Comeco({ ir }: { ir: Ir }) {
  return (
    <>
      <h2>Como se joga</h2>
      <p>Você é o chefe de uma vila de bárbaros que são bichos. A meta é terminar a temporada com mais terras e mais riqueza que os quatro vilões da ilha.</p>
      <Parte titulo="Um turno, passo a passo">
        <ol>
          <li>Mande os <Link ir={ir} para="ajudantes">ajudantes</Link> trabalhar nas construções e nas terras.</li>
          <li>Gaste o que ganhou: evolua a <Link ir={ir} para="vila">vila</Link> e treine os <Link ir={ir} para="herois">heróis</Link>.</li>
          <li>Ataque uma terra no <Link ir={ir} para="mapa">mapa</Link>, uma vez por turno. Defender não tem limite.</li>
          <li>Fale com os <Link ir={ir} para="diplomacia">chefes</Link>, se quiser paz ou ajuda.</li>
          <li>Passe o turno. A colheita chega, as obras andam e os rivais jogam.</li>
        </ol>
      </Parte>
      <Parte titulo="Os três recursos">
        <ul className="wb-recursos-do-guia">
          <li><Icone nome="patacas" /><span><strong>Patacas</strong> Obras, treino de Força e acordos.</span></li>
          <li><Icone nome="madeira" /><span><strong>Madeira</strong> Obras, cercas e treino de Guarda.</span></li>
          <li><Icone nome="comida" /><span><strong>Comida</strong> Treino de Vida. A vila também come todo turno.</span></li>
        </ul>
        <p>Se a comida acabar, os ajudantes rendem metade, e o bando bate {pct(1 - BALANCE.base.fomeForca)} mais fraco.</p>
      </Parte>
      <Parte titulo="Três dicas do Sargento Pestana">
        <ul>
          <li>Quem treina os heróis e melhora a vila encontra lutas mais leves. Quem fica parado, não: a ilha inteira treina todo dia.</li>
          <li>Não deixe ajudante de folga. Mesmo no lugar errado, ele traz alguma coisa.</li>
          <li>Perder não machuca ninguém. O bando volta com vergonha, e um pouco de saque no bolso.</li>
        </ul>
      </Parte>
      <Parte id="teclas" titulo="Teclado">
        <Regras itens={[["V, M, D", "vila, mapa e diplomacia"], ["T", "passar o turno"], ["B", "procurar terra no mapa"], ["G", "abrir este guia"], ["Esc", "fechar a janela"]]} />
      </Parte>
    </>
  );
}

function Vila({ game }: { game: GameState }) {
  const V = BALANCE.base;
  return (
    <>
      <h2>A vila</h2>
      <p>São seis construções. Toque numa delas para evoluir ou mandar um ajudante. Cabem {BALANCE.aldeia.filaDeObras} obras na fila, e a sua vila nunca é atacada.</p>
      {BUILDING_IDS.map((id: BuildingId) => {
        const b = BUILDINGS.find((x) => x.id === id)!;
        return (
          <section key={id} id={`guia-${id}`} className="wb-ficha">
            <img src={fonteDoPredio(id, game.buildings[id])} alt="" />
            <div><h3>{b.name}</h3><p>{b.description}</p><p className="wb-efeito">{b.effect}.</p></div>
          </section>
        );
      })}
      <Parte id="treino" titulo="Treino dos heróis">
        <p>Toque num herói, na praça da vila. Cada treino vale para sempre.</p>
        <Regras itens={[
          ["Vida", `usa comida e dá ${pct(V.treino.soma.vida)} a mais de vida`],
          ["Força", `usa Patacas e dá ${pct(V.treino.soma.forca)} a mais de força`],
          ["Guarda", `usa madeira e tira ${pct(V.treino.soma.guarda)} do dano que ele leva`],
          ["Classe", `abre com o Quartel no nível ${V.classe.quartel} e ${V.classe.treinos} treinos no herói. Cada um tem duas para escolher`],
        ]} />
        <p>O nível do Quartel diz até onde cada treino pode ir.</p>
      </Parte>
    </>
  );
}

function PaginaDosAjudantes() {
  const onde = (o: (typeof AJUDANTES)["capivara"]["oficio"]) => (o === null ? "Não tem ofício" : o === "terra" ? "Rende mais nas terras" : `Rende mais em: ${BUILDINGS.find((b) => b.id === o)!.name}`);
  return (
    <>
      <h2>Os ajudantes</h2>
      <p>Eles cuidam do mapa e da vila, e nunca vão para a luta. Cada um trabalha num lugar por turno e fica lá até você mudar.</p>
      {AJUDANTE_IDS.map((id) => {
        const a = AJUDANTES[id];
        const nivel = A.chegaNoAlojamento[id];
        return (
          <section key={id} id={`guia-${id}`} className="wb-ficha">
            <Rosto id={id} />
            <div>
              <h3>{a.nome}, {a.bicho.toLowerCase()}</h3>
              <p><strong>{a.jeito.nome}:</strong> {a.jeito.faz}.</p>
              <p>{onde(a.oficio)}. {nivel === 1 ? "Mora na vila desde o começo" : `Chega com o Alojamento no nível ${nivel}`}.</p>
              <p><q>{a.frase}</q></p>
            </div>
          </section>
        );
      })}
      <Parte id="render" titulo="Como render mais">
        <Regras itens={[
          ["Montes", `lugar sem ninguém junta até ${A.montes.length} montes. Com três, a colheita vale o dobro`],
          ["Ofício", `no lugar de que ele gosta, rende ${pct(A.oficio - 1)} a mais`],
          ["Experiência", `a cada ${A.experiencia.turnos} turnos de trabalho ele sobe um nível, até o ${A.experiencia.maximo}`],
          ["Dia da ilha", `cada dia que passa, tudo rende ${pct(A.porDia)} a mais`],
          ["Hora extra", `rende ${pct(A.extra.ganho - 1)} a mais, mas às vezes ele se enrola, traz metade e descansa um turno`],
        ]} />
      </Parte>
      <Parte id="cerca" titulo="Cerca">
        <p>Numa terra sua, o ajudante pode colher ou levantar a cerca. Cada degrau custa {A.cerca.madeira} de madeira, e quem atacar ali entra {pct(A.cerca.vale)} mais fraco. São até {A.cerca.degraus} degraus por terra.</p>
      </Parte>
      <Parte id="invasao" titulo="Quando invadem a terra">
        <p>O ajudante que estava ali larga tudo e foge, mesmo que o bando vença. Ele perde o que ia colher e fica {emTurnos(A.susto)} escondido. O jogo avisa quando uma marcha vem: dá tempo de tirar o ajudante de lá, ou de arriscar.</p>
      </Parte>
    </>
  );
}

const Escolher = <Id extends SpeciesId | CorpoId>({ ids, atual, nome, onQuem }: { ids: readonly Id[]; atual: Id; nome(id: Id): string; onQuem(id: Id): void }) => (
  <div className="wb-escolher" role="group" aria-label="De quem ler">
    {ids.map((id) => <button key={id} type="button" aria-pressed={id === atual} onClick={() => onQuem(id)}><Rosto id={id} /><small>{nome(id)}</small></button>)}
  </div>
);

function PaginaDoHeroi({ game, quem, ir }: { game: GameState; quem: SpeciesId; ir: Ir }) {
  const h = HEROIS[quem];
  const f = T.fichas[quem];
  return (
    <>
      <Escolher ids={SPECIES_IDS} atual={quem} nome={(id) => HEROIS[id].nome} onQuem={(id) => ir("herois", id)} />
      <h2>{h.nome} <small>{nomeCurto(quem)}, nível {nivelDoHeroi(comHerois(game).herois[quem])}</small></h2>
      <p><q>{h.frase}</q></p>
      <p>{h.historia}</p>
      <Regras itens={[
        ["Na luta", h.papel], ["Sem treino", `vida ${f.vida}, força ${f.forca}, anda ${f.passos} casas`],
        ["Freguês", `tem vantagem contra ${emLista(freguesesDe(quem).map(nomeDoInimigo))}`],
        ["Fraqueza", h.fraqueza], ["Sonho", `${h.objetivo} Prêmio: ${h.premio}`.replace(/\.$/, "")],
      ]} />
      <Parte titulo="Habilidades"><Habilidades de={quem} /></Parte>
      <Parte titulo="Classes"><Regras itens={classesDe(quem).map((c) => [c.nome, c.faz] as const)} /></Parte>
      <p>Faz dupla com <Link ir={ir} para="herois" parte={parceiroDe(quem)}>{HEROIS[parceiroDe(quem)].nome}</Link>.</p>
    </>
  );
}

function PaginaDaLuta({ ir }: { ir: Ir }) {
  return (
    <>
      <h2>A luta</h2>
      <p>Você arruma o bando nas casas azuis, escolhe o plano de cada um, e eles brigam sozinhos por até {RODADAS} rodadas. Todo golpe acerta. O que muda é a força dele.</p>
      <Parte id="gritos" titulo="Gritos do chefe">
        <p>São {T.gritos} por luta. Cada grito solta o superpoder de um herói ou troca o plano dele. Guarde para a hora certa: um superpoder por herói, por luta.</p>
      </Parte>
      <Parte id="planos" titulo="Planos"><Regras itens={Object.values(NOME_DO_PLANO).map((p) => [p.nome, p.faz.replace(/\.$/, "")] as const)} /></Parte>
      <Parte titulo="Quando uma habilidade sai">
        <Regras itens={[
          ["Superpoder do herói", `${QUANDO_SAI.grito}, uma vez por luta`],
          ["Habilidade solta", `${QUANDO_SAI.sozinha}, depois de um golpe comum. Quando sai, sempre acerta`],
          ["Poder do vilão", `${QUANDO_SAI.aviso}. Sai nas rodadas ${T.capitaoGritaNaRodada}, ${T.capitaoGritaNaRodada + T.viloes.habilidadeCada} e ${T.capitaoGritaNaRodada + 2 * T.viloes.habilidadeCada}`],
          ["Truque do servo", QUANDO_SAI.sempre],
        ]} />
      </Parte>
      <Parte id="duplas" titulo="Duplas">
        <p>Se os dois batem no mesmo inimigo na mesma rodada, o segundo golpe sai mais forte. Lutar juntos aumenta a amizade, e o golpe também.</p>
        <Regras itens={DUPLA_IDS.map((id) => [DUPLAS[id].nome, DUPLAS[id].herois.map((h) => HEROIS[h].nome).join(" e ")] as const)} />
      </Parte>
      <Parte titulo="Quem manda">
        <p>Todo grupo inimigo tem um capitão. Se ele cai, os outros perdem a coragem e batem bem mais fraco. Veja também <Link ir={ir} para="vantagens">vantagens e condições</Link>.</p>
      </Parte>
    </>
  );
}

function PaginaDasVantagens() {
  return (
    <>
      <h2>Vantagens e condições</h2>
      <p>Golpe com <strong>vantagem</strong> bate {pct(T.dano.vantagem - 1)} a mais. Com <strong>desvantagem</strong>, {pct(1 - T.dano.desvantagem)} a menos. O motivo aparece escrito em cima do golpe.</p>
      <p>Duas vantagens não somam: vale a melhor. Se há vantagem e desvantagem juntas, elas empatam, e o golpe sai normal.</p>
      <Parte id="vantagem" titulo="O que dá vantagem"><Regras itens={VANTAGENS} /></Parte>
      <Parte id="desvantagem" titulo="O que dá desvantagem"><Regras itens={DESVANTAGENS} /></Parte>
      <Parte id="condicoes" titulo="Condições">
        <p>Duram só até o fim da próxima vez de quem foi atingido.</p>
        <Regras itens={CONDICOES} />
      </Parte>
      <Parte id="fregues" titulo="Quem é freguês de quem">
        <ul className="wb-fregueses">
          {SPECIES_IDS.map((id) => <li key={id}><Rosto id={id} /><span>{HEROIS[id].nome} tem vantagem contra <strong>{emLista(freguesesDe(id).map(nomeDoInimigo))}</strong></span><span className="wb-alvos">{freguesesDe(id).map((c) => <Rosto key={c} id={c} />)}</span></li>)}
        </ul>
        <h4>Quem tem vantagem contra os seus heróis</h4>
        <ul className="wb-fregueses">
          {SPECIES_IDS.map((id) => [id, INIMIGOS.filter((c) => heroiQueApanha(c) === id)] as const).filter(([, quem]) => quem.length).map(([id, quem]) => <li key={id}><Rosto id={id} /><span><strong>{comMaiuscula(emLista(quem.map(nomeDoInimigo)))}</strong> têm vantagem contra {HEROIS[id].nome}</span><span className="wb-alvos">{quem.map((c) => <Rosto key={c} id={c} />)}</span></li>)}
        </ul>
      </Parte>
      <Parte id="chao" titulo="O chão"><Regras itens={CHAO} /></Parte>
    </>
  );
}

function PaginaDoVilao({ game, quem, ir }: { game: GameState; quem: (typeof VILAO_IDS)[number]; ir: Ir }) {
  const v = VILOES[quem];
  const chefe = game.world?.ias.find((ia) => vilaoDoChefe(ia.id) === quem);
  const freguesia = (c: CorpoId) => `Tem vantagem contra ${HEROIS[heroiQueApanha(c)].nome}. Quem tem vantagem contra ele: ${emLista(SPECIES_IDS.filter((id) => freguesesDe(id).includes(c)).map((id) => HEROIS[id].nome))}.`;
  return (
    <>
      <Escolher ids={VILAO_IDS} atual={quem} nome={(id) => VILOES[id].bicho} onQuem={(id) => ir("viloes", id)} />
      <h2>{chefe?.chefe ?? v.bicho} <small>{v.bicho}{chefe && `, manda em ${chefe.vila}`}</small></h2>
      <p>Entra na luta em pessoa quando você ataca uma terra desta vila. Terra livre é guardada só pelos servos. {freguesia(quem)}</p>
      <Habilidades de={quem} />
      {v.servos.map((s) => (
        <Parte key={s} id={s} titulo={`Servo: ${nomeDoCorpo(s)}`}>
          <p>Vida {T.viloes.fichas[s].vida}, força {T.viloes.fichas[s].forca}, anda {T.viloes.fichas[s].passos} casas. {freguesia(s)}</p>
          <Habilidades de={s} />
        </Parte>
      ))}
    </>
  );
}

function PaginaDoMapa() {
  return (
    <>
      <h2>O mapa</h2>
      <p>São {BALANCE.mundo.mapa.territorios} terras. Você ataca as que encostam nas suas. Cada terra conquistada dá recurso todo turno e abre dois trabalhos para os ajudantes: colher e fazer cerca.</p>
      <Parte id="terrenos" titulo="Tipos de terra">
        <Regras itens={[
          ...Object.values(TERRENOS).map((t) => [t.nome, t.papel.replace(/\.$/, "")] as const),
          ["Passagem", "caminho estreito entre duas partes da ilha. Quem é dono dela fica sabendo antes quando vem ataque"],
          ["Estrelas", "de uma a cinco: quanto mais, mais bravos os inimigos e melhor o saque"],
        ]} />
      </Parte>
      <Parte id="rivais" titulo="O que os rivais fazem">
        <ul>
          <li>Eles jogam em todo turno: conquistam terras, evoluem a vila e brigam entre si.</li>
          <li>Os primeiros {I.contraJogador.primeiroAtaque} turnos são de sossego. Depois eles marcham contra você, cada vez mais vezes, até o fim da temporada.</li>
          <li>Você é avisado {emTurnos(I.contraJogador.aviso)} antes. Se não aparecer, o bando se defende sozinho, sem os seus gritos.</li>
          <li>Quem cresce depressa demais assusta a ilha, e os rivais podem se unir por um tempo. Presente, trégua e aliança tiram um chefe da briga.</li>
        </ul>
      </Parte>
    </>
  );
}

function PaginaDaDiplomacia({ game }: { game: GameState }) {
  return (
    <>
      <h2>Diplomacia</h2>
      <p>Cada chefe tem uma opinião sobre você, e a ilha toda conhece a sua fama. Cumprir acordos melhora as duas. Quebrar estraga.</p>
      <Parte id="acordos" titulo="O que dá para fazer"><Regras itens={ACORDOS} /></Parte>
      <Parte titulo="Relações"><p>Da melhor para a pior: {(["alianca", "amizade", "neutro", "hostil", "guerra"] as const).map((r) => RELACOES[r]).join(", ")}.</p></Parte>
      <Parte id="chefes" titulo="Jeito de cada chefe">
        {game.world?.ias.map((ia) => (
          <div key={ia.id} className="wb-ficha">
            <Rosto id={vilaoDoChefe(ia.id)} />
            <div><strong>{ia.chefe}</strong><p>{PERSONALIDADES[ia.personalidade]}. Como aliado, {AJUDA_DO_ALIADO[ia.personalidade]}.</p></div>
          </div>
        ))}
      </Parte>
    </>
  );
}

function PaginaDaTemporada() {
  const P = BALANCE.temporada;
  return (
    <>
      <h2>A temporada</h2>
      <p>Dura {P.dias} dias da ilha, que são {TURNOS_DA_TEMPORADA} turnos. Metade de cada dia é noite. No fim tem festa, placar e prêmio para todo mundo.</p>
      <Parte titulo="Prêmio da festa">
        <Regras itens={P.premio.porPosicao.map((n, i) => [`${i + 1}º lugar`, `${n} Patacas, mais ${P.premio.porTerra} por terra`] as const)} />
        <p>Vem também madeira e comida, na mesma medida.</p>
      </Parte>
      <Parte titulo="O que fica para a próxima">
        <p>A vila, os heróis, os treinos, os sonhos, as amizades e os recursos continuam. O mapa muda, e os chefes esquecem metade do que pensavam de você. Os inimigos também voltam mais treinados.</p>
      </Parte>
    </>
  );
}

function Creditos() {
  return (
    <>
      <h2>Créditos</h2>
      <p>As ideias de vantagem, desvantagem e condições vieram de um documento de regras de uso livre, e foram bem simplificadas aqui. O crédito que ele pede é este:</p>
      <blockquote lang="en">
        This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available
        at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons
        Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.
      </blockquote>
    </>
  );
}

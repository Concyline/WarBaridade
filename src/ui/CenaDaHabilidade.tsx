import type { ReactNode } from "react";
import type { Lutador } from "../canvas/movimentos";
import type { QuadroId } from "../canvas/sprites";
import { RetratoDoBicho } from "./RetratoDoBicho";

/**
 * A imagem de cada habilidade: os bichos são as artes do jogo, em pose de luta, e por cima vai só o efeito (escudo, ovo, flecha,
 * mel...). Nenhum bicho é desenhado aqui. A cena mede 240 x 140 e cresce por igual com `--cena`.
 */
interface Ator {
  id: Lutador;
  pose?: QuadroId;
  /** Meio do corpo e quanto ele está fora do chão. */
  x: number;
  alto?: number;
  tamanho?: number;
  virado?: boolean;
  gira?: number;
}
interface Cena {
  atores: readonly Ator[];
  efeito: ReactNode;
  /** Por baixo dos bichos. */
  fundo?: ReactNode;
  clima?: "noite" | "roxo" | "quente";
}

const TRACO = "#5a3a22";

const Estrela = ({ x, y, r = 9, cor = "#ffd34d" }: { x: number; y: number; r?: number; cor?: string }) => (
  <path
    d={`M${Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2; const k = i % 2 ? r * 0.45 : r; return `${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`; }).join("L")}Z`}
    fill={cor} stroke={TRACO} strokeWidth="1.2" strokeLinejoin="round"
  />
);
const Estrelas = ({ x, y }: { x: number; y: number }) => <><Estrela x={x - 17} y={y + 4} r={6} /><Estrela x={x} y={y - 4} r={8} /><Estrela x={x + 17} y={y + 3} r={6} /></>;
/** O estouro de uma pancada. */
const Batida = ({ x, y, r = 19 }: { x: number; y: number; r?: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={`M${Array.from({ length: 18 }, (_, i) => { const a = (i * Math.PI) / 9; const k = i % 2 ? r * 0.55 : r * (i % 4 ? 0.88 : 1.05); return `${(Math.cos(a) * k).toFixed(1)} ${(Math.sin(a) * k).toFixed(1)}`; }).join("L")}Z`} fill="#ffb93c" stroke={TRACO} strokeWidth="1.3" strokeLinejoin="round" />
    <circle r={r * 0.42} fill="#fff6d8" />
  </g>
);
const Ondas = ({ x, y, cor = "#fff6d8", vira = 1 }: { x: number; y: number; cor?: string; vira?: 1 | -1 }) => (
  <g fill="none" stroke={cor} strokeWidth="3" strokeLinecap="round" transform={`translate(${x} ${y}) scale(${vira} 1)`}>
    {[14, 25, 36].map((r, i) => <path key={r} d={`M${r * 0.7} ${-r * 0.72}A${r} ${r} 0 0 1 ${r * 0.7} ${r * 0.72}`} opacity={1 - i * 0.24} />)}
  </g>
);
const Vento = ({ x, y, n = 3, comprido = 26 }: { x: number; y: number; n?: number; comprido?: number }) => (
  <g stroke="#fffaf0" strokeWidth="2.4" strokeLinecap="round" opacity=".85">
    {Array.from({ length: n }, (_, i) => <path key={i} d={`M${x - (i % 2) * 7} ${y + i * 13}h${-comprido}`} />)}
  </g>
);
const Poeira = ({ x, y = 121 }: { x: number; y?: number }) => (
  <g fill="#e6cfa0" opacity=".92"><circle cx={x} cy={y} r="8" /><circle cx={x - 12} cy={y + 2} r="6" /><circle cx={x - 22} cy={y + 3} r="4" /><circle cx={x + 9} cy={y + 3} r="5" /></g>
);
const Fala = ({ x, y, children, tamanho = 19, cor = "#fff6d8", gira = -8 }: { x: number; y: number; children: string; tamanho?: number; cor?: string; gira?: number }) => (
  <text x={x} y={y} transform={`rotate(${gira} ${x} ${y})`} textAnchor="middle" fontFamily="var(--titulo)" fontSize={tamanho} fill={cor} stroke={TRACO} strokeWidth="3.4" paintOrder="stroke" strokeLinejoin="round">{children}</text>
);
const Nota = ({ x, y, torta = 0, cor = "#fff6d8" }: { x: number; y: number; torta?: number; cor?: string }) => (
  <g transform={`translate(${x} ${y}) rotate(${torta})`} fill={cor} stroke={TRACO} strokeWidth="1.2" strokeLinejoin="round"><path d="M3.5 0V-17l9 3v5l-6.5 -2V0z" /><ellipse cx="0" cy="0" rx="5.5" ry="4" transform="rotate(-18)" /></g>
);
const Coracao = ({ x, y, r = 8, cor = "#e8675a" }: { x: number; y: number; r?: number; cor?: string }) => (
  <path transform={`translate(${x} ${y}) scale(${r / 10})`} d="M0 9C-14 -1 -9 -11 -3.5 -9.500Q-.8 -8.8 0 -5.500Q.8 -8.8 3.5 -9.500C9 -11 14 -1 0 9Z" fill={cor} stroke={TRACO} strokeWidth="1.6" strokeLinejoin="round" />
);
const Flecha = ({ x, y, gira = 0 }: { x: number; y: number; gira?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${gira})`} strokeLinejoin="round">
    <path d="M-34 0H-3" stroke={TRACO} strokeWidth="4.4" strokeLinecap="round" /><path d="M-34 0H-3" stroke="#c99255" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M2 0L-9 -5V5Z" fill="#cfd6da" stroke={TRACO} strokeWidth="1.2" />
    <path d="M-38 -6L-28 0L-38 6L-35 0Z" fill="#e2573f" stroke={TRACO} strokeWidth="1.2" />
  </g>
);
const Arco = ({ d, cor = "#fffaf0" }: { d: string; cor?: string }) => (
  <g fill="none" strokeLinecap="round"><path d={d} stroke={TRACO} strokeWidth="6.5" opacity=".35" /><path d={d} stroke={cor} strokeWidth="4" /></g>
);
const Mel = ({ x, y }: { x: number; y: number }) => (
  <g stroke={TRACO} strokeWidth="1.3" strokeLinejoin="round">
    <path d={`M${x - 21} ${y}q21 -15 42 0c4 6 1 13 -2 13s-4 -5 -6 -5 0 19 -5 19 -4 -15 -7 -15 -1 9 -5 9 -3 -10 -6 -10 -2 13 -6 13 -9 -16 -5 -24Z`} fill="#f2a71e" opacity=".94" />
    <path d={`M${x - 13} ${y + 1}q8 -5 17 -4`} fill="none" stroke="#ffe39a" strokeWidth="2.6" strokeLinecap="round" />
  </g>
);
const Pena = ({ x, y, gira, cor = "#fffaf0" }: { x: number; y: number; gira: number; cor?: string }) => (
  <g transform={`translate(${x} ${y}) rotate(${gira})`}><path d="M0 -10Q8 -2 0 11Q-7 -2 0 -10Z" fill={cor} stroke={TRACO} strokeWidth="1.1" /><path d="M0 -6V14" stroke={TRACO} strokeWidth="1" /></g>
);
const Lua = () => <><circle cx="204" cy="26" r="15" fill="#fdf0b8" /><circle cx="210" cy="22" r="13" fill="#3c4c74" /></>;
const Terra = ({ x }: { x: number }) => (
  <g stroke={TRACO} strokeWidth="1.3" strokeLinejoin="round"><path d={`M${x - 34} 142q2 -31 17 -29q6 -9 17 -8t17 8q15 -2 17 29Z`} fill="#8b5a33" /><path d={`M${x - 16} 119q5 -4 11 -3M${x + 6} 116q6 0 10 4`} fill="none" stroke="#c08a55" strokeWidth="2.2" strokeLinecap="round" /></g>
);

const heroi = (id: Lutador, pose: QuadroId, mais: Partial<Ator> = {}): Ator => ({ id, pose, x: 66, ...mais });
const alvo = (id: Lutador, mais: Partial<Ator> = {}): Ator => ({ id, x: 178, virado: true, pose: "tonto", ...mais });

const CENAS: Record<string, Cena> = {
  // ── Dona Crista
  "poder-galinha": { atores: [heroi("galinha", "poder"), alvo("marreco", { gira: 14 }), alvo("pombo", { x: 214, tamanho: 50, gira: 18 })], efeito: <><Ondas x={92} y={58} /><Fala x={112} y={30} tamanho={23}>CÓÓÓ!</Fala></> },
  escudada: {
    atores: [heroi("galinha", "golpe", { x: 72 }), alvo("gamba", { gira: 12, x: 182 })],
    efeito: <>
      <g transform="translate(138 74) rotate(14)"><ellipse rx="13" ry="25" fill="#b9c2c6" stroke={TRACO} strokeWidth="1.6" /><ellipse cx="-3" rx="8" ry="19" fill="#dfe6e8" /><circle cx="-5" r="4.5" fill="#7a4d2a" stroke={TRACO} strokeWidth="1.2" /></g>
      <Batida x={158} y={62} r={14} /><Estrelas x={186} y={34} /><Fala x={132} y={30}>BLÉIM!</Fala>
    </>,
  },
  ovoNaCara: {
    atores: [heroi("galinha", "golpe2"), alvo("rinoceronte", { tamanho: 84, x: 176 })],
    efeito: <>
      <path d="M94 62Q122 30 148 52" fill="none" stroke="#fffaf0" strokeWidth="2.4" strokeDasharray="5 6" strokeLinecap="round" />
      <g stroke={TRACO} strokeWidth="1.3" strokeLinejoin="round"><path d="M147 50q8 -9 17 -4q13 -4 15 7q8 8 -2 14q-1 12 -8 11q-3 -9 -9 -7q-3 11 -9 8q-1 -9 -8 -13q-6 -10 4 -16Z" fill="#fffdf4" /><circle cx="162" cy="60" r="7.5" fill="#f7b92f" /></g>
      <path d="M181 41l8 -6l-1 9l7 1l-8 6Z" fill="#fff6df" stroke={TRACO} strokeWidth="1.2" /><Fala x={120} y={27}>PLOFT!</Fala>
    </>,
  },
  // ── Lãzinha
  "poder-ovelha": {
    atores: [heroi("ovelha", "defesa", { x: 118, tamanho: 82 })],
    efeito: <>
      <g fill="#fffdf6" opacity=".62">{Array.from({ length: 14 }, (_, i) => <circle key={i} cx={118 + Math.cos((i / 14) * Math.PI * 2) * 52} cy={80 + Math.sin((i / 14) * Math.PI * 2) * 43} r="15" />)}</g>
      <Flecha x={58} y={48} gira={24} /><Batida x={176} y={66} r={12} /><Fala x={196} y={40}>FOFO!</Fala>
    </>,
  },
  noDeTrico: {
    atores: [heroi("ovelha", "golpe"), alvo("marreco", { x: 176 })],
    efeito: <>
      <g fill="none" stroke={TRACO} strokeWidth="5.6" strokeLinecap="round"><path d="M92 84Q120 128 154 108" /><path d="M154 106q22 -10 44 0M154 113q22 -10 44 0M156 120q20 -10 40 0" /></g>
      <g fill="none" stroke="#e8675a" strokeWidth="3.4" strokeLinecap="round"><path d="M92 84Q120 128 154 108" /><path d="M154 106q22 -10 44 0M154 113q22 -10 44 0M156 120q20 -10 40 0" /></g>
      <g><circle cx="118" cy="122" r="11" fill="#e8675a" stroke={TRACO} strokeWidth="1.4" /><path d="M109 118q9 -5 18 2M109 125q8 -6 17 3M116 112q6 9 2 20" fill="none" stroke="#fbd0c8" strokeWidth="1.6" /></g>
      <Fala x={184} y={32}>Opa?!</Fala>
    </>,
  },
  cobertorzinho: {
    atores: [heroi("ovelha", "festa", { x: 58 }), { id: "urso", pose: "parado", x: 164, virado: true, tamanho: 88 }],
    efeito: <>
      <g stroke={TRACO} strokeWidth="1.4" strokeLinejoin="round"><path d="M128 82Q164 66 202 82L208 124Q166 134 122 124Z" fill="#7fb0dd" opacity=".95" /><path d="M125 103Q166 92 205 103M146 77L142 129M184 77L189 129" fill="none" stroke="#f4faff" strokeWidth="4" /></g>
      <Coracao x={112} y={48} /><Coracao x={128} y={30} r={6} /><Fala x={204} y={32} cor="#c9ff9c" gira={6}>+vida</Fala>
    </>,
  },
  // ── Sargento Pestana
  "poder-coruja": { clima: "noite", atores: [heroi("coruja", "poder", { x: 116, alto: 42 }), alvo("urubu", { x: 200, tamanho: 62 }), alvo("rinoceronte", { x: 52, virado: true, pose: "parado", tamanho: 60 })], fundo: <Lua />, efeito: <><path d="M20 82Q70 4 176 72" fill="none" stroke="#cfe0ff" strokeWidth="2.6" strokeDasharray="6 7" strokeLinecap="round" /><Fala x={54} y={34} tamanho={16}>zzz…</Fala></> },
  flechaNoPe: { atores: [heroi("coruja", "golpe"), alvo("cupim", { x: 176 })], efeito: <><Flecha x={170} y={124} gira={52} /><Batida x={172} y={122} r={9} /><Fala x={188} y={32}>Ai, ai!</Fala></> },
  duasFlechas: { atores: [heroi("coruja", "golpe2", { x: 52 }), alvo("morcego", { x: 194, alto: 10 })], efeito: <><Flecha x={136} y={56} gira={-5} /><Flecha x={156} y={78} gira={4} /><Vento x={96} y={52} n={3} comprido={12} /><Fala x={106} y={30} tamanho={16}>Eram dois?</Fala></> },
  // ── Tião Cabeçada
  "poder-javali": { atores: [heroi("javali", "poder", { x: 100, tamanho: 88 }), alvo("rinoceronte", { x: 198, gira: 20, alto: 10 })], efeito: <><Vento x={48} y={62} n={4} comprido={34} /><Poeira x={52} /><Batida x={156} y={74} r={20} /><Fala x={176} y={28}>TUM!</Fala></> },
  cabecada: { atores: [heroi("javali", "golpe", { x: 74 }), alvo("gamba", { x: 196, gira: 24, alto: 16 })], efeito: <><Batida x={136} y={72} /><Vento x={176} y={78} n={2} comprido={18} /><Fala x={132} y={34}>Bom dia!</Fala></> },
  pisao: { atores: [heroi("javali", "golpe2", { x: 84 }), alvo("marreco", { x: 176 })], efeito: <><Batida x={148} y={122} r={13} /><path d="M160 103q8 -12 4 -24" fill="none" stroke="#fffaf0" strokeWidth="2.4" strokeDasharray="4 5" /><Fala x={186} y={32}>Meu dedão!</Fala></> },
  // ── Uivaldo
  "poder-lobo": { clima: "noite", atores: [heroi("lobo", "poder", { x: 98, tamanho: 88 }), { id: "ovelha", pose: "festa", x: 36, tamanho: 52 }, { id: "javali", pose: "festa", x: 178, tamanho: 60 }], fundo: <Lua />, efeito: <><Ondas x={116} y={42} cor="#ffe08a" /><Nota x={36} y={46} /><Nota x={182} y={48} torta={10} /><Fala x={70} y={24} tamanho={17}>Auuu!</Fala></> },
  rasteiraDoLobo: { atores: [heroi("lobo", "golpe", { x: 74, tamanho: 82 }), alvo("tamandua", { x: 176, gira: -58, alto: -6, tamanho: 76 })], efeito: <><Arco d="M120 112Q150 132 182 118" /><Estrelas x={150} y={40} /><Fala x={196} y={34} gira={6}>Ôpa!</Fala></> },
  desafinada: { atores: [heroi("lobo", "poder", { x: 106 }), alvo("pombo", { x: 196, gira: 14 }), { id: "formiga", x: 32, tamanho: 56, gira: -14 }], efeito: <><Nota x={136} y={42} torta={38} cor="#ff9b88" /><Nota x={158} y={66} torta={-44} cor="#ff9b88" /><Nota x={66} y={50} torta={24} cor="#ff9b88" /><path d="M146 88q6 -8 12 0t12 0M46 82q6 -8 12 0t12 0" fill="none" stroke="#ff9b88" strokeWidth="2.8" strokeLinecap="round" /><Fala x={112} y={24} tamanho={16}>Si… bemoool!</Fala></> },
  // ── Barão Melado
  "poder-urso": { atores: [heroi("urso", "poder", { x: 104, tamanho: 96 }), alvo("ganso", { x: 156, tamanho: 66, gira: -8 })], efeito: <><Coracao x={52} y={42} /><Coracao x={198} y={58} r={6} /><Estrelas x={166} y={32} /><Fala x={62} y={26} tamanho={16}>CREC!</Fala></> },
  patadaLarga: { atores: [heroi("urso", "golpe", { x: 74, tamanho: 92 }), alvo("marreco", { x: 162, tamanho: 62, gira: 12 }), alvo("pombo", { x: 210, tamanho: 58, gira: 22, alto: 8 })], efeito: <><Arco d="M108 40Q190 44 218 94" /><Arco d="M108 56Q172 60 196 104" /><Arco d="M108 72Q154 78 174 112" /></> },
  lambuzada: { atores: [heroi("urso", "golpe2", { x: 72, tamanho: 90 }), alvo("rinoceronte", { x: 180, tamanho: 80 })], efeito: <><Mel x={178} y={54} /><path d="M112 74Q136 46 158 60" fill="none" stroke="#f2a71e" strokeWidth="4" strokeLinecap="round" /><path d="M146 126q34 -10 66 0" fill="none" stroke="#f2a71e" strokeWidth="7" strokeLinecap="round" /><Fala x={186} y={30}>Eca…</Fala></> },
  // ── Os vilões
  "poder-ganso": { clima: "quente", atores: [heroi("ganso", "poder", { x: 56, tamanho: 84 }), { id: "marreco", x: 140, tamanho: 58 }, { id: "pombo", x: 196, tamanho: 54 }], efeito: <><Ondas x={82} y={48} /><Fala x={110} y={26} tamanho={23}>QUÁ!</Fala><Vento x={122} y={96} n={2} comprido={14} /><Vento x={180} y={96} n={2} comprido={14} /></> },
  "jeito-ganso": { atores: [heroi("ganso", "golpe", { x: 72, tamanho: 84 }), alvo("lobo", { x: 184, pose: "defesa" })], efeito: <><Batida x={132} y={62} r={15} /><Fala x={132} y={32}>NHAC!</Fala></> },
  asaNaCara: { atores: [heroi("ganso", "golpe", { x: 72, tamanho: 84 }), alvo("ovelha", { x: 184 })], efeito: <><Arco d="M92 34Q144 30 158 78" /><Pena x={134} y={42} gira={40} /><Pena x={164} y={34} gira={-24} /><Pena x={150} y={96} gira={70} /><Fala x={194} y={32} gira={6}>PLAFT!</Fala></> },
  "poder-tatu": { clima: "quente", atores: [heroi("tatu", "poder", { x: 98, tamanho: 74, gira: 80, alto: 2 }), alvo("lobo", { x: 192, gira: 22, alto: 14, tamanho: 72 })], efeito: <><circle cx="98" cy="84" r="43" fill="none" stroke="#fffaf0" strokeWidth="3.4" strokeDasharray="46 22" strokeLinecap="round" /><Vento x={44} y={70} n={4} comprido={28} /><Poeira x={58} /><Fala x={156} y={28}>STRIKE!</Fala></> },
  "jeito-tatu": { atores: [heroi("tatu", "defesa", { x: 124, tamanho: 88 })], efeito: <><Arco d="M76 30Q124 2 172 30" cor="#ffe08a" /><Flecha x={62} y={56} gira={150} /><Batida x={80} y={62} r={11} /><Batida x={174} y={70} r={11} /><Fala x={200} y={48}>Tóim!</Fala></> },
  rasteiraDeRabo: { atores: [heroi("tatu", "golpe", { x: 66, virado: true, tamanho: 80 }), alvo("galinha", { x: 178, gira: -62, tamanho: 70 })], efeito: <><Arco d="M96 116Q136 134 176 122" /><Pena x={150} y={48} gira={30} /><Estrelas x={184} y={42} /><Fala x={120} y={30} tamanho={16}>Desculpa!</Fala></> },
  "poder-urubu": { clima: "roxo", atores: [heroi("urubu", "poder", { x: 124, alto: 30, tamanho: 84 }), alvo("coruja", { x: 200, tamanho: 60 })], efeito: <><g transform="translate(66 60) rotate(-16)" stroke={TRACO} strokeWidth="1.5" strokeLinejoin="round"><path d="M-14 -5L10 -15V15L-14 5Z" fill="#f7b92f" /><rect x="-21" y="-6" width="8" height="12" rx="2" fill="#a8322a" /><path d="M-8 6l3 10h6l-3 -12" fill="#a8322a" /></g><Vento x={42} y={86} n={3} comprido={22} /><Fala x={66} y={28} tamanho={16}>É meu!</Fala></> },
  "jeito-urubu": { clima: "roxo", atores: [heroi("urubu", "parado", { x: 66, tamanho: 86 }), alvo("ovelha", { x: 184, tamanho: 64 })], efeito: <><g fill="none" stroke="#d6a6ff" strokeWidth="2.8" strokeLinecap="round"><path d="M96 48Q130 38 156 66" /><path d="M96 58Q130 52 154 78" strokeDasharray="6 6" /></g><path d="M184 28q-10 0 -10 8t9 7 6 -9 -7 -3" fill="none" stroke="#d6a6ff" strokeWidth="3" strokeLinecap="round" /><Fala x={110} y={26} tamanho={16}>Tsc, tsc…</Fala></> },
  agouro: { clima: "roxo", atores: [heroi("urubu", "golpe", { x: 62, tamanho: 82 }), alvo("urso", { x: 184, tamanho: 82 })], efeito: <><g fill="none" strokeWidth="4"><circle cx="184" cy="72" r="28" stroke="#fffaf0" strokeWidth="7" /><circle cx="184" cy="72" r="28" stroke="#d8372a" /><circle cx="184" cy="72" r="13" stroke="#d8372a" /><path d="M184 36v15M184 93v15M148 72h15M205 72h15" stroke="#d8372a" strokeLinecap="round" /></g><Fala x={112} y={28} tamanho={16}>Que saúde, hein?</Fala></> },
  "poder-tamandua": { clima: "quente", atores: [heroi("tamandua", "poder", { x: 60, tamanho: 88 }), alvo("coruja", { x: 200, tamanho: 60, gira: -14 })], efeito: <><path d="M94 74C126 44 146 104 192 82" fill="none" stroke={TRACO} strokeWidth="9.5" strokeLinecap="round" /><path d="M94 74C126 44 146 104 192 82" fill="none" stroke="#ec8a92" strokeWidth="7" strokeLinecap="round" /><path d="M100 68C124 50 142 86 172 84" fill="none" stroke="#ffc5c8" strokeWidth="1.8" strokeLinecap="round" /><Fala x={148} y={34}>SLURP!</Fala></> },
  "jeito-tamandua": { atores: [heroi("tamandua", "parado", { x: 58, tamanho: 88 }), { id: "formiga", x: 126, tamanho: 48, virado: true }, { id: "formiga", x: 168, tamanho: 48, virado: true }, { id: "formiga", x: 210, tamanho: 48, virado: true }], efeito: <Fala x={168} y={52} tamanho={16}>Cadê o piquenique?</Fala> },
  abracoApertado: { atores: [heroi("tamandua", "poder", { x: 90, tamanho: 94 }), alvo("javali", { x: 146, tamanho: 66, gira: -6 })], efeito: <><Arco d="M112 72Q152 58 182 82" cor="#c9a27a" /><Arco d="M112 94Q152 84 184 100" cor="#c9a27a" /><Coracao x={48} y={36} r={7} /><Fala x={186} y={42}>Me solta!</Fala></> },
  // ── Os servos
  "truque-marreco": { atores: [{ id: "marreco", x: 46, tamanho: 64 }, { id: "marreco", x: 108, tamanho: 70 }, { id: "marreco", x: 176, tamanho: 76 }], efeito: <><path d="M28 34H196l-10 -8M196 34l-10 8" fill="none" stroke="#ffe08a" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /><Fala x={106} y={24} tamanho={15} gira={0}>Quá, quá, quá!</Fala></> },
  "truque-pombo": { atores: [heroi("pombo", "poder", { alto: 18 }), alvo("galinha", { x: 184 })], efeito: <><g transform="translate(128 48) rotate(12)" stroke={TRACO} strokeWidth="1.4"><rect x="-17" y="-11" width="34" height="23" rx="2" fill="#fffdf4" /><path d="M-17 -11L0 3L17 -11" fill="none" /><circle cx="0" cy="3" r="4" fill="#d8372a" /></g><Vento x={102} y={42} n={2} comprido={14} /><Fala x={188} y={32} tamanho={16}>Para mim?</Fala></> },
  "truque-rinoceronte": { atores: [{ id: "rinoceronte", x: 138, tamanho: 96, virado: true }], efeito: <><Flecha x={74} y={50} gira={196} /><Flecha x={62} y={94} gira={160} /><Batida x={88} y={74} r={13} /><Fala x={186} y={30} tamanho={17}>Nem senti.</Fala></> },
  "truque-toupeira": { atores: [{ id: "toupeira", x: 78, tamanho: 80, alto: -26 }, alvo("coruja", { x: 180, virado: false, pose: "defesa" })], efeito: <><Terra x={78} /><g fill="#8b5a33"><circle cx="38" cy="70" r="4" /><circle cx="122" cy="62" r="5" /><circle cx="112" cy="84" r="3" /></g><Fala x={84} y={28} tamanho={16}>É a praia?</Fala></> },
  "truque-morcego": { clima: "noite", atores: [heroi("morcego", "golpe", { x: 80, alto: 14, tamanho: 80 }), alvo("urso", { x: 186, tamanho: 82 })], fundo: <Lua />, efeito: <><Coracao x={128} y={62} r={9} cor="#8fd45a" /><Coracao x={108} y={44} r={6} cor="#8fd45a" /><path d="M150 76q-10 -10 -18 -8" fill="none" stroke="#c9ff9c" strokeWidth="2.6" strokeDasharray="4 5" strokeLinecap="round" /><Fala x={70} y={26} tamanho={16}>Nham!</Fala></> },
  "truque-gamba": { atores: [heroi("gamba", "golpe", { x: 60 }), alvo("lobo", { x: 184, gira: 8 })], efeito: <><g fill="#a8c94a" opacity=".78"><circle cx="164" cy="66" r="18" /><circle cx="188" cy="54" r="21" /><circle cx="208" cy="74" r="17" /><circle cx="180" cy="84" r="16" /></g><g transform="translate(124 58) rotate(28)" stroke={TRACO} strokeWidth="1.4"><path d="M-4 -14h8v7q9 4 9 13t-13 9 -13 -9 9 -13Z" fill="#cfe58a" /><rect x="-5" y="-18" width="10" height="5" rx="1.5" fill="#a87443" /></g><Fala x={116} y={28} tamanho={16}>Parfum!</Fala></> },
  "truque-formiga": { atores: [{ id: "formiga", x: 40, tamanho: 58 }, { id: "formiga", x: 92, tamanho: 58 }, alvo("javali", { x: 146, tamanho: 76, virado: false }), { id: "formiga", x: 206, tamanho: 58, virado: true }], efeito: <><Batida x={112} y={78} r={10} /><Batida x={182} y={78} r={10} /><Fala x={144} y={30} tamanho={16}>Um, dois, três e já!</Fala></> },
  "truque-cupim": { atores: [heroi("cupim", "golpe", { x: 62 }), alvo("lobo", { x: 194, pose: "defesa", tamanho: 74 })], efeito: <><g transform="translate(128 74) rotate(-32)" stroke={TRACO} strokeWidth="1.4" strokeLinejoin="round"><path d="M-30 -4H12q-3 4 1 5t-2 4H-30Z" fill="#c99255" /><path d="M18 -5q-4 5 1 6t-3 4H34V-5Z" fill="#c99255" /></g><g fill="#c99255" stroke={TRACO} strokeWidth=".8"><circle cx="112" cy="104" r="3" /><circle cx="128" cy="112" r="2.4" /><circle cx="142" cy="102" r="2.8" /></g><Fala x={96} y={30} tamanho={16}>Croc, croc!</Fala></> },
};

/** Cada habilidade do jogo tem a imagem dela aqui (conferido em CenaDaHabilidade.test.ts). */
export const TEM_CENA = (id: string): boolean => id in CENAS;

export function CenaDaHabilidade({ id, nome }: { id: string; nome: string }) {
  const cena = CENAS[id];
  if (!cena) return null;
  return (
    <span className={`wb-cena-hab ${cena.clima ?? ""}`} role="img" aria-label={nome}>
      <span aria-hidden="true">
        <svg viewBox="0 0 240 140">{cena.fundo}<ellipse cx="120" cy="131" rx="136" ry="17" className="chao" /></svg>
        {cena.atores.map((a, i) => (
          <span key={i} style={{ left: a.x, bottom: 13 + (a.alto ?? 0), transform: `translateX(-50%) rotate(${a.gira ?? 0}deg)` }}>
            <RetratoDoBicho id={a.id} pose={a.pose} altura={a.tamanho ?? 74} virado={a.virado} />
          </span>
        ))}
        <svg viewBox="0 0 240 140">{cena.efeito}</svg>
      </span>
    </span>
  );
}

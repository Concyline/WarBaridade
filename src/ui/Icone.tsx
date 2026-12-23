import type { Resources } from "../core/game";
import { costSummary, emTurnos, formatNumber } from "./textos";

export type NomeDoIcone = "patacas" | "madeira" | "comida" | "tempo" | "cama";

const TRACO = { stroke: "#2a180d", strokeWidth: 2.4, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Ícones no traço do jogo. São enfeite: quem usa escreve o nome do recurso para o leitor de tela. */
export function Icone({ nome }: { nome: NomeDoIcone }) {
  return (
    <svg className="icone" viewBox="0 0 48 48" fill="none" aria-hidden="true" {...TRACO}>
      {nome === "patacas" && (
        <>
          <ellipse cx="25" cy="26" rx="19" ry="19" fill="#b97a10" />
          <circle cx="23.500" cy="23.500" r="18" fill="#ffc83d" />
          <circle cx="23.500" cy="23.500" r="13.500" fill="#ffe08a" stroke="#d9951c" strokeWidth="2" />
          <path d="M23.500 34v-6M23.500 28l-8-9q3 0 4.500-2.500 2 2 3.500-2 1.500 4 3.500 2 1.500 2.500 4.500 2.500z" fill="#b97a10" stroke="#8a560a" strokeWidth="1.800" />
          <path d="M10 18q3-8 11-9.500" stroke="#fffbe6" strokeWidth="2.600" />
        </>
      )}
      {nome === "madeira" && (
        <>
          <path d="M14 12L41 7q4 5 1 12L15 26z" fill="#8a5429" />
          <path d="M20 14l18-3.500M22 20l17-4" stroke="#5a3519" strokeWidth="1.600" />
          <path d="M12 26l28-5q4 6 1 13L13 42z" fill="#a8703a" />
          <path d="M20 30l18-4M21 36l18-5" stroke="#6b4225" strokeWidth="1.600" />
          <ellipse cx="13.500" cy="19" rx="6" ry="7.500" fill="#e7bd7e" />
          <ellipse cx="13.500" cy="19" rx="2.600" ry="3.400" stroke="#a8703a" strokeWidth="1.600" />
          <ellipse cx="12" cy="34" rx="7" ry="8.500" fill="#f0cd94" />
          <ellipse cx="12" cy="34" rx="3.200" ry="4" stroke="#a8703a" strokeWidth="1.600" />
        </>
      )}
      {nome === "comida" && (
        <>
          <path d="M9 27L4 20q-3-1-2-4 1-2 3-1 0-3 3-3 3 1 2 4l6 6z" fill="#fffaf0" transform="translate(2 18) rotate(-18 10 20)" />
          <path d="M12 31Q8 14 23 7t21 9q4 14-9 21T12 31z" fill="#c8682c" />
          <path d="M17 27q-1-11 9-16" stroke="#f2a45e" strokeWidth="4" />
          <path d="M37 16q2 8-5 14" stroke="#8a3d15" strokeWidth="2.400" />
        </>
      )}
      {nome === "tempo" && (
        <>
          <path d="M12 6h24M12 42h24" strokeWidth="6" />
          <path d="M12 6h24M12 42h24" stroke="#a8703a" strokeWidth="2.600" />
          <path d="M15 9h18q0 9-7 15 7 6 7 15H15q0-9 7-15-7-6-7-15z" fill="#e4f3f7" />
          <path d="M19 15h10q-2 4-5 7-3-3-5-7zM17 37q2-6 7-8 5 2 7 8z" fill="#f2b63d" stroke="none" />
        </>
      )}
      {nome === "cama" && (
        <>
          <path d="M5 12v27M43 24v15M5 33h38" strokeWidth="5.500" />
          <path d="M5 33v-8h38v8z" fill="#c8322a" />
          <path d="M9 25q-1-7 5-7h6q4 0 4 7z" fill="#fffaf0" />
          <path d="M5 12v27M43 24v15" stroke="#a8703a" strokeWidth="2" />
        </>
      )}
    </svg>
  );
}

/** Custo com ícones. O que falta no cofre aparece em vermelho e sublinhado. */
export function Custo({ custo, turnos, tem }: { custo: Resources; turnos?: number; tem?: Resources }) {
  return (
    <span className="custo" role="img" aria-label={`${costSummary(custo)}${turnos === undefined ? "" : `, ${emTurnos(turnos)}`}`}>
      {(["patacas", "madeira", "comida"] as const).filter((r) => custo[r] > 0).map((r) => (
        <span key={r} className={tem && tem[r] < custo[r] ? "falta" : undefined}><Icone nome={r} />{formatNumber(custo[r])}</span>
      ))}
      {turnos !== undefined && <span><Icone nome="tempo" />{emTurnos(turnos)}</span>}
    </span>
  );
}

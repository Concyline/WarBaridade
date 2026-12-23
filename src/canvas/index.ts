/**
 * Porta de entrada do desenho. Em React, cada cena vive dentro de um useEffect:
 *
 *   function Batalha({ luta, aoTerminar }: { luta: BattleState; aoTerminar(r: RelatorioBatalha): void }) {
 *     const canvas = useRef<HTMLCanvasElement>(null);
 *     const cena = useRef<CenaBatalha | null>(null);
 *     useEffect(() => {
 *       const c = criarCenaBatalha(canvas.current!, luta, { aoTerminar });
 *       cena.current = c;
 *       return () => c.destruir();
 *     }, [luta]);
 *     return (
 *       <div style={{ height: "60dvh" }}>
 *         <canvas ref={canvas} aria-label="Batalha" />
 *       </div>
 *     );
 *   }
 *
 * Mapa e aldeia seguem igual, com um segundo useEffect chamando cena.current?.atualizar(state).
 */
export { criarCenaBatalha, type CenaBatalha, type OpcoesCenaBatalha } from "./batalha";
export { corDoDono, criarCenaMapa, type CenaMapa, type OpcoesCenaMapa } from "./mapa";
export { casaNoPonto, CENARIO } from "./campo";
export { criarCenaTabuleiro, type Arrumando, type CenaTabuleiro, type Seta } from "./tabuleiro";
export { criarCenaDoResultado, type NaFoto } from "./resultado";
export { carregarMovimentos } from "./movimentos";
export { criarCenaAldeia, type CenaAldeia, type OpcoesCenaAldeia } from "./aldeia";
export { carregarSprites, desenharBicho, SPRITES, type QuadroId, type SpriteConfig } from "./sprites";
export { ETIQUETAS, fraquezaDe, type Fraqueza } from "./baloes";
export { COR_ESPECIE, VISUAL } from "./visual";

/**
 * Porta de entrada do desenho. Em React, cada cena vive dentro de um useEffect:
 *
 *   function Mapa({ mundo }: { mundo: GameWithWorld }) {
 *     const canvas = useRef<HTMLCanvasElement>(null);
 *     const cena = useRef<CenaMapa | null>(null);
 *     useEffect(() => {
 *       const c = criarCenaMapa(canvas.current!, mundo, { aoEscolher });
 *       cena.current = c;
 *       return () => c.destruir();
 *     }, []);
 *     useEffect(() => cena.current?.atualizar(mundo), [mundo]);
 *     return <div className="wb-cena"><canvas ref={canvas} /></div>;
 *   }
 *
 * A luta é contada lance por lance: veja LutaNoTabuleiro.tsx.
 */
export { corDoDono, criarCenaMapa, type CenaMapa, type FolgaDaTela, type OpcoesCenaMapa } from "./mapa";
export { casaNoPonto, CENARIO } from "./campo";
export { criarCenaTabuleiro, type Arrumando, type CenaTabuleiro, type Seta } from "./tabuleiro";
export { criarCenaDoResultado, type NaFoto } from "./resultado";
export { carregarMovimentos } from "./movimentos";
export { CARGA, desenharAjudante, PREDIO_DO_AJUDANTE, type Carga } from "./ajudante";
export { criarCenaAldeia, LOTES, type CenaAldeia, type Lugar, type OpcoesCenaAldeia } from "./aldeia";
export { carregarSprites, desenharBicho, SPRITES, type QuadroId, type SpriteConfig } from "./sprites";
export { formatoDe, type Formato } from "./vista";
export { COR_ESPECIE, VISUAL } from "./visual";

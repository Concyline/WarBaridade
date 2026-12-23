import { useSyncExternalStore } from "react";
import { formatoDe, type Formato } from "../canvas/vista";

const avisar = (mudou: () => void) => {
  window.addEventListener("resize", mudou);
  return () => window.removeEventListener("resize", mudou);
};

/** O arranjo da tela agora, com a mesma conta das cenas. `grande`: a partir daqui a barra e as janelas crescem. */
export function useFormato(): { formato: Formato; grande: boolean } {
  const formato = useSyncExternalStore(avisar, () => formatoDe(window.innerWidth, window.innerHeight));
  const grande = useSyncExternalStore(avisar, () => window.innerWidth >= 1600 && window.innerHeight >= 800);
  return { formato, grande };
}

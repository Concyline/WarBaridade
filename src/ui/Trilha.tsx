import { useEffect } from "react";
import { audio } from "../audio/audio";
import type { MusicaId } from "../audio/musica";

/** Diz qual música toca enquanto esta parte da tela está aberta. Repetir a mesma não recomeça a faixa. */
export function Trilha({ id }: { id: MusicaId }) {
  useEffect(() => audio.musica(id), [id]);
  return null;
}

import { useSyncExternalStore } from "react";
import { audio } from "../audio/audio";

/** Liga e desliga o som. A escolha fica salva no aparelho. */
export function BotaoSom() {
  const mudo = useSyncExternalStore(audio.aoMudarMudo, () => audio.mudo);
  return (
    <button type="button" className="ghost-button light" aria-pressed={!mudo} onClick={() => audio.alternarMudo()}>
      {mudo ? "🔇 Som desligado" : "🔊 Som ligado"}
    </button>
  );
}

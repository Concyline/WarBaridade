import { useSyncExternalStore } from "react";
import { audio } from "../audio/audio";

/** Liga e desliga o som. A escolha fica salva no aparelho. */
export function BotaoSom({ className = "ghost-button light" }: { className?: string }) {
  const mudo = useSyncExternalStore(audio.aoMudarMudo, () => audio.mudo);
  return (
    <button type="button" className={className} aria-pressed={!mudo} onClick={() => audio.alternarMudo()}>
      {mudo ? "🔇 Som desligado" : "🔊 Som ligado"}
    </button>
  );
}

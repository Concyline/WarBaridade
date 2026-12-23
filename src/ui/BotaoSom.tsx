import { useSyncExternalStore } from "react";
import { audio } from "../audio/audio";

/** Música e efeitos ligam e desligam separados. A escolha fica salva no aparelho. */
export function BotaoSom({ className }: { className: string }) {
  const semEfeitos = useSyncExternalStore(audio.aoMudarMudo, () => audio.mudo);
  const semMusica = useSyncExternalStore(audio.aoMudarMudoMusica, () => audio.musicaMuda);
  return (
    <>
      <button type="button" className={className} aria-pressed={!semMusica} onClick={() => audio.alternarMudoMusica()}>
        <Som corte={semMusica}><path d="M9 18V6l11-2v11" fill="none" /><ellipse cx="6.500" cy="18" rx="3" ry="2.500" /><ellipse cx="17.500" cy="15.500" rx="3" ry="2.500" /></Som>
        Música {semMusica ? "desligada" : "ligada"}
      </button>
      <button type="button" className={className} aria-pressed={!semEfeitos} onClick={() => audio.alternarMudo()}>
        <Som corte={semEfeitos}><path d="M4 9.500h4l5-4.500v14l-5-4.500H4z" /><path d="M16.500 9q2 3 0 6M19 6.500q4 5.500 0 11" fill="none" /></Som>
        Efeitos {semEfeitos ? "desligados" : "ligados"}
      </button>
    </>
  );
}

function Som({ corte, children }: { corte: boolean; children: React.ReactNode }) {
  return <svg className="wb-som" viewBox="0 0 24 24" aria-hidden="true">{children}{corte && <path d="M4 4l16 16" stroke="#d8372a" strokeWidth="3" />}</svg>;
}

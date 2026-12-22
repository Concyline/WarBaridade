import keyArt from "../../img/key-art-01-principal-menor.jpg";
import { BotaoSom } from "./BotaoSom";
import "./jogo.css";

interface Props {
  /** Nome da vila, ou null para quem ainda não entrou ou não nomeou. */
  vila: string | null;
  logado: boolean;
  onJogar(): void;
  onRefazerTutorial?(): void;
  onSair(): void;
}

export function MenuInicial({ vila, logado, onJogar, onRefazerTutorial, onSair }: Props) {
  return (
    <main className="wb-menu" style={{ backgroundImage: `url(${keyArt})` }}>
      <div className="wb-menu-caixa">
        <h1>WarBaridade</h1>
        <p>Em busca da batalha perfeita.</p>
        <button type="button" className="wb-btn forte grande" onClick={onJogar}>
          {vila ? `Voltar para ${vila}` : "Jogue Agora!"}
        </button>
        <div className="wb-linha centro">
          <BotaoSom />
          {vila && onRefazerTutorial && (
            <button type="button" className="wb-btn" onClick={onRefazerTutorial}>Refazer o tutorial</button>
          )}
          {logado && <button type="button" className="wb-btn" onClick={onSair}>Sair da conta</button>}
        </div>
        <small>Grátis, sem pay-to-win. Família 10+.</small>
      </div>
    </main>
  );
}

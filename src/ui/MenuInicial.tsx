import logo from "../../img/logo.webp";
import { BotaoSom } from "./BotaoSom";
import { FundoVivo } from "./FundoVivo";
import { RetratoDoBicho } from "./RetratoDoBicho";
import { Trilha } from "./Trilha";
import "./jogo.css";

interface Props {
  /** Nome da vila, ou null para quem ainda não entrou ou não nomeou. */
  vila: string | null;
  logado: boolean;
  onJogar(): void;
  onGuia?(): void;
  onRefazerTutorial?(): void;
  onSair(): void;
}

export function MenuInicial({ vila, logado, onJogar, onGuia, onRefazerTutorial, onSair }: Props) {
  return (
    <main className="wb-menu">
      <Trilha id="tema" />
      <FundoVivo />
      <h1 className="wb-logo"><img src={logo} alt="WarBaridade: em busca da batalha perfeita" width={957} height={372} /></h1>
      <div className="wb-elenco esquerda"><RetratoDoBicho id="urso" altura={250} /><RetratoDoBicho id="galinha" pose="poder" altura={190} /></div>
      <div className="wb-elenco direita"><RetratoDoBicho id="ovelha" pose="festa" altura={170} virado /><RetratoDoBicho id="lobo" altura={240} virado /></div>
      <div className="wb-menu-caixa">
        <button type="button" className="wb-btn jogar" onClick={onJogar}>
          {vila ? `Voltar para ${vila}` : "Jogue Agora!"}
        </button>
        <div className="wb-linha centro">
          <BotaoSom className="wb-btn" />
          {vila && onGuia && <button type="button" className="wb-btn" onClick={onGuia}>Guia do jogo</button>}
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

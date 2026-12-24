import { useEffect, useState } from "react";
import logo from "../../img/logo.webp";
import { BotaoSom } from "./BotaoSom";
import { FundoVivo } from "./FundoVivo";
import { RetratoDoBicho } from "./RetratoDoBicho";
import { Trilha } from "./Trilha";
import "./jogo.css";

interface PromptDeInstalacao {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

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
  const [promptInstalacao, setPromptInstalacao] = useState<PromptDeInstalacao | null>(null);

  useEffect(() => {
    const instalado =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (instalado) return;
    const aoInstalar = (evento: Event) => {
      evento.preventDefault();
      setPromptInstalacao(evento as unknown as PromptDeInstalacao);
    };
    const aceitou = () => setPromptInstalacao(null);
    window.addEventListener("beforeinstallprompt", aoInstalar);
    window.addEventListener("appinstalled", aceitou);
    return () => {
      window.removeEventListener("beforeinstallprompt", aoInstalar);
      window.removeEventListener("appinstalled", aceitou);
    };
  }, []);

  async function instalarApp() {
    if (!promptInstalacao) return;
    await promptInstalacao.prompt();
    const escolha = await promptInstalacao.userChoice.catch(() => ({ outcome: "dismissed" as const }));
    if (escolha.outcome === "accepted") setPromptInstalacao(null);
  }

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
          {promptInstalacao && <button type="button" className="wb-btn" onClick={() => void instalarApp()}>Instalar app</button>}
          {vila && onGuia && <button type="button" className="wb-btn" onClick={onGuia}>Guia do jogo</button>}
          {vila && onRefazerTutorial && (
            <button type="button" className="wb-btn" onClick={onRefazerTutorial}>Refazer o tutorial</button>
          )}
          {logado && <button type="button" className="wb-btn" onClick={onSair}>Sair da conta</button>}
        </div>
        <small>Grátis, sem pay-to-win. Família 10+ · <strong>Versão v{__WARBARIDADE_VERSAO__}</strong></small>
      </div>
    </main>
  );
}

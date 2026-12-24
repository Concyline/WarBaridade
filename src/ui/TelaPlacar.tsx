import { useCallback, useEffect, useState } from "react";
import type { Pontuacao } from "../core/placar";
import { api, ApiError, type PublicUser } from "./servico";
import { formatNumber } from "./textos";
import "./placar.css";

interface EntradaDoPlacar {
  posicao: number;
  nickname: string;
  vila: string;
  pontos: Pontuacao;
  turno: number;
  atualizadoEm: string;
  voce: boolean;
}

interface RespostaDoPlacar {
  placar: EntradaDoPlacar[];
  voce: EntradaDoPlacar | null;
}

function quando(iso: string): string {
  const data = new Date(iso);
  return Number.isFinite(data.getTime())
    ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(data)
    : "—";
}

/** Placar: quem está jogando e quantos pontos já juntou. Pontos vêm do servidor (core/placar.ts). */
export function TelaPlacar({ user }: { user: PublicUser }) {
  const [placar, setPlacar] = useState<EntradaDoPlacar[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      const dados = await api<RespostaDoPlacar>("/api/placar");
      setPlacar(dados.placar);
      setErro(null);
    } catch (caught) {
      setErro(caught instanceof ApiError ? caught.message : "Não consegui carregar o placar.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
    const timer = window.setInterval(() => {
      if (!document.hidden) void carregar();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [carregar]);

  const voce = placar.find((entrada) => entrada.voce) ?? null;

  return (
    <div className="wb-placar">
      <section className="wb-placar-painel" aria-labelledby="placar-titulo">
        <div className="wb-placar-topo">
          <div>
            <h2 id="placar-titulo">Placar da ilha</h2>
            <p>
              Pontos = recursos guardados + prédios (nível ×100) + tropa (×10) + treino dos heróis (×20)
              + terras conquistadas (×250) + reputação (×5).
            </p>
          </div>
          <button type="button" className="wb-btn" onClick={() => void carregar()} disabled={carregando}>
            Atualizar
          </button>
        </div>

        {erro && <p className="wb-placar-erro" role="alert">{erro}</p>}
        {carregando && placar.length === 0 && <p className="wb-placar-nota">Procurando os chefes na ilha…</p>}
        {!carregando && placar.length === 0 && !erro && (
          <p className="wb-placar-nota">Ninguém no placar ainda. Seja o primeiro chefe a aparecer aqui!</p>
        )}

        {placar.length > 0 && (
          <table className="wb-placar-tabela">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Jogador</th>
                <th scope="col">Vila</th>
                <th scope="col" className="wb-placar-num">Pontos</th>
                <th scope="col" className="wb-placar-num wb-placar-oculto">Terras</th>
                <th scope="col" className="wb-placar-num wb-placar-oculto">Turno</th>
                <th scope="col" className="wb-placar-visto">Visto</th>
              </tr>
            </thead>
            <tbody>
              {placar.map((entrada) => (
                <tr key={entrada.nickname} className={entrada.voce ? "voce" : undefined}>
                  <td>
                    <span className={`wb-posicao p${Math.min(entrada.posicao, 4)}`}>{entrada.posicao}</span>
                  </td>
                  <td>
                    <strong>{entrada.nickname}</strong>
                    {entrada.voce && <span className="wb-voce">você</span>}
                  </td>
                  <td>{entrada.vila}</td>
                  <td className="wb-placar-num"><strong>{formatNumber(entrada.pontos.total)}</strong></td>
                  <td className="wb-placar-num wb-placar-oculto">{entrada.pontos.terras}</td>
                  <td className="wb-placar-num wb-placar-oculto">{entrada.turno}</td>
                  <td className="wb-placar-visto">{quando(entrada.atualizadoEm)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {voce && (
          <p className="wb-placar-nota">
            Você é <strong>{voce.posicao}º</strong> com <strong>{formatNumber(voce.pontos.total)} pontos</strong> —
            {" "}{voce.pontos.terras} terra(s), reputação {voce.pontos.reputacao}. Bora passar o chefe acima?
          </p>
        )}
        <p className="wb-placar-nota wb-placar-atualiza">Atualiza a cada 30s. Só quem já jogou uma vez aparece.</p>
        <span className="wb-so-leitor">Conta visível nesta tela: {user.nickname}</span>
      </section>
    </div>
  );
}

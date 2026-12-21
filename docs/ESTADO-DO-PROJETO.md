# ESTADO DO PROJETO — WarBaridade

> Arquivo vivo. Depois de cada thread, cole aqui o bloco PASSAGEM e reenvie este arquivo ao conhecimento do Projeto (substituindo o antigo).

## Já existe no repositório (starter da branch TEC, v0.1.0)
- Login na API Bun (nickname + senha, Argon2id, sessão por cookie), save da vila na API (arquivo local em dev, Turso em produção), concorrência por `version`.
- `src/core/game.ts`: 6 espécies (`galinha, ovelha, coruja, javali, lobo, urso`) com produção por trabalhador e comida; `GameState { villageName, resources{patacas,madeira,comida}, troops, buildings, lastTickAt }`; prédios `commandCenter, farm, sawmill, mint` (nível máx. 10); produção por tempo (máx. 8 h), filtro de nomes.
- Tela React (`src/App.tsx`): conta, nomear vila, alocar tropa (trabalhando / pronta / reserva), evoluir prédios.

## Falta para o MVP (GDD §11)
- Batalha híbrida, mapa, players de IA, diplomacia, tutorial, Quartel/Alojamento, treino e tempo de construção, render Canvas, áudio.

## Passagens das threads
(cole abaixo)

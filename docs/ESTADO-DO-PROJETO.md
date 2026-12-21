# ESTADO DO PROJETO — WarBaridade

> Arquivo vivo. Depois de cada thread, cole aqui o bloco PASSAGEM e reenvie este arquivo ao conhecimento do Projeto (substituindo o antigo).

## Já existe no repositório (starter da branch TEC, v0.1.0)
- Login na API Bun (nickname + senha, Argon2id, sessão por cookie), save da vila na API (arquivo local em dev, Turso em produção), concorrência por `version`.
- `src/core/game.ts`: 6 espécies (`galinha, ovelha, coruja, javali, lobo, urso`) com produção por trabalhador e comida; `GameState { villageName, resources{patacas,madeira,comida}, troops, buildings, lastTickAt }`; prédios `commandCenter, farm, sawmill, mint` (nível máx. 10); produção por tempo (máx. 8 h), filtro de nomes.
- Tela React (`src/App.tsx`): conta, nomear vila, alocar tropa (trabalhando / pronta / reserva), evoluir prédios.

## Falta para o MVP (GDD §11)
- Batalha híbrida, mapa, players de IA, diplomacia, tutorial, Quartel/Alojamento, treino e tempo de construção, render Canvas, áudio.

## Passagens das threads

### PASSAGEM — Thread 0 (Protótipo jogável) — 21/12/2026
- Entregue: protótipo HTML único com o loop completo do MVP (menu, tutorial, aldeia, tropa, mapa, diplomacia, batalha híbrida, relatório, som, save).
- Arquivos: prototipo/warbaridade.html, prototipo/warbaridade.test.ts (18 testes, "bun test").
- Contratos/tipos novos: prédios "barracks" e "lodge" (saves antigos entram com nível 1); GameState ganha clock, obras, fila, terr, ias, ataque, ofertas. TroopGroup não mudou (count/working/standbyMode). Funções a portar: advance, calcRates, aplicarBatalha, criarBatalha, passoBatalha, usarPoder.
- Valores provisórios: tudo em BALANCE (ritmo, custos, camas, combate, perdas, saque, diplomacia, meta).
- Pendente / próximo passo: Áureo jogar e validar números e sons; portar CORE, IA e BATALHA para src/core/*.ts; trocar os desenhos pelas artes dos bichos.

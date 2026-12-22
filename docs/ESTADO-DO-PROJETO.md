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

### PASSAGEM — Thread 1 (Core da batalha) — 21/12/2026
- Entregue: batalha híbrida em TypeScript puro, determinística (seed + ticks de 50 ms), com 6 poderes, 6 fraquezas, cerco dos fracos, 4 terrenos, IA de poderes, relatório, derrota leve e captura. 49 testes.
- Arquivos: src/core/balance.ts, src/core/battle.ts, src/core/battle.test.ts. game.ts não mudou.
- Contratos/tipos novos que outras threads devem usar:
  - createBattle(ataque: Tropa, defesa: Tropa, { diaOuNoite, seed?, terreno?, ia?, envergonhados?, saque?, captura?, nomes? }): BattleState. ia = lados que usam poder sozinhos; padrão ["defesa"].
  - step(state, dtMs): altera o próprio state; aceita qualquer dt.
  - triggerPower(state, lado, especie): boolean. lado = "ataque" | "defesa".
  - isOver(state): boolean; result(state): RelatorioBatalha | null.
  - RelatorioBatalha: vencedor, perdedor, motivo, duracaoMs, conquista, ataque/defesa { enviados, caidos, perdas, sobreviventes, saldo }, capturados, saque, vergonha { lado, forca, duracaoMin }, resumo, eventosComicos: string[].
  - Render: state.unidades (x, y, vida, vidaMax, especie, lado, oculto), CAMPO 900x520 (ataque à esquerda), unitPose(u), state.mel, state.palicada, drainEvents(state) uma vez por quadro (som, balão de fala, dano, onda, flecha, parede...).
  - UI: powerStatus(state, lado, especie) { disponivel, pronto, faltaMs, totalMs }, armyHealth(state, lado) de 0 a 1, isGoodMoment (dica do tutorial), troopStrength (risco), troopSlots (vagas).
  - Vila: readyTroops(troops) diz quem pode lutar; applyResult(troops, relatorio, lado) devolve o TroopMap novo. O saque é somado por quem chama.
- Valores provisórios: tudo em BALANCE (src/core/balance.ts).
  - Golpe (s), galinha a urso: 0,6 / 0,9 / 1,3 / 1,8 / 2,0 / 3,2. Recarga (s): 8 / 10 / 12 / 15 / 16 / 21. Treino (min): 3 / 4 / 6 / 10 / 11 / 16.
  - Vida, dano, alcance, velocidade, custo, vagas, força e efeitos de cada poder.
  - Perdas: 60% dos caídos do perdedor e 35% dos do vencedor. Vergonha: -10% por 15 min.
  - Cerco: 4 ou mais bichos mais fracos em volta. Rendição: abaixo de 12% da saúde. Limite: 100 s.
  - Saque padrão pela força do vencido; defesa vitoriosa ganha metade das Patacas. Marcha: 40 vagas.
  - Comida continua vindo de game.ts (javali 1,4 come um pouco mais que lobo 1,3).
- Pendente / próximo passo: Áureo validar números e a captura quando o jogador defende; guardar a vergonha no GameState; reforço de aliados e retirada no meio da luta; ligar render e UI.

### PASSAGEM — Thread 2 (Mapa e players de IA) — 21/12/2026
- Entregue: mapa por seed com vizinhança, 4 players de IA com personalidade, economia e decisões por turno, marchas contra o jogador, propostas, traição, migração de saves. 48 testes novos (97 no total).
- Arquivos: src/core/world.ts, world-save.ts, ai.ts, world.test.ts, ai.test.ts (novos); game.ts e balance.ts (alterados).
- Contratos/tipos novos que outras threads devem usar:
  - GameState.world?: WorldState (opcional). GameWithWorld = GameState com world garantido. JOGADOR = "jogador".
  - Ao carregar: ensureWorld(state, { seed?, now? }). A cada atualização: applyProduction(state, agora) e depois advanceWorld(state, agora) -> { state, eventos, turnos }. Não chamar advanceWorld durante a batalha; os turnos atrasados rodam depois.
  - runWorldTurn(state): roda 1 turno sem relógio (tutorial, testes).
  - Atacar: attackStatus(state, terrId) -> null ou o motivo; prepareAttack(state, terrId, tropa) -> { ataque, defesa, opcoes } para createBattle; applyPlayerAttack(state, terrId, relatorio) já soma saque, tropa, posse, guerra e vergonha. Não chamar applyResult de novo.
  - Defender: world.marchas; prepareDefense(state, marchaId, tropa?); applyPlayerDefense(state, marchaId, relatorio). Sem resposta, a tropa pronta luta sozinha.
  - Acordos: world.propostas (alianca, paz, troca, cobranca); answerProposal(state, id, aceita) -> { state, ok, mensagem }.
  - Mapa: world.territorios (x, y, capital, nivel, terreno, dono, guarnicao, bonus, saque, vizinhos), mapCells(world) dá os contornos, MAPA 1000x700, ILHA, territoriesOf, getTerritory, dayOrNight.
  - Diplomacia: relation, pactBetween, alliesOf, setPact, changeOpinion, changeReputation, betray, wouldAlly, readyStrength; world.noticias para o jornal e ia.fala para o balão do chefe.
  - Funções com GameState devolvem estado novo; setPact, changeOpinion, changeReputation e betray alteram o mundo recebido.
- Valores provisórios: BALANCE.mundo e BALANCE.ia. Também: capital das IAs segura, terras do jogador sem guarnição própria, IA não toma a última terra de outra IA.
- Pendente / próximo passo: ações do jogador na diplomacia (propor aliança, presentear, pedir paz, trair); ligar ensureWorld e advanceWorld na API e conferir se ela grava o campo world; telas de mapa e diplomacia; reforço de aliados na batalha.

### PASSAGEM — Thread 3 (Diplomacia) — 21/12/2026
- Entregue: ações do jogador, respostas por personalidade e reputação, traição com retaliação, reforço e presentes de aliados, relações IA×IA. 39 testes novos (136 no total).
- Arquivos: src/core/diplomacy.ts, diplomacy-text.ts, diplomacy.test.ts (novos); ai.ts, balance.ts, world.ts, world-save.ts (alterados).
- Contratos/tipos novos que outras threads devem usar:
  - Ações: giveGift(state, ia, recursos), proposeTrade(state, ia, { da, quantoDa, quer, quantoQuer }), proposeAlliance, leaveAlliance, declareWar, proposePeace(state, ia, patacas?), betrayAlly. Todas devolvem { state, ok, mensagem, dica?, opiniao, reputacao } sem alterar o state recebido.
  - Tela: diplomacyContacts(state) dá relação, opinião, trégua, raiva, aliados, inimigos, fala e o motivo de cada botão apagado. Prévias: giftEffect, tradePrice, peacePrice, betrayalLoot, actionStatus.
  - Reforço no ataque: askAllies(state, { tipo: "ataque", territorioId, enviados }) -> juntar os r.reforco não nulos -> prepareAttack(state, id, enviados, reforcos) -> createBattle -> applyPlayerAttack(state, id, relatorio, reforcos). Passar os MESMOS reforços nas duas chamadas.
  - Reforço na defesa: askAllies(state, { tipo: "defesa", marchaId }), prepareDefense(state, marchaId, enviados, reforcos), applyPlayerDefense(state, marchaId, relatorio, reforcos).
  - splitReport(relatorio, lado, reforcos) separa as perdas do jogador e as dos aliados para o relatório.
  - WorldState ganhou traicoes? e agenda? (opcionais, versao continua 1, sem migração). Notícias novas: "amizade" e "reforco".
  - Ordem de imports: game < balance < battle < world < diplomacy < ai. diplomacy.ts nunca importa ai.ts.
- Valores provisórios: BALANCE.diplomacia; em BALANCE.ia: aliancaOpiniao (30/30/40/30), convivio, forcaParaAlianca, traidoRisco, traidoVontade, traidoTrabalha, forcaTraido, presente.aliado.
- Pendente / próximo passo: Áureo validar números; tela de diplomacia; marcar na batalha quais bichos são de aliados; aliado pedir ajuda ao jogador (cobrar lealdade); sons de acordo e traição.

### PASSAGEM — Thread 4 (Aldeia, parte core) — 22/12/2026
- Entregue: Quartel e Alojamento, filas de obra e treino com tempo, vagas, cancelamento, comida no intervalo inteiro, migração de saves. 31 testes novos (167 no total).
- Arquivos: src/core/village.ts, village.test.ts (novos); game.ts, balance.ts, ai.ts (alterados).
- Contratos/tipos novos que outras threads devem usar:
  - BuildingId ganhou "barracks" e "housing"; BUILDING_IDS lista os 6.
  - GameState.queues? { nextId, build: BuildJob[], train: TrainJob[] }; ler com getQueues(state). Cada item tem id, startsAt e endsAt (ISO).
  - applyProduction(state, agora) entrega o que ficou pronto. dueJobs(state, agora), chamado ANTES dela, diz o que terminou (avisos e sons).
  - Ações (village.ts): startBuilding(state, predio, agora), startTraining(state, especie, quantidade, agora), cancelJob(state, id, agora). Devolvem { state, ok, mensagem }, já chamam applyProduction e validam o pedido do cliente.
  - Tela: villageOverview(state) traz vagas, filas, custos, minutos e o motivo de cada botão apagado; jobProgress(item, agora) dá a barra de progresso.
  - Ordem de imports: game < balance < battle < village.
- Valores provisórios:
  - BALANCE.aldeia: obra do nível 1 ao 2 em 5 min (Centro), 3 (Quartel, Alojamento) e 2 (demais), x1,6 por nível; fila de 3 obras; fila de treino 3 + nível do Quartel; Quartel mínimo 1/1/1/2/2/3; -7% no tempo de treino por nível; vagas 16 + 8 por nível.
  - buildingCost (game.ts): Quartel 50 Patacas + 35 Madeira; Alojamento 40 + 45 no nível 1.
  - Regras: prédio até 1 nível acima do Centro do Chefe; captura pode superlotar; cancelar devolve a parte não usada.
- Pendente / próximo passo: rotas em api/server.ts para obra, treino, cancelar e ver filas, com version (falta receber a pasta api/); tela da aldeia; Áureo validar números.

### PASSAGEM — Thread 5: Render e áudio (integração no App) — 21/12/2026
- Entregue: aldeia, mapa, batalha de treino e som ligados ao App.tsx.
- Arquivos: src/App.tsx; src/ui/{AldeiaViva,MapaDeGuerra,BatalhaAoVivo,BotaoSom}.tsx; src/ui/treino.ts; src/ui/treino.test.ts; src/ui/cenas.css. Zip: entregas/thread-5-app-integrado.zip.
- Contratos/tipos novos que outras threads devem usar: <AldeiaViva game onBuilding onSpecies>; <MapaDeGuerra game contaId>; <BatalhaAoVivo luta onEnd onQuit>; comMapa, marchaSugerida, maximoNaMarcha, ajustarMarcha e criarTreino em src/ui/treino.ts. GameState não mudou.
- Valores provisórios: altura das cenas; marcha sugerida; mapa fixo por conta, sempre de dia, enquanto o save não tiver mapa.
- Pendente / próximo passo: receber api/server.ts; gravar mapa e batalhas no servidor (prepareAttack + applyPlayerAttack); ligar api/aldeia.ts (filas); tela de diplomacia; testar em celular real.

### PASSAGEM — Thread 6 (Telas, tutorial e integração) — 22/12/2026
- Entregue: fluxo completo em React, tutorial, batalha que vale (saque, perdas, conquista), defesa de marchas, diplomacia e rotas do jogo. 231 testes no total.
- Arquivos: novos src/core/jogada.ts, api/jogo.ts, src/ui/{Jogo,Entrada,MenuInicial,TelaAldeia,TelaDiplomacia,Relatorio,Tutorial}.tsx, src/ui/{useJogo,servico,textos}.ts, src/ui/jogo.css e testes. Alterados: src/App.tsx, src/ui/{AldeiaViva,BatalhaAoVivo,MapaDeGuerra}.tsx, src/ui/treino.ts, src/core/{game,balance,battle,world-save}.ts, src/canvas/batalha.ts, api/aldeia.ts.
- Contratos/tipos novos que outras threads devem usar:
  - emDia(state, agora) e jogar(state, acao, agora): toda ação do jogador passa por aqui (tipo Acao).
  - GameState.battle? e GameState.tutorial? (opcionais; save antigo = tutorial já feito).
  - Batalha: "atacar"/"defender" guarda state.battle; lutaPendente(state) cria a luta; "fecharBatalha" recebe os poderes usados, e a luta é refeita para dar o resultado.
  - preverRisco(preparo, lado) e alvoDoTutorial(state).
  - Servidor: handleGameRequest(request, deps) em api/jogo.ts, com as mesmas deps de api/aldeia.ts. GET /api/jogo e POST /api/jogo/acoes { version, acao }.
  - criarCenaBatalha ganhou aoMandarPoder(especie, tempoMs).
- Valores provisórios: BALANCE.previsao, BALANCE.batalhaEsperaMin, BALANCE.tutorial.
- Pendente / próximo passo: receber api/server.ts, package.json e o CSS global para ligar o save à conta e ajustar o visual; testar em celular real e ouvir os sons.

### PASSAGEM — Thread 7 (Revisão, correções e balanceamento) — 21/12/2026
- Entregue: revisão das Threads 1 a 6 (rodada 1: 71/100) e correção dos 5 itens prioritários e da maior parte dos demais. 271 testes no total.
- Arquivos: novos src/core/descanso.ts e descanso.test.ts. Alterados: src/core/{game,balance,battle,diplomacy,ai,world-save,jogada}.ts, src/canvas/{baloes,batalha}.ts, src/ui/{BatalhaAoVivo,Jogo,MapaDeGuerra,Relatorio,TelaAldeia}.tsx, src/ui/{servico,treino,useJogo}.ts, src/App.tsx, api/jogo.ts e api/jogo.test.ts. Zip: entregas/thread-7-correcoes.zip.
- Contratos/tipos novos que outras threads devem usar:
  - GameState ganhou folgas?, ultimoDesfecho? e ultimaJogada? (opcionais; save antigo abre sem migração).
  - prontosPara(state, "ataque" | "defesa") no lugar de readyTroops para a tropa do jogador; realocar(state, troops, agora) para mudar quem trabalha.
  - Terra do jogador pode ter guarnicao. Ação "chamarGuarda" traz a guarda para a vila.
  - Batalha: a tela usa lutaEmAndamento(state) e manda a ação "luta" com os poderes e o ponto atual; "fecharBatalha" aceita em e auto. "lerRelatorio" apaga o relatório lido.
  - POST /api/jogo/acoes aceita id: o mesmo id não vale duas vezes.
  - Ordem de imports: game < balance < battle < descanso < (village, world < diplomacy < ai) < jogada.
- Valores provisórios: BALANCE.descanso (30 min, 5 min, fome 0,8); BALANCE.relogioDaLuta (2x, folga de 3 s); emboscadaEmMs 9000; cercoDano 1,3; vida do Lobo 660; Coruja lentidaoDia 1,3 e danoNoite 1,15; pesoDeQuemTrabalha 0,5; 180 pedidos por minuto; guarda da terra não come da vila; defender não cansa.
- Pendente / próximo passo: Áureo validar os números; Javali ainda forte demais na marcha de 40 vagas e Coruja ainda forte à noite; galinha é a melhor trabalhadora; peso por recurso na troca; esconder seed, rng e cofre das IAs antes do PvP; modo local só em desenvolvimento; apagar o game.ts antigo da raiz; receber api/server.ts, package.json e CSS global; testar em celular real e ouvir os sons.

### PASSAGEM — Thread 8, Visual — 22/12/2026
- Entregue: aldeia, batalha, mapa, menu e telas repintados; animação dos bichos; tema único; fontes e ícones.
- Arquivos: entregas/thread-8-visual.zip (43 arquivos de src/, img/ e tools/). src/core e api sem mudança.
- Contratos/tipos novos que outras threads devem usar: src/canvas/pintura.ts (cenário), src/canvas/animacao.ts (Movimento), src/ui/Icone.tsx (Icone, Custo), RetratoDoBicho.tsx, FundoVivo.tsx; cores e fontes nas variáveis de src/styles.css.
- Valores provisórios: tempos de VISUAL.batalha e tabela VISUAL.corpo em src/canvas/visual.ts.
- Pendente / próximo passo: revisar no celular de verdade; criar desenhos novos de andar e atacar.
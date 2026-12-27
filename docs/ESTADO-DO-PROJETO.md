# ESTADO DO PROJETO — WarBaridade

> Arquivo vivo. Depois de cada thread, cole aqui o bloco PASSAGEM e reenvie este arquivo ao conhecimento do Projeto (substituindo o antigo).

## Como o jogo está hoje (27/12/2026, produção na Vercel + Turso)
- Versão `0.2.0` mesclada na `main` (branch `TEC` incorporada via PRs #5–#8) e no ar em https://warbaridade.vercel.app: front React estático **e API como função serverless da Vercel no mesmo deploy/domínio** (`api/index.ts` → handler em `server/server.ts`); banco no **Turso** pelas variáveis do projeto Vercel. Sem túnel e sem depender do PC de desenvolvimento — `bun run dev` local é só para programar.
- MVP jogável de ponta a ponta: conta, vila, 6 prédios, ajudantes, 6 heróis, mapa de 30 terras, luta de tabuleiro, diplomacia com 4 vilas de IA, temporadas, tutorial, **aba Placar** (`GET /api/placar`) e **PWA instalável** (manifest + service worker, ícone da coroa). Fundos desktop/mobile distintos; vila sem esticar em celular alto e toque mobile corrigido.
- Quem luta são os heróis (`tabuleiro.ts`, `herois.ts`, `sonhos.ts`, `base.ts`, `terras.ts`, `invasao.ts`). Quem trabalha na vila são seis ajudantes únicos, um por lugar a cada turno (`ajudantes.ts`). A tropa numerosa só existe nas vilas rivais, onde marcha e guarda terras (`tropa.ts`, `ai.ts`); na tela ela são os servos de um dos quatro vilões (`viloes.ts`).
- O mapa é sempre o continente. Save da ilha oval muda ao abrir (`continente.ts`).
- O jogo anda por turnos (`turno.ts`) e em temporadas de 42 turnos (`temporada.ts`). Tudo passa por `jogar()` em `jogada.ts`, no servidor e no modo local.
- Regras e telas estão descritas no GDD v0.6. Números: `BALANCE` em `src/core/balance.ts`. Stack/deploy: `docs/TECNOLOGIA.md`; banco: `docs/BANCO-DE-DADOS.md`.
- **As passagens abaixo são histórico.** As das Threads 1 a 7 falam da luta antiga (`battle.ts`, `descanso.ts`, createBattle, prepareAttack, reforços), que saiu do projeto no passo 8. `prototipo` e `warbaridade.html` também são da versão antiga e não fazem parte do jogo.

## Falta
- Áureo validar os números. Teste com jogadores de verdade.
- Telas com cara de jogo (aldeia, mapa e diplomacia): passo 5 de 7 feito e, por pedido, mutirão e quatro vilões; faltam os passos 6 e 7.
- Deploy automático por push: conectar o Git à Vercel (`vercel git connect`). Hoje o deploy de produção sai via CLI (`vercel deploy --prod`) da máquina de desenvolvimento.
- Fase 2+: jogador contra jogador (WebSocket autoritativo pede processo vivo, fora do serverless atual), Cidade e Império, Rei do Mundo e imposto.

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

### PASSAGEM — Melhorar as mecânicas, passo 1 (turnos) — 22/12/2026
- Entregue: botão Passar o turno e fim das esperas em minutos. A ilha só anda quando o jogador passa o turno. Batalha, relatório e poderes continuam ao vivo.
- Arquivos: novos src/core/turno.ts e turno.test.ts. Alterados: src/core/{game,balance,descanso,village,ai,world,jogada}.ts, api/{aldeia,jogo,server}.ts, src/ui/{Jogo,TelaAldeia,AldeiaViva,MapaDeGuerra,Relatorio,TelaDiplomacia,Tutorial,Icone}.tsx, src/ui/{textos,useJogo}.ts, src/ui/jogo.css, comentário em src/canvas/mapa.ts e testes.
- Contratos/tipos novos que outras threads devem usar:
  - state.lastTickAt é a hora da ilha: use relogio(state), nunca a hora real, para regra do mapa ou da vila. Só a ação passarTurno anda esse relógio.
  - Ações novas: passarTurno e presenteDoDia. GameState ganhou ritmo? e presenteEm? (opcionais).
  - runWorldTurn(state) roda um turno; advanceWorld saiu. buildTurns(level) e trainingRoom(state) substituem os minutos.
  - Save antigo: aTurnos(state, agora) converte ao abrir. Obra, treino e descanso em andamento terminam no primeiro turno.
- Valores provisórios: aldeia.obraTurnos 1/1/1/2/2/2/3; treinoLugares 2/2/3/5/5/8; treinoBase 6 e treinoPorNivel 2; descanso.depoisDoAtaque 1 e largarTrabalho 1; presenteDoDia a cada 20 h com 80 Patacas, 50 Madeira e 80 Comida; ia.contraJogador.aviso 2 turnos.
- Pendente / próximo passo: o jogador automático fecha o mapa atual no turno 12 (antes, no 31), porque o descanso caiu de 3 turnos para 1. Os passos 2 (rivais que reagem), 3 (30 terras) e 4 (fregueses) precisam segurar isso.


### PASSAGEM — Melhorar as mecânicas, passo 2 (rivais que reagem) — 22/12/2026
- Entregue: os quatro rivais jogam em todo turno e contam o motivo no jornal. Eles reagem ao tamanho, à fraqueza, à fome e à palavra do jogador.
- Arquivos: novos src/core/leitura.ts e leitura.test.ts. Alterados: src/core/{ai,balance,diplomacy,diplomacy-text,world,world-save}.ts, src/ui/{TelaDiplomacia,Jogo}.tsx, src/ui/jogo.css e testes.
- Contratos/tipos novos que outras threads devem usar:
  - lerJogador(g), terrasAMais(w), naUniao(w, id) e porque(...) em src/core/leitura.ts. Ordem: diplomacy < leitura < ai.
  - Noticia.porque?, Marcha.socios?, Proposta.tipo "divisao" com terra?, WorldState.uniao? e AgendaDiplomatica.conversaAteTurno? (todos opcionais; save antigo abre).
  - PlayerIA.agirNoTurno agora é "antes deste turno não ataca". Notícias novas: uniao, acordo e rotina.
- Valores provisórios: BALANCE.ia.reage, BALANCE.ia.ajuda, conversaCada, ficarEmCasa, treinosEmCasa, guerraDoAliado, folgaDoAtaque e reage por personalidade, contraJogador.primeiroAtaque 8 e intervalo 8, propostaVale 4, diplomacia.acordoCumprido e convivio.opiniao 8.
- Pendente / próximo passo: no mapa de 12 terras os rivais ainda passam muitos turnos em casa, porque falta terra livre. O passo 3 (30 terras) dá espaço para eles.


### PASSAGEM — Melhorar as mecânicas, passo 3 (mapa de 30 terras) — 22/12/2026
- Entregue: mapa novo com 30 terras além das 5 capitais, sempre com mais de um caminho até cada rival, papel de cada tipo de terra e passagens estreitas. Cada bicho luta uma vez por turno, no ataque ou na defesa.
- Arquivos: src/core/{world,world-save,balance,ai,leitura,descanso,jogada,diplomacy}.ts, src/ui/{MapaDeGuerra,TelaAldeia}.tsx, src/ui/{textos,treino}.ts, src/ui/jogo.css e testes. src/canvas não mudou.
- Contratos/tipos novos que outras threads devem usar:
  - Territorio.passagem? (opcional). Save com o mapa de 12 terras continua abrindo com o mapa dele.
  - prontosParaLutar(state) substitui prontosPara(state, luta). BALANCE.descanso.depoisDaLuta substitui depoisDoAtaque.
  - runWorldTurn(state, defensores?): quem está livre para defender as marchas que chegam na virada.
- Valores provisórios: mundo.mapa (30 terras, 3 por rival, 5 florestas, 4 de mel, 3 fortes, até 4 passagens, passagem avisa 1 turno antes); dificuldade da terra livre pela capital mais próxima; riscoTerraLivre 0,65; terrasTranquilas 5; cautelaPorTerra 0,15; cofreCheio 1.000 e cofreCheioLarga 0,6; camasPorCentro 8; união com até 3 marchas.
- Pendente / próximo passo: vila já salva só recebe o mapa novo na próxima campanha (passo 5). O jogador automático ainda vence quase toda luta que escolhe; o passo 4 mexe na força da tropa e é onde o equilíbrio fecha.

### PASSAGEM — Turnos no mapa, passo 4: fregueses e 3 espécies no início — 22/12/2026
- Entregue: cada bicho bate 50% mais forte no seu freguês (Galinha no Urso, Ovelha no Lobo, Coruja no Javali, Javali na Ovelha, Lobo na Coruja, Urso na Ovelha), no golpe e no superpoder. A preparação e a ficha do bicho mostram isso, e a previsão de risco faz a conta. A vila nova começa só com Galinha (8), Ovelha (5) e Coruja (3). Javali, Lobo e Urso ocupam 3, 3 e 4 vagas. Terras e rivais mais duros, menos a primeira luta.
- Arquivos: src/core/{balance,battle,game,jogada}.ts, src/ui/{textos.ts,MapaDeGuerra.tsx,TelaAldeia.tsx} e testes (src/core/*.test.ts, src/ui/treino.test.ts, api/aldeia.test.ts, api/jogo.test.ts).
- Contratos/tipos novos que outras threads devem usar: `EspecieBalance.fregues`, `BALANCE.batalha.freguesDano`, `vantagemDoFregues(tropa, rival)` (battle.ts), `nomeDoFregues` e `encontrosDeFregues` (textos.ts). O formato do save não mudou. Vila antiga mantém todos os bichos: se passar das camas com as vagas novas, só não treina até ter lugar.
- Valores provisórios: `freguesDano` 1,5 e os seis pares; vagas 3/3/4; Galinha dano 9 (era 6); Coruja vida 160 e dano 10 (eram 165 e 11), `danoNoite` 1,05, `lentidaoDia` 1,15, `recargaDia` 1,1; Lobo vida 760 e dano 46 (eram 660 e 38); vila inicial 8/5/3; `previsao.facil` 1,35; `mundo.forcaPorNivel` 120/400/700/1000/1350; `guarnicaoCresceCada` 3; `contraJogador.primeiroAtaque` e `intervalo` 6; `reage.forcaMaxima` 1,4.
- Medido (10 partidas simuladas de 42 turnos): jogador ousado vence 76% das lutas, cauteloso 92% (antes 97% a 98%); 13 a 20 das 30 terras. Com 40 vagas de uma espécie só, de dia ninguém passa de 51% no torneio; a mistura das seis vence 89%. À noite a Coruja sozinha ainda chega a 67%.
- Pendente / próximo passo: passo 5, campanha de 42 turnos com festa. O jogador simulado ainda não perde terra para os rivais quando deixa tropa em casa.

### PASSAGEM — Turnos no mapa, passo 5: temporada com festa — 22/12/2026
- Entregue: a temporada dura 7 dias da ilha, com 6 turnos por dia (3 de dia e 3 de noite). No fim vem a festa, com placar, causos e prêmio para todos. A temporada seguinte traz mapa novo de 30 terras, terras mais difíceis e rivais que estudam o bicho que o jogador mais usa. Vila, prédios, tropa, recursos e nome continuam; as vilas dos rivais também. Acordos e guerras zeram, e opinião e reputação passam pela metade. O topo mostra o dia e quantos turnos faltam, e o mapa mostra a posição do jogador. Rivais mais ativos em todas as temporadas.
- Arquivos: novos src/core/temporada.ts, src/core/temporada.test.ts e src/ui/Festa.tsx; alterados src/core/{ai,balance,jogada,world,world-save}.ts, src/ui/{Jogo.tsx,MapaDeGuerra.tsx,textos.ts,jogo.css}.
- Contratos/tipos novos que outras threads devem usar: ação `novaTemporada`; `world.temporada?` { numero, vitorias, derrotas } (ausente = primeira, leia com `temporadaDe`); `placar`, `posicaoDoJogador`, `premioDaFesta`, `temporadaAcabou`, `diaDaIlha`, `turnosQueFaltam`, `TURNOS_DA_TEMPORADA`. `world.turno` volta a 0 em cada temporada. Depois do último turno, as jogadas de mapa são recusadas até começar a próxima; a vila continua aberta.
- Saves antigos: abrem sem mudança. Vila com 42 turnos ou mais abre direto na festa e recebe o mapa de 30 terras ao começar a temporada 2.
- Valores provisórios: tudo em `BALANCE.temporada` (7 dias, `mapaNovo`, `memoria` 0,5, prêmio 500/350/250/200/150 Patacas por posição mais 15 por terra, `nivelAMais` 1, `estuda` 0,5); `mundo.turnosPorDia` 6 (era 24); rivais: `camasBase` 32, `camasPorCentro` 10, `treinosPorTurno` 4, `riscoTerraLivre` 0,55, `cautelaPorTerra` 0,05, `primeiroAtaque` 5, `intervalo` 4, `reage.terrasLivres` 2, `uniao.aPartir` 1, `reage.forcaMaxima` 1,7, e por personalidade `folgaDoAtaque`, `atacarLivre` e `forcaJogador` (comerciante `trabalha` 0,8).
- Áureo decide: trocar o mapa entre temporadas. O GDD §6.6 diz que o mundo não termina e deixa "o que permanece ou muda" a definir. Com `BALANCE.temporada.mapaNovo = false`, o desenho do mapa se repete. O título de Chefão da Ilha ficou de fora.
- Medido (8 vilas simuladas, 3 temporadas): vitórias de 83% a 93% na 1ª, 86% a 90% na 2ª e 87% a 89% na 3ª. Terras no fim: 10 a 21 na 1ª, 8 a 12 na 2ª e 8 a 15 na 3ª; melhor rival com 3 a 8.
- Pendente / próximo passo: testar com gente. O jogador simulado ainda termina sempre em 1º e não perde terra. Relógio automático opcional (passo 6) só se a pessoa quiser.

### PASSAGEM — Tabuleiro com heróis, passo 1: regras no core — 22/12/2026
- Entregue: a luta nova em TypeScript puro, sem sorteio: tabuleiro 11 por 7, seis heróis com duas classes cada, três planos, terreno, seis superpoderes e fraquezas, gritos do chefe e repetição da luta para o servidor conferir. O jogo ainda usa a luta antiga; a troca é no passo 5.
- Arquivos: novos src/core/{tabuleiro,herois,terras-de-treino}.ts e src/core/tabuleiro.test.ts (50 testes). Alterado: src/core/balance.ts, só com o bloco `BALANCE.tabuleiro` a mais.
- Contratos/tipos novos que outras threads devem usar:
  - criarLuta(terra: TerraDeLuta, bando: HeroiNoTabuleiro[], { gritos?, inimigo? }): Luta. A Luta é JSON puro e é alterada pelas funções abaixo.
  - proximoLance(luta): EventoDoTabuleiro[]. Abre a rodada ou dá a vez a uma peça; a tela anima os eventos na ordem.
  - gritar(luta, { tipo: "poder", heroi } ou { tipo: "plano", heroi, plano }) entre dois lances; problemaDoGrito diz por que não dá. `luta.historico` guarda os gritos.
  - repetirLuta(terra, bando, gritos, opcoes): Luta | null. Null = algum grito não valia. problemaDaArrumacao(terra, bando, vagas) confere o que veio do jogador.
  - Preparação: casaDoJogador, casasAoAlcance, escolherJogada (setas dos inimigos), preverGolpe, ordemDaRodada.
  - herois.ts: HEROIS, CLASSES e classesDe. O freguês continua em `BALANCE.especies[id].fregues`.
  - Ordem de imports: game < balance < herois < tabuleiro.
- Diferenças da demonstração: Uivaldo com vida 95, força 24 e 4 casas (eram 78, 21 e 5), porque chegava sozinho e caía cedo; o grito do Barão Melado fica guardado até ter alguém ao lado (antes se perdia). Fora isso, 4.639 lutas sorteadas deram os mesmos eventos no motor da demonstração e no novo.
- Valores provisórios: tudo em `BALANCE.tabuleiro`.
- Medido (4 heróis sem treino, em casas sorteadas, todos em Avançar): 96% de vitória na fácil, 65% na média e 12% na difícil; gritando sempre que dá, 97%, 78% e 27%. Times com o lobo: 98%, 56% e 9% (antes 92%, 23% e 5%).
- Pendente / próximo passo: passo 2, mapa irregular. A média ficou mais fácil que a meta de 42%; o ajuste fino vem no passo 3, com as terras geradas. Prêmios dos objetivos e duplas ficam para o passo 7.

### PASSAGEM — Tabuleiro com heróis, passo 2: mapa irregular — 22/12/2026
- Entregue: o mapa virou um continente com cabos, baías e terras de tamanhos diferentes, e muda a cada temporada (a costa se mexe e às vezes vira de ponta-cabeça). Continuam as 30 terras, os turnos, a temporada, as passagens e mais de um caminho até cada rival. Os nomes das terras ficam por cima dos bichos, e no celular a pintura do mapa gasta menos memória.
- Arquivos: src/core/{world,world-save,balance,ai}.ts, src/canvas/mapa.ts e os testes src/core/{world,ai,diplomacy}.test.ts.
- Contratos/tipos novos que outras threads devem usar:
  - world.costa? (pontos da praia). Ausente = save de antes do continente, que fica com a ilha oval.
  - mapaDe(world): { largura, altura, costa } no lugar de MAPA e ILHA, que saíram. O mapa novo tem 1300 por 910; o antigo, 1000 por 700.
  - generateMap devolve { costa, territorios }. atePraia(ponto, costa) dá a distância até o mar.
- Saves antigos: abrem com o mapa que têm, com as mesmas divisas, e recebem o continente na temporada seguinte.
- Valores provisórios: em `BALANCE.mundo.mapa`: `costa` (mexe 12, torta 0,2, margem 24, longeDaPraia 34, miolo 380, terraMiuda 1,3, terraLarga 0,75), `vizinhasDaVila` 3, `passosAteRival` 3, `sorteiosPorPonto` 40, `tentativas` 600. Os cantos das capitais e o desenho dos cabos ficam em world.ts.
- Medido (mapas sorteados, sem falha): os dois rivais mais próximos nascem a 3 passos da vila (antes 2,6 e 3,2 em média) e os outros dois a 6,5 e 7,2. Vila com 3 terras livres coladas (antes 4,6). Um mapa sai em cerca de 0,02 segundo.
- Pendente / próximo passo: passo 3, tabuleiro próprio para cada terra, com dificuldade crescente medida por simulação.

### PASSAGEM — Tabuleiro com heróis, passo 3: terras — 22/12/2026
- Entregue: cada uma das 30 terras tem tabuleiro, capitão, dica e dificuldade próprios, tirados da semente do mundo. O terreno muda o chão (campo aberto, mata fechada, forte com muro e portões, terra do mel com lama e potes) e passagem vira um corredor estreito. Quem luta sai da guarnição da terra, e manda nela o bicho mais forte. O jogo ainda usa a luta antiga; a troca é no passo 5.
- Arquivos: novos src/core/terras.ts e src/core/terras.test.ts (11 testes). Alterado: src/core/balance.ts, só com o bloco `BALANCE.tabuleiro.terras` a mais.
- Contratos/tipos novos que outras threads devem usar:
  - tabuleiroDaTerra(world, id): TerraDeLuta, pronta para criarLuta e repetirLuta. Nada vai para o save: tela e servidor montam o mesmo tabuleiro.
  - tabuleiroDaTerra(world, id, { tropa, nivel }): o mesmo chão com outra tropa do lado de lá. É assim que uma marcha ataca a terra do jogador (passo 5).
  - O chão fica igual a temporada inteira. Os inimigos mudam se a guarnição mudar: guarnição fraca luta com menos força, e terra quase vazia tem poucas peças.
  - Ordem de imports: world < diplomacy < terras.
- Valores provisórios: tudo em `BALANCE.tabuleiro.terras`. `inimigos` 4/5/5/6/6 e `desafio` 2,95/3,5/3,9/4,3/4,6 por nível; `valor` de cada bicho, medido em lutas simuladas; `guarnicaoMexe` 0,9 a 1,08; `pesoMaximo` 1,3; quantidades de cada casa por terreno.
- Medido (4 heróis sem treino, em casas sorteadas, todos em Avançar), do nível 1 ao 5: 94%, 68%, 43%, 22% e 9% de vitória. Gritando sempre que dá: 96%, 80%, 58%, 36% e 20%. A meta era 91%, 42% e 10% na fácil, média e difícil. Em 435 terras testadas, todas podem ser vencidas sem treino com alguma arrumação. Nenhum herói é obrigatório nem inútil: em cada nível, a diferença entre o melhor e o pior é de 3 a 11 pontos.
- Pendente / próximo passo: passo 4, base nova (treino, classes, prédios, presentes e alianças). Lá se mede a temporada inteira e se aumenta o desafio do fim para quem usa tudo. O tabuleiro da defesa já existe, mas ainda não foi medido.

### PASSAGEM — Tabuleiro com heróis, passo 4: base nova — 22/12/2026
- Entregue: a vila cuida dos heróis. Comida treina Vida, Patacas treinam Força e Madeira treina Guarda, até o nível 5 em cada um. O Quartel libera os níveis e, no 2, as classes. O Alojamento leva o bando de 4 a 6 heróis. Os aliados de verdade (diplomacia atual) ajudam na luta, os inimigos também treinam com o tempo, e existe saque para quem vence e consolo para quem perde. As telas e a luta do jogo ainda são as antigas (passos 5 e 6).
- Arquivos: novos src/core/base.ts e src/core/base.test.ts (19 testes). Alterados: src/core/{balance,diplomacy,game,herois,jogada,temporada,village,world,world-save}.ts.
- Contratos/tipos novos que outras threads devem usar:
  - GameState.herois? (vida, forca, guarda e classe de cada herói). Ausente = save antigo. Leia com comHerois(state).
  - Ações `{ tipo: "treinarHeroi", heroi, atributo }` e `{ tipo: "escolherClasse", heroi, classe }` em jogar(). Para os botões: custoDoTreino, problemaDoTreino, custoDaClasse e problemaDaClasse.
  - preparoDaLuta(state, contra): { vagas, reforcos, opcoes, avisos }. Os reforços vão no bando e as opções vão em criarLuta e repetirLuta. `contra` é o dono da terra atacada ou da marcha; null = sem dono.
  - premioDaLuta(state, terra, venceu): saque inteiro ou consolo. AJUDA traz a frase de cada aliado.
  - ClasseId agora mora em game.ts (herois.ts continua exportando). Ordem de imports: world < diplomacy < base < jogada.
- Diplomacia: continuam valendo presente, gosto, guerra, paz, traição e reputação. Mudou: o jogador tem no máximo 2 alianças (save com mais não perde nenhuma, mas só 2 ajudam), e os chefes que só se aliam com gente forte passam a contar o treino dos heróis. Aliado não ajuda contra amigo dele. Fome e vergonha de traidor enfraquecem o golpe.
- Saves antigos: ao abrir, cada 4 camas ocupadas por uma espécie viram 1 treino do herói dela, até 6 e sem passar do que o Quartel libera. Tropa, prédios, recursos, mapa e acordos ficam iguais. Os rivais só começam a treinar dali em diante (`world.heroisDesde`), para quem está em temporada avançada não encontrar inimigos fortes demais.
- Escolha feita: a tropa numerosa continua na vila como ajudante, trabalhando e comendo. Quem luta no tabuleiro são os heróis.
- Valores provisórios: tudo em `BALANCE.base`: treino custa 120/800/2.400/5.500/10.000 e soma 9% de vida, 8% de força e 5% de guarda; Quartel acima do 5 dá 6% de desconto por nível; classe 900 Patacas, 700 Madeira e 700 Comida, troca pela metade; bando 4 (Alojamento 1 a 3), 5 (4 a 7) e 6 (8 em diante); ajudas de 10% de vida, 25% de saque, 8% menos vida inimiga e 1 grito; consolo 25%; fome 0,85 e vergonha 0,9; `rivaisTreinam` (sossego 4, 0,016 por turno, 0,4 por temporada, teto 1,95); `forcaPorTreino` 14; `veterano` (4 camas por treino, máximo 6).
- Medido (temporadas inteiras no mapa real, heróis e casas sorteados, um ataque por turno), vitórias no começo, meio e fim da 1ª temporada: sem gastar, 61%, 20% e 8%; só treinando, 83%, 54% e 36%; com tudo, 85%, 90% e 83%. O começo ficou mais fácil que a meta (43% e 64%) porque as terras perto da vila são de nível 1. Com tudo, a 2ª temporada dá cerca de 96% e a 3ª, cerca de 75% no meio e no fim.
- Pendente / próximo passo: passo 5, ligar a luta nova ao ataque e à defesa, com o servidor repetindo a luta. Decidir lá quantas lutas o bando faz por turno (a medição usou um ataque, mais as defesas). A partir da 2ª temporada os treinos estão completos e sobram recursos: o passo 7 pode dar uso a eles. O chefe do Porto Pataquinha e o herói urso têm o mesmo nome, Barão Melado.

### PASSAGEM — Tabuleiro com heróis, passo 5: ligação com o jogo — 22/12/2026
- Entregue: atacar e defender agora é no tabuleiro. Tocar numa terra atacável abre o campo dela: arrumar o bando, ver as setas do primeiro alvo de cada inimigo, escolher o plano de cada herói e dar até 3 gritos na luta. O servidor repete a luta a partir da arrumação e dos gritos e decide o resultado. A aldeia ganhou a parte "Seus heróis", com treino e classes. A luta continua de onde parou se a página for recarregada.
- Arquivos:
  - Novos: src/core/invasao.ts e invasao.test.ts, src/canvas/tabuleiro.ts, src/ui/{ArrumarBando,LutaNoTabuleiro,HeroisDaVila}.tsx, src/ui/tabuleiro.css.
  - Alterados: src/core/{ai,balance,diplomacy,jogada,leitura,tabuleiro,world,world-save}.ts, src/canvas/index.ts, src/ui/{BatalhaAoVivo,Jogo,MapaDeGuerra,Relatorio,TelaAldeia,TelaDiplomacia,Tutorial}.tsx, api/jogo.test.ts e os testes de ai, base, descanso, diplomacy, jogada, leitura e temporada.
- Contratos/tipos novos que outras threads devem usar:
  - Ações em jogar(): `atacar { territorio, bando }`, `defender { marcha, bando }`, `luta { desde, gritos, lance }` (guarda o andamento) e `fecharBatalha { gritos }`. `bando` é uma lista de { heroi, casa, plano }.
  - GameState.battle agora é BatalhaPendente e o relatório é `ultimoDesfecho` (Desfecho), os dois em invasao.ts. Para a tela: preparoEm, bandoSugerido, problemaDoAtaque, refazerLuta.
  - criarCenaTabuleiro(canvas, luta, eventos) desenha o campo na arrumação e na luta.
  - Ordem de imports: terras e base < invasao < ai < temporada < jogada.
- Regras escolhidas: um ataque por turno; defesas à vontade, sem cansar o bando. Marcha sem resposta é defendida pelo bando sozinho, com a arrumação sugerida e sem gritos, e o resultado aparece depois. Parte dos vencidos vai trabalhar na vila se houver cama; se não, fica de guarda na terra. Perder não custa bicho: dá consolo e 2 turnos de vergonha. Os rivais medem o jogador pelo treino dos heróis, e não mais pela tropa. Aliado ajuda com o bônus dele, sem mandar tropa para a luta.
- Saves antigos: abrem com vila, tropa, terras e acordos iguais. Uma luta antiga no meio é cancelada, sem perder ninguém, e dá para atacar de novo. O relatório da última luta antiga não aparece mais.
- Valores provisórios: um ataque por turno; `BALANCE.base.forca` (bando 270, porTreino 6), a força do jogador aos olhos dos rivais. Os demais são os dos passos 1 a 4.
- Medido (temporadas inteiras pelas ações do jogo, casas sorteadas), vitórias no começo, meio e fim da 1ª temporada: sem gastar, 66%, 15% e 4%; só treinando, 86%, 53% e 35%; com tudo, 86%, 89% e 92%. Primeira luta com a arrumação sugerida: vitória nos 120 mapas testados. Bando defendendo sozinho: 27 de 45. Sem alianças chegam umas 6 marchas por temporada; com alianças, umas 2.
- Pendente / próximo passo: passo 6, telas definitivas (vila, preparação, luta, derrota e resultado). Com tudo, o fim da temporada está mais fácil que a meta. A luta antiga (battle.ts, BatalhaAoVivo.tsx, treino.ts) fica no projeto sem uso até o passo 8. GDD ainda descreve a luta antiga.

### PASSAGEM — Tabuleiro com heróis, passo 6: telas — 22/12/2026
- Entregue: as telas definitivas, no computador e no celular.
  - Vila: os seis heróis ficam na frente da aldeia, com o nível, e tocar num deles abre a ficha (história, poder, fraqueza, treino com "agora → depois" e classes). Abaixo do desenho há três abas: Heróis, Prédios e Ajudantes. O tutorial abre a aba certa sozinho.
  - Preparação: tela cheia, com o campo ao lado das cartas dos heróis. Tocar num inimigo mostra vida, força e quem ele vai procurar. Tocar em dois heróis troca os dois de lugar.
  - Luta: campo maior, heróis com os movimentos novos (cerca de 117 quadros cada), golpe que encosta no alvo com número, som e reação no mesmo instante, ordem de quem age, cartas com vida e grito. No celular o campo rola para o lado e segue a ação.
  - Derrota: quem cai fica tonto com os efeitos em cima da cabeça, sempre por cima das outras peças, e some numa nuvem.
  - Resultado: foto do bando (quem ficou em pé festeja, quem caiu vê estrelas), três estrelas, saque e o que mudou.
  - Cenário próprio para campo, floresta, forte e terra do mel.
- Arquivos:
  - Novos: src/canvas/{campo,derrota,movimentos,movimentos-data,resultado}.ts, src/canvas/campo.test.ts, src/ui/Rosto.tsx, img/herois (12 imagens) e img/rostos (6 imagens).
  - Alterados: src/canvas/{aldeia,index,tabuleiro}.ts, src/core/{balance,base,invasao}.ts e os testes de base e invasao, src/ui/{AldeiaViva,ArrumarBando,HeroisDaVila,Jogo,LutaNoTabuleiro,Relatorio,TelaAldeia,Tutorial}.tsx, src/ui/{cenas,tabuleiro}.css.
- Contratos/tipos novos que outras threads devem usar:
  - atributosDoHeroi(heroi, treino): { vida, forca, guarda } já com treino e classe (base.ts). estrelasDaLuta(desfecho): as três estrelas (invasao.ts).
  - criarCenaTabuleiro(canvas, luta, { terreno, rolagem, aoTocar, aoContar }) e criarCenaDoResultado(canvas, bando, venceu, terreno). O canvas da luta precisa de um pai na proporção de CENARIO (1272 por 764).
  - carregarMovimentos(ids) baixa só os heróis pedidos. Em tela pequena usa a versão leve (cerca de 0,65 MB por herói, contra 1,5 MB).
- Saves antigos: nada mudou no save.
- Escolhas feitas: as três estrelas são só orgulho, sem prêmio (vencer, ninguém desmaiar, vencer em até 5 rodadas). Na vila os heróis usam os desenhos antigos, mais leves; os movimentos novos só baixam na luta e no resultado.
- Valores provisórios: `BALANCE.tabuleiro.rodadasDaEstrela` 5.
- Pendente / próximo passo: passo 7, heróis vivos (objetivos, prêmios e duplas, com o progresso salvo). As estrelas podem virar parte dos objetivos. A luta antiga sai no passo 8, junto com o GDD.

### PASSAGEM — Tabuleiro com heróis, passo 7: heróis vivos — 22/12/2026
- Entregue: cada herói tem um sonho que anda a cada luta, um prêmio ao realizar e um amigo de dupla. O progresso fica no save, continua de uma temporada para outra e não se compra.
  - Sonhos e prêmios:
    - Dona Crista: 12 ovos (1 por vitória com ela no bando). O cacarejo alcança uma casa a mais.
    - Lãzinha: 35 metros de cachecol (1 por golpe que ela leva ou segura no casulo). O casulo segura um golpe a mais.
    - Sargento Pestana: 45 suspeitos (1 por golpe que acerta). Não cochila mais depois do voo; a Assombração bate mais.
    - Tião Cabeçada: 18 paredes (1 por investida que acerta e 1 por inimigo derrubado). A investida atravessa e quebra pedra, também o muro do forte.
    - Uivaldo: 18 vozes (1 por amigo que ouve o uivo). O uivo também cura 12.
    - Barão Melado: 15 potes (1 por vitória com ele no bando e 1 por pote comido na luta). Come sem perder a vez e cura 35.
  - Duplas: Cinco da Manhã (Crista e Pestana), Lobo e Cordeira (Uivaldo e Lãzinha) e Trator de Mel (Tião e Barão). Se os dois batem no mesmo inimigo na mesma rodada, o segundo golpe sai 15% mais forte. A amizade sobe com 6 e 18 lutas juntos, para 25% e 35%, e cada nível tem uma cena nova.
  - Telas: sonho e dupla na ficha da vila; coração e aviso da dupla na preparação; estrela no herói e "em dupla!" na luta; barras, sonho realizado e amizade nova no resultado.
- Arquivos:
  - Novos: src/core/sonhos.ts e src/core/sonhos.test.ts (18 testes).
  - Alterados: src/core/{balance,base,game,herois,invasao,tabuleiro,world-save}.ts, src/canvas/tabuleiro.ts, src/ui/{ArrumarBando,HeroisDaVila,LutaNoTabuleiro,Relatorio}.tsx, src/ui/tabuleiro.css.
- Contratos/tipos novos que outras threads devem usar:
  - GameState.feitos? ({ sonhos, duplas }). Ausente = ninguém começou: leia com feitosDe, sonhoDe(state, heroi) e amizadeDe(state, dupla), de sonhos.ts.
  - Desfecho.novidades? diz o que andou na luta. Reforco ganhou `sonho?` e `dupla?`, já preenchidos por preparoDaLuta.
  - Eventos novos da luta: `quebrou` (pedras da investida) e `comeu` (pote sem perder a vez). Motivo novo de golpe: `dupla`.
  - duplaDe(heroi), parceiroDe(heroi) e DUPLAS em herois.ts. Ordem de imports: tabuleiro < sonhos < base.
- Saves antigos: abrem iguais, com os sonhos e as duplas no zero.
- Dificuldade: os inimigos treinam mais depois do turno 20 e de uma temporada para outra, para compensar os prêmios.
- Valores provisórios: `BALANCE.tabuleiro.sonhos` (metas e prêmios acima), `BALANCE.tabuleiro.duplas` (lutas 0, 6 e 18; golpe 1,15, 1,25 e 1,35) e `BALANCE.base.rivaisTreinam` (reta 20, porTurnoNaReta 0,012, porTemporada 0,45, maximo 2,2).
- Medido (temporadas inteiras, casas sorteadas), vitórias no começo, meio e fim. 1ª temporada: sem gastar, 64%, 20% e 7%; só treinando, 83%, 55% e 28%; com tudo, 87%, 94% e 68%. Com tudo, 2ª temporada: 98%, 97% e 88%; 3ª: 94%, 69% e 64%. Quem só treina e ignora a diplomacia sofre na 3ª: 41%, 9% e 15%. Com tudo, o sonho típico se realiza entre o turno 17 e o começo da 2ª temporada.
- Pendente / próximo passo: passo 8, limpeza (tirar a luta antiga, atualizar GDD, tutorial e este arquivo). O herói Barão Melado e o chefe do Porto Pataquinha ainda têm o mesmo nome.

### PASSAGEM — Tabuleiro com heróis, passo 8: limpeza — 22/12/2026
- Entregue: a luta antiga saiu do código, dos testes, dos sons e do visual. O tutorial agora ensina a treinar um herói. GDD (v0.4), README, TECNOLOGIA, BANCO-DE-DADOS e este arquivo descrevem o jogo de hoje. Com isso, os 8 passos do tabuleiro estão prontos.
- Arquivos:
  - Removidos: src/core/{battle,descanso}.ts e os testes deles, src/canvas/{batalha,baloes,efeitos}.ts, src/ui/BatalhaAoVivo.tsx, src/ui/treino.ts e treino.test.ts.
  - Novos: src/core/tropa.ts e tropa.test.ts.
  - Alterados: core (ai, balance, diplomacy, diplomacy-text, game, herois, invasao, jogada, leitura, temporada, turno, village, world, world-save e outros imports), canvas (aldeia, desenho, index, pintura, visual), audio/sons.ts, telas (HeroisDaVila, LutaNoTabuleiro, Relatorio, TelaAldeia, Tutorial, textos, useJogo), CSS, testes e docs.
- Contratos/tipos novos que outras threads devem usar:
  - `Tropa`, `DiaOuNoite`, `Terreno`, troopStrength, troopSlots e readyTroops agora vêm de `tropa.ts` (antes, `battle.ts`).
  - Saíram: createBattle e tudo de battle.ts; prepareAttack, applyPlayerAttack, prepareDefense, applyPlayerDefense; askAllies e splitReport; prontosParaLutar, realocar e cansar. No lugar: invasao.ts.
  - Saíram de SPECIES: speedLabel, role, power, powerDescription, weakness e image. Os textos dos heróis estão em HEROIS.
  - BALANCE: saíram `batalha`, `poderes`, `descanso`, `previsao` e os campos de luta de `especies`. Mudaram de lugar, com o mesmo valor: `ia.vagasDaMarcha`, `mundo.forcaDaCoruja` e `resultado.vergonhaTurnos`.
  - GameState.folgas e a data de ajuda de cada chefe (`ajudaAteTurno`) deixaram de existir: só serviam à luta antiga.
- Saves antigos: abrem iguais. Os dois campos acima são ignorados na leitura. Quem estava no meio do tutorial continua no mesmo passo.
- Tutorial: o passo "treinar" agora se completa treinando qualquer herói. O jogo completa as Patacas até 120, o preço do primeiro treino de Força. Recrutar ajudante continua possível, mas não passa a lição. Com a arrumação sugerida e um treino de Força, a primeira luta foi vencida em 359 de 360 simulações.
- Valores provisórios: nenhum número novo. Continuam valendo os dos passos 1 a 7.
- Pendente / próximo passo: validar números, testar com gente e resolver o nome repetido.

### PASSAGEM — Telas com cara de jogo, passo 1: mapa novo para save antigo — 22/12/2026
- Entregue: ao abrir, um save com a ilha oval recebe o continente na hora. Vila, heróis, sonhos, recursos, dia, acordos e amizades ficam iguais. Cada um (jogador e rivais) fica com a mesma quantidade de terras, perto da própria vila, e a guarda delas vai junto. As do jogador ficam sempre ligadas à vila. Dois chefes mudaram de nome: Barão Pataquinha e Dona Cafuné, também nos saves.
- Quando espera: com luta aberta, marcha a caminho ou relatório ainda não lido, o mapa só troca depois. Na festa, a temporada nova já traz o continente.
- Arquivos:
  - Novos: src/core/continente.ts e src/core/continente.test.ts (11 testes; 375 no total).
  - Alterados: src/core/{ai,jogada,world,world-save}.ts, src/core/world.test.ts, src/ui/Jogo.tsx, docs/GDD.md e este arquivo.
- Contratos/tipos novos que outras threads devem usar:
  - irParaOContinente(state) devolve o mesmo objeto se não há o que mudar. emDia e jogar já chamam; tela nenhuma precisa chamar.
  - comChefesDeHoje(state), em ai.ts, atualiza no save o nome de chefe que mudou em AI_PROFILES.
  - GameState não mudou. Ordem de imports: temporada < continente < jogada.
  - Tela aberta desde antes da mudança: o primeiro pedido de mapa é recusado com um aviso, porque falava de uma terra do mapa velho.
- Valores provisórios: nenhum número novo. As terras do mapa novo têm a dificuldade e a produção do lugar onde estão, então a produção por turno pode mudar um pouco para quem tinha terras longe.
- Pendente / próximo passo: passo 2, modelo clicável de vila, mapa e diplomacia para aprovar antes de mudar as telas.

### PASSAGEM — Telas com cara de jogo, passo 2 (modelo) — 22/12/2026
- Entregue: página clicável com vila, mapa e diplomacia no estilo novo, em computador, celular em pé e celular deitado. Nenhuma tela do jogo mudou. Falta o ok antes do passo 3.
- Arquivos: só este. O modelo fica em https://claude.ai/artifact/FDjwQADxepegVmfYyKxebW e a fonte dele em telas-de-jogo/passo-2, nos arquivos do projeto.
- Contratos/tipos novos que outras threads devem usar: nenhum. O modelo usa as regras de verdade (jogar()) numa vila de exemplo que não é salva.
- Valores provisórios: onde cada ajudante trabalha (galinha na Fazenda; coruja, javali e urso na Serraria; ovelha e lobo no Armazém da Pataca), até 3 de cada bicho desenhados trabalhando e 4 descansando, tamanho do ajudante perto de metade do herói, atalhos V, M, D, T, B e Esc.
- Pendente / próximo passo: ouvir o que mudar no modelo; com o ok, passo 3 (tela cheia, barra fixa, janelas, atalhos e transições no jogo).

### PASSAGEM — Trilha sonora: conceito e maquete — 22/12/2026
- Commit sugerido: `Trilha sonora: Ópera de Brinquedo aprovada` / `docs/TRILHA-SONORA.md (conceito, faixas, batalha em camadas, motivos dos heróis, partitura do tema, prompts de produção e plano de integração), docs/trilha-maquete.html tocável e referências no GDD §9, TECNOLOGIA e README.`
- Entregue: conceito "Ópera de Brinquedo" aprovado. A trilha começa como abertura de ópera de guerra e tropeça para o desenho animado. Maquete tocável no navegador com 6 faixas (tema, aldeia, mapa, diplomacia, batalha em 4 camadas, tutorial), vitória e derrota, os motivos dos 6 heróis e os toques de acordo, traição e obra pronta. Tudo sintetizado em Web Audio. Nenhuma tela do jogo mudou ainda.
- Arquivos: novos docs/TRILHA-SONORA.md e docs/trilha-maquete.html; alterados docs/GDD.md (§9), docs/TECNOLOGIA.md, README.md e este arquivo. Branch `trilha-sonora`.
- Contratos/tipos novos que outras threads devem usar: nenhum no código. O plano da API de música (`audio.musica`, `intensidade`, `fimDeLuta`, `motivo`, `toque` e mudo de música separado) e onde cada faixa toca estão em TRILHA-SONORA.md §10.
- Valores provisórios: os volumes das partes na maquete; música uns 50% abaixo dos efeitos; ducking para ~60% por 0,4 s quando toca som de bicho.
- Pendente / próximo passo: ligar a trilha no jogo (TRILHA-SONORA.md §10: musica.ts, instrumentos.ts, tocador em audio.ts, dois botões de som). O prompt da thread está em TRILHA-SONORA.md §13. Abertas para Áureo: tipo de coro, letra em latim de bicho, caminho de produção das faixas finais e tema próprio das vilas rivais (§12).


### PASSAGEM — Telas com cara de jogo, passo 3: estrutura — 22/12/2026
- Entregue: o jogo inteiro numa tela só, sem rolar a página. Vila e mapa ocupam a janela toda. Em cima ficam dia, turno, recursos e menu; os botões de Vila, Mapa, Diplomacia e Passar o turno ficam sempre no mesmo lugar. Tudo abre em janela por cima, com Esc para fechar. Atalhos V, M, D (ou 1, 2, 3), T e B. Som em todo botão, dica ao passar o mouse, faixa ao virar o turno e respeito a quem pede menos movimento.
- Arquivos:
  - Novos: src/ui/{BarraDoJogo,Janela}.tsx, src/ui/formato.ts e src/ui/estrutura.css.
  - Alterados: src/App.tsx, src/styles.css, src/canvas/{aldeia,mapa,vista,index,canvas.test}.ts, src/ui/{Jogo,TelaAldeia,AldeiaViva,MapaDeGuerra,TelaDiplomacia,Tutorial,Relatorio,BotaoSom,Entrada}.tsx, src/ui/{jogo,cenas,tabuleiro}.css e este arquivo.
  - Regras (src/core) e api não mudaram. 376 testes.
- Contratos/tipos novos que outras threads devem usar:
  - Janela aberta é um estado só, JanelaAberta, em src/ui/Janela.tsx. Tela nova que abre por cima usa o componente Janela (título, figura, lado, pé fixo) e entra nesse tipo.
  - formatoDe(largura, altura), em canvas/vista.ts, diz se a tela é "largo", "pe" ou "baixo". Cenas e CSS usam a mesma conta; não criar media query por fora em estrutura.css.
  - LICOES, em Tutorial.tsx, agora diz também qual janela abrir. Mudou o id de um alvo ou a janela dele, mudar lá.
  - O clique dos botões toca em App.tsx. Botão novo não precisa chamar o som.
- Valores provisórios: tamanho e lugar de prédios e heróis nas três formas de tela, quanto tempo duram a faixa do turno (2,6 s) e os avisos (4,5 s, ou 7 s com dica), tudo 22% maior em telas a partir de 1600x800.
- Pendente / próximo passo: o miolo das janelas de heróis e ajudantes ainda é o antigo. Passo 4: prédios e heróis com a janela nova, ajudantes novos e só dois estados.

### PASSAGEM — Telas com cara de jogo, passo 4: aldeia — 22/12/2026
- Entregue: a vila se joga tocando nos lugares. Cada prédio abre a janela dele, com quem ajuda ali e o botão de evoluir. O Quartel cuida do treino dos ajudantes; o Alojamento mostra as camas, quem descansa e as vagas do bando. Cada herói abre a própria ficha: história, sonho, treino, classe e dupla. O presente do dia é uma caixa no chão e o nome da vila é uma placa no Centro do Chefe. Prédio em obra ganha andaime e barra; prédio que já dá para evoluir ganha uma seta verde. Os ajudantes têm desenho próprio, menor e de chapéu de palha, e ficam junto do prédio.
- Regra alterada: ajudante só trabalha ou descansa. O "de prontidão" virou descanso, que come metade. Save antigo é ajustado sozinho ao abrir.
- Arquivos:
  - Novos: src/canvas/ajudante.ts, src/ui/{Ajudante,JanelaDoPredio}.tsx.
  - Alterados: src/core/{game,village,jogada,ai}.ts, src/canvas/{aldeia,animacao,visual,index}.ts, src/ui/{TelaAldeia,AldeiaViva,HeroisDaVila,Janela,Tutorial}.tsx, src/ui/textos.ts, src/ui/{estrutura,jogo,tabuleiro}.css, src/styles.css, seis arquivos de teste e este arquivo.
  - A api não mudou. 378 testes.
- Contratos/tipos novos que outras threads devem usar:
  - ninguemParado(state), em core/village.ts, troca "ready" por "reserve" na vila do jogador; emDia chama. O campo standbyMode continua no GameState por causa dos saves e da tropa dos chefes. Tela nova não oferece "ready".
  - JanelaAberta agora tem { tipo: "heroi"; quem } no lugar das janelas de heróis, ajudantes e nome da vila.
  - PREDIO_DO_AJUDANTE, em canvas/ajudante.ts, diz em qual prédio cada bicho aparece. É só desenho: o que ele produz não mudou.
  - Tutorial: a lição de trabalhar aponta para o Alojamento (id todos-trabalhando); a de treinar abre a ficha de um herói.
- Valores provisórios: em qual prédio cada bicho ajuda, até 3 trabalhando por bicho e até 4 cochilando desenhados na vila, tamanho do ajudante, lugar do presente e da placa.
- Pendente / próximo passo: passo 5, mapa em tela cheia, com a ficha da terra ao lado ou subindo de baixo, marcha com botão Defender e a lista virando busca.

### PASSAGEM — Telas com cara de jogo, passo 5: mapa, música, artes e inimigos — 22/12/2026
- Entregue:
  - Mapa: a ficha da terra mostra "Fulano está vindo!", com a tropa, em quantos turnos chega e o botão Defender. A terra ameaçada fica com contorno vermelho e tocar na marcha abre a ficha dela. A busca põe as terras ameaçadas no topo e o Enter abre a primeira. Setas, + e − andam e aproximam o mapa. A própria vila tem Entrar na vila e aparece com o nível dela.
  - Luta: derrubar o capitão não encerra mais. Os outros inimigos perdem a coragem e a luta vai até o fim.
  - Música: a trilha "Ópera de Brinquedo" da maquete toca no jogo, com botões separados de Música e Efeitos.
  - Artes: 60 desenhos de prédio (6 prédios, 10 níveis, cada nível com o seu material), prévia do próximo nível na janela do prédio, ajudantes novos (com carga, voltando, trabalhando e dormindo).
  - Inimigos: seis valentões (ganso, tatu, urubu, bode, hiena e tamanduá) no lugar dos desenhos dos heróis, e arte própria para os quatro chefes.
- Regra alterada: fim da luta (GDD §6.4). Acréscimo ao GDD para Áureo validar: valentões (§3.3).
- Arquivos:
  - Novos: src/core/valentoes.ts e teste, src/audio/{instrumentos,musica}.ts e teste, src/ui/Trilha.tsx, src/canvas/{inimigos,predios,ajudantes}-data.ts (gerados), img/{inimigos,chefes,predios,ajudantes}/, tools/artes/.
  - Alterados: src/core/{balance,jogada,tabuleiro,terras}.ts, src/audio/{audio,sons}.ts, src/canvas/{ajudante,aldeia,index,mapa,movimentos,predios,sprites,tabuleiro}.ts, telas de src/ui, GDD, TECNOLOGIA, TRILHA-SONORA, README e este arquivo.
  - A api não mudou. 387 testes.
- Contratos/tipos novos que outras threads devem usar:
  - GameState não mudou: a guarnição e as marchas continuam contadas por SpeciesId. Na tela, inimigo se mostra com VALENTOES[especie] e listarValentoes(tropa), de core/valentoes.ts.
  - semCapitao(luta), em core/tabuleiro.ts, e o motivo de golpe "desanimo".
  - fonteDoPredio(id, nivel) dá a imagem de qualquer nível. desenharAjudante recebe `faz` (parado, carga, volta, trabalha, dorme); a cena chama carregarAjudantes() antes.
  - Música: <Trilha id="..."/> toca a faixa enquanto a tela existe.
  - Arte nova: mexer em tools/artes e rodar o gerar-*.cjs. Os arquivos *-data.ts não se editam à mão.
- Saves antigos: abrem iguais. Luta aberta antes da mudança segue a regra nova.
- Valores provisórios: `BALANCE.tabuleiro.semCapitao` 0,3 (sem capitão, os inimigos batem com 30% da força), `rodadasDaEstrela` 7 (era 5), `desafio` 2,8, 3,35, 3,75, 4,15 e 4,4 (era 2,95, 3,5, 3,9, 4,3 e 4,6), nomes e superpoderes dos valentões, material de cada nível, volume da música, castelo dos rivais no mapa no nível 6.
- Pendente / próximo passo: passo 6, diplomacia como encontro com os quatro chefes.

### PASSAGEM — Mutirão na aldeia e quatro vilões — 23/12/2026
- Entregue (pedido de 23/12/2026; o layout das telas ficou como estava e a partida segue com 42 turnos):
  - Aldeia: seis ajudantes únicos (capivara, castor, esquilo, jumento, macaco e preguiça). A cada turno, cada um vai para uma construção ou para uma terra e traz o que rendeu. Cabe um por lugar. A janela do prédio mostra quem rende melhor ali e por quê. Tem ofício, jeito próprio, montes que engordam em lugar parado, hora extra com risco e experiência.
  - Fronteira: cada terra conquistada abre dois lugares, colher e fazer cerca (3 degraus, pagos em Madeira). O ajudante, os montes e a cerca aparecem no mapa.
  - Ganho que cresce: dia da ilha, nível do prédio, experiência e terras novas.
  - Vilões: ganso (Capitão Grasnado), tatu (Dona Cafuné), urubu (Urubu Migué) e tamanduá (Barão Pataquinha), cada um com jeito, habilidade nas rodadas 3, 7 e 11 com aviso antes, e dois tipos de servo com truque próprio. Os seis valentões do passo 5 saíram.
  - Rivais avançam mais: ocupam terra livre, marcham mais vezes e mais forte com os dias, e se juntam contra quem está na frente.
  - Artes: 6 ajudantes, 8 servos e 4 vilões pintados no traço das artes dos heróis.
  - Celular deitado: o campo de luta, que ficava minúsculo, agora ocupa a esquerda da tela.
- Regras alteradas no GDD (v0.5), para Áureo validar: §3.3 (vilões), §6.2 (na vila só heróis e ajudantes comem), §6.3 (ajudantes; vencidos ficam de guarda na terra em vez de trabalhar na vila), §6.7 (rivais) e o passo 2 do tutorial.
- Arquivos:
  - Novos: src/core/{ajudantes,viloes}.ts e testes, src/canvas/{pintados,pintados-data,montes}.ts, src/ui/Ajudantes.tsx, img/pintados/.
  - Removidos: src/core/valentoes.ts e teste, src/canvas/{ajudante,ajudantes-data,inimigos-data}.ts, src/ui/Ajudante.tsx, img/{ajudantes,chefes,inimigos}/ e os desenhadores deles em tools/artes.
  - Alterados: src/core/{ai,balance,base,diplomacy-text,game,invasao,jogada,leitura,tabuleiro,temporada,terras,turno,world-save}.ts, src/canvas/{aldeia,index,mapa,movimentos,sprites,tabuleiro,visual}.ts, src/audio/{audio,sons}.ts, telas e CSS de src/ui, testes, GDD, README, TECNOLOGIA, BANCO-DE-DADOS e este arquivo. Na api só mudou um teste.
- Contratos/tipos novos que outras threads devem usar:
  - GameState.ajudantes? (time, montes, cercas, preparo). Ausente = save antigo: leia com ajudantesDe(state).
  - Ações novas de jogar(): { tipo: "mandarAjudante", ajudante, lugar } (lugar null = folga) e { tipo: "horaExtra", ajudante, ligada }. Saíram "alocar", "treinar" e "chamarGuarda".
  - LugarDeTrabalho: id do prédio, "colher:<terra>" ou "cercar:<terra>". previsao(state, ajudante, lugar) diz quanto rende e por quê; rendaDoTurno(state) soma tudo.
  - viloes.ts: vilaoDoChefe(id), vilaoDaTerra(mundo, terra), servosDaTropa(vilao, tropa), listarServos, VILOES e SERVOS. A guarnição e as marchas continuam contadas por SpeciesId no save.
  - Arte: retrato e corpo de vilão, servo e ajudante vêm de src/canvas/pintados.ts.
  - Ordem de imports: game < balance < turno < ajudantes < herois < tropa < world < viloes < tabuleiro.
- Saves antigos: abrem. A tropa que trabalhava se aposenta e vira experiência dos ajudantes; quem estava em treino no Quartel volta em Patacas, Madeira e Comida. Luta aberta antes da mudança segue a regra nova.
- Medido (6 temporadas de 42 turnos por jeito de jogar, jogador automático): quem joga bem fica em 1º em 6 de 6, com 20 terras; mediano, 5 de 6, com 13; quem manda e esquece, 4 de 6; quem não usa ajudante, 0 de 6. A colheita por turno do jogador bom vai de 946 no dia 1 a 9.653 no dia 7. São cerca de 16 defesas por partida. Falta ver com gente.
- Testes: 418, todos passando. Telas conferidas em 1280x720, 1920x1080, 390x844 e 844x390, com tutorial, luta contra cada vilão, defesa e teclado.
- Valores provisórios: `BALANCE.ajudantes` inteiro (base por prédio, +20% por dia, montes 1, 1,5 e 2, ofício 1,5, hora extra +50% com 25% de risco, cerca de 60 Madeiras e 8% por degrau), `BALANCE.tabuleiro.viloes` (fichas e truques), `BALANCE.tabuleiro.terras.peso`, `BALANCE.base.rivaisTreinam`, `BALANCE.ia.contraJogador` (intervalo, marchas e nível por dia), `BALANCE.mundo.saquePorNivel`, nomes dos vilões, servos e ajudantes.
- Situação: aprovado pela pessoa em 23/12/2026, commit 078085b na branch TEC.
- Pendente / próximo passo: em outra conversa, melhorar os ajudantes (o que fazer com quem fica de folga) e o combate (vantagens, desvantagens e habilidades, com regras de RPG de mesa simplificadas), pelo prompt docs/PROMPT-AJUDANTES-E-COMBATE.md. Depois, passo 6 (diplomacia como encontro com os quatro vilões) e passo 7 (acabamento).

### PASSAGEM — Vantagens, habilidades, ajudantes no mapa, poder secreto e guia — 23/12/2026
- Entregue (pedido de 23/12/2026; layout, 42 turnos, heróis, vilões e luta até o fim continuam iguais):
  - Luta: vantagem (+40%) e desvantagem (−30%) no lugar dos bônus que somavam, com o motivo escrito em cima do golpe. Condições: tonto, caído, preso, lento, acuado e marcado. Sem dado na tela, e nada erra.
  - Habilidades: 16 novas que saem sozinhas (duas por herói, uma por vilão). As 38 do jogo têm imagem, descrição e história.
  - Ajudantes: só no mapa e na vila. Terra invadida: o ajudante foge, perde a colheita e fica 2 turnos fora.
  - Rivais: até duas ações por turno, menos espera entre ataques e escolha com menos sorteio.
  - Poder secreto: treino e obra deixam os inimigos mais leves; ficar parado deixa mais duros. Não aparece na tela.
  - Guia do jogo com 11 páginas e busca (menu, tela inicial e tecla G), com o crédito do SRD 5.1 na página Créditos.
- Regras alteradas no GDD (v0.6), para Áureo validar: §3.2 (dupla), §3.3 (truques viram vantagem), §6.3 (Quartel e Alojamento rendem recurso em vez de fortalecer a luta; terra invadida), §6.4, §6.5, §6.6 e §8.2.
- Arquivos:
  - Novos: src/core/{habilidades,poder}.ts, src/core/poder.test.ts, src/ui/{CenaDaHabilidade,Habilidade,Guia}.tsx, src/ui/{habilidade,guia}.css, src/ui/guia.test.ts.
  - Alterados: src/core/{ai,ajudantes,balance,base,game,herois,invasao,jogada,tabuleiro,viloes,world,world-save}.ts, src/canvas/tabuleiro.ts, src/ui/{Ajudantes,ArrumarBando,BarraDoJogo,HeroisDaVila,Janela,Jogo,LutaNoTabuleiro,MenuInicial,Relatorio}.tsx, src/ui/estrutura.css, testes, GDD, README e este arquivo. A api não mudou.
- Contratos/tipos novos que outras threads devem usar:
  - habilidades.ts: SOLTAS, SOLTAS_DE e habilidadesDe(quem). Habilidade nova precisa de ficha ali, chance em BALANCE.tabuleiro.habilidades e desenho em CenaDaHabilidade.tsx.
  - preverGolpe devolve `lado` (1 vantagem, −1 desvantagem, 0 normal) e `motivos`.
  - A luta tem semente (sementeDaLuta, em invasao.ts). Sorteio de luta sai dela, nunca de Math.random, porque o servidor repete a luta.
  - poder.ts: pesoDoPoder(state) multiplica vida e força dos inimigos. Não mostrar na tela.
  - Ajudante assustado: campo `susto` (turnos que faltam) e ajudantesNaTerra(state, terra). O `preparo` saiu do save.
  - Guia: abrir com { tipo: "guia", onde } em JanelaAberta. Regra nova pede texto no Guia.tsx.
- Saves antigos: abrem. Luta que estava aberta recomeça do início, com o mesmo bando, porque as contas mudaram.
- Medido com o mesmo robô, antes e depois:
  - 36 mil lutas, vitória por nível da terra, sem gritos: 93, 66, 51, 28 e 19% antes; 97, 73, 59, 29 e 19% depois. Com gritos sorteados: 96, 78, 63, 42 e 31% antes; 98, 81, 68, 39 e 28% depois.
  - O grito muda o resultado de 21 a 24% das lutas equilibradas. Nenhum herói é obrigatório: 48 a 59% de vitória com cada um. Golpes com dois bônus ou mais: 53% antes, 25% depois.
  - 24 temporadas por jeito de jogar, terras no fim: joga bem 21 e 22; mediano 14 e 17; manda e esquece 10 e 11,5; sem ajudantes 8 e 7; sem treinar nem construir 4,5 e 2. Falta ver com gente.
- Testes: 451, todos passando. Telas conferidas em 1280x720, 1920x1080, 390x844 e 844x390, com tutorial, uma luta contra cada vilão, toque e teclado.
- Valores provisórios: `BALANCE.tabuleiro.dano`, `estados`, `habilidades`, `duplas`, `guardaAcordaNaRodada`, `mira` e `terras.peso`; `BALANCE.poder` inteiro; `BALANCE.ajudantes.susto` e a renda de Quartel e Alojamento; `BALANCE.ia.capricho` e `BALANCE.ia.contraJogador`; nomes e histórias das habilidades.
- Pendente / próximo passo: Áureo conferir o texto do crédito com o PDF oficial do SRD 5.1. Da consulta ficaram fora: distribuir todos os ajudantes de uma vez, encomendas, aviso de posição ruim e ponto fraco por vilão. Depois, passo 6 (diplomacia como encontro com os quatro vilões) e passo 7 (acabamento).

### PASSAGEM — Ícones pintados das 38 habilidades — 23/12/2026
- Entregue: as 38 habilidades têm ícone pintado no estilo do jogo, no lugar da cena desenhada por código. Aparecem na ficha do herói, na arrumação do bando, no guia e na luta. A cor da moldura diz como a habilidade sai: dourada no grito, vermelha no truque de vilão com aviso, verde na que sai sozinha e cinza na que vale a luta toda.
- Textos alterados: descrição e história da Escudada (agora ela bate o escudo na testa do alvo). Nenhuma regra e nenhum número mudou.
- Arquivos:
  - Novos: img/icones/ (38 arquivos icone-<id>.webp, 512x512), src/ui/ImagemDaHabilidade.tsx, src/ui/imagem-da-habilidade.test.ts.
  - Alterados: src/ui/{Habilidade,LutaNoTabuleiro}.tsx, src/ui/habilidade.css, src/core/habilidades.ts, GDD (§6.4), README e este arquivo.
- Contratos/tipos novos que outras threads devem usar:
  - ImagemDaHabilidade({ id, nome }) é a única porta para a imagem de uma habilidade. Sem ícone em ICONES, ela mostra a cena antiga de CenaDaHabilidade.tsx.
  - Habilidade nova: pôr img/icones/icone-<id>.webp e uma linha em ICONES, com o caminho escrito por inteiro, porque o Vite não acha caminho montado.
  - adiantarIcones(quem) carrega os ícones de quem está na luta antes de ela começar.
- Saves antigos: abrem, nada mudou no save.
- Testes: 456. Um deles (terras.test.ts, o que compara os níveis da terra) leva de 6 a 8 segundos em máquina lenta e estoura o limite de 5 segundos do bun, também sem esta mudança; com `--timeout 30000` todos passam. Telas conferidas em 1280x720, 1920x1080, 390x844 e 844x390, com uma luta contra cada vilão.
- Valores provisórios: nenhum número novo de jogo.
- Pendente / próximo passo: nada pendente nos ícones, os 38 foram aprovados em 23/12/2026. Diplomacia e animações estão na passagem seguinte.

### PASSAGEM — Diplomacia pintada e movimentos das habilidades — 24/12/2026
- Entregue, diplomacia: o encontro com os chefes acontece na Clareira do Conselho, pintada, com fogueira e bandeiras se mexendo devagar. De noite ela escurece e o fogo ilumina. O computador baixa a clareira larga e o celular em pé baixa a dele. Cada chefe tem quatro caras (contente na amizade e na aliança, sério no neutro e no hostil, bravo na guerra, falando quando tem proposta), um lugar na clareira e a vila dele no alto da janela. Os sete botões de ação têm desenho ao lado do nome. O balão "Quer falar!" não cobre mais a cabeça do chefe.
- Entregue, luta: 34 habilidades têm movimento próprio pintado, em seis quadros, com o personagem usando a arma que já carrega. As outras quatro (superpoder da Galinha, da Coruja, do Javali e do Lobo) seguem com a pose da arte original.
- Nada mudou em regra, preço, número, texto ou lugar de botão. src/core não foi tocado.
- Arquivos:
  - Novos: img/diplomacia/, img/habilidades/ (cada folha em duas medidas, <id>.webp e <id>-leve.webp), src/ui/ArteDaDiplomacia.tsx, src/ui/diplomacia.css, src/ui/arte-da-diplomacia.test.ts, src/canvas/folhas.ts, src/canvas/folhas.test.ts.
  - Alterados: src/ui/{TelaDiplomacia,Janela}.tsx, src/ui/estrutura.css, src/canvas/tabuleiro.ts, GDD (§6.4 e §6.5), README e este arquivo.
- Contratos/tipos novos que outras threads devem usar:
  - Chefe({ quem, humor, altura }) desenha um chefe; humorDoChefe(relacao, quer) escolhe a cara. Todos os quadros têm 512 com o pé na mesma linha, então trocar de cara não mexe o bicho de lugar.
  - Janela aceita paisagem, uma pintura atrás do título.
  - Folha de habilidade: 3 x 2 quadros de 512, pé em (215, 451), bicho parado com 297 de altura, olhando para a direita, contato no quadro 4. Habilidade nova: pôr os dois arquivos em img/habilidades e uma linha em FOLHAS_DE_HABILIDADE, com o caminho escrito por inteiro.
  - Folha que ainda não baixou, ou que falta, cai no movimento comum. A luta nunca espera imagem.
- Saves antigos: abrem, nada mudou no save.
- Quem pede menos movimento no aparelho vê a clareira parada e só o quadro que acerta.
- Testes: 462 testes passam em 32 arquivos (6 novos: todo chefe tem as quatro caras e todo botão tem desenho; toda habilidade tem folha ou cena antiga; todo quadro cabe na folha; as pastas não têm arquivo sobrando), typecheck e build limpos. Quatro lutas inteiras, uma por vilão, e a diplomacia de dia e de noite, em 1280x720, 1920x1080, 390x844 e 844x390, sem erro no console e sem rolagem lateral.
- Valores provisórios: TEMPOS_DA_FOLHA em src/canvas/folhas.ts (70, 110, 230, 210, 130 e 420 ms por quadro).
- Pendente / próximo passo: a pessoa conferir as artes no validador. Depois, peças soltas (ovo, flecha, mel) e as seis marcas de condição, pelo prompt docs/PROMPT-ARTES-NOVAS.md.

### PASSAGEM — Produção, PWA, Placar e celular — 24/12/2026
- Entregue: jogo publicado em https://warbaridade.vercel.app (front Vite na Vercel; API Bun exposta por túnel Cloudflare temporário com rewrite same-origin `/api/*` em `vercel.json` — necessária para o cookie de login valer no iOS/Safari). Aba **Placar** para quem loga (`GET /api/placar`, pontos puros em `src/core/placar.ts`, tela em `src/ui/TelaPlacar.tsx`). **PWA instalável**: `public/manifest.webmanifest`, service worker `public/sw.js` (cache do shell, nunca `/api/*`) e ícones da coroa gerados do `ico.png` (`icon-192-crown`, `icon-512-crown`, `apple-touch-icon-crown`, url nova para furar o cache do PWA já instalado). Fundos do menu/login separados: desktop recorte limpo sem logo (`img/key-art-sem-logo.jpg`), celular em pé a imagem escolhida pelo Áureo (`img/key-art-mobile.jpg`). Vila **sem esticar** em celular alto (1080×2340): campo limitado à proporção 0,78 centrado e toque descontando o deslocamento (`campoOffX/campoOffY` em `server/server.ts`, então ainda em `api/`). Toque na tela inicial: decorativos com `pointer-events: none`, botões com `touch-action: manipulation`. Frase "Estratégia, diplomacia e muita guerra…" removida do título do login. Versão `0.2.0` visível no HUD/menus (fonte única em `package.json`, injetada pelo Vite como `__WARBARIDADE_VERSAO__`). Revisão adversarial concluída em **95/100 APROVADO** (rodadas 62 → 86 → 88 → 95).
- Arquivos: `vercel.json`, `.vercelignore`, `public/manifest.webmanifest`, `public/sw.js`, `public/favicon.ico`, `public/icons/*-crown.png`, `img/key-art-mobile.jpg`, `img/key-art-sem-logo.jpg`, `src/core/placar.ts` (+ teste), `src/ui/TelaPlacar.tsx`, `src/ui/placar.css`, `src/ui/FundoVivo.tsx`, `src/styles.css`, `src/ui/jogo.css`, `src/canvas/aldeia.ts`, `src/canvas/folhas.ts` (+ teste), `src/ui/ArteDaDiplomacia.tsx` (+ teste), `src/ui/diplomacia.css`, `img/diplomacia/`, `img/habilidades/`, `index.html`, `package.json`, `vite.config.ts`.
- Verificação: deploy de produção READY na Vercel; login em produção testado de ponta a ponta (cadastro → sessão → `GET /api/jogo` 200; contas temporárias de teste apagadas do Turso); favicon/manifest/ícones 200 em produção; telas conferidas no PC e no celular.
- Pendente / próximo passo: trocar o túnel temporário por hospedagem definitiva da API; commitar a árvore (feito na passagem seguinte).

### PASSAGEM — TEC mesclada na main e README — 24/12/2026
- Entregue: tudo o que estava na árvore (inclusive o não commitado) foi para a `main` no GitHub. A ruleset `Protect main` recusou push direto ("Changes must be made through a pull request"), então o caminho foi branch + PR mesclado como Concyline (dono): commit `58e7c4e` (158 arquivos: placar, PWA, fundos, correções mobile) via **PR #5**; branch `TEC` ressincronizada com a `main` e branch temporária apagada. `README.md` atualizado via **PR #6**: produção, PWA e como instalar, aba Placar, versão `0.2.0`, deploy same-origin, links para este arquivo e para `BANCO-DE-DADOS.md`.
- Verificação: build/typecheck limpos antes do envio; `main`/`TEC` conferidas no GitHub e localmente limpas.

### PASSAGEM — API na Vercel, sem túnel — 27/12/2026
- Contexto: o túnel rápido morreu (servidor reiniciado derrubou os processos) e os logs `requests` da Vercel mostraram front 200/304 com **todas** as chamadas `/api/*` em **502** (rewrite para túnel morto; tentativa de login do Áureo às 15:00:48Z também 502). Decisão do Áureo: **a API tem que estar na Vercel**.
- Entregue, estrutura nova (1 deploy só): a antiga pasta `api/` virou **`server/`** (handler compartilhado: `server.ts` com `handleApiRequest` exportado, `Bun.serve` + estático só no `import.meta.main`, `initDb()` preguiçoso via `ensureDb()` 1× por instância, IP do cliente via `x-forwarded-for` quando `VERCEL`/`TRUST_PROXY=1`, `rootDir` por `import.meta.url`); **`api/index.ts`** é só o adaptador da função serverless. `vercel.json`: rewrite `/api/:path*` → `/api/index?path=:path*` + `functions.api/index.ts.maxDuration = 60` (sem rewrite para túnel). Senhas: `Bun.password` → pacote **`argon2`** (formato PHC idêntico nas duas direções, provado com hash do Bun antes de trocar — contas atuais continuam logando). **134 imports sem extensão** em `src/core`/`server` ganharam `.ts` (o Node ESM da Vercel não resolve extensionless; Bun/Vite resolvem igual). Variáveis no projeto Vercel (produção): `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `WEB_ORIGIN=https://warbaridade.vercel.app`, `SESSION_COOKIE_SAMESITE=Lax`. `.vercelignore`, `scripts/dev.ts`, `package.json` (`dev:api`/`start`), `tsconfig.json` atualizados para `server/`.
- Armadilhas do runtime registradas (não repetir): (1) catch-all `api/[...path].ts` casou **só 1 segmento** — `/api/auth/me` e `/api/jogo/acoes` davam 404 na borda sem chegar à função; por isso a função única + rewrite com `?path=`; (2) neste runtime o `default export` é `(req, res) => void` — retornar `Response` é **ignorado** (aviso WARN no log; o handler rodava e logava 200, mas nada voltava); (3) a requisição chega em estilo Node (headers objeto simples, URL relativa `/api/health?...`) — o adaptador normaliza para `Request` padrão e restaura o caminho real do parâmetro `path`.
- Arquivos: `api/index.ts` (novo), `vercel.json`, `.vercelignore`, `server/{server,auth,db,jogo,aldeia}.ts` (+ testes renomeados), `src/core/*.ts` (só extensões), `package.json`/`bun.lock` (`argon2@0.45.3`), `scripts/dev.ts`, `tsconfig.json`, `README.md`, `docs/TECNOLOGIA.md`, `docs/BANCO-DE-DADOS.md`, este arquivo.
- Verificação: produção `/api/health` **200** `{"storage":"turso"}` **com a API local desligada**; smoke completo pela função (register → me → jogo → placar → logout, tudo 200; conta temporária `QaVercel9` apagada do Turso); Áureo entrou pelo celular; testes `server/` 33/33 e `world.test.ts` 17/17 isolado (a suíte completa estourou timeout nos testes pesados de geração de mapa sob carga dos deploys — passam isolados); typecheck/build limpos. Mesclado via **PR #8** (`060b3a0`, merge `897bf6d`); `TEC` ressincronizada; dev local religado (`:3000` health 200 turso) — só para desenvolvimento, produção não depende dele.
- Saves/contas: nada migrado nem apagado — mesmo Turso, mesmas senhas (argon2 PHC), mesmas sessões.
- Pendente / próximo passo: `vercel git connect` para deploy automático por push (hoje via CLI); rate-limit em memória é por instância serverless (aceito no MVP); PvP/WebSocket da fase 2+ exigiria processo vivo, fora do serverless.

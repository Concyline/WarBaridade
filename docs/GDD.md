# WARBARIDADE — Game Design Document

> **"Em busca da batalha perfeita."**
> Estratégia, diplomacia e muita guerra — tudo em um jogo épico e divertido.

| Campo | Valor |
|---|---|
| Nome | WarBaridade |
| Gênero | Estratégia medieval: construção de aldeia + gestão de recursos + diplomacia/alianças + guerra por conquista |
| Tom | Épico e divertido, cartunesco, acessível — bárbaros são **animais engraçados** |
| Referência visual principal | Key art do projeto: castelo/aldeia, tropas marchando, paleta quente (madeira, pedra, dourado, verde e vermelho). **Ajuste necessário:** o bárbaro em primeiro plano vira um animal engraçado e carismático (nova arte/conceitos de personagem) |
| Plataforma | **Web (navegador)** — ver §13 e [TECNOLOGIA.md](TECNOLOGIA.md) |
| Engine | **Browser (HTML5): Canvas 2D + DOM em TypeScript, sem engine nativa** — ver §13 |
| Público-alvo | Família 10+ (§4) |
| Status | Rascunho v0.3 — concepção registrada; plataforma/engine browser definidas, backend multiplayer real na fase 2+ |
| Data | 2026-12-21 |

---

## 1. Pitch

WarBaridade é um jogo de estratégia medieval em que o jogador constrói e faz crescer sua aldeia, treina tropas, negocia (e trai) alianças e planeja ataques para conquistar territórios — sempre em busca da batalha perfeita. Os bárbaros são **animais engraçados** (ex.: a galinha guerreira da nova arte, de elmo, espada e escudo, com expressão exagerada de pânico/braveza), o que dá o tom cômico à guerra.

A promessa é combinar três prazeres em um loop só:

1. **Construir e evoluir** — a fantasia central é ver sua aldeia crescer e suas construções evoluírem, financiadas por batalhas e pelo trabalho da própria tropa.
2. **Diplomacia** — fazer amigos (ou inimigos) e decidir quando negociar, ameaçar ou atacar.
3. **Guerra** — planejar o ataque certo, na hora certa, pelo território certo.

### Tema central (definido por Áureo)

- **Hierarquia da natureza:** os animais têm forças desiguais como na natureza — presas fracas e rápidas embaixo, predadores fortes e lentos no topo (§3.1). Essa hierarquia é a base do jogo, não algo a apagar.
- **Vencer pela inteligência e pela união:** ninguém vence só na força bruta. A vitória vem de composição de tropa (espécies e poderes que se complementam), tática, trabalho coletivo e alianças — os fracos, unidos e bem comandados, derrubam os fortes.
- **Muita diversão, no fim:** é o critério final. Hierarquia e estratégia só valem se o resultado for divertido — humor slapstick dos animais, situações absurdas de batalha medieval e a satisfação de um plano maluco que dá certo. Se uma mecânica é "correta" mas sem graça, ela está errada para WarBaridade.
- **Humor é mecânica, não enfeite (definido por Áureo):** as piadas fazem parte do gameplay — pânico/debandada, fraquezas cômicas das espécies e reações exageradas mudam a batalha, não são só animação decorativa (§9).

### Diferencial — o jogo ainda não pensado

Pesquisa inicial em [PESQUISA-SIMILARES.md](PESQUISA-SIMILARES.md) (Clash of Clans, Rise of Kingdoms, Tribal Wars, Forge of Empires, The Battle Cats): cada elemento isolado existe em algum jogo, mas **a combinação não apareceu em nenhum similar** — bárbaros todos animais de espécies diferentes, hierarquia natural governando força/custo/velocidade de ataque, 1 superpoder único por espécie, a mesma tropa lutando **e** trabalhando para financiar a evolução das construções, e vitória por inteligência/união contra a força bruta. Esse conjunto é o posicionamento ímpar do WarBaridade; perdê-lo (virar "Clash com bichinhos" ou "Battle Cats medieval") destruiria o diferencial.

## 2. Pilares de design

Extraídos diretamente da key art — são a régua para toda decisão futura:

| # | Pilar | Tradução em gameplay |
|---|---|---|
| 1 | **Construa sua aldeia** | Construção e evolução de prédios desbloqueiam recursos, tropas e vantagens |
| 2 | **Treine suas tropas** | Recrutamento, composição de exército e especialização de unidades |
| 3 | **Forme alianças e faça amigos... ou inimigos!** | Diplomacia com consequências: reputação, traição e retaliação importam |
| 4 | **Planeje ataques e conquiste territórios** | Batalhas planejadas (não só sorte), mapa de territórios disputados |
| 5 | **Gerencie seus recursos e evolua** | Economia como motor do progresso; evoluir é a recompensa de gerenciar bem |

**Regra dos pilares:** se uma mecânica não serve a pelo menos um deles — ou não é divertida — ela entra depois do MVP, ou não entra. Diversão é o critério final (§1).

## 3. Mundo e narrativa

- Cenário: reinos medievais disputando terras, com aldeias, castelos, moinhos e campos.
- O rosto do jogo é um **bárbaro-animal carismático e bem-humorado**: a guerra aqui é levada a sério na estratégia, mas com leveza no tom. Nada de horror gráfico.
- **Mundo sem campanha (definido por Áureo):** não há capítulos roteirizados; a história emerge das disputas do mapa, das alianças/traições e das temporadas rumo ao Rei do Mundo (§6.5/§6.6). Facções, nomes dos reinos e motivações dos rivais/aliados: **a definir** como tempero do mundo, não como campanha.

### 3.1 Os bárbaros: animais engraçados

Direção confirmada por Áureo: **todos os bárbaros são animais** — guerreiros, tropas, chefes e aliados. Não existem bárbaros humanos no jogo; as artes antigas com bárbaro humano são apenas referência temporária de cenário/logo/paleta, a substituir por animais (ex.: galinha e ovelha guerreiras).

- **Tom cômico/slapstick:** expressões exageradas (pânico, braveza, comemoração), armas e elmos desproporcionais para o corpo do animal, animações de vitória/derrota bobas. Exemplos validados nas artes de Áureo: **galinha guerreira** de elmo, espada e escudo, e **ovelha assustada** de guerreira — referências de tom e candidatos a mascote/protagonista/tropas.
- **Sem gore:** a comédia vem da expressão, do movimento e do som, não de violência gráfica.
- **Paz cômica entre predadores e presas (definido por Áureo):** na mesma vila/império, todos convivem e trabalham juntos — lobos e ursos ao lado de galinhas e ovelhas. O instinto predador aparece só como piada visual/sonora (um olhar faminto, uma lambida nos lábios), sem medo mecânico, penalidade ou predação entre aliados.
- **Animais antropomórficos e carismáticos:** seguram armas/escudos e expressam emoções como personagens — legibilidade de "quem é quem" continua prioritária.
- **Superpoder único por espécie:** cada animal tem **1** habilidade ativa exclusiva, ligada a um traço real da espécie (custo/cooldown/balanceamento TBD). Humor incluso: todo poder tem uma fraqueza engraçada.
- **Força desigual, como na natureza:** uns animais são naturalmente fracos (presas) e outros muito fortes (predadores), e o jogo respeita isso. Forte não significa "sempre melhor": animal forte custa mais comida e Patacas (§6.2), treina mais devagar, entra em menor quantidade e/ou desbloqueia mais tarde; animal fraco é barato, vem em maior número, treina rápido e compensa com utilidade/superpoder. Números exatos TBD.
- **Quanto mais forte, mais lento para atacar:** a velocidade de ataque (intervalo entre golpes) cai conforme a força sobe — fraco bate rápido e leve (bicada/cabeçada), forte bate devagar e pesado (mordida/investida/abraço devastador). Vale também para o superpoder: recarga (cooldown) maior nos animais fortes. Consequência tática: enxame de fracos pode cercar e irritar um forte; o forte precisa de proteção enquanto "carrega" o golpe. Valores exatos TBD.
- **Elenco de 6 espécies — todas no MVP (definido por Áureo),** do mais fraco ao mais forte (valores de balanceamento TBD):

  | Animal | Força na natureza | Vel. de ataque | Papel | Superpoder único da espécie | Fraqueza engraçada |
  |---|---|---|---|---|---|
  | **Galinha Guerreira** | ★☆☆☆☆ — fraca, presa | Muito rápida | Controle/caos; barata e numerosa | **Cacarejo do Pânico** — grito ensurdecedor que atordoa e desorganiza os inimigos próximos (erram/se atrapalham por instantes) | Entra em pânico fácil; o cacarejo também atrai atenção de todos |
  | **Ovelha** | ★★☆☆☆ — fraca, presa | Rápida | Defesa/suporte; barata | **Casulo de Lã** — envolve a si ou um aliado em lã elástica, bloqueando o próximo golpe e devolvendo o atacante (escudo temporário) | Depois que o casulo quebra, fica tosquiada e morre de vergonha/coceira |
  | **Coruja** | ★★☆☆☆ — predadora pequena e frágil | Média | Scout/alcance aéreo; corpo frágil, visão forte | **Voo Silencioso** — voa sobre muralhas/defesas, enxerga armadilhas e inimigos ocultos (visão noturna) e ataca de cima | Dorme de dia: em batalha diurna vive bocejando e piscando sonolenta |
  | **Javali** | ★★★★☆ — forte, presas e couro duro | Lenta | Tanque/iniciador; caro e pouco numeroso | **Investida de Presas** — dispara em linha reta, quebrando escudos/defesas e derrubando quem estiver no caminho | Teimoso: só vai reto, não sabe desviar — bate em parede e fica tonto |
  | **Lobo** | ★★★★☆ — forte, predador de matilha | Lenta no ataque (rápido no deslocamento/flanco) | DPS/flanco; forte sobretudo em grupo | **Uivo da Matilha** — uivo que acelera e fortalece lobos/aliados próximos (bônus de matilha) | Uivar alto atrai inimigos de longe; fica rouco se usar demais |
  | **Urso** | ★★★★★ — o mais forte, força bruta | Muito lenta | Brutamontes corpo a corpo; o mais caro/lento de treinar | **Abraço Esmagador** — agarra um inimigo e o esmaga num abraço, causando dano pesado e atordoamento | Lento e apaixonado por mel: um pote de mel no caminho distrai o urso |
- **Alusão a batalhas medievais:** cada animal usa seu poder de natureza para fazer, do seu jeito atrapalhado, o papel de uma tropa medieval clássica:
  - **Galinha** = arauto/batedora do caos — o cacarejo faz às vezes de trombeta de guerra que intimida e desorganiza a linha inimiga.
  - **Ovelha** = escudeira da linha de escudos e carregadora de suprimentos — o casulo de lã imita o pavês/muralha de escudos que protege a formação (e a lã move a economia da aldeia).
  - **Coruja** = arqueira e sentinela de torre — do alto, enxerga o campo como um vigia e ataca por cima das muralhas, como em um cerco.
  - **Javali** = infantaria pesada / investida de cavalaria — a carga em linha reta alude ao choque de lança batendo na linha de escudos.
  - **Lobo** = cavalaria leve de flanco e batedor — rodeia e ataca pelas laterais, como os cavaleiros/auxiliares que caçavam os fugitivos e batiam nos suprimentos.
  - **Urso** = ariete vivo e campeão de duelo — força de cerco que arromba e o guerreiro escolhido para o combate singular que decide a batalha.
- **Ajuste de arte necessário:** as key arts com bárbaro humano servem de referência de cenário/logo/paleta; os personagens precisam de novos conceitos como animais, seguindo a galinha guerreira como modelo de humor.

## 4. Público-alvo e sessões

- **Público família, 10+ (definido por Áureo):** jogadores casuais/médios de estratégia que gostam de montar a base (city builder) e de confrontos planejados, sem a complexidade de um RTS em tempo real. Linguagem simples, humor slapstick sem gore e multiplayer com moderação de nomes (e de chat, se houver).
- **Sessão mista (definido por Áureo):** visitas curtas para colher recursos, treinar, ajustar a tropa trabalhando e resolver pendências, alternadas com sessões mais longas de batalha, conquista e diplomacia. O retorno frequente deve recompensar — recursos gerados pela tropa, avisos de aliados/rivais e progresso de construções aguardando.

> Ainda confirmar com Áureo: referências de mercado que ele admira (a pesquisa inicial está em [PESQUISA-SIMILARES.md](PESQUISA-SIMILARES.md)) e classificação indicativa oficial do país de lançamento.

## 5. Core loop

### Loop curto (minutos)
Tropa trabalhando gera recursos → construir/evoluir prédio → treinar tropa → batalhar por mais recursos (saque/conquista) → reinvestir na aldeia.

### Loop médio (sessão)
Fortalecer a aldeia e o exército → sondar vizinhos no mapa → formar aliança ou planejar ataque → conquistar um território.

### Loop longo (semanas/jornada)
Começar fraquinho → trabalhar, construir/evoluir e batalhar → dominar territórios e alianças → ficar cada vez mais forte → disputar a "batalha perfeita" e chegar ao posto de **Rei do Mundo**.

## 6. Sistemas

### 6.1 Aldeia e construção
- **Evoluir construções é a fantasia central** (definido por Áureo): a progressão visível da aldeia — prédios subindo de nível, novos prédios e a aldeia virando fortaleza — é o objetivo sentido pelo jogador, não apenas prêmio secundário.
- **Nome da vila (definido por Áureo):** cada jogador nomeia a sua vila. O nome é a identidade do jogador no mundo — aparece no mapa, na diplomacia e nos placares — e é preservado quando a vila evolui (muda o título, não o nome). **Renomear é livre, com moderação (definido por Áureo):** pode trocar o nome quando quiser, mas termos proibidos/ofensivos são bloqueados (público 10+). Nome inicial sugerido se o jogador pular a escolha: **a definir**. Players de IA também têm nome para a sua vila.
- **Estágios do assentamento (definido por Áureo):** **Vila → Cidade → Império**, rumo ao sonho de virar Império. A evolução de **Vila para Cidade** exige **os dois critérios juntos**: construções/população desenvolvidas **e** territórios conquistados (limites exatos: **a definir**). Depois, o usuário terá a **opção de evoluir para Império caso seja bom** o bastante — o critério principal é o **domínio de uma grande quantidade de territórios** (quantidade exata: **a definir**). Benefícios/custos de cada estágio: **a definir**.
- **Prédios do MVP — núcleo essencial (definido por Áureo):** Centro do Chefe (capital e evolução da vila), Quartel (treinar tropas), Fazenda (produzir Comida), Serraria (produzir Madeira), Armazém/Casa da Moeda (Patacas) e Alojamento (capacidade da tropa/população). Defesa (Muralha/Torre), Oficina e Pedreira ficam para depois do MVP.
- Construir consome recursos e tempo; evoluir prédio desbloqueia melhorias e aumenta a capacidade de gerar/treinar.
- **Capital segura (definido por Áureo):** a vila/capital do jogador **não** é atacada diretamente. A guerra acontece em expedições no mapa de territórios (§6.4); muralhas/torres, se existirem depois, serão defesa de território/capital em outro escopo — não raids à vila do jogador. Derrota no mapa não saqueia prédios nem rebaixa o estágio (§6.4).

### 6.2 Recursos e economia
Recursos propostos a partir da temática (balanceamento TBD):
- **Pataca** — moeda principal do jogo (escolhida por Áureo): paga comércio, treino, upgrades, construções e o imposto do Rei do Mundo. Trocadilho intencional: *pataca* (dinheiro) × *pata* (de bicho). **Símbolo oficial: de um dos lados da moeda, em vez de uma esfinge, uma pata de pato** (a patinha palmípede, com membranas) carimbada — o outro lado fica a definir.
- **Madeira** — construção e defesa. **No MVP, os recursos são Patacas + Madeira + Comida (definido por Áureo).**
- **Pedra** — construção e defesa; **fora do MVP**, entra depois (atrelada ao crescimento rumo à Cidade).
- **Comida** — sustenta população e tropas.
- **Fontes principais de recursos (definido por Áureo):**
  1. **Batalhas** — saque, recompensas e recursos de territórios conquistados.
  2. **Tropa trabalhando** — os animais trabalhando na aldeia/territórios geram Patacas e recursos continuamente. **Quanto mais tropa trabalhando, mais Patacas entram.**
- Outras fontes complementares: produção de prédios, comércio/diplomacia.
- **Custo contínuo de comida (definido por Áureo):** cada animal consome comida com o tempo — os mais fortes comem muito mais — e a tropa trabalhando/produção da aldeia precisam sustentar todos. Mais tropa gera mais renda, mas também exige mais comida; capacidade dos prédios e valores exatos: **a definir**.
- Freios de progressão: tempo de construção/treino e custo crescente.
- **Modelo de receita (definido por Áureo): grátis, sem pay-to-win.** Eventual gasto só em cosméticos/conveniência que **não** compram vitória, poder de tropa, territórios ou o trono — coerente com o tema "vencer pela inteligência e união" (§1). Itens concretos: **a definir depois**.

### 6.3 Tropas e treino
- As tropas são os **animais bárbaros engraçados** (§3.1), cada espécie/unidade com personalidade, expressão próprias e **1 superpoder único de espécie** (elenco inicial proposto de 6 em §3.1).
- Unidades por função (arquétipos propostos): infantaria (linha de frente), arqueiros (distância), cavalaria (flanco/impacto), especialistas (cerco/supporte) — **elenco final TBD**.
- Treino consome recursos/tempo no quartel; composição do exército é a decisão estratégica central.
- **Formas de aumentar a tropa:** treinar no quartel é uma fonte; conquistar é outra. **Definido por Áureo: ao conquistar uma aldeia/território, todos os combatentes sobreviventes do vencido passam a pertencer ao dominante** e entram para a sua tropa. Lealdade/moral dessa tropa recém-incorporada, limites por espécie/estágio e capacidade de alojamento: **a definir** — sem gore, coerente com a derrota cômica (§6.4).
- **A tropa é motor econômico, não só exército:** trabalhando, os animais geram recursos/dinheiro para evoluir a aldeia (§6.2); lutando, garantem saque e conquista. Essa dupla função (trabalhar × guerrear) é parte do loop central.
- **Alocação livre por grupo (definido por Áureo):** o jogador ajusta cada espécie/grupo entre *trabalhando*, *de reserva* e *pronto para lutar*, vendo a renda projetada mudar na hora. É a decisão econômica central: mais tropa trabalhando = mais Patacas, mas menos exército disponível.
- **Combate híbrido (definido por Áureo):** o jogador planeja a composição/formação antes da luta; durante a batalha, não move as tropas — controla o **momento de disparar o superpoder de cada espécie** (respeitando recarga; quanto mais forte o animal, maior a recarga, §3.1).

### 6.4 Combate e conquista de territórios
- As batalhas fazem **alusão às guerras medievais**: linha de escudos na frente, arqueiros/scouts atrás ou no alto, cavalaria de flanco, máquinas/campeões de cerco e perseguição aos fugitivos — tudo executado pelos animais de forma cômica (§3.1). A composição vencedora é a que equilibra essas funções, não só a de maior força bruta.
- O ataque é **planejado**: escolher alvo, compor tropas e avaliar risco antes de confirmar. Na luta, a decisão do jogador é ativar cada superpoder na hora certa — é esse timing que separa a "batalha perfeita" da debandada cômica.
- Conquistar um território rende recurso/vantagem permanente e expande a área de influência.
- **Derrota: doida, engraçada e com custo leve (definido por Áureo):** perder deve ser uma cena cômica (debandada, tropa tonta, chefe envergonhado), mas legível no relatório. O custo é:
  - **perder alguns combatentes** da tropa enviada (quantidade/proporção conforme a batalha: **a definir**; sem gore — humor de desenho animado);
  - **ficar um pouquinho mais fraco** por um tempo (debuff temporário leve, sem rebaixar prédios nem o estágio Vila/Cidade/Império; intensidade e duração: **a definir**).
  A recuperação vem rápido do próprio loop — tropa trabalhando gera recurso, recurso retreina tropa — para a derrota virar piada e revanche, não punição que trava o progresso.

### 6.5 Diplomacia e alianças
- Relações com vizinhos/ facções: neutro → amizade → aliança; ou hostilidade → guerra.
- Ações propostas: propor aliança, trocar recursos, declarar guerra e trair.
- **Custo da traição (definido por Áureo): reputação + retaliação.** Quem trai vê a reputação despencar (outros jogadores/IA passam a desconfiar de acordos) e o traído pode retaliar — inclusive com vantagem/reconquista. Valores e duração da mancha: **a definir**.
- Aliados ajudam (reforços, comércio, ataque conjunto) e também cobram lealdade.
- **Decidido por Áureo: multijogador com oponentes de IA.** O jogo é multiplayer, mas terá **players de IA** povoando o mundo desde o início.
- **Players de IA (bots-parceiros/rivais):** comportam-se como jogadores — têm aldeia e tropa (trabalhando e lutando), formam alianças, fazem acordos, declaram guerra e traem, conquistam territórios e disputam o posto de Rei do Mundo.
- **Personalidades mistas (definido por Áureo):** cada player de IA tem um jeito próprio — amistoso, oportunista, agressivo ou comerciante, por exemplo — que influencia suas propostas, ataques e fidelidade; relações podem mudar com o tempo (amizade, rivalidade, traição). Nomes próprios das archetypes/personas e níveis de dificuldade: **a definir**.
- **Mundo vivo antes da multidão:** antes que muitas pessoas reais estejam jogando, os players de IA garantem rivais, aliados, mapa disputado e corrida ao trono desde o dia 1 — ninguém entra em um mundo vazio.
- **Transição:** conforme os jogadores reais aumentam, a presença de IA diminui (proporção, mundos/servidores e critérios: **a definir depois, junto da tecnologia**).

### 6.6 Progressão e evolução — a jornada até Rei do Mundo
- Níveis de aldeia e de prédios/tropas desbloqueiam conteúdo (novos prédios, unidades, territórios).
- **Objetivos de longo prazo: tudo misturado (definido por Áureo).** Não há uma única trilha de progresso; o jogador busca ao mesmo tempo, em conjunto:
  - **novas espécies** para a tropa;
  - **evolução das espécies/unidades** que já tem;
  - **mais territórios** no mapa;
  - **alianças** (e reputação com elas);
  - **prestígio** — fazer sua vila/cidade/império reconhecida, até o posto de Rei do Mundo.
  As trilhas se alimentam: espécie nova muda a composição, evolução fortalece a tropa, território gera recurso, aliança abre caminhos e prestígio/frente pública conduzem à corrida ao trono. Detalhes de cada trilha: **a definir**.
- "Buscar a batalha perfeita" = meta contínua: cada vitória abre um rival/território mais difícil.
- **Jornada de longo prazo (ideia central de Áureo):** o jogador **começa fraquinho e vai ficando cada vez mais forte até ser o Rei do Mundo**. O caminho passa pelos estágios do assentamento (§6.1): começa numa **Vila** com nome próprio, evolui para **Cidade**, pode optar por virar **Império** se for bom o bastante, e desse tamanho disputa o topo. Esse é o destino/meta maior da progressão — crescer pela construção, pelo trabalho da tropa, pelas batalhas e pelas alianças até ocupar o posto.
- **Posto público:** todos os jogadores (reais e de IA) devem saber quem ocupa o posto de Rei do Mundo (reconhecimento visível no mundo/placar). **Conquista (definido por Áureo): ocupa o trono quem tem o maior domínio — mais territórios/poder no mundo.**
- **Mundo contínuo por temporadas (definido por Áureo):** o mundo não termina a cada disputa; a cada temporada o domínio é recalculado e um novo Rei do Mundo é reconhecido. Duração da temporada e o que permanece/muda entre temporadas (progresso, mapa, recompensas): **a definir**; o jogo é multiplayer povoado por players de IA (§6.5).
- **Imposto do rei:** quem ocupa o posto paga um imposto periódico sobre a renda. **Periodicidade e percentual da renda: a definir depois, por Áureo** — não fixar número agora.
- O imposto dá custo/consequência ao topo da hierarquia: ser o mais forte também significa sustentar o trono, não só receber vantagens.

## 7. Modos de jogo

| Modo | Status | Descrição |
|---|---|---|
| Mundo multiplayer (PvP + players de IA) | **Decidido** | Mundo disputado por jogadores reais e players de IA desde o dia 1 (§6.5); IA diminui conforme a população real cresce |
| Alianças (PvP e/ou PvE cooperativo) | Formato a definir | Alianças com jogadores reais e/ou players de IA; regras de traição/reputação TBD |
| Defesa de aldeia | **Não entra** | A capital é segura; nada de raids à vila do jogador (§6.1) |

## 8. Telas principais (UX)

1. **Menu inicial** — logo WarBaridade, "Jogue Agora!", identidade da key art.
2. **Aldeia** — nome da vila/cidade/império em destaque (editável), grade de construções, coleta de recursos, filas de construção/treino e progresso para o próximo estágio do assentamento.
3. **Mapa de territórios** — vizinhos, alianças, alvos de ataque, progresso de conquista.
4. **Diplomacia** — lista de contatos/facções, reputação, propostas e acordos.
5. **Preparação de batalha** — composição do exército, previsão de risco, confirmar ataque.
6. **Relatório de batalha** — resultado, perdas, loot e território conquistado.

### 8.1 Primeira sessão: tutorial guiado passo a passo (definido por Áureo)

Sequência curta, um passo de cada vez, ensinando o loop completo:

1. **Nomear a vila** fraquinha que acabou de ganhar.
2. **Pôr a tropa para trabalhar** e ver as primeiras Patacas entrando.
3. **Construir** o primeiro prédio útil com esses recursos.
4. **Treinar** os primeiros bárbaros-animais.
5. **Vencer a primeira batalha** guiada — incluindo disparar um superpoder na hora certa.

O tutorial termina com o jogador liberado para o modo livre (vila, mapa e diplomacia), já entendendo trabalho → construção → treino → batalha → recursos.

- **Arte:** ilustrada/cartunesca medieval, cores saturadas e quentes. Os personagens são **animais bárbaros engraçados e expressivos** — referência direta: a galinha guerreira de elmo/espada/escudo da nova arte (cara de pânico/braveza, humor slapstick). As key arts humanas (castelo, logo, paleta) seguem como referência de cenário/identidade, mas os personagens precisam de reconceito como animais. Legibilidade primeiro: construções e tropas distinguíveis à primeira vista, mesmo em telas pequenas.
- **Humor visual/sonoro:** animações idle, de vitória e de derrota cômicas; sons cartoon dos animais; nada de gore — a graça está na expressão e no timing.
- **Humor como mecânica (definido por Áureo):** a comédia altera o jogo e deve ser legível como regra, por exemplo: cacarejo que atordoa/desorganiza (§3.1), javali que bate na parede e fica tonto, urso distraído por mel, ovelha tosquiada após o casulo quebrar e coruja sonolenta de dia. Regra: a piada pode atrapalhar quem a sofre, mas o jogador sempre entende por quê — humor nunca vira ruído que esconde a tática.
- **Áudio (definido por Áureo): sons-assinatura por espécie** sobre trilha medieval animada — cacarejo da Galinha, balido da Ovelha, piada/suspiro da Coruja, ronco do Javali, uivo do Lobo e rugido/mel do Urso — além de efeitos cartunescos de construção/combate e identidade sonora para diplomacia (acordo vs. traição). Cada espécie deve ser reconhecível de olhos fechados.
- **Direção visual (definido por Áureo): 2D ilustrado** — sprites cartunescos como as artes/sprite sheets dos 6 bichos já geradas, e vila/mapa em 2D legível. A plataforma/engine definida (§13: browser) serve a essa direção, não o contrário.

## 10. Requisitos técnicos — decisão: só browser

**Decidido: o jogo roda só no browser; não há engine nativa.** O browser é a plataforma e a engine (HTML5: Canvas 2D + DOM em React + TypeScript/Vite, Web Audio, estado da vila salvo pela API na conta do jogador). A aplicação é publicada na **Vercel** (front estático); a **API roda em Bun + TypeScript com dados no Turso** (libSQL), em processo separado para o multiplayer real da fase 2+. Detalhes e justificativa: **[TECNOLOGIA.md](TECNOLOGIA.md)**.

## 11. MVP — primeira versão jogável

Objetivo: provar o loop completo jogável em escala mínima, divertido, antes de expandir. **Recorte decidido por Áureo: loop completo no MVP; Império e Rei do Mundo ficam para depois.**

**Entra no MVP**
- [ ] Uma vila **nomeável** e construível/evolutiva, com o núcleo essencial de prédios (Centro do Chefe, Quartel, Fazenda, Serraria, Armazém/Casa da Moeda e Alojamento)
- [ ] 3 recursos no MVP: Patacas, Madeira e Comida (Pedra só depois do MVP)
- [ ] Tropa com dupla função: **trabalhando** para gerar Patacas/recursos e **lutando** por saque/conquista (§6.2/§6.3)
- [ ] Treino dos **6 bárbaros-animais** do elenco (§3.1) e batalha **híbrida** — composição planejada antes, superpoder disparado na hora certa (§6.3) — com relatório legível de vitória/derrota
- [ ] Mapa com territórios conquistáveis contra players de IA, com saque (§6.5)
- [ ] Diplomacia simples com players de IA (aliança/inimizade) com efeito no jogo
- [ ] Menu, aldeia, mapa e batalha navegáveis ponta a ponta
- [ ] Tutorial guiado da primeira sessão (§8.1): nomear → trabalhar → construir → treinar → primeira batalha

**Fica fora do MVP (fase 2+)**
- Evolução completa Vila→Cidade→Império, corrida ao Rei do Mundo e seu imposto periódico
- Multiplayer PvP com jogadores reais, chat de aliança e ranking global (o MVP roda no browser com players de IA; o backend multiplayer real vem na fase 2+ — ver [TECNOLOGIA.md](TECNOLOGIA.md))
- Monetização, passe de batalha, eventos sazonais
- Árvore completa de prédios/unidades e campanha roteirizada longa

## 12. Roadmap sugerido

| Fase | Entrega |
|---|---|
| 0 — Conceito | Este documento + decisões de §16 |
| 1 — Protótipo jogável | MVP de §11 em versão "feia mas completa" |
| 2 — Vertical slice | Uma fatia polida (arte/áudio finais) da aldeia + 1 batalha |
| 3 — Alpha | Sistemas completos, balanceamento inicial, testes com jogadores |
| 4 — Lançamento | Plataforma definida, polimento, publicação |

## 13. Plataforma e engine

**Decidido: só browser, sem engine nativa.** Plataforma web responsiva (desktop/mobile, HTTPS); engine = HTML5 no navegador — Canvas 2D para aldeia/mapa/batalha e sprites, DOM para as telas de gestão/diplomacia, React + TypeScript + Vite, Web Audio e estado da vila salvo pela API na conta do jogador. **Aplicação na Vercel** (front estático), **API em Bun + TypeScript** (HTTP/JSON, processo separado; WebSocket na fase 2+) e **dados no Turso** (libSQL via `@libsql/client`) para conta/save online e multiplayer real na fase 2+. Justificativa completa e estrutura prevista do código: **[TECNOLOGIA.md](TECNOLOGIA.md)**.

## 14. Questões abertas (decidir com Áureo)

1. **Plataforma e engine (decidido):** só browser — HTML5/Canvas 2D + DOM em TypeScript, sem engine nativa (§13, [TECNOLOGIA.md](TECNOLOGIA.md)).
2. **Multiplayer (decidido: multiplayer + players de IA):** como os players de IA se comportam (nomes, personalidades, dificuldade) e como/sob que critério a IA vai saindo conforme jogadores reais entram (§6.5)?
3. **Combate híbrido (decidido):** o que ainda falta definir é o detalhamento — formação/posicionamento pré-batalha conta quanto, e quais são os tempos de recarga e janelas de ativação dos superpoderes (§6.3)?
4. **É 2D ou 3D?** A key art é ilustrada — manter esse visual 2D?
5. **Modelo de receita (decidido: grátis, sem pay-to-win):** quais cosméticos/conveniências entram depois, sem vender vitória, poder ou trono (§6.2)?
6. **Referências:** quais jogos são a inspiração direta (city builders, estratégia de navegador, mobile)?
7. **Escopo de equipe/prazo:** solo ou com equipe? Primeira entrega jogável em quanto tempo?
8. **Bárbaros-animais:** quais espécies entram no elenco (galinha e ovelha já validadas nas artes)? Antropomórficos segurando armas ou animais mais "bichos" mesmo? Quem é o mascote/protagonista?
9. **Rei do Mundo:** conquistado pelo maior domínio em mundo contínuo por temporadas (§6.6) — faltam a duração da temporada, o que permanece/muda entre temporadas, quando o domínio é recalculado e como se perde o posto. Qual a periodicidade e o percentual do imposto periódico sobre a renda?
10. **Vila → Cidade → Império:** Vila→Cidade exige construções/população + territórios, e Império é liberado principalmente pelo domínio de muitos territórios (§6.1) — faltam os limites exatos e o que muda/oferece cada estágio.

## 15. Glossário

- **Key art:** imagem promocional principal (a arte enviada por Áureo).
- **MVP:** versão mínima jogável que testa o loop completo sem polimento final.
- **Vertical slice:** fatia do jogo com acabamento final, para validar visual, áudio e sensação.
- **Batalha perfeita:** tagline do jogo — a vitória planejada que define WarBaridade.
- **Bárbaro-animal:** guerreiro do jogo na forma de animal engraçado e expressivo (ex.: galinha e ovelha guerreiras das artes de Áureo); humor slapstick, sem gore.
- **Player de IA:** oponente/aliado controlado pelo jogo que joga como um jogador real (aldeia, tropa, alianças, guerras, corrida ao trono); povoa o mundo multiplayer até haver jogadores reais suficientes.
- **Pataca:** moeda principal do WarBaridade; traz carimbada, de um dos lados, a pata de um pato em vez de esfinge (§6.2).

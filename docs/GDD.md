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
| Status | v0.6: MVP jogável no navegador, com a luta de tabuleiro e os seis heróis (§6.4). Backend multiplayer real na fase 2+ |
| Data | 2026-12-23 |

> **O que mudou na v0.4 (pedido de 22/12/2026).** A luta em tempo real, com tropa numerosa e poder disparado por espécie, deu lugar a um **jogo de tabuleiro automático** com **seis heróis únicos** (§3.2 e §6.4). O jogo passou a andar **por turnos** e em **temporadas** (§6.7). A tropa numerosa continua na vila, trabalhando. Onde uma decisão antiga "definida por Áureo" mudou, o texto diz. Os números de hoje são provisórios e moram em `BALANCE` (`src/core/balance.ts`).

> **O que mudou na v0.5 (pedido de 23/12/2026).** Quem trabalha na vila são **seis ajudantes únicos**, e o jogador escolhe a cada turno em que construção cada um ajuda (§6.3). A tropa numerosa saiu da vila. Os inimigos são **quatro vilões**, cada um com servos, jeito e habilidade próprios (§3.3). Os rivais avançam mais durante os 42 turnos (§6.7).

> **O que mudou na v0.6 (pedido de 23/12/2026).** A luta usa **vantagem, desvantagem e condições**, e todo herói, vilão e servo tem **habilidades com imagem e história**, que saem sozinhas e nunca erram (§6.4). Os **ajudantes só apoiam no mapa** e fogem por 2 turnos se a terra for invadida (§6.3). Um **poder secreto** deixa a ilha mais leve para quem treina e constrói (§6.6). Os rivais decidem mais rápido (§6.5). O jogo ganhou um **guia** com busca (§8.2). Áureo valida.

---

## 1. Pitch

WarBaridade é um jogo de estratégia medieval em que o jogador constrói e faz crescer sua aldeia, treina seis heróis, negocia (e trai) alianças e planeja ataques para conquistar territórios — sempre em busca da batalha perfeita. Os bárbaros são **animais engraçados** (ex.: a galinha guerreira da nova arte, de elmo, espada e escudo, com expressão exagerada de pânico/braveza), o que dá o tom cômico à guerra.

A promessa é combinar três prazeres em um loop só:

1. **Construir e evoluir** — a fantasia central é ver sua aldeia crescer e suas construções evoluírem, financiadas por batalhas e pelo trabalho da própria tropa.
2. **Diplomacia** — fazer amigos (ou inimigos) e decidir quando negociar, ameaçar ou atacar.
3. **Guerra** — planejar o ataque certo, na hora certa, pelo território certo.

### Tema central (definido por Áureo)

- **Hierarquia da natureza:** os animais têm forças desiguais como na natureza — presas fracas e rápidas embaixo, predadores fortes e lentos no topo (§3.1). Essa hierarquia é a base do jogo, não algo a apagar.
- **Vencer pela inteligência e pela união:** ninguém vence só na força bruta. A vitória vem da escolha do bando (heróis, planos e poderes que se complementam), do lugar de cada um no tabuleiro, trabalho coletivo e alianças — os fracos, unidos e bem comandados, derrubam os fortes.
- **Muita diversão, no fim:** é o critério final. Hierarquia e estratégia só valem se o resultado for divertido — humor slapstick dos animais, situações absurdas de batalha medieval e a satisfação de um plano maluco que dá certo. Se uma mecânica é "correta" mas sem graça, ela está errada para WarBaridade.
- **Humor é mecânica, não enfeite (definido por Áureo):** as piadas fazem parte do gameplay — pânico/debandada, fraquezas cômicas das espécies e reações exageradas mudam a batalha, não são só animação decorativa (§9).

### Diferencial — o jogo ainda não pensado

Pesquisa inicial em [PESQUISA-SIMILARES.md](PESQUISA-SIMILARES.md) (Clash of Clans, Rise of Kingdoms, Tribal Wars, Forge of Empires, The Battle Cats): cada elemento isolado existe em algum jogo, mas **a combinação não apareceu em nenhum similar** — bárbaros todos animais de espécies diferentes, hierarquia natural governando força/custo/velocidade de ataque, 1 superpoder único por espécie, seis heróis com história e sonho próprios que lutam sozinhos num tabuleiro, a vila inteira trabalhando para treiná-los, e vitória por inteligência/união contra a força bruta. Esse conjunto é o posicionamento ímpar do WarBaridade; perdê-lo (virar "Clash com bichinhos" ou "Battle Cats medieval") destruiria o diferencial.

## 2. Pilares de design

Extraídos diretamente da key art — são a régua para toda decisão futura:

| # | Pilar | Tradução em gameplay |
|---|---|---|
| 1 | **Construa sua aldeia** | Construção e evolução de prédios desbloqueiam recursos, tropas e vantagens |
| 2 | **Treine suas tropas** | Treino e classe dos seis heróis, escolha do bando e ajudantes que tocam a vila |
| 3 | **Forme alianças e faça amigos... ou inimigos!** | Diplomacia com consequências: reputação, traição e retaliação importam |
| 4 | **Planeje ataques e conquiste territórios** | Batalhas planejadas (não só sorte), mapa de territórios disputados |
| 5 | **Gerencie seus recursos e evolua** | Economia como motor do progresso; evoluir é a recompensa de gerenciar bem |

**Regra dos pilares:** se uma mecânica não serve a pelo menos um deles — ou não é divertida — ela entra depois do MVP, ou não entra. Diversão é o critério final (§1).

## 3. Mundo e narrativa

- Cenário: reinos medievais disputando terras, com aldeias, castelos, moinhos e campos.
- O rosto do jogo é um **bárbaro-animal carismático e bem-humorado**: a guerra aqui é levada a sério na estratégia, mas com leveza no tom. Nada de horror gráfico.
- **Mundo sem campanha (definido por Áureo):** não há capítulos roteirizados; a história emerge das disputas do mapa, das alianças/traições, das temporadas rumo ao Rei do Mundo (§6.5/§6.6) e dos sonhos dos heróis (§3.2). As quatro vilas rivais têm nome e chefe: Vila Cafuné (amistosa), Toca do Jeitinho (oportunista), Porto Pataquinha (comerciante) e Forte Encrenca (agressiva).

### 3.1 Os bárbaros: animais engraçados

Direção confirmada por Áureo: **todos os bárbaros são animais** — guerreiros, tropas, chefes e aliados. Não existem bárbaros humanos no jogo; as artes antigas com bárbaro humano são apenas referência temporária de cenário/logo/paleta, a substituir por animais (ex.: galinha e ovelha guerreiras).

- **Tom cômico/slapstick:** expressões exageradas (pânico, braveza, comemoração), armas e elmos desproporcionais para o corpo do animal, animações de vitória/derrota bobas. Exemplos validados nas artes de Áureo: **galinha guerreira** de elmo, espada e escudo, e **ovelha assustada** de guerreira — referências de tom e candidatos a mascote/protagonista/tropas.
- **Sem gore:** a comédia vem da expressão, do movimento e do som, não de violência gráfica.
- **Paz cômica entre predadores e presas (definido por Áureo):** na mesma vila/império, todos convivem e trabalham juntos — lobos e ursos ao lado de galinhas e ovelhas. O instinto predador aparece só como piada visual/sonora (um olhar faminto, uma lambida nos lábios), sem medo mecânico, penalidade ou predação entre aliados.
- **Animais antropomórficos e carismáticos:** seguram armas/escudos e expressam emoções como personagens — legibilidade de "quem é quem" continua prioritária.
- **Superpoder único por espécie:** cada animal tem **1** habilidade ativa exclusiva, ligada a um traço real da espécie. Humor incluso: todo herói tem uma fraqueza engraçada.
- **Força desigual, como na natureza:** uns animais são naturalmente fracos (presas) e outros muito fortes (predadores), e o jogo respeita isso. Nas vilas rivais, animal forte custa mais, come mais e vem em menor número. No tabuleiro, existe um herói de cada: o fraco age antes e compensa com alcance, proteção ou susto; o forte aguenta e bate mais.
- **Quanto mais forte, mais lento para agir:** no tabuleiro, a ordem da rodada segue isso. O Lobo e a Galinha agem primeiro, depois Coruja e Ovelha; o Javali e o Urso ficam por último. O Urso anda só 2 casas. Consequência tática: os rápidos cercam e assustam, e os pesados precisam de proteção até chegar.
- **Elenco de 6 espécies, todas no MVP (definido por Áureo),** do mais fraco ao mais forte. Os números são provisórios:

  | Animal | Força na natureza | Vida / golpe / passos | Papel no tabuleiro | Superpoder | Fraqueza engraçada | Freguês (bate 50% mais) |
  |---|---|---|---|---|---|---|
  | **Galinha Guerreira** | ★☆☆☆☆ | 60 / 16 / 4 | Rápida e barulhenta: assusta quem está perto | **Cacarejo do Pânico**: os inimigos a até 2 casas perdem a vez | Aguenta pouco | Urso |
  | **Ovelha** | ★★☆☆☆ | 80 / 13 / 3 | Escudeira: fica ao lado de quem precisa | **Casulo de Lã**: ela e os vizinhos seguram o próximo golpe e devolvem metade | Bate fraco e tem medo da própria sombra | Lobo |
  | **Coruja** | ★★☆☆☆ | 48 / 18 / 3 | Arqueira: acerta a até 3 casas, uma a mais no morro | **Voo Silencioso**: passa por cima de todos e ataca quem está atrás | Cochila uma vez depois do voo | Javali |
  | **Javali** | ★★★★☆ | 105 / 20 / 3 | Tanque: abre caminho e empurra | **Investida de Presas**: corre em linha reta, bate forte e joga o inimigo para trás | Sem ninguém na reta, bate a cabeça e fica tonto | Ovelha |
  | **Lobo** | ★★★★☆ | 95 / 24 / 4 | Flanco: dá a volta por trás | **Uivo da Matilha**: o próximo golpe dos aliados por perto bate 50% a mais | Fica rouco: um uivo por luta | Coruja |
  | **Urso** | ★★★★★ | 125 / 27 / 2 | Peso pesado: anda pouco e decide na pancada | **Abraço Esmagador**: bate muito forte em quem está ao lado e deixa tonto | Pote de mel a uma casa: ele para e come | Ovelha |
- **Alusão a batalhas medievais:** cada animal usa seu poder de natureza para fazer, do seu jeito atrapalhado, o papel de uma tropa medieval clássica:
  - **Galinha** = arauto/batedora do caos — o cacarejo faz às vezes de trombeta de guerra que intimida e desorganiza a linha inimiga.
  - **Ovelha** = escudeira da linha de escudos e carregadora de suprimentos — o casulo de lã imita o pavês/muralha de escudos que protege a formação (e a lã move a economia da aldeia).
  - **Coruja** = arqueira e sentinela de torre — do alto, enxerga o campo como um vigia e ataca por cima das muralhas, como em um cerco.
  - **Javali** = infantaria pesada / investida de cavalaria — a carga em linha reta alude ao choque de lança batendo na linha de escudos.
  - **Lobo** = cavalaria leve de flanco e batedor — rodeia e ataca pelas laterais, como os cavaleiros/auxiliares que caçavam os fugitivos e batiam nos suprimentos.
  - **Urso** = ariete vivo e campeão de duelo — força de cerco que arromba e o guerreiro escolhido para o combate singular que decide a batalha.
- **Ajuste de arte necessário:** as key arts com bárbaro humano servem de referência de cenário/logo/paleta; os personagens precisam de novos conceitos como animais, seguindo a galinha guerreira como modelo de humor.

### 3.2 Os seis heróis (pedido de 22/12/2026)

Existe **um só herói de cada espécie**, com nome, história, sonho e amigo de dupla. São eles que lutam. Quem trabalha na vila são os ajudantes (§6.3), que são outros bichos e não vão para o tabuleiro.

| Herói | História | Sonho (anda lutando) | Prêmio quando o sonho se realiza |
|---|---|---|---|
| **Dona Crista** (Galinha), a que se recusou a virar canja | Fugiu da panela com o elmo do cozinheiro na cabeça | Botar um ovo em cada terra: 12 vitórias com ela no bando | O cacarejo alcança uma casa a mais |
| **Lãzinha** (Ovelha), alistada por engano | Foi pedir um cobertor e saiu com um contrato assinado | Cachecol de 35 metros: 1 por golpe levado ou segurado no casulo | O casulo segura um golpe a mais |
| **Sargento Pestana** (Coruja), vigia da noite escalado de dia | Trocaram o turno dele há três anos | Descobrir quem canta às cinco: 45 golpes acertados | Não cochila mais depois do voo |
| **Tião Cabeçada** (Javali), só conhece linha reta | Apostou que cruza a ilha sem fazer curva | Vencer a Pedra do Lajedo: 18 investidas certeiras ou inimigos derrubados | A investida atravessa e quebra pedra |
| **Uivaldo** (Lobo), expulso do coral da matilha | Desafinou no solo de Natal | Montar o próprio coral: 18 amigos que ouvem o uivo | O uivo também cura |
| **Barão Melado** (Urso), trocou o castelo por um pote de mel | Diz que fez bom negócio | Guia do mel: 15 potes, 1 por vitória e 1 por pote comido na luta | Come sem perder a vez e se cura |

- **Duplas:** Cinco da Manhã (Dona Crista e Sargento Pestana), Lobo e Cordeira (Uivaldo e Lãzinha) e Trator de Mel (Tião e Barão). Quando os dois batem no mesmo inimigo na mesma rodada, o segundo golpe tem vantagem e bate 45% mais forte. A amizade sobe com 6 e 18 lutas juntos, para 55% e 65%, e cada nível conta uma cena nova.
- **Não se compra:** sonho e amizade só andam lutando. Perder também conta nas ações de luta. O progresso continua de uma temporada para outra.
- **Chefes vizinhos:** Dona Cafuné (Vila Cafuné), Urubu Migué (Toca do Jeitinho), Barão Pataquinha (Porto Pataquinha) e Capitão Grasnado (Forte Encrenca). São os quatro vilões (§3.3).

### 3.3 Os quatro vilões e os servos (pedido de 23/12/2026, Áureo valida)

São só quatro inimigos na ilha, e cada um é o chefe de uma vila rival. Cada vilão tem dois tipos de servo só dele, um **jeito** que vale a luta toda e uma **habilidade** que solta nas rodadas 3, 7 e 11. Uma rodada antes, um aviso aparece em cima da cabeça dele: é a hora de se arrumar ou de gastar um grito.

| Vilão | Jeito | Habilidade | Servos e o truque de cada um |
|---|---|---|---|
| **Capitão Grasnado**, ganso do Forte Encrenca | **Bicada de volta:** quem bate nele de perto leva bicada na hora | **Grasnado de Comando:** todos os servos agem de novo na mesma rodada | **Marreco** (Fila indiana): tem vantagem ao lado de outro marreco. **Pombo** (Recado): atira de longe e marca o herói, e o próximo golpe nele tem vantagem |
| **Dona Cafuné**, tatu da Vila Cafuné | **Casco Grosso:** o primeiro golpe de cada rodada só tira metade | **Bola de Casco:** rola em linha reta e atropela quem estiver no caminho | **Rinoceronte** (Escudão): leva só metade do que vem de longe. **Toupeira** (Túnel): cava na rodada 2 e sai do lado de quem ficou atrás |
| **Urubu Migué**, urubu da Toca do Jeitinho | **Mau-Olhado:** tem vantagem contra quem está com menos da metade da vida | **Rapina:** voa até o herói mais fraco e rouba um grito do jogador | **Morcego** (Mordidinha): recupera vida com metade do que tira. **Gambá** (Frasco fedido): o primeiro frasco deixa o herói tonto |
| **Barão Pataquinha**, tamanduá do Porto Pataquinha | **Formigueiro:** uma formiga nova entra na luta nas rodadas 3 e 6 | **Linguada:** puxa o herói mais distante para perto e bate nele | **Formiga** (Trabalho em equipe): tem vantagem quando outra formiga cerca o mesmo herói. **Cupim** (Rói a arma): cada mordida deixa o herói batendo mais fraco |

- **Onde aparecem:** o vilão luta nas terras dele e nas marchas. Terra sem dono é guardada só pelos servos do vilão que mora mais perto.
- **Habilidade extra:** cada vilão tem mais uma, que sai sozinha de vez em quando (§6.4).
- **Freguês continua valendo:** cada vilão e cada servo conta como uma das seis espécies para a vantagem de freguês, e a tela diz qual herói bate mais forte nele.
- **Arte própria**, no mesmo traço dos heróis. Vilão e servo nunca usam o desenho de um herói.

## 4. Público-alvo e sessões

- **Público família, 10+ (definido por Áureo):** jogadores casuais/médios de estratégia que gostam de montar a base (city builder) e de confrontos planejados, sem a complexidade de um RTS em tempo real. Linguagem simples, humor slapstick sem gore e multiplayer com moderação de nomes (e de chat, se houver).
- **Sessão mista (definido por Áureo):** visitas curtas para colher recursos, treinar, ajustar a tropa trabalhando e resolver pendências, alternadas com sessões mais longas de batalha, conquista e diplomacia. Como o jogo agora anda por turnos (§6.7), nada acontece enquanto a pessoa está fora: a vila espera. O retorno recompensa com o **presente do dia**, e a luta aberta continua de onde parou.

> Ainda confirmar com Áureo: referências de mercado que ele admira (a pesquisa inicial está em [PESQUISA-SIMILARES.md](PESQUISA-SIMILARES.md)) e classificação indicativa oficial do país de lançamento.

## 5. Core loop

### Loop curto (minutos)
Ajudantes trabalham → recursos → evoluir prédio, treinar herói ou agradar um chefe → lutar no tabuleiro por saque e terra → passar o turno → reinvestir.

### Loop médio (sessão)
Fortalecer a aldeia e os heróis → sondar vizinhos no mapa → formar aliança ou planejar ataque → conquistar um território e defender os que já tem.

### Loop longo (semanas/jornada)
Começar fraquinho → trabalhar, construir/evoluir e batalhar → dominar territórios e alianças → ficar cada vez mais forte → disputar a "batalha perfeita" e chegar ao posto de **Rei do Mundo**.

## 6. Sistemas

### 6.1 Aldeia e construção
- **Evoluir construções é a fantasia central** (definido por Áureo): a progressão visível da aldeia — prédios subindo de nível, novos prédios e a aldeia virando fortaleza — é o objetivo sentido pelo jogador, não apenas prêmio secundário.
- **Nome da vila (definido por Áureo):** cada jogador nomeia a sua vila. O nome é a identidade do jogador no mundo — aparece no mapa, na diplomacia e nos placares — e é preservado quando a vila evolui (muda o título, não o nome). **Renomear é livre, com moderação (definido por Áureo):** pode trocar o nome quando quiser, mas termos proibidos/ofensivos são bloqueados (público 10+). Nome inicial sugerido se o jogador pular a escolha: **a definir**. Players de IA também têm nome para a sua vila.
- **Estágios do assentamento (definido por Áureo):** **Vila → Cidade → Império**, rumo ao sonho de virar Império. A evolução de **Vila para Cidade** exige **os dois critérios juntos**: construções/população desenvolvidas **e** territórios conquistados (limites exatos: **a definir**). Depois, o usuário terá a **opção de evoluir para Império caso seja bom** o bastante — o critério principal é o **domínio de uma grande quantidade de territórios** (quantidade exata: **a definir**). Benefícios/custos de cada estágio: **a definir**.
- **Prédios do MVP — núcleo essencial (definido por Áureo):** Centro do Chefe (capital e evolução da vila), Quartel (treinar tropas), Fazenda (produzir Comida), Serraria (produzir Madeira), Armazém/Casa da Moeda (Patacas) e Alojamento (capacidade da tropa/população). Defesa (Muralha/Torre), Oficina e Pedreira ficam para depois do MVP.
- Construir consome recursos e turnos; evoluir prédio aumenta a produção e libera melhorias. Para os heróis, o **Quartel** libera o nível dos treinos e, no nível 2, as classes; o **Alojamento** aumenta quantos heróis vão à luta (de 4 a 6) e chama ajudantes novos.
- **Capital segura (definido por Áureo):** a vila/capital do jogador **não** é atacada diretamente. A guerra acontece em expedições no mapa de territórios (§6.4); muralhas/torres, se existirem depois, serão defesa de território/capital em outro escopo — não raids à vila do jogador. Derrota no mapa não saqueia prédios nem rebaixa o estágio (§6.4).

### 6.2 Recursos e economia
Recursos propostos a partir da temática (balanceamento TBD):
- **Pataca** — moeda principal do jogo (escolhida por Áureo): paga comércio, treino, upgrades, construções e o imposto do Rei do Mundo. Trocadilho intencional: *pataca* (dinheiro) × *pata* (de bicho). **Símbolo oficial: de um dos lados da moeda, em vez de uma esfinge, uma pata de pato** (a patinha palmípede, com membranas) carimbada — o outro lado fica a definir.
- **Madeira** — construção e defesa. **No MVP, os recursos são Patacas + Madeira + Comida (definido por Áureo).**
- **Pedra** — construção e defesa; **fora do MVP**, entra depois (atrelada ao crescimento rumo à Cidade).
- **Comida** — sustenta população e tropas.
- **Fontes principais de recursos (definido por Áureo):**
  1. **Batalhas** — saque, recompensas e recursos de territórios conquistados.
  2. **Bichos trabalhando** — os animais trabalhando na aldeia/territórios geram Patacas e recursos. **Quanto mais gente trabalhando, mais entra.** **Mudou em 23/12/2026:** antes era a tropa numerosa; agora são os seis ajudantes, um por lugar (§6.3).
- Outras fontes complementares: produção de prédios, comércio/diplomacia.
- **Custo contínuo de comida (definido por Áureo):** cada animal consome comida com o tempo — os mais fortes comem muito mais. **Mudou em 23/12/2026:** na vila do jogador só os ajudantes e os heróis comem, e pouco; a conta da tropa numerosa continua valendo para as vilas rivais. **Áureo valida.**
- **Cada recurso tem um uso na guerra (22/12/2026):** Comida treina a **Vida** dos heróis, Patacas treinam a **Força** e Madeira treina a **Guarda**. Os três também pagam prédios, classes e presentes diplomáticos, e a Madeira paga as cercas.
- Freios de progressão: tempo de construção/treino e custo crescente.
- **Modelo de receita (definido por Áureo): grátis, sem pay-to-win.** Eventual gasto só em cosméticos/conveniência que **não** compram vitória, poder de tropa, territórios ou o trono — coerente com o tema "vencer pela inteligência e união" (§1). Itens concretos: **a definir depois**.

### 6.3 Heróis, treino e ajudantes

**Heróis (quem luta)**
- Seis heróis únicos (§3.2), todos disponíveis desde o começo.
- **Treino:** Vida, Força e Guarda, até o nível 5 em cada um. O nível do Quartel é o limite. Preço de hoje: 120, 800, 2.400, 5.500 e 10.000 do recurso daquele treino.
- **Classes:** com o Quartel no nível 2 e 3 treinos, o herói escolhe uma de duas. Trocar depois custa metade.

  | Herói | Classe 1 | Classe 2 |
  |---|---|---|
  | Dona Crista | Corneteira: cacarejo alcança 3 casas | Espadachim: anda mais e bate 15% mais forte |
  | Lãzinha | Muralha de Lã: casulo segura 2 golpes | Tricoteira: remenda a vida dos vizinhos |
  | Sargento Pestana | Olho de Águia: flecha alcança mais uma casa | Assombração: voo mais forte, sem cochilo |
  | Tião Cabeçada | Aríete: investida 35% mais forte | Couraçado: leva 15% menos dano |
  | Uivaldo | Maestro: uivo alcança 3 casas | Caçador: com o alvo cercado bate 60% a mais |
  | Barão Melado | Glutão: o mel cura | Lutador: bate 20% mais forte |

**Ajudantes (quem trabalha): o mutirão — pedido de 23/12/2026**

A cada turno o jogador manda cada ajudante para uma construção ou para uma terra. Quando o turno passa, ele traz o que rendeu. Cabe um ajudante por lugar, e a ordem vale até o jogador mudar.

| Ajudante | Chega com | Ofício (rende 50% a mais) | Jeito |
|---|---|---|---|
| **Capi**, capivara | Começo | Fazenda | Nunca se enrola na hora extra |
| **Toco**, castor | Começo | Serraria | Rende 25% a mais onde já tem 2 ou 3 montes |
| **Noz**, esquilo | Começo | Armazém da Pataca | Traz Patacas a mais por terra do jogador |
| **Jerico**, jumento | Alojamento 2 | Terras do mapa | Levanta dois degraus de cerca de uma vez |
| **Mico**, macaco | Alojamento 4 | Nenhum | Rende 30% a mais em qualquer lugar |
| **Devagar**, preguiça | Alojamento 6 | Nenhum | Rende 20% a mais por turno seguido no mesmo lugar, até o dobro |

- **O que cada lugar dá:** Fazenda dá Comida, Serraria dá Madeira, Armazém dá Patacas e Centro do Chefe dá um pouco de cada. Quartel dá Patacas e Madeira, e Alojamento dá Comida e Madeira. **Mudou em 23/12/2026:** antes esses dois deixavam o bando mais forte na luta; agora ajudante não mexe no combate.
- **Montes:** lugar sem ninguém junta até 3 montes, e quem vai lá depois traz até o dobro. Por isso vale trocar todo mundo de lugar, em vez de mandar e esquecer.
- **Hora extra:** traz 50% a mais, com risco de o ajudante se enrolar, trazer só metade e descansar um turno.
- **Rende mais conforme a temporada anda:** cada dia da ilha soma 20%, o ajudante ganha experiência trabalhando, prédio melhor rende mais e terra nova abre mais lugar.
- **Fronteira:** cada terra conquistada abre dois lugares: **colher** e **fazer cerca**. A cerca tem 3 degraus, custa Madeira e deixa quem ataca aquela terra mais fraco. Perdeu a terra, perdeu o lugar.
- **Terra invadida (pedido de 23/12/2026):** se um inimigo atacar a terra onde há ajudante, ele foge, perde o que ia trazer e fica **2 turnos** escondido, ganhando ou perdendo a defesa. A ficha da terra avisa antes, e dá tempo de tirar o ajudante de lá.
- **Definido por Áureo: os combatentes sobreviventes do vencido passam a pertencer ao dominante.** Eles ficam de guarda na terra tomada. **Mudou em 23/12/2026:** antes iam trabalhar na vila.
- As vilas rivais continuam medindo a guerra delas em tropa numerosa: marchas, guarnições e brigas entre chefes. Na tela, essa tropa são os servos do vilão.

### 6.4 Combate e conquista de territórios

**Mudou em 22/12/2026.** O combate híbrido em tempo real virou um **jogo de tabuleiro que se joga sozinho**. O jogador decide antes, com calma, e ajuda durante com poucos gritos.

**Antes da luta**
- Campo de casas hexagonais, 11 por 7. O jogador arruma de 4 a 6 heróis nas 3 primeiras colunas.
- A tela mostra quem são os inimigos, a vida de cada um e uma seta para o primeiro alvo deles.
- Cada herói recebe um **plano**: **Avançar** (vai para a briga), **Proteger** (fica perto do posto, e quem bate nele tem desvantagem) ou **Flanquear** (dá a volta atrás de arqueiro e capitão).

**Durante a luta**
- Até 12 rodadas. Em cada uma, cada peça age uma vez, na ordem da espécie (§3.1). **Nenhum golpe erra e nenhum dado aparece.** As habilidades que saem sozinhas têm um sorteio escondido, que já nasce com a luta: a mesma luta, com a mesma arrumação e os mesmos gritos, termina sempre igual.
- O chefe tem **3 gritos**. Cada grito solta o superpoder de um herói ou troca o plano dele. É esse momento que separa a batalha perfeita do vexame.
- **A luta vai até o fim (pedido de 22/12/2026).** Vence quem derruba o time todo. Derrubar o **capitão** (o da coroa) não encerra mais a luta: os outros perdem a coragem, batem bem mais fraco, e se as rodadas acabarem com o capitão no chão a vitória é do bando. Se o bando cai, ou as rodadas acabam com o capitão de pé, é derrota.
- **Vantagem e desvantagem (mudou em 23/12/2026).** Golpe com vantagem bate 40% a mais; com desvantagem, 30% a menos. Duas vantagens não somam, vale a melhor. Uma vantagem e uma desvantagem se cancelam. O motivo aparece escrito em cima do golpe.
  - **Dão vantagem:** freguês; alvo **cercado** (um amigo do outro lado dele, só de perto); morro; dupla (§3.2); alvo caído, preso, tosquiado ou marcado. O **uivo** dá 50%, e nenhuma desvantagem cancela.
  - **Dão desvantagem:** estar acuado; bater em quem está no morro ou no plano Proteger; atirar com inimigo encostado, em quem está na mata ou caído.
  - Saíram o "cerco" que somava por amigo e o "pelas costas": antes, mais da metade dos golpes juntava dois bônus ou mais, e a posição quase não importava.
- **Condições:** tonto (perde a vez), caído (levanta devagar), preso (não anda), lento (anda uma casa), acuado (ataca com desvantagem) e marcado (o próximo golpe nele tem vantagem). Passam sozinhas.
- **Habilidades que saem sozinhas:** de vez em quando, num golpe comum, sai uma delas. Quando sai, sempre acerta. A tela mostra a imagem e o nome, e a chance não aparece.

  | Quem | Habilidades |
  |---|---|
  | Dona Crista | **Escudada:** o alvo fica tonto. **Ovo na Cara:** o alvo fica acuado |
  | Lãzinha | **Nó de Tricô:** prende o alvo. **Cobertorzinho:** cura o amigo mais machucado por perto |
  | Sargento Pestana | **Flecha no Pé:** prende o alvo. **Duas Flechas por Engano:** mais uma flecha com metade da força |
  | Tião Cabeçada | **Cabeçada:** empurra o alvo ou derruba. **Pisão no Dedão:** deixa lento |
  | Uivaldo | **Puxão de Rabo:** derruba o alvo. **Desafinada:** deixa acuado quem está encostado nele |
  | Barão Melado | **Patada Larga:** pega outro inimigo também. **Lambuzada:** deixa lento |
  | Capitão Grasnado | **Asa na Cara:** o herói fica acuado |
  | Dona Cafuné | **Rasteira de Rabo:** derruba o herói |
  | Urubu Migué | **Agouro:** marca o herói |
  | Barão Pataquinha | **Abraço Apertado:** prende o herói |

- **Imagem, descrição e história:** as 38 habilidades (superpoderes, jeitos, truques e as que saem sozinhas) têm as três coisas, na ficha do herói, na arrumação do bando e no guia. A imagem é um **ícone pintado** de cada habilidade (`img/icones/`), feito a partir das artes dos personagens. A cor da moldura diz quando ela sai: dourada no grito do chefe, vermelha no aviso do vilão, verde na que sai sozinha e cinza na que vale a luta toda.
- **Cada habilidade tem o seu movimento:** na luta, o bicho para, prepara, acerta e volta com a arma que ele já carrega, em seis quadros pintados (`img/habilidades/`). Galinha, Coruja, Javali e Lobo usam no superpoder a pose da arte original. Quem pede menos movimento no aparelho vê só o quadro que acerta. É só imagem: o dano sai na mesma hora de antes.
- **Inimigos mais espertos:** miram quem já está machucado, não gastam golpe em casulo, e quem está de guarda sem achar ninguém parte para cima na rodada 4.
- **O chão conta:** o morro ajuda quem bate e quem atira; a mata corta pela metade a flecha; a lama segura; a pedra fecha o caminho; o pote de mel distrai o Urso. Cada terra do mapa tem o próprio tabuleiro, conforme o terreno (campo, floresta, forte ou mel) e o nível.

**Atacar e defender**
- O bando faz **um ataque por turno**. Defesas são à vontade.
- Marcha rival avisa antes de chegar. Se o jogador passar o turno sem responder, o bando se defende sozinho, com a arrumação sugerida e sem gritos.

**Depois**
- **Vitória:** saque, a terra produzindo e parte dos vencidos de guarda nela. Três estrelas de orgulho, sem prêmio: vencer, ninguém desmaiar e vencer em até 5 rodadas.
- **Derrota: doida, engraçada e com custo leve (definido por Áureo).** Quem cai fica tonto, vendo estrelas e passarinhos, e volta para a próxima luta. O bando ganha um consolo (25% do saque) e bate 10% mais fraco por 2 turnos, de vergonha. **Mudou:** antes se perdiam alguns combatentes; agora ninguém some da vila. Perder uma defesa entrega a terra. Prédio e estágio nunca são rebaixados.
- **Os inimigos também crescem:** treinam com o passar dos turnos e de uma temporada para outra, e o poder secreto (§6.6) deixa eles mais leves ou mais duros.

### 6.5 Diplomacia e alianças
- Relações com vizinhos/ facções: neutro → amizade → aliança; ou hostilidade → guerra.
- Ações propostas: propor aliança, trocar recursos, declarar guerra e trair.
- **Clareira do Conselho (23/12/2026):** o encontro com os quatro chefes acontece numa clareira pintada, com fogueira no meio, a bandeira de cada um e o lugar de cada um. De noite a clareira escurece e quem ilumina é o fogo. A **cara do chefe mostra a relação**: contente na amizade e na aliança, sério no neutro e no hostil, bravo na guerra, e falando com um papel na mão quando ele tem proposta. A janela do chefe mostra a vila dele, e cada ação tem um desenho ao lado do nome. As regras e os preços não mudaram.
- **Custo da traição (definido por Áureo): reputação + retaliação.** Quem trai vê a reputação despencar (outros jogadores/IA passam a desconfiar de acordos) e o traído pode retaliar — inclusive com vantagem/reconquista. Valores e duração da mancha: **a definir**.
- **Aliados ajudam na luta conforme o jeito do chefe (22/12/2026),** sem mandar tropa: o amistoso dá 10% de vida ao bando, o comerciante aumenta o saque em 25%, o oportunista tira 8% da vida dos inimigos e o agressivo dá 1 grito a mais. O jogador tem no máximo 2 alianças, e aliado não ajuda contra amigo dele. Aliados também mandam presentes e cobram lealdade: podem pedir uma terra.
- **Rivais reagem:** se o jogador cresce demais, os chefes se unem e marcham juntos. Cada um diz o motivo no jornal da ilha.
- **Decidido por Áureo: multijogador com oponentes de IA.** O jogo é multiplayer, mas terá **players de IA** povoando o mundo desde o início.
- **Players de IA (bots-parceiros/rivais):** comportam-se como jogadores — têm aldeia e tropa (trabalhando e lutando), formam alianças, fazem acordos, declaram guerra e traem, conquistam territórios e disputam o posto de Rei do Mundo.
- **Personalidades mistas (definido por Áureo):** cada player de IA tem um jeito próprio — amistoso, oportunista, agressivo ou comerciante, por exemplo — que influencia suas propostas, ataques e fidelidade; relações podem mudar com o tempo (amizade, rivalidade, traição). Nomes próprios das archetypes/personas e níveis de dificuldade: **a definir**.
- **Mundo vivo antes da multidão:** antes que muitas pessoas reais estejam jogando, os players de IA garantem rivais, aliados, mapa disputado e corrida ao trono desde o dia 1 — ninguém entra em um mundo vazio.
- **Transição:** conforme os jogadores reais aumentam, a presença de IA diminui (proporção, mundos/servidores e critérios: **a definir depois, junto da tecnologia**).

- **Rivais mais rápidos (pedido de 23/12/2026):** cada chefe pode atacar e ainda cuidar da vila no mesmo turno, descansa menos entre um ataque e outro, e começa a atacar o jogador depois do turno 4 (era 5). Prefere terra com ajudante colhendo e evita terra com cerca.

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
- **Mundo contínuo por temporadas (definido por Áureo):** o mundo não termina a cada disputa; a cada temporada o domínio é recalculado e um novo Rei do Mundo é reconhecido. A duração e o que passa de uma para outra estão em §6.7 (provisório); o jogo é multiplayer povoado por players de IA (§6.5).
- **Imposto do rei:** quem ocupa o posto paga um imposto periódico sobre a renda. **Periodicidade e percentual da renda: a definir depois, por Áureo** — não fixar número agora.
- O imposto dá custo/consequência ao topo da hierarquia: ser o mais forte também significa sustentar o trono, não só receber vantagens.

- **Poder secreto (pedido de 23/12/2026):** cada herói tem um número que **não aparece na tela**. A Galinha começa com 200 e o Urso com 220. Treino, classe, sonho, amizade e obra da vila somam. A cada turno a ilha espera um bando mais forte. Quem está à frente disso pega inimigos até 22% mais fracos; quem fica parado pega inimigos até 30% mais fortes. A tela só dá a dica: treinar e construir deixa a luta mais leve.

### 6.7 Turnos e temporadas (22/12/2026)

- **Turnos:** a ilha só anda quando o jogador passa o turno. Nesse momento os ajudantes trazem a colheita, as obras ficam prontas e todos os rivais jogam. Um dia tem 6 turnos, metade de dia e metade de noite.
- **A guerra esquenta:** do primeiro ao último dia, os rivais produzem mais, marcham com mais força, mandam marchas mais seguidas e às vezes várias ao mesmo tempo. Eles ocupam a terra livre e se juntam contra quem está na frente.
- **Temporada:** 7 dias, ou 42 turnos. Termina em festa, com placar por terras e prêmio por posição.
- **O que passa para a próxima:** vila, heróis, sonhos, duplas e recursos ficam. O mapa é novo, e os chefes lembram de metade do que sentiam.
- **Mapa:** continente irregular com 30 terras, cinco vilas, passagens estreitas e quatro terrenos.

## 7. Modos de jogo

| Modo | Status | Descrição |
|---|---|---|
| Mundo multiplayer (PvP + players de IA) | **Decidido** | Mundo disputado por jogadores reais e players de IA desde o dia 1 (§6.5); IA diminui conforme a população real cresce |
| Alianças (PvP e/ou PvE cooperativo) | Formato a definir | Alianças com jogadores reais e/ou players de IA; regras de traição/reputação TBD |
| Defesa de aldeia | **Não entra** | A capital é segura; nada de raids à vila do jogador (§6.1) |

## 8. Telas principais (UX)

1. **Menu inicial** — logo WarBaridade, "Jogue Agora!", identidade da key art.
2. **Aldeia** — nome da vila em destaque (editável), os seis heróis na frente, e tudo se abre tocando no lugar: prédio (com a prévia do próximo nível e a escolha do ajudante daquele lugar), herói ou presente. Cada ajudante aparece trabalhando no prédio dele, com os montes que esperam do lado. Cada nível de prédio tem material próprio, do barro ao mármore com ouro.
3. **Mapa de territórios** — em tela cheia. A ficha da terra abre ao lado no computador e sobe de baixo no celular. Marcha contra o jogador aparece no mapa, num aviso e na ficha, com o botão Defender. Nas terras do jogador, a ficha também manda um ajudante colher ou fazer cerca. Procurar terra é uma busca por nome, dono ou terreno.
4. **Diplomacia** — lista de contatos/facções, reputação, propostas e acordos.
5. **Preparação de batalha** — tabuleiro da terra, inimigos com setas de alvo, cartas dos heróis, planos, ajuda dos aliados e avisos (fome, vergonha).
6. **Luta** — tabuleiro em tela cheia, ordem de quem age, vida dos heróis e gritos. Dá para pausar, acelerar ou pular.
7. **Resultado** — foto do bando, estrelas, saque, quem mudou de lado e quanto andou cada sonho e dupla.

### 8.1 Primeira sessão: tutorial guiado passo a passo (definido por Áureo)

Sequência curta, um passo de cada vez, ensinando o loop completo:

1. **Nomear a vila** fraquinha que acabou de ganhar.
2. **Mandar dois ajudantes trabalhar,** começando pela Capi na Fazenda, e ver a renda subir (atualizado em 23/12/2026).
3. **Construir** o primeiro prédio útil com esses recursos.
4. **Treinar um herói** (atualizado em 22/12/2026: antes era recrutar uma galinha). O jogo garante as Patacas do primeiro treino de Força.
5. **Passar o turno**, para a obra ficar pronta.
6. **Vencer a primeira batalha**, com a arrumação sugerida e uma dica na hora de dar o primeiro grito.
7. **Falar com um chefe** vizinho.

O tutorial termina com o jogador liberado para o modo livre (vila, mapa e diplomacia). Dá para pular ou refazer pelo menu.

### 8.2 Guia do jogo (pedido de 23/12/2026)

Uma wiki dentro do jogo, aberta pelo menu, pela tela inicial ou pela tecla G. Tem busca e 11 páginas: Começo, Vila, Ajudantes, Heróis, Luta, Vantagens, Vilões, Mapa, Diplomacia, Temporada e Créditos. Os números vêm direto de `BALANCE`, então o guia muda junto com o jogo. O poder secreto não aparece como número. A página **Créditos** traz o crédito do SRD 5.1 (CC BY 4.0), de onde vieram as ideias de vantagem, desvantagem e condições.

## 9. Arte, humor e áudio

- **Arte:** ilustrada/cartunesca medieval, cores saturadas e quentes. Os personagens são **animais bárbaros engraçados e expressivos** — referência direta: a galinha guerreira de elmo/espada/escudo da nova arte (cara de pânico/braveza, humor slapstick). As key arts humanas (castelo, logo, paleta) seguem como referência de cenário/identidade, mas os personagens precisam de reconceito como animais. Legibilidade primeiro: construções e tropas distinguíveis à primeira vista, mesmo em telas pequenas.
- **Humor visual/sonoro:** animações idle, de vitória e de derrota cômicas; sons cartoon dos animais; nada de gore — a graça está na expressão e no timing.
- **Humor como mecânica (definido por Áureo):** a comédia altera o jogo e deve ser legível como regra, por exemplo: cacarejo que faz perder a vez (§3.1), javali que erra a investida e fica tonto, urso distraído por mel, lobo rouco depois do uivo e coruja que cochila depois do voo. Regra: a piada pode atrapalhar quem a sofre, mas o jogador sempre entende por quê — humor nunca vira ruído que esconde a tática.
- **Áudio (definido por Áureo): sons-assinatura por espécie** sobre trilha medieval animada — cacarejo da Galinha, balido da Ovelha, piada/suspiro da Coruja, ronco do Javali, uivo do Lobo e rugido/mel do Urso — além de efeitos cartunescos de construção/combate e identidade sonora para diplomacia (acordo vs. traição). Cada espécie deve ser reconhecível de olhos fechados.
- **Trilha sonora (aprovada em 22/12/2026): "Ópera de Brinquedo".** Começa séria como abertura de ópera de guerra (coro, soprano, tímpanos) e tropeça para o desenho animado (kazoo, piano de brinquedo, glockenspiel, tuba). Coro de bichos em "latim de bicho", seis faixas por tela, batalha com 4 camadas que sobem com a tensão e um motivo musical para cada herói, tocado quando ele grita. Detalhes, partitura do tema e plano de integração: **[TRILHA-SONORA.md](TRILHA-SONORA.md)**; maquete para ouvir: [trilha-maquete.html](trilha-maquete.html).
- **Direção visual (definido por Áureo): 2D ilustrado** — sprites cartunescos como as artes/sprite sheets dos 6 bichos já geradas, e vila/mapa em 2D legível. A plataforma/engine definida (§13: browser) serve a essa direção, não o contrário.

## 10. Requisitos técnicos — decisão: só browser

**Decidido: o jogo roda só no browser; não há engine nativa.** O browser é a plataforma e a engine (HTML5: Canvas 2D + DOM em React + TypeScript/Vite, Web Audio, estado da vila salvo pela API na conta do jogador). A aplicação é publicada na **Vercel** (front estático); a **API roda em Bun + TypeScript com dados no Turso** (libSQL), em processo separado para o multiplayer real da fase 2+. Detalhes e justificativa: **[TECNOLOGIA.md](TECNOLOGIA.md)**.

## 11. MVP — primeira versão jogável

Objetivo: provar o loop completo jogável em escala mínima, divertido, antes de expandir. **Recorte decidido por Áureo: loop completo no MVP; Império e Rei do Mundo ficam para depois.**

**Entra no MVP** (marcado = já está no jogo, em 22/12/2026)
- [x] Uma vila **nomeável** e evolutiva, com os seis prédios do núcleo essencial
- [x] 3 recursos: Patacas, Madeira e Comida (Pedra só depois do MVP)
- [x] Ajudantes **trabalhando** para gerar recursos, e heróis **lutando** por saque e conquista (§6.2/§6.3)
- [x] Os **6 heróis** (§3.2) com treino e classe, e a **luta de tabuleiro** (§6.4) com resultado legível
- [x] Mapa com territórios conquistáveis contra players de IA, com saque (§6.5)
- [x] Diplomacia simples com players de IA, com efeito na luta
- [x] Menu, aldeia, mapa e batalha navegáveis ponta a ponta
- [x] Tutorial guiado da primeira sessão (§8.1)

**Fica fora do MVP (fase 2+)**
- Evolução completa Vila→Cidade→Império, corrida ao Rei do Mundo e seu imposto periódico
- Multiplayer PvP com jogadores reais, chat de aliança e ranking global (o MVP roda no browser com players de IA; o backend multiplayer real vem na fase 2+ — ver [TECNOLOGIA.md](TECNOLOGIA.md))
- Monetização, passe de batalha, eventos sazonais
- Árvore completa de prédios, recursos novos e campanha roteirizada longa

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
3. **Luta de tabuleiro (decidido em 22/12/2026):** falta Áureo validar os números de §6.4 (gritos, bônus de golpe, treino, classes, sonhos e crescimento dos inimigos), de §3.3 (vilões e servos) e de §6.3 (ajudantes).
4. **2D ou 3D (decidido):** 2D ilustrado (§9).
5. **Modelo de receita (decidido: grátis, sem pay-to-win):** quais cosméticos/conveniências entram depois, sem vender vitória, poder ou trono (§6.2)?
6. **Referências:** quais jogos são a inspiração direta (city builders, estratégia de navegador, mobile)?
7. **Escopo de equipe/prazo:** solo ou com equipe? Primeira entrega jogável em quanto tempo?
8. **Bárbaros-animais (decidido):** seis espécies com um herói de cada (§3.2).
9. **Rei do Mundo:** conquistado pelo maior domínio em mundo contínuo por temporadas (§6.6). A temporada tem 7 dias da ilha (§6.7, provisório). Falta definir quando entra o posto, como se perde, e a periodicidade e o percentual do imposto.
10. **Vila → Cidade → Império:** Vila→Cidade exige construções/população + territórios, e Império é liberado principalmente pelo domínio de muitos territórios (§6.1) — faltam os limites exatos e o que muda/oferece cada estágio.

## 15. Glossário

- **Key art:** imagem promocional principal (a arte enviada por Áureo).
- **MVP:** versão mínima jogável que testa o loop completo sem polimento final.
- **Vertical slice:** fatia do jogo com acabamento final, para validar visual, áudio e sensação.
- **Batalha perfeita:** tagline do jogo — a vitória planejada que define WarBaridade.
- **Bárbaro-animal:** guerreiro do jogo na forma de animal engraçado e expressivo (ex.: galinha e ovelha guerreiras das artes de Áureo); humor slapstick, sem gore.
- **Player de IA:** oponente/aliado controlado pelo jogo que joga como um jogador real (aldeia, tropa, alianças, guerras, corrida ao trono); povoa o mundo multiplayer até haver jogadores reais suficientes.
- **Pataca:** moeda principal do WarBaridade; traz carimbada, de um dos lados, a pata de um pato em vez de esfinge (§6.2).
- **Herói:** o personagem único de cada espécie. É quem luta no tabuleiro (§3.2).
- **Ajudante:** um dos seis bichos da vila que trabalham, um por lugar a cada turno. Não luta (§6.3).
- **Monte:** o que um lugar junta quando ninguém trabalha nele. Vale até o dobro.
- **Bando:** os 4 a 6 heróis que vão a uma luta.
- **Grito:** ordem do chefe durante a luta. São 3 por luta: soltar um superpoder ou trocar um plano (§6.4).
- **Plano:** Avançar, Proteger ou Flanquear.
- **Vantagem e desvantagem:** o que deixa um golpe 40% mais forte ou 30% mais fraco (§6.4).
- **Poder secreto:** número escondido que mede o quanto o bando e a vila cresceram (§6.6).
- **Capitão:** o inimigo de coroa. Sem ele, os outros perdem a coragem.
- **Vilão e servo:** os inimigos das terras e das marchas. São quatro vilões, com dois tipos de servo cada (§3.3).
- **Freguês:** a espécie em que um herói bate 50% mais forte.
- **Turno e temporada:** a ilha anda um turno por vez; 42 turnos fazem uma temporada (§6.7).

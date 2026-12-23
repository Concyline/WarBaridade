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
| Status | v0.4: MVP jogável no navegador, com a luta de tabuleiro e os seis heróis (§6.4). Backend multiplayer real na fase 2+ |
| Data | 2026-12-22 |

> **O que mudou na v0.4 (pedido de 22/12/2026).** A luta em tempo real, com tropa numerosa e poder disparado por espécie, deu lugar a um **jogo de tabuleiro automático** com **seis heróis únicos** (§3.2 e §6.4). O jogo passou a andar **por turnos** e em **temporadas** (§6.7). A tropa numerosa continua na vila, trabalhando. Onde uma decisão antiga "definida por Áureo" mudou, o texto diz. Os números de hoje são provisórios e moram em `BALANCE` (`src/core/balance.ts`).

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
- **Força desigual, como na natureza:** uns animais são naturalmente fracos (presas) e outros muito fortes (predadores), e o jogo respeita isso. Na vila, animal forte custa mais, come mais, ocupa mais camas e cabe em menor número por turno de treino. No tabuleiro, existe um herói de cada: o fraco age antes e compensa com alcance, proteção ou susto; o forte aguenta e bate mais.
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

Existe **um só herói de cada espécie**, com nome, história, sonho e amigo de dupla. São eles que lutam. As galinhas e ovelhas da rua são ajudantes: trabalham, comem e não vão para o tabuleiro.

| Herói | História | Sonho (anda lutando) | Prêmio quando o sonho se realiza |
|---|---|---|---|
| **Dona Crista** (Galinha), a que se recusou a virar canja | Fugiu da panela com o elmo do cozinheiro na cabeça | Botar um ovo em cada terra: 12 vitórias com ela no bando | O cacarejo alcança uma casa a mais |
| **Lãzinha** (Ovelha), alistada por engano | Foi pedir um cobertor e saiu com um contrato assinado | Cachecol de 35 metros: 1 por golpe levado ou segurado no casulo | O casulo segura um golpe a mais |
| **Sargento Pestana** (Coruja), vigia da noite escalado de dia | Trocaram o turno dele há três anos | Descobrir quem canta às cinco: 45 golpes acertados | Não cochila mais depois do voo |
| **Tião Cabeçada** (Javali), só conhece linha reta | Apostou que cruza a ilha sem fazer curva | Vencer a Pedra do Lajedo: 18 investidas certeiras ou inimigos derrubados | A investida atravessa e quebra pedra |
| **Uivaldo** (Lobo), expulso do coral da matilha | Desafinou no solo de Natal | Montar o próprio coral: 18 amigos que ouvem o uivo | O uivo também cura |
| **Barão Melado** (Urso), trocou o castelo por um pote de mel | Diz que fez bom negócio | Guia do mel: 15 potes, 1 por vitória e 1 por pote comido na luta | Come sem perder a vez e se cura |

- **Duplas:** Cinco da Manhã (Dona Crista e Sargento Pestana), Lobo e Cordeira (Uivaldo e Lãzinha) e Trator de Mel (Tião e Barão). Quando os dois batem no mesmo inimigo na mesma rodada, o segundo golpe sai 15% mais forte. A amizade sobe com 6 e 18 lutas juntos, para 25% e 35%, e cada nível conta uma cena nova.
- **Não se compra:** sonho e amizade só andam lutando. Perder também conta nas ações de luta. O progresso continua de uma temporada para outra.
- **Chefes vizinhos:** Dona Cafuné (Vila Cafuné), Corujão Migué (Toca do Jeitinho), Barão Pataquinha (Porto Pataquinha) e Capitão Rosnado (Forte Encrenca).

### 3.3 Os valentões (pedido de 22/12/2026, Áureo valida)

Os inimigos têm bichos próprios, para ninguém confundir com os heróis. Cada um luta com as mesmas regras de uma das seis espécies, e o freguês de cada herói continua valendo.

| Valentão | Luta como | Superpoder |
|---|---|---|
| **Ganso** | Galinha | Grasnado do Susto |
| **Tatu** | Ovelha | Bola de Casco |
| **Urubu** | Coruja | Voo Rasante |
| **Bode** | Javali | Cabeçada |
| **Hiena** | Lobo | Gargalhada Geral |
| **Tamanduá** | Urso | Abraço de Tamanduá |

- Os quatro chefes vizinhos também têm arte própria. Terra conquistada: os valentões fogem, e os ajudantes que trabalhavam para eles mudam de lado.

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
- Construir consome recursos e turnos; evoluir prédio aumenta a produção e libera melhorias. Para os heróis, o **Quartel** libera o nível dos treinos e, no nível 2, as classes; o **Alojamento** aumenta quantos heróis vão à luta (de 4 a 6).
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
- **Cada recurso tem um uso na guerra (22/12/2026):** Comida treina a **Vida** dos heróis, Patacas treinam a **Força** e Madeira treina a **Guarda**. Os três também pagam prédios, ajudantes, classes e presentes diplomáticos.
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
  | Uivaldo | Maestro: uivo alcança 3 casas | Caçador: pelas costas bate 60% a mais |
  | Barão Melado | Glutão: o mel cura | Lutador: bate 20% mais forte |

**Ajudantes (quem trabalha)**
- São a tropa numerosa da vila. Cada um produz por turno, come e ocupa camas. O jogador escolhe quantos trabalham, vendo a renda mudar na hora.
- **Mudou em 22/12/2026:** os ajudantes não vão mais para a luta, então não existe mais a escolha "trabalhar ou lutar" e ninguém da vila se perde em batalha.
- **Formas de ganhar ajudantes:** treinar no Quartel e conquistar. **Definido por Áureo: os combatentes sobreviventes do vencido passam a pertencer ao dominante.** Hoje eles chegam já trabalhando; quem não tem cama fica de guarda na terra tomada e pode ser chamado depois.
- As vilas rivais continuam medindo a guerra delas em tropa numerosa: marchas, guarnições e brigas entre chefes.

### 6.4 Combate e conquista de territórios

**Mudou em 22/12/2026.** O combate híbrido em tempo real virou um **jogo de tabuleiro que se joga sozinho**. O jogador decide antes, com calma, e ajuda durante com poucos gritos.

**Antes da luta**
- Campo de casas hexagonais, 11 por 7. O jogador arruma de 4 a 6 heróis nas 3 primeiras colunas.
- A tela mostra quem são os inimigos, a vida de cada um e uma seta para o primeiro alvo deles.
- Cada herói recebe um **plano**: **Avançar** (vai para a briga), **Proteger** (fica perto do posto e apanha 25% menos) ou **Flanquear** (dá a volta atrás de arqueiro e capitão).

**Durante a luta**
- Até 12 rodadas. Em cada uma, cada peça age uma vez, na ordem da espécie (§3.1). **Não há sorteio:** a mesma arrumação e os mesmos gritos dão sempre a mesma luta.
- O chefe tem **3 gritos**. Cada grito solta o superpoder de um herói ou troca o plano dele. É esse momento que separa a batalha perfeita do vexame.
- **A luta vai até o fim (pedido de 22/12/2026).** Vence quem derruba o time todo. Derrubar o **capitão** (o da coroa) não encerra mais a luta: os outros perdem a coragem, batem bem mais fraco, e se as rodadas acabarem com o capitão no chão a vitória é do bando. Se o bando cai, ou as rodadas acabam com o capitão de pé, é derrota.
- Um golpe fica mais forte por **freguês** (50%), **cerco** (25% por amigo encostado no alvo, até 2), **pelas costas** (30%), do alto do **morro** (25%), depois do **uivo** (50%) e em **dupla** (§3.2). O motivo aparece escrito em cima do golpe.
- **O chão conta:** o morro ajuda quem bate e quem atira; a mata corta pela metade a flecha; a lama segura; a pedra fecha o caminho; o pote de mel distrai o Urso. Cada terra do mapa tem o próprio tabuleiro, conforme o terreno (campo, floresta, forte ou mel) e o nível.

**Atacar e defender**
- O bando faz **um ataque por turno**. Defesas são à vontade.
- Marcha rival avisa antes de chegar. Se o jogador passar o turno sem responder, o bando se defende sozinho, com a arrumação sugerida e sem gritos.

**Depois**
- **Vitória:** saque, a terra produzindo e parte dos vencidos trabalhando na vila. Três estrelas de orgulho, sem prêmio: vencer, ninguém desmaiar e vencer em até 5 rodadas.
- **Derrota: doida, engraçada e com custo leve (definido por Áureo).** Quem cai fica tonto, vendo estrelas e passarinhos, e volta para a próxima luta. O bando ganha um consolo (25% do saque) e bate 10% mais fraco por 2 turnos, de vergonha. **Mudou:** antes se perdiam alguns combatentes; agora ninguém some da vila. Perder uma defesa entrega a terra. Prédio e estágio nunca são rebaixados.
- **Os inimigos também crescem:** treinam com o passar dos turnos e de uma temporada para outra.

### 6.5 Diplomacia e alianças
- Relações com vizinhos/ facções: neutro → amizade → aliança; ou hostilidade → guerra.
- Ações propostas: propor aliança, trocar recursos, declarar guerra e trair.
- **Custo da traição (definido por Áureo): reputação + retaliação.** Quem trai vê a reputação despencar (outros jogadores/IA passam a desconfiar de acordos) e o traído pode retaliar — inclusive com vantagem/reconquista. Valores e duração da mancha: **a definir**.
- **Aliados ajudam na luta conforme o jeito do chefe (22/12/2026),** sem mandar tropa: o amistoso dá 10% de vida ao bando, o comerciante aumenta o saque em 25%, o oportunista tira 8% da vida dos inimigos e o agressivo dá 1 grito a mais. O jogador tem no máximo 2 alianças, e aliado não ajuda contra amigo dele. Aliados também mandam presentes e cobram lealdade: podem pedir uma terra.
- **Rivais reagem:** se o jogador cresce demais, os chefes se unem e marcham juntos. Cada um diz o motivo no jornal da ilha.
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
- **Mundo contínuo por temporadas (definido por Áureo):** o mundo não termina a cada disputa; a cada temporada o domínio é recalculado e um novo Rei do Mundo é reconhecido. A duração e o que passa de uma para outra estão em §6.7 (provisório); o jogo é multiplayer povoado por players de IA (§6.5).
- **Imposto do rei:** quem ocupa o posto paga um imposto periódico sobre a renda. **Periodicidade e percentual da renda: a definir depois, por Áureo** — não fixar número agora.
- O imposto dá custo/consequência ao topo da hierarquia: ser o mais forte também significa sustentar o trono, não só receber vantagens.

### 6.7 Turnos e temporadas (22/12/2026)

- **Turnos:** a ilha só anda quando o jogador passa o turno. Nesse momento a vila produz, as obras e os treinos de ajudantes ficam prontos e todos os rivais jogam. Um dia tem 6 turnos, metade de dia e metade de noite.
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
2. **Aldeia** — nome da vila em destaque (editável), os seis heróis na frente, e tudo se abre tocando no lugar: prédio (com a prévia do próximo nível), herói ou presente. Cada nível de prédio tem material próprio, do barro ao mármore com ouro.
3. **Mapa de territórios** — em tela cheia. A ficha da terra abre ao lado no computador e sobe de baixo no celular. Marcha contra o jogador aparece no mapa, num aviso e na ficha, com o botão Defender. Procurar terra é uma busca por nome, dono ou terreno.
4. **Diplomacia** — lista de contatos/facções, reputação, propostas e acordos.
5. **Preparação de batalha** — tabuleiro da terra, inimigos com setas de alvo, cartas dos heróis, planos, ajuda dos aliados e avisos (fome, vergonha).
6. **Luta** — tabuleiro em tela cheia, ordem de quem age, vida dos heróis e gritos. Dá para pausar, acelerar ou pular.
7. **Resultado** — foto do bando, estrelas, saque, quem mudou de lado e quanto andou cada sonho e dupla.

### 8.1 Primeira sessão: tutorial guiado passo a passo (definido por Áureo)

Sequência curta, um passo de cada vez, ensinando o loop completo:

1. **Nomear a vila** fraquinha que acabou de ganhar.
2. **Pôr os ajudantes para trabalhar** e ver a renda subir.
3. **Construir** o primeiro prédio útil com esses recursos.
4. **Treinar um herói** (atualizado em 22/12/2026: antes era recrutar uma galinha). O jogo garante as Patacas do primeiro treino de Força.
5. **Passar o turno**, para a obra ficar pronta.
6. **Vencer a primeira batalha**, com a arrumação sugerida e uma dica na hora de dar o primeiro grito.
7. **Falar com um chefe** vizinho.

O tutorial termina com o jogador liberado para o modo livre (vila, mapa e diplomacia). Dá para pular ou refazer pelo menu.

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
3. **Luta de tabuleiro (decidido em 22/12/2026):** falta Áureo validar os números de §6.4 (gritos, bônus de golpe, treino, classes, sonhos e crescimento dos inimigos).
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
- **Ajudante:** bicho da vila que trabalha e produz. Não luta (§6.3).
- **Bando:** os 4 a 6 heróis que vão a uma luta.
- **Grito:** ordem do chefe durante a luta. São 3 por luta: soltar um superpoder ou trocar um plano (§6.4).
- **Plano:** Avançar, Proteger ou Flanquear.
- **Capitão:** o inimigo de coroa. Sem ele, os outros perdem a coragem.
- **Valentão:** o inimigo das terras e das marchas. São seis, com arte própria (§3.3).
- **Freguês:** a espécie em que um herói bate 50% mais forte.
- **Turno e temporada:** a ilha anda um turno por vez; 42 turnos fazem uma temporada (§6.7).

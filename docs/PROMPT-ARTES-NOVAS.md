# Prompt: artes novas das habilidades e da diplomacia

> Cole tudo numa conversa nova do projeto WarBaridade.

Faça as artes novas do WarBaridade, no mesmo traço das artes do jogo:

- **Parte A, ícones:** um ícone detalhado para cada uma das 38 habilidades, como nos jogos MOBA, usando as características do personagem.
- **Parte B, animações:** a animação de cada habilidade, com o personagem usando a arma e o corpo que ele já tem.
- **Parte C, diplomacia:** fundo e artes para a tela, que hoje só tem céu e grama lisos.

**Comece só pelo piloto:** os 3 ícones da Dona Crista, a animação da Escudada e o fundo da diplomacia no computador. Ponha no validador, me mande o link e espere meu ok antes de fazer o resto.


## Leia primeiro

- Notas do projeto sobre estilo das artes, telas de jogo e ajudantes e vilões.
- O fim de `docs/ESTADO-DO-PROJETO.md` e o GDD (§3.2, §3.3, §6.4 e §9).
- Jogo atual: `C:\Users\Davi\Documents\VSCode\WarBaridade`, branch TEC, commit 2da4234 ou mais novo. Confira antes se a pasta mudou.
- Artes de referência: `img/bicho-*-movimentos` (8 poses de cada herói) e `img/pintados/` (vilões e servos).
- Código: `src/ui/CenaDaHabilidade.tsx` (imagem da ficha), `src/core/habilidades.ts` (nome, descrição e história), `src/canvas/tabuleiro.ts`, `movimentos.ts` e `pintados.ts` (animação).
- Diplomacia: `src/ui/TelaDiplomacia.tsx`, as classes `wb-clareira`, `wb-roda` e `wb-convidado` nos CSS, e `src/core/diplomacy.ts`.
- Validador: https://claude.ai/artifact/MQeD1aQ9Gpr42acKheHq1y . Fonte em `/mnt/project-files/telas-de-jogo/validar-sprites/`.


## O problema

1. A imagem da habilidade é uma colagem: o bicho em pose de golpe comum, com ovo, mel, língua ou tampa de panela desenhados por código em cima. O traço não combina.
2. A arma está errada em alguns casos. A Dona Crista bate com uma tampa de panela cinza, mas segura um escudo de madeira. O Barão Melado "abraça" um barril.
3. Na luta, a habilidade usa a mesma animação do golpe comum. Vilões e servos têm uma pintura só, que se dobra.
4. Na diplomacia não há cenário. Os chefes ficam sempre na mesma pose, em guerra ou em aliança, e no celular o balão "Quer falar!" cobre a cabeça do tamanduá.


## O que não pode mudar

- Rosto, proporção, roupa, cores e arma de cada personagem.
- Layout das telas, regras, chances e números. `src/core` só muda nos textos da seção "Textos para acertar".
- Não desenhe bicho nem efeito por código. Já reprovei isso.
- Sem sangue e sem assustar criança. Público de 10 anos para cima, humor de desenho animado.
- Não copie personagem, arte ou nome de outro jogo.
- Saves antigos continuam abrindo.
- Não faça commit. Me dê título e descrição para o GitHub Desktop.


## Estilo

- Contorno fino marrom escuro, com espessura que varia. Pintura suave, com pelos e penas aparecendo. Cores de terra, metal riscado, couro gasto.
- Luz de cima e da esquerda. Sempre olhando para a direita: o jogo espelha quando precisa.
- Gesto exagerado e fácil de ler pequeno: a silhueta do quadro "acerta" tem que dizer qual é a habilidade a 60 pixels de altura.
- A graça vem da expressão e da história de cada habilidade.


## Parte A: ícones das habilidades

O ícone substitui a cena de hoje na ficha do herói, no botão do grito, na arrumação do bando, no guia e no canto da luta.

- **Arquivo:** `icone-<id>.webp`, quadrado de 512 x 512, pintado até a borda, sem moldura e sem texto. A moldura é do jogo: dourada para o grito, vermelha para o aviso do vilão, verde para a que sai sozinha e cinza para a que vale sempre.
- **Cara de MOBA:** um assunto só, bem de perto, em diagonal, vindo para cima de quem olha. Luz forte no ponto principal, fundo escuro com a cor da habilidade, contorno de luz separando a figura do fundo e muito detalhe em metal, pelo, pena e madeira.
- **Do personagem:** todo ícone mostra a arma, o rosto ou uma parte do corpo que só ele tem. Quem olha sabe de quem é sem ler o nome.
- **Do mesmo jogo:** contorno marrom fino e pintura suave, como nas artes atuais, só com mais contraste e cor mais viva.
- **Lido pequeno:** tem que ser entendido a 40 pixels. Os três ícones do mesmo personagem precisam ter silhueta e cor diferentes.
- Não copie ícone de jogo nenhum.


## Parte B: animações

### Formato de cada folha

| Item | Medida |
|---|---|
| Arquivo | `<id>.webp`, uma folha por habilidade, fundo transparente |
| Grade | 3 colunas por 2 linhas, quadros de 512 x 512 (folha de 1536 x 1024) |
| Ordem | 1 parado, 2 começa a preparar, 3 preparo no máximo, **4 acerta**, 5 passa do ponto, 6 volta |
| Pé | a 42% da largura e 88% da altura do quadro |
| Altura | personagem parado com 58% da altura do quadro (297 pixels), medida como na folha-guia |
| Borda | nada encosta nem passa para o quadro vizinho |

- As folhas-guia de `validar-sprites/guias/` trazem o personagem apagado no tamanho certo, com a linha do chão. Use uma por personagem.
- Se 6 quadros não ficarem iguais entre si, faça 3 bons (prepara, acerta, volta) e avise. O validador aceita outra grade.
- **Peças soltas** (ovo, flecha, fio, mel, garrafa) vão em arquivo separado, `solto-<nome>.webp`, porque voam até o alvo. O alvo nunca aparece na folha.
- Faça também as seis marcas de condição, pintadas: tonto, caído, preso, lento, acuado e marcado.


## Como produzir

- O pintor que fez os vilões está em `/mnt/project-files/telas-de-jogo/prototipos/fonte`. Ele pinta ao lado de um personagem meu, para copiar o traço. Leva de 6 a 9 minutos por desenho e uns 45 GB de disco no pico.
- Conta: os 38 ícones dão de 4 a 6 horas. As animações, com 34 habilidades e 3 desenhos cada, dão de 10 a 15 horas. A diplomacia dá de 3 a 5 horas, e os fundos grandes podem levar mais.
- Ícone é um desenho só, que é o que esse pintor faz melhor. Na animação, teste no piloto se ele mantém o personagem igual entre os quadros. Se não mantiver, não insista. Me entregue o texto pronto e a folha-guia de cada habilidade, para eu gerar no meu gerador de imagens, e você recorta, limpa e monta.


## Ordem

1. **Piloto:** 3 ícones da Dona Crista, animação da Escudada e fundo da diplomacia. Pare e espere meu ok.
2. Os outros 35 ícones.
3. Diplomacia.
4. Animações dos heróis, um por vez, depois vilões e servos.
5. Peças soltas e condições.
6. Ligar no jogo só o que eu aprovar, uma parte de cada vez.

As animações marcadas "conferir" já têm arte boa na folha original. Use a pose que existe, a não ser que eu peça outra.


## As 38 habilidades

### Dona Crista

**Arma:** espada curta na mão direita e escudo redondo de madeira na esquerda.
**Tem que continuar igual:** galinha branca gordinha e brava, crista vermelha, elmo de ferro com rebites, capa vermelha presa por um ossinho.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Cacarejo do Pânico** (`poder-galinha`), conferir | Bico (espada e escudo abertos para os lados) | Estufa o peito e prende o ar, com as bochechas cheias | Bico escancarado para a frente, penas arrepiadas, espada e escudo jogados para trás pela força do grito | Ofegante, ajeita o elmo | Ondas do grito e penas |
| **Escudada** (`escudada`), refazer | Escudo redondo de madeira | Gira o corpo e esconde o escudo atrás do ombro, um olho espiando por cima | Escudo esticado para a frente, chapado, com o corpo inteiro atrás dele e um pé fora do chão | Olha o escudo e sopra a poeira | Estouro de pancada |
| **Ovo na Cara** (`ovoNaCara`), refazer | Espada, usada como taco | Joga o ovo para cima com a asa do escudo e arma a espada para trás, como rebatedora | Rebate o ovo com a lateral da espada, corpo torcido, olhar fixo | Mão na testa, acompanhando o ovo voar | Ovo inteiro voando; ovo estourado na cara do alvo |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Cacarejo do Pânico (`poder-galinha`) | Bico escancarado visto de perto, língua tremendo, elmo e crista vermelha saltando, anéis de som dourados saindo do fundo da garganta | Vermelho e dourado |
| Escudada (`escudada`) | Escudo redondo de madeira vindo para cima de quem olha, rebites brilhando, o olho bravo da galinha por cima da borda, estilhaços de luz no centro | Laranja e madeira |
| Ovo na Cara (`ovoNaCara`) | Ovo estourando em cheio, gema escorrendo e casca voando, com o reflexo da galinha rindo na gema; a ponta da espada no canto | Amarelo e azul |

### Lãzinha

**Arma:** cajado de madeira com a ponta em gancho.
**Tem que continuar igual:** ovelha creme bem fofa, cara assustada, capacete cinza com chifrinhos, correia de couro atravessada no peito.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Casulo de Lã** (`poder-ovelha`), melhorar | A própria lã, com o cajado preso dentro | Aperta os olhos e abraça o cajado; a lã começa a inchar | Virou uma bola de lã enorme: só aparecem os olhos, a ponta dos chifrinhos e o gancho do cajado | Espia para fora do casulo | Tufos de lã; golpe que bate e volta |
| **Nó de Tricô** (`noDeTrico`), refazer | Cajado, usado como agulha de crochê | Puxa um fio de lã do próprio quadril com o gancho do cajado, língua para fora | Gira o cajado e lança o fio em laço para a frente, esticado | Puxa o fio com as duas mãos e dá o nó, orgulhosa | Fio de lã creme esticado; nó de lã nas pernas do alvo |
| **Cobertorzinho** (`cobertorzinho`), refazer | Cajado, usado como cabide | Tira o cobertor de lã de dentro da própria lã | Estende o cobertor no ar com o gancho do cajado, sorrindo, na ponta dos pés | Dá dois tapinhas no cobertor | Cobertor de lã creme com remendos, que cai sobre o amigo; corações |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Casulo de Lã (`poder-ovelha`) | Casulo de lã em espiral, com dois olhos assustados brilhando no meio e o gancho do cajado para fora | Creme e azul-claro |
| Nó de Tricô (`noDeTrico`) | Gancho do cajado puxando um nó de lã apertado, fios esticados na diagonal | Creme e roxo |
| Cobertorzinho (`cobertorzinho`) | Cobertor remendado envolvendo um coração quente, com o casco da ovelha ajeitando a ponta | Verde e creme |

### Sargento Pestana

**Arma:** arco de madeira e flechas.
**Tem que continuar igual:** coruja marrom de peito claro, olhos amarelos enormes, elmo dourado com uma pena, capa verde curta.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Voo Silencioso** (`poder-coruja`), conferir | Garras, com o arco nas costas | Agacha e abre as asas, olhos quase fechando | Plana de asas abertas, olhos fechados e balãozinho de ronco no bico, garras para a frente | Pousa e acorda assustada | Risco de vento suave; “zzz” pintado |
| **Flecha no Pé** (`flechaNoPe`), melhorar | Arco e uma flecha | Puxa a corda mirando alto, um olho fechado e a língua para fora | O arco escorrega para baixo no instante do tiro, e ela arregala os olhos | Disfarça olhando para o lado e assobiando | Flecha voando para baixo; flecha fincada no chão prendendo o pé |
| **Duas Flechas por Engano** (`duasFlechas`), refazer | Arco e duas flechas | Boceja com duas flechas na corda, olhos tortos | Solta as duas flechas de uma vez, em leque, com o arco tremendo | Conta nos dedos da asa, confusa | Duas flechas iguais em leque |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Voo Silencioso (`poder-coruja`) | Silhueta da coruja de asas abertas na frente da lua, um olho aberto e outro fechado | Azul-noite e prata |
| Flecha no Pé (`flechaNoPe`) | Flecha cravada numa bota velha, a pena verde ainda vibrando, terra saltando | Verde e marrom |
| Duas Flechas por Engano (`duasFlechas`) | Olho amarelo gigante da coruja, meio fechado, com duas flechas cruzadas refletidas na pupila | Amarelo e verde |

### Tião Cabeçada

**Arma:** capacete com chifres, presas e escudo redondo pequeno preso ao peito.
**Tem que continuar igual:** javali marrom musculoso e teimoso, crina escura, ombreira de metal, cinto de couro.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Investida de Presas** (`poder-javali`), conferir | Presas e capacete | Raspa o casco no chão e abaixa a cabeça, soltando fumaça pelo focinho | Corpo esticado na horizontal, presas na frente, os dois pés fora do chão | Derrapa freando com os calcanhares | Poeira e lascas |
| **Cabeçada** (`cabecada`), melhorar | Capacete com chifres | Joga a cabeça e o tronco para trás, mãos na cintura, sorrindo | Testa do capacete esticada para a frente, pescoço comprido, pés plantados | Acena dando bom dia, com o capacete torto | Estouro de pancada |
| **Pisão no Dedão** (`pisao`), refazer | Casco do pé direito | Levanta o joelho até o peito, olhando para cima, distraído | Casco cravado no chão à frente, peso todo em cima, rachando a terra | Coloca a mão na boca, sem graça | Rachadura e poeira baixa |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Investida de Presas (`poder-javali`) | Presas e focinho do javali de frente, em alta velocidade, fumaça pelas narinas e o chifre do capacete em brasa | Laranja e vermelho |
| Cabeçada (`cabecada`) | Testa do capacete com chifres batendo, metal amassado e estrelas de impacto | Dourado e cinza |
| Pisão no Dedão (`pisao`) | Casco visto de baixo, enorme, descendo sobre um dedão vermelho inchado | Marrom e vermelho |

### Uivaldo

**Arma:** lança comprida com fita vermelha.
**Tem que continuar igual:** lobo cinza atlético, olhos amarelos, lenço vermelho no pescoço, ombreira de metal, cinto de couro.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Uivo da Matilha** (`poder-lobo`), conferir | Voz, com a lança fincada no chão | Finca a lança e enche o peito | Focinho para o alto, uivando de braços abertos | Reverência de cantor | Ondas e notas pintadas |
| **Puxão de Rabo** (`rasteiraDoLobo`), refazer | Cabo da lança e a mão livre | Agacha e passa a lança rente ao chão, para trás do corpo | Deslizando baixo, engancha as pernas do alvo com o cabo da lança e puxa com a mão livre | Gira a lança e assobia, inocente | Arco de vento rente ao chão |
| **Desafinada** (`desafinada`), refazer | Lança, usada como pedestal de microfone | Limpa a garganta segurando a lança como microfone | Canta torto, boca de lado, olhos fechados, abraçado na lança | Espera os aplausos | Notas musicais tortas e rachadas |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Uivo da Matilha (`poder-lobo`) | Perfil do lobo uivando, lenço vermelho ao vento, a lua atrás e o uivo virando lobinhos de luz | Azul e prata |
| Puxão de Rabo (`rasteiraDoLobo`) | Mão cinza agarrando um rabo peludo, com o cabo da lança em diagonal | Cinza e vermelho |
| Desafinada (`desafinada`) | Focinho do lobo cantando torto na ponta da lança, com notas musicais rachadas | Rosa e roxo |

### Barão Melado

**Arma:** porrete de madeira com pregos, e o pote de mel no cinto.
**Tem que continuar igual:** urso marrom enorme e barrigudo, elmo com chifres, colete de pele escura.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Abraço Esmagador** (`poder-urso`), refazer | Os braços, com o porrete pendurado nas costas | Abre os braços bem abertos, sorrindo com saudade | Braços fechados num abraço apertado, vazio no meio, bochecha espremida e olhos fechados | Solta e limpa uma lágrima | Corações e um “crec” pintado |
| **Patada Larga** (`patadaLarga`), melhorar | Porrete | Espreguiça com o porrete atrás da cabeça, bocejando | Varre o porrete na horizontal, braço todo esticado, corpo girando | Percebe o que fez e coça a cabeça | Arco de vento largo, da cor do porrete |
| **Lambuzada** (`lambuzada`), refazer | Pote de mel do cinto | Enfia a pata no pote de mel, com pena de gastar | Arremessa um punhado de mel, braço esticado e lágrima no olho | Lambe os dedos, consolado | Bola de mel voando; mel escorrendo no alvo; poça no chão |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Abraço Esmagador (`poder-urso`) | Dois braços enormes de pelo marrom se fechando em círculo, olhinhos felizes do urso no alto | Marrom e dourado |
| Patada Larga (`patadaLarga`) | Porrete com pregos varrendo na horizontal, rastro largo de vento e lascas | Laranja e marrom |
| Lambuzada (`lambuzada`) | Pata do urso saindo do pote coberta de mel, com fios dourados e brilhantes pingando | Mel e âmbar |

### Capitão Grasnado

**Arma:** frigideira de ferro preta.
**Tem que continuar igual:** ganso branco de pescoço comprido, panela amassada na cabeça, lenço cor de ameixa, cinto de couro.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Grasnado de Comando** (`poder-ganso`), refazer | Frigideira, batida como gongo | Levanta a frigideira e recua a outra asa fechada | Bate na frigideira com a asa e grita com o bico escancarado, pescoço esticado | Bate continência | Ondas de som saindo da frigideira |
| **Bicada de volta** (`jeito-ganso`), refazer | Bico, com a frigideira protegendo o peito | Encolhe o pescoço em S atrás da frigideira | Pescoço esticado como mola, bico fechado em cima do alvo | Ajeita o lenço, nobre | Estalo pequeno |
| **Asa na Cara** (`asaNaCara`), refazer | Asa direita aberta | Leva a asa à testa numa continência exagerada | Abre a asa de uma vez para a frente, penas na altura do rosto do alvo | Nem percebe e continua a continência | Penas soltas |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Grasnado de Comando (`poder-ganso`) | Frigideira vibrando como gongo, com o bico aberto do ganso refletido no ferro | Laranja e preto |
| Bicada de volta (`jeito-ganso`) | Bico laranja fechando com força, faísca na ponta, olho de bravo e a panela na cabeça | Laranja e branco |
| Asa na Cara (`asaNaCara`) | Asa branca aberta em leque ocupando a imagem, uma marca de tapa e penas voando | Branco e azul |

### Dona Cafuné

**Arma:** pá de ferro e o casco.
**Tem que continuar igual:** tatu fêmea de placas marrom-areia, focinho comprido, orelhas altas, pano no pescoço, correias de couro.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Bola de Casco** (`poder-tatu`), refazer | Casco, com a pá enrolada junto | Agacha e enfia o focinho na barriga, abraçando a pá | Bola perfeita de casco girando, só a ponta da pá para fora | Desenrola tonta, olhos girando, fingindo que está bem | Poeira e risco de rolagem |
| **Casco Grosso** (`jeito-tatu`), refazer | Casco | Vê o golpe vindo e vira de costas sem pressa | De costas, encolhida, o casco inteiro virado para o golpe | Lixa as unhas | Faísca que ricocheteia no casco |
| **Rasteira de Rabo** (`rasteiraDeRabo`), refazer | Rabo, apoiada na pá | Finca a pá no chão e se apoia nela | Gira em volta da pá com o rabo esticado rente ao chão | Mão no peito, pedindo desculpa | Arco de poeira rente ao chão |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Bola de Casco (`poder-tatu`) | Bola de casco girando de frente, placas em espiral, poeira e faísca, ponta da pá no centro | Areia e laranja |
| Casco Grosso (`jeito-tatu`) | Placas do casco vistas de perto, uma flecha se partindo e brilho de verniz | Bronze e verde |
| Rasteira de Rabo (`rasteiraDeRabo`) | Rabo de placas chicoteando rente ao chão, arco de poeira e uma bota no ar | Areia e marrom |

### Urubu Migué

**Arma:** estilingue de madeira.
**Tem que continuar igual:** urubu corcunda de penas quase pretas, cabeça careca cinza-rosada, gola de penas claras, capuz escuro, cinto com bolsinhas.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Rapina** (`poder-urubu`), refazer | Garras, com o estilingue no cinto | Olha para os dois lados e abre as asas | Voando baixo, garras para a frente agarrando um megafone | Pousa abraçado no megafone, assobiando | Megafone de lata do chefe; penas pretas |
| **Mau-Olhado** (`jeito-urubu`), refazer | Olhar, com o estilingue baixo | Mão no queixo, examinando o alvo | Inclina para a frente com um olho enorme arregalado e a sobrancelha erguida | Suspira e balança a cabeça | Espiral roxa saindo do olho |
| **Agouro** (`agouro`), refazer | Estilingue | Escolhe uma pena preta e põe no estilingue | Estilingue esticado no máximo e solto, um olho fechado | Acena com cara de pena | Pena preta voando; marca de pena torta em cima do herói |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Rapina (`poder-urubu`) | Garras cinzentas agarrando um megafone de lata, penas pretas em volta | Roxo e amarelo |
| Mau-Olhado (`jeito-urubu`) | Olho semicerrado do urubu saindo da sombra do capuz, com brilho roxo em espiral | Roxo e verde |
| Agouro (`agouro`) | Estilingue esticado visto de frente, com uma pena preta acesa no lugar da pedra | Roxo e preto |

### Barão Pataquinha

**Arma:** garras enormes e a língua comprida.
**Tem que continuar igual:** tamanduá-bandeira grande, focinho comprido e curvo, uma sobrancelha só, faixa diagonal no peito, cinto largo de fivela.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Linguada** (`poder-tamandua`), refazer | Língua | Abre as pernas, segura o cinto e puxa o ar | Focinho esticado para a frente e a língua saindo, corpo inclinado, olhos tortos | Enrola a língua de volta e limpa a boca | Língua rosa que estica, em pedaços que se repetem; ponta grudenta |
| **Formigueiro** (`jeito-tamandua`), refazer | Garras, com um guardanapo no pescoço | Amarra um guardanapo xadrez no pescoço | Bate as garras uma na outra chamando, com um pote vazio na outra pata | Disfarça escondendo o pote | Toalha de piquenique; terra saindo do buraco |
| **Abraço Apertado** (`abracoApertado`), refazer | Os dois braços e as garras | Abre os braços com sorriso de vendedor | Fecha os braços compridos, uma garra apalpando o bolso do alvo | Conta moedas na palma | Duas Patacas pulando |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Linguada (`poder-tamandua`) | Língua rosa em espiral vindo para quem olha, saindo do focinho comprido, com baba brilhante | Rosa e marrom |
| Formigueiro (`jeito-tamandua`) | Formigas de elmo saindo de um buraco em fila, olhos brilhando, com a garra do tamanduá apontando | Vermelho e terra |
| Abraço Apertado (`abracoApertado`) | Garras compridas entrelaçadas segurando um saquinho de Patacas | Dourado e cinza-escuro |

### Marreco

**Arma:** lança e escudo redondo de metal.
**Tem que continuar igual:** marreco de cabeça verde, elmo com proteção de rosto, pano cor de ameixa.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Fila indiana** (`truque-marreco`), melhorar | Lança e escudo | Encosta o escudo no de trás e bate o pé | Estocada reta com a lança por cima do escudo, em passo de marcha | Volta para a fila e confere o alinhamento | Nenhum |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Fila indiana (`truque-marreco`) | Três elmos de marreco em fila, lanças na diagonal e bicos sérios | Verde e aço |

### Pombo

**Arma:** pedra e bolsa de carteiro.
**Tem que continuar igual:** pombo cinza de touca de aviador e óculos, gola cor de ameixa.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Recado** (`truque-pombo`), refazer | Pedra embrulhada numa carta | Tira a carta da bolsa e embrulha a pedra | Arremessa com a asa esticada, bico apertado | Oferece um recibo para assinar | Pedra embrulhada em carta voando; carta grudada no herói |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Recado (`truque-pombo`) | Pedra embrulhada em carta com lacre roxo, voando com fogo na ponta e uma pena cinza | Cinza e roxo |

### Rinoceronte

**Arma:** escudo redondo de madeira e maça de metal.
**Tem que continuar igual:** rinoceronte marrom de elmo com chifres, armadura de couro escuro.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Escudão** (`truque-rinoceronte`), melhorar | Escudo de madeira | Vê a flecha e boceja | Escudo erguido de frente, corpo todo atrás dele, só os olhos de fora | Arranca uma flecha do escudo e palita os dentes | Flecha que quebra no escudo; flechas fincadas |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Escudão (`truque-rinoceronte`) | Escudo de madeira cheio de flechas quebradas, com o chifre do rinoceronte no alto | Madeira e vinho |

### Toupeira

**Arma:** machado e o capacete com vela.
**Tem que continuar igual:** toupeira preta de óculos redondos, focinho rosa, pano cor de ameixa.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Túnel** (`truque-toupeira`), refazer | Garras para cavar, depois o machado | Mergulha de cabeça no chão, só os pés para fora | Salta do buraco com o machado erguido e terra no capacete, vela acesa | Abre o mapa de ponta-cabeça | Monte de terra e torrões; buraco |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Túnel (`truque-toupeira`) | Garras rosadas rompendo a terra, óculos redondos brilhando no escuro e a vela acesa | Terra e âmbar |

### Morcego

**Arma:** dentes e asas.
**Tem que continuar igual:** morcego marrom magrinho, olhos amarelos, saiote de couro com canudo de bambu no cinto.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Mordidinha** (`truque-morcego`), refazer | Dentes | Abre as asas como capa de vampiro | Voando para a frente, boca aberta com os dois dentinhos, asas para trás | Limpa a boca com um guardanapo, corado | Gotas de suco de tomate com folhinha; corações verdes |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Mordidinha (`truque-morcego`) | Dois dentinhos num tomate suculento, com asas fechando em volta | Vermelho-tomate e roxo |

### Gambá

**Arma:** garrafinhas verdes do cinto.
**Tem que continuar igual:** gambá preto de listra branca, lenço cor de ameixa.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Frasco fedido** (`truque-gamba`), refazer | Garrafinha verde | Tira uma garrafa do cinto e borrifa atrás da orelha | Arremessa a garrafa por cima do ombro, rabo aberto em leque | Tampa o próprio focinho | Garrafa girando; nuvem verde pintada com moscas |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Frasco fedido (`truque-gamba`) | Garrafinha verde estourando, com fumaça em forma de careta e o rabo listrado atrás | Verde-ácido e preto |

### Formiga

**Arma:** lança de galho e escudo de folha.
**Tem que continuar igual:** formiga vermelha de elmo de casca de noz.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Trabalho em equipe** (`truque-formiga`), melhorar | Lança de galho | Bate a lança no escudo de folha, contando | Estocada com a lança de baixo para cima, na ponta dos pés | Bate palmas com as mãos livres | Nenhum |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Trabalho em equipe (`truque-formiga`) | Três lanças de galho cruzadas num ponto só, com o escudo de folha e olhos bravos | Vermelho e verde |

### Cupim

**Arma:** pedaço de madeira roído e saco de serragem.
**Tem que continuar igual:** cupim amarelado com cuia de madeira na cabeça, saiote escuro.

**Animações**

| Habilidade | Usa | Prepara | Acerta | Volta | Peças soltas |
|---|---|---|---|---|---|
| **Rói a arma** (`truque-cupim`), refazer | Dentes | Amarra um guardanapo e olha a arma do herói com fome | Mordida enorme à frente, bochechas cheias de lasca | Palita os dentes e bate na barriga | Lascas e serragem; arma do herói com marca de mordida |

**Ícones**

| Habilidade | Desenho | Cores |
|---|---|---|
| Rói a arma (`truque-cupim`) | Mandíbula do cupim partindo uma espada de madeira, com lascas e serragem voando | Âmbar e madeira |


## Parte C: diplomacia

- **Clareira do Conselho:** a tela vira um encontro ao ar livre, na divisa das quatro vilas. Cada chefe tem um lugar com a cara dele em volta de uma fogueira.
- **Vida:** fogo, fumaça, bandeiras e folhas se mexem devagar. À noite, a clareira escurece e o fogo ilumina. Quem pediu menos movimento vê tudo parado.
- **Humor:** a pose muda com a relação: contente na aliança, sério no neutro, bravo na guerra, e "quer falar" quando há proposta.
- **Conversa:** a janela de cada chefe mostra a vila dele atrás.
- **Botões:** presentear, trocar, aliança, paz, guerra, trair e romper ganham ícone. O nome continua escrito.
- **Não muda:** as ações, os preços, as falas e o lugar dos botões. Deixe área calma atrás dos nomes e dos avisos. Conserte o balão que cobre a cabeça do chefe.
- Chefes e assentos vêm recortados, em fundo transparente, com o pé na mesma linha.

| Arte | Id | Tamanho | Desenho |
|---|---|---|---|
| Fundo: Clareira do Conselho, computador | `dip-fundo-largo` | 2560 x 1440 | Clareira na divisa das quatro vilas, com uma fogueira baixa no centro, quatro lugares marcados na grama e a bandeira de cada chefe atrás do lugar dele; ao fundo, da esquerda para a direita, casinhas floridas, árvores secas, mastros de porto e uma paliçada |
| Fundo: Clareira do Conselho, celular em pé | `dip-fundo-pe` | 1080 x 1920 | A mesma clareira, com dois lugares atrás e dois na frente, a fogueira no meio e bastante céu em cima para os botões |
| Dona Cafuné: Vila Cafuné | `dip-casa-tatu` | 1280 x 720 | Varanda com cadeira de balanço, vasos de flor, redes e um armário trancado com sete cadeados |
| Dona Cafuné: Lugar na roda | `dip-assento-tatu` | 512 x 512 | Cadeira de balanço de madeira com almofada de crochê |
| Dona Cafuné: Contente (aliança) | `dip-contente-tatu` | 512 x 512 | Mão no peito, oferecendo um prato de bolinhos |
| Dona Cafuné: Sério (neutro) | `dip-serio-tatu` | 512 x 512 | Braços cruzados apoiada na pá, sobrancelha erguida |
| Dona Cafuné: Quer falar | `dip-fala-tatu` | 512 x 512 | Espia por trás do casco, desconfiada, segurando um bilhete |
| Dona Cafuné: Bravo (guerra) | `dip-bravo-tatu` | 512 x 512 | Bate a pá no chão, casco armado, focinho franzido |
| Urubu Migué: Toca do Jeitinho | `dip-casa-urubu` | 1280 x 720 | Toca debaixo de uma árvore seca, com placas tortas de “vende-se”, lanternas roxas e objetos “emprestados” empilhados |
| Urubu Migué: Lugar na roda | `dip-assento-urubu` | 512 x 512 | Galho seco retorcido com uma lanterna roxa pendurada |
| Urubu Migué: Contente (aliança) | `dip-contente-urubu` | 512 x 512 | Asa aberta como quem abraça um velho amigo, sorriso torto |
| Urubu Migué: Sério (neutro) | `dip-serio-urubu` | 512 x 512 | Alisa a gola de penas e olha de lado |
| Urubu Migué: Quer falar | `dip-fala-urubu` | 512 x 512 | Cochicha com a asa na frente do bico, esfregando a outra |
| Urubu Migué: Bravo (guerra) | `dip-bravo-urubu` | 512 x 512 | Capuz baixo, só um olho aparecendo, estilingue esticado |
| Barão Pataquinha: Porto Pataquinha | `dip-casa-tamandua` | 1280 x 720 | Cais com barcos carregados, barris, balança de moedas e formigas levando caixas |
| Barão Pataquinha: Lugar na roda | `dip-assento-tamandua` | 512 x 512 | Baú de Patacas entreaberto com um pano de veludo em cima |
| Barão Pataquinha: Contente (aliança) | `dip-contente-tamandua` | 512 x 512 | Ri segurando a barriga, com uma moeda entre as garras |
| Barão Pataquinha: Sério (neutro) | `dip-serio-tamandua` | 512 x 512 | Conta moedas sem levantar os olhos |
| Barão Pataquinha: Quer falar | `dip-fala-tamandua` | 512 x 512 | Mostra um contrato enorme desenrolado até o chão |
| Barão Pataquinha: Bravo (guerra) | `dip-bravo-tamandua` | 512 x 512 | Fecha o baú com força, garras à mostra, sobrancelha descida |
| Capitão Grasnado: Forte Encrenca | `dip-casa-ganso` | 1280 x 720 | Paliçada torta com bandeiras, capacetes pendurados, mapa de guerra na mesa e marrecos em fila |
| Capitão Grasnado: Lugar na roda | `dip-assento-ganso` | 512 x 512 | Tambor de guerra remendado |
| Capitão Grasnado: Contente (aliança) | `dip-contente-ganso` | 512 x 512 | Bate continência, peito estufado, com uma medalha de tampinha |
| Capitão Grasnado: Sério (neutro) | `dip-serio-ganso` | 512 x 512 | Pose de estátua, frigideira debaixo da asa |
| Capitão Grasnado: Quer falar | `dip-fala-ganso` | 512 x 512 | Lê uma lista de exigências, com o pescoço esticado para a frente |
| Capitão Grasnado: Bravo (guerra) | `dip-bravo-ganso` | 512 x 512 | Grita apontando a frigideira, pescoço comprido e penas arrepiadas |
| Botões: Presentear | `dip-acao-presentear` | 512 x 512 | Cesta com laço e uma galinha espiando de dentro |
| Botões: Trocar | `dip-acao-trocar` | 512 x 512 | Duas patas diferentes trocando uma moeda por um pão |
| Botões: Aliança | `dip-acao-alianca` | 512 x 512 | Duas patas de bichos diferentes num aperto forte, com brilho dourado |
| Botões: Paz | `dip-acao-paz` | 512 x 512 | Pena branca amarrada numa lança quebrada |
| Botões: Guerra | `dip-acao-guerra` | 512 x 512 | Frigideira e espada cruzadas, com faísca |
| Botões: Trair | `dip-acao-trair` | 512 x 512 | Aperto de mão com os dedos cruzados atrás das costas |
| Botões: Romper acordo | `dip-acao-romper` | 512 x 512 | Contrato rasgado ao meio com o lacre partido |


## Como validar

1. Copie a pasta `validar-sprites` para o seu disco. Crie ao lado do código um link `wb` para a cópia do jogo e um `node_modules` para o dela. Rode `npx vite build` com as folhas em `public/novas/`.
2. Preencha `public/novas/lista.json`. Ícone e animação podem chegar separados. `contato` conta a partir de 0:

```json
{
  "escudada": { "icone": "icone-escudada.webp", "versaoDoIcone": 1, "arquivo": "escudada.webp", "colunas": 3, "linhas": 2, "quadros": 6, "contato": 3, "versao": 1 },
  "dip-fundo-largo": { "arquivo": "dip-fundo-largo.webp", "versao": 1 }
}
```

3. Atualize a mesma página do validador, para meus pareceres continuarem lá. Aumente `versao` ou `versaoDoIcone` a cada vez que refizer uma arte: isso pede um parecer novo.
4. Corrija antes de me mandar o que a conferência automática apontar: fundo, quadro quadrado, corte na borda, pé no chão e altura.
5. Olhe você mesmo cada ícone a 40 pixels, cada folha nos três tamanhos e virada para a esquerda, e a diplomacia nos quatro humores.
6. Eu colo aqui o resultado com aprovadas e refazer. Refaça só o que eu pedir.


## Ligar no jogo

- Ícones em `img/icones/` e artes da diplomacia em `img/diplomacia/`, em WebP leve. O celular não baixa o fundo do computador.
- Folhas em `img/habilidades/`, em duas versões, cheia e leve, como em `img/herois/`.
- Um arquivo de dados com grade, contato e tempos, e um tocador no canvas para vilão, servo e herói. Baixe só as folhas de quem está na luta.
- Quando a habilidade sair, o personagem toca a folha dela, a peça solta voa, e o efeito aparece no quadro do contato. O golpe comum continua igual.
- O ícone entra no lugar de `CenaDaHabilidade`. Enquanto faltar um ícone, a cena antiga continua.
- Quem pediu menos movimento no aparelho vê só o quadro 4.
- Testes: toda habilidade tem ícone ou cena antiga; toda folha tem quadros e contato válidos; todo chefe tem arte para os quatro humores.
- Teste as quatro telas: 1280x720, 1920x1080, 390x844 e 844x390.


## Textos para acertar

Me mostre antes de trocar:

- **Escudada, descrição:** "bate o escudo na testa do alvo, que fica tonto e perde a vez".
- **Escudada, história:** "O escudo era a tampa do barril de canja. Dona Crista chama isso de reciclagem."
- Se outra pose nova não combinar com a história, sugira o texto junto com a folha.


## Entrega

Grave na pasta do jogo depois do meu ok, com GDD e ESTADO-DO-PROJETO atualizados, o bloco PASSAGEM, os "Valores provisórios para Áureo validar" e o título e a descrição do commit.

Melhorar os ajudantes e o combate do WarBaridade, com o plugin GameGene e regras simplificadas de RPG de mesa.

Quero duas coisas: que os ajudantes que sobram sirvam para alguma coisa, e que a batalha tenha regras claras de vantagem e desvantagem, com habilidades que façam cada personagem ser diferente. A inspiração é o D&D 5 do jeito que o Baldur's Gate 3 usa, só que bem mais simples: público de 10 anos para cima.

Use a skill `game-design-consult` do plugin GameGene, que já está instalado, antes de propor qualquer regra. Se ela não aparecer, me avise antes de continuar.

LEIA PRIMEIRO
- GDD.md (§3.2, §3.3, §6.3, §6.4 e §6.7) e ESTADO-DO-PROJETO.md, principalmente a última PASSAGEM, "Mutirão na aldeia e quatro vilões".
- O jogo atual está em C:\Users\Davi\Documents\VSCode\WarBaridade, branch TEC, commit 078085b ou mais novo. Não trabalhe em cima de cópia antiga.
- Código dos ajudantes: src/core/ajudantes.ts, BALANCE.ajudantes em balance.ts e src/ui/Ajudantes.tsx.
- Código do combate: src/core/tabuleiro.ts, herois.ts, viloes.ts, terras.ts, sonhos.ts, invasao.ts e BALANCE.tabuleiro.


PARTE A: AJUDANTES

Como é hoje
- São seis: Capi, Toco e Noz desde o começo; Jerico com o Alojamento 2, Mico com o 4 e Devagar com o 6.
- A cada turno, cada um vai para um lugar, e cabe um por lugar. São 6 construções, mais 2 lugares por terra conquistada (colher e fazer cerca).
- Lugar parado junta montes (rende 1, 1,5 ou 2 vezes). Há hora extra com risco, ofício, experiência e ganho que cresce por dia.

Problemas
1. Quem fica de folga não faz nada. A tela só mostra "N de folga", e isso não vira decisão nenhuma.
2. Pela conta, sempre há lugar para todos: são 6 construções para 6 ajudantes, e cada terra abre mais lugares. Então quem sobra é quem o jogador não achou útil mandar. Descubra quando isso acontece (recurso sobrando, construção pouco útil, preguiça de clicar) e diga qual é a causa antes de propor a solução.
3. Mandar seis ajudantes por turno, durante 42 turnos, pode cansar.

O que consultar no GameGene
- O que outros jogos fazem com trabalhador parado: descanso que vale algo, reserva, tarefa em grupo, reforço para outro sistema.
- Como evitar que uma distribuição só seja sempre a melhor.
- Como diminuir cliques repetidos sem tirar a decisão.

Avalie também estas ideias, que NÃO estão aprovadas
- Folga que vale a pena: quem descansa volta rendendo mais no turno seguinte.
- Dois ajudantes no mesmo lugar, com o segundo rendendo menos ou combinando com o primeiro.
- Quem sobra vai para a batalha como apoio: leva água, joga mel, segura a cerca ou dá um empurrãozinho num teste.
- Encomendas e recados: tarefas de 2 ou 3 turnos que só quem está livre pode pegar.
- As que ficaram guardadas: Feira da Pataca, tropeiros, vizinhos que combinam, humor da turma e tempo da ilha.


PARTE B: COMBATE

Como é hoje
- Campo de hexágonos 11 por 7, até 12 rodadas, 4 a 6 heróis. O jogador arruma o bando, escolhe um plano para cada um (avançar, proteger, flanquear) e tem 3 gritos durante a luta.
- Não há sorteio: a mesma arrumação e os mesmos gritos dão sempre a mesma luta. O servidor refaz a luta para conferir o resultado.
- Todo golpe acerta. O dano é a força vezes os bônus.

  | Peça | Vida | Força | Passos | Alcance | Ordem |
  |---|---|---|---|---|---|
  | Dona Crista, galinha | 60 | 16 | 4 | 1 | 6 |
  | Lãzinha, ovelha | 80 | 13 | 3 | 1 | 4 |
  | Sargento Pestana, coruja | 48 | 18 | 3 | 3 | 5 |
  | Tião Cabeçada, javali | 105 | 20 | 3 | 1 | 2 |
  | Uivaldo, lobo | 95 | 24 | 4 | 1 | 7 |
  | Barão Melado, urso | 125 | 27 | 2 | 1 | 1 |

- Bônus: freguês 50%, cerco 25% por amigo até 2, pelas costas 30%, morro 25%, uivo 50%, dupla 15 a 35%. Contra: mata corta a flecha pela metade, proteger tira 25% do dano.
- Cada herói tem um superpoder, uma fraqueza engraçada, duas classes e um sonho. Cada vilão (ganso, tatu, urubu, tamanduá) tem jeito próprio, habilidade avisada nas rodadas 3, 7 e 11 e dois servos.
- Vitória medida por nível da terra, com heróis sem treino: perto de 97, 80, 62, 38 e 27%.

Problemas
1. Os bônus são muitos multiplicadores soltos, difíceis de prever e de lembrar.
2. Existe quase só vantagem. Falta desvantagem clara: o que o jogador faz de errado precisa aparecer e ter preço.
3. Cada herói tem um superpoder só. Fora dele, quase todos fazem a mesma coisa: andar e bater.

O que consultar
- GameGene: sorte contra habilidade, como mostrar as chances antes da jogada, como deixar claro por que se perdeu e como dar papel próprio a cada personagem.
- Regras do D&D: use só o SRD 5.1, que a editora liberou na licença Creative Commons CC-BY 4.0. Ela exige crédito, então copie o texto de crédito que está no próprio documento e proponha onde ele aparece no jogo. Não use os nomes "Dungeons & Dragons" ou "Baldur's Gate" dentro do jogo, nem personagens, artes ou textos deles.

Avalie cada regra abaixo e diga se entra, se entra simplificada ou se fica de fora
- Vantagem e desvantagem: no D&D, rolar dois dados e ficar com o melhor ou o pior. Uma cancela a outra, e não acumula.
- Defesa por personagem: o golpe precisa passar da defesa do alvo para acertar.
- Acerto crítico e erro engraçado.
- Condições curtas: caído, com medo, tonto, preso, melado. Cada uma com um efeito só e um ícone.
- Teste de resistência contra habilidade: força, esperteza ou coragem.
- Ação, ação bônus e reação: por exemplo, bater em quem sai de perto.
- Altura e empurrão no estilo do Baldur's Gate 3: atirar do alto ajuda, atirar de baixo atrapalha, e empurrar vale como ação bônus.
- Ordem de ação, habilidade com número de usos por luta e habilidade que exige concentração.

Entregue também
- Uma tabela única de vantagens e desvantagens, com no máximo 5 de cada, que caiba numa tela de celular.
- Para cada um dos 6 heróis: uma habilidade que ele usa sozinho, o superpoder do grito, a fraqueza e o que as duas classes mudam. Mantenha os nomes, as histórias e o humor de hoje.
- O mesmo, mais curto, para os 4 vilões e os 8 servos.

DECISÃO QUE EU PRECISO TOMAR
Hoje não há sorteio, e está assim no GDD. Dado de verdade muda isso. Compare estes três caminhos, recomende um e espere a minha escolha:
1. Sem dado: vantagem e desvantagem viram um bônus ou uma perda fixa.
2. Com dado combinado: a luta sorteia, mas a sorte fica gravada no começo dela. Os mesmos gritos dão o mesmo resultado, e o servidor continua conferindo. Recarregar a página não muda a sorte.
3. Misto: os golpes comuns são certos, e só os momentos grandes (superpoder, empurrão, medo) têm dado.
Em qualquer caminho com dado, a chance precisa aparecer na tela antes do grito.


ETAPA 1: CONSULTA (sem mudar o jogo)
- Para cada problema, traga 2 ou 3 jogos que passaram pelo mesmo, com o link da fonte, e 2 opções para o WarBaridade com o que se ganha e o que se perde.
- Separe o que veio do GameGene, o que veio da web e o que é opinião sua. Se o GameGene não tiver registro, diga.
- Termine com no máximo 3 mudanças para os ajudantes e 5 para o combate, em ordem de impacto na diversão. Marque a sua recomendada e espere eu escolher.

ETAPA 2: MUDANÇAS (só o que eu aprovar)
- Uma mudança por vez. Números novos em BALANCE e um teste para cada regra.
- Meça antes e depois, com o mesmo jogador automático e a mesma quantidade de partidas:
  - ajudantes: temporadas de 42 turnos jogando bem, mais ou menos e mandando e esquecendo. Hoje fica em 1º em 6 de 6, 5 de 6 e 4 de 6;
  - combate: vitória por nível da terra, com e sem gritos, e quanto cada herói participa das vitórias.
- Alvos, que você pode questionar: jogar bem precisa valer mais do que hoje em relação a mandar e esquecer, os gritos precisam mudar o resultado de lutas equilibradas, e nenhum herói pode ser obrigatório.
- O motivo de cada vantagem ou desvantagem aparece escrito em cima do golpe.
- Atualize o GDD junto com o código.

LIMITES
- A luta continua automática, com arrumação antes e poucos gritos durante. Se achar que isso precisa mudar, pergunte.
- Mantenha: layout das telas, 42 turnos, os seis ajudantes, os seis heróis, os quatro vilões com seus servos e a luta que vai até o fim.
- Não rediscuta o que o GDD marca como "definido por Áureo". Se uma ideia contrariar o GDD, me avise.
- Não quebre os saves antigos nem uma luta que esteja aberta. As regras ficam em src/core e passam por jogar().
- Não crie arte de bicho por código. Se precisar de arte nova, liste e me pergunte.
- Fora: jogador contra jogador, recurso novo, prédio novo e pagar para vencer. Sem sangue.
- O GameGene e a busca na web são serviços externos: pergunte só sobre design em termos gerais. Não envie código, arquivos, senhas nem dados pessoais. Nunca exponha o .env.local.

ENTREGA
Fale em português simples. Salve direto na pasta do jogo e confira antes se ela mudou. Não faça commit: me dê o título e a descrição prontos para o GitHub Desktop. Teste em 1280x720, 1920x1080, 390x844 e 844x390, com mouse, toque e teclado. Termine com "Valores provisórios para Áureo validar" e o bloco PASSAGEM no fim do ESTADO-DO-PROJETO.md.

Comece pela Etapa 1.

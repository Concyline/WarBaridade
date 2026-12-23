# WarBaridade — Trilha sonora

> **Conceito: "Ópera de Brinquedo".** Abertura de ópera épica, com coro, soprano e tímpanos, no espírito da abertura de *Baldur's Gate 3*. Só que quem canta é um coral de bichos, a orquestra é de brinquedo e a guerra é de mentirinha.
> **v1.0 — conceito e maquete aprovados em 22/12/2026.** O clima, as melodias, os andamentos e os motivos da maquete são a referência oficial. **No jogo desde 22/12/2026** (`src/audio/musica.ts`, `instrumentos.ts` e `src/ui/Trilha.tsx`). Continuam abertos o caminho de produção das faixas finais e as perguntas de §12.
> Maquete para ouvir agora: abra [`trilha-maquete.html`](trilha-maquete.html) no navegador (duplo clique).

## 1. A ideia em uma frase

**Começa sério como uma ópera de guerra e, no meio do drama, vira desenho animado.** A graça está nesse tropeço. O coro sobe, o tímpano troveja e a soprano segura a nota alta... até uma galinha soltar um "CÓ!" e a orquestra virar uma marcha de kazoo e piano de brinquedo.

É o mesmo tema do GDD (§1): a guerra é levada a sério na estratégia, com leveza no tom. A música faz isso em som.

## 2. As três camadas do som

| Camada | Instrumentos | Papel |
|---|---|---|
| **Ópera (o "épico")** | Coro (aaah / ooo), soprano solo, tímpanos, sinos graves, metais grandes | Dá o peso de guerra medieval. Aparece nas aberturas, na batalha e na vitória |
| **Brinquedo (o "infantil")** | Kazoo, piano de brinquedo, glockenspiel/xilofone, flauta doce, tuba de "um-pá", cordas em pizzicato, caixinha (caixa de bateria pequena) | Desmancha o drama e deixa tudo fofo e engraçado. Domina a aldeia e as piadas |
| **Bichos (o "assinatura")** | Os sons de cada espécie de `src/audio/sons.ts`, entrando *dentro* da música | Coro que canta "có-có", "béé" e "auuu" no lugar de sílabas. O bicho vira instrumento |

**Regra de ouro:** nenhuma faixa fica só no épico nem só no fofo. Toda faixa tem as duas coisas, nem que seja um glockenspiel no meio do coro ou um tímpano no meio da marcha de kazoo.

## 3. O coro de bichos (a letra)

Óperas de guerra cantam em "latim de mentira". O WarBaridade canta em **latim de bicho**: palavras que *parecem* latim, mas qualquer criança de 10 anos entende e acha graça.

- **Refrão do tema:** *"Pa-ta-ca! Pa-ta-ca! Bárbarus Bichórum!"*
- **Batalha:** *"Có-có Belicus! Lã-lã Escudum!"*, *"Uivus Matilhae!"*, *"Mel... Melus... MELÓRUM!"*
- **Vitória:** *"Vitória Perfeitíssima!"*
- **Derrota:** o coro tenta cantar e erra, desafina e cai num *"ops..."*

Coral sempre **infantil ou misto, alegre**, nunca sombrio. Nada de grito agressivo. Público família 10+.

## 4. Lista de faixas

| # | Faixa | Onde toca | Clima | Andamento / tom (provisório) | Duração |
|---|---|---|---|---|---|
| 1 | **Em Busca da Batalha Perfeita** (tema principal) | Menu | Abertura de ópera em ré menor → tropeço → marcha de brinquedo em ré maior | 72 → 120 BPM | ~45 s, com loop na marcha |
| 2 | **Bom Dia, Vila** | Aldeia | Fofo, trabalho, sol. Flauta doce, pizzicato, piano de brinquedo | 96 BPM, sol maior | Loop de ~20 s |
| 3 | **Marcha no Mapa** | Mapa de guerra | Suspense de brincadeira: caixinha, tuba grave, coro em "hmmm" | 84 BPM, mi menor | Loop de ~12 s |
| 4 | **Conversa de Bicho** | Diplomacia | Corte de rei: cravo de brinquedo, cordas leves, um pouco desconfiado | 90 BPM, lá menor/dó maior | Loop |
| 5 | **A Batalha Perfeita** | Luta no tabuleiro | Ópera de guerra com 4 camadas que entram conforme a tensão (§5) | 132 BPM, ré menor | Loop de ~8 s |
| 6 | **Vitória Perfeitíssima** | Fim de luta ganha | Fanfarra de coro e metais, glockenspiel brilhando e um "có-có-CÓÓÓ!" no fim | — | ~5 s |
| 7 | **Ops...** | Fim de luta perdida | Trombone triste "uá-uá-uá-uááá", coro desafinando. Engraçado, nunca triste de verdade (GDD §6.4) | — | ~4 s |
| 8 | **Tutorial** | Primeira sessão | Versão leve da faixa 2, só piano de brinquedo e flauta, para não brigar com as dicas | — | Loop |

### Toques curtos (stingers)

| Toque | Quando | Ideia |
|---|---|---|
| Acordo | Aliança aceita | Acorde maior do coro: "aaaah!" |
| Traição | Alguém traiu | Acorde desafinado (trítono) + kazoo fazendo "prrrt" |
| Obra pronta | Prédio subiu de nível | Glockenspiel subindo + tuba "pom-pom" |
| Sonho realizado | Herói cumpriu o sonho (§3.2) | Mini-ária da soprano com o motivo do herói |
| Rei do Mundo | Fase 2+ | O tema principal inteiro, com coro completo e sinos |

## 5. Batalha adaptativa (faixa 5)

A música da luta é a mesma faixa com **4 camadas** que entram e saem sem cortar o ritmo:

| Camada | Instrumentos | Liga quando |
|---|---|---|
| 1. Tambores | Tímpano, caixinha, tuba em ostinato | A luta começa |
| 2. Cordas | Pizzicato rápido em semicolcheias | Primeiro golpe |
| 3. Coro de guerra | Coro em "HA!" nos tempos fortes | Algum herói com menos de metade da vida |
| 4. Ária | Soprano + metais com o tema principal | Último herói de um dos lados, ou superpoder decisivo |

- Quando o jogador dá um **grito** (o superpoder disparado na luta de tabuleiro), a música **abaixa por meio segundo** e entra o motivo daquele herói (§6). O grito é o momento estrela.
- Ao acabar a luta, as camadas param juntas no fim do compasso e entra a faixa 6 ou 7.

## 6. Motivos dos heróis (leitmotivs)

Cada herói tem um motivo de 2–3 segundos, tocado pelo instrumento que combina com ele. Toca ao escolher o herói, ao usar o superpoder e quando o sonho se realiza. Junto com o som-assinatura, dá para **reconhecer o herói de olhos fechados** (GDD §9).

| Herói | Instrumento | Motivo (provisório) | Personalidade no som |
|---|---|---|---|
| **Dona Crista** (Galinha) | Kazoo + caixinha | Notas curtas e repetidas que sobem: ré-ré-ré-LÁ! | Corajosa e escandalosa |
| **Lãzinha** (Ovelha) | Flauta doce + glockenspiel, com tremido | Frase tímida que sobe e volta, com "bééé" no fim | Fofa, medrosa, abraço de lã |
| **Sargento Pestana** (Coruja) | Flauta grave + piano de brinquedo | Pulo misterioso para cima e descida em bocejo | Sábio, sonolento |
| **Tião Cabeçada** (Javali) | Tuba + tímpano | A mesma nota grave quatro vezes, reta, e um "BONK" | Teimoso, só vai reto |
| **Uivaldo** (Lobo) | Metais + coro em "auuu" | Acorde que sobe e termina num uivo deslizando | Dramático, chefe da matilha |
| **Barão Melado** (Urso) | Tuba lenta + glockenspiel | Valsa pesada e preguiçosa que termina num "plim" doce de mel | Gigante bonachão |

As quatro vilas rivais podem ganhar o motivo tocado num instrumento próprio (fase 2): Vila Cafuné (flauta), Toca do Jeitinho (clarinete malandro), Porto Pataquinha (acordeão), Forte Encrenca (tambores e metais).

## 7. O tema principal na partitura (para compositor ou IA)

Tom de **ré menor**, 72 BPM, compasso 4/4. A duração vem depois dos dois pontos, em tempos.

**Soprano (parte épica):**
```
| Ré5:1  Lá4:½ Ré5:½  Mi5:1  Fá5:1 | Mi5:1½ Ré5:½ Dó5:2 | Si♭4:1 Dó5:½ Ré5:½ Sol4:2 | Lá4:4 |
| Ré5:1  Lá4:½ Ré5:½  Mi5:1  Fá5:1 | Sol5:1½ Fá5:½ Mi5:1 Dó♯5:1 | Ré5:4 |
```
**Coro (acordes, um por compasso):** Rém · Dó · Solm · Lá · Rém · Solm→Lá · Rém
**Tímpano:** rufo em Ré no compasso 1, Lá no 4, Ré com rufo no 7.

**Tropeço:** silêncio de meio tempo → "CÓ!" → a marcha.

**Marcha de brinquedo (ré maior, 120 BPM, kazoo + glockenspiel uma oitava acima):**
```
| Ré5:1 Lá4:½ Ré5:½ Mi5:1 Fá♯5:1 | Mi5:1 Ré5:½ Si4:½ Lá4:2 | Sol4:1 Si4:1 Lá4:1 Fá♯4:1 | Mi4:2 Lá4:2 |
| Ré5:1 Lá4:½ Ré5:½ Mi5:1 Fá♯5:1 | Sol5:1 Fá♯5:½ Mi5:½ Ré5:1 Dó♯5:1 | Ré5:2 (TÁ-DÁ!) |
```
Tuba em "um-pá": Ré2 nos tempos 1 e 3, piano de brinquedo nos tempos 2 e 4.

O mesmo desenho (Ré–Lá–Ré–Mi–Fá) é o "DNA" da trilha: aparece lento e grande na ópera, rápido e bobo na marcha, e escondido nas outras faixas.

## 8. Mixagem e regras no jogo

- **Os sons dos bichos são regra do jogo; a música é fundo.** Música uns 50% mais baixa que os efeitos, e abaixa um pouco (ducking) quando toca um som de bicho ou de superpoder.
- **Dois controles separados:** Música e Efeitos. O botão de som atual (`BotaoSom`) vira os dois.
- **Celular primeiro:** nada importante só no grave, porque alto-falante de celular não toca grave. A melodia sempre fica no médio-agudo.
- **Volume de referência:** mais ou menos −16 LUFS nas faixas finais, para nenhuma tela ficar mais alta que a outra.
- **Loop sem emenda:** toda faixa de loop fecha no mesmo acorde em que abre.

## 9. Como produzir (três caminhos)

### Caminho A — maquete sintetizada (já existe)
[`trilha-maquete.html`](trilha-maquete.html) toca tudo em Web Audio, sem arquivo nenhum, do mesmo jeito que `src/audio/` faz os sons dos bichos. Serve para Áureo aprovar clima, andamento e melodia antes de gastar com produção. Pode até ir para o jogo como trilha provisória.

### Caminho B — gerar com IA de música (Suno, Udio...)
Prompts em inglês funcionam melhor. **Não coloque nome de jogo nem de compositor**: as ferramentas recusam, e a ideia é ter som próprio. Antes de usar no jogo, confira a licença do plano: planos grátis costumam proibir uso comercial.

- **Tema principal:** `epic fantasy opera overture, children's choir singing playful mock-Latin, soprano solo, timpani rolls, D minor, then sudden comedic break into a bouncy toy march in D major with kazoo, toy piano, glockenspiel and oom-pah tuba, family-friendly, cartoon medieval, instrumental with choir syllables`
- **Aldeia:** `cozy cartoon medieval village loop, recorder melody, pizzicato strings, toy piano, glockenspiel, gentle and sunny, G major, 96 bpm, seamless loop, for kids`
- **Mapa:** `playful suspense march, snare drum, low tuba, humming choir, E minor, 84 bpm, cartoon war planning, light and funny, seamless loop`
- **Batalha:** `comedic epic battle music, operatic children's choir shouting "ha!", fast pizzicato ostinato, timpani, brass fanfare, D minor, 132 bpm, cartoon animals medieval battle, no vocals lyrics, seamless loop`
- **Vitória:** `short triumphant fanfare, choir and brass, glockenspiel sparkle, cartoon, 5 seconds`
- **Derrota:** `short sad trombone "wah wah wah", choir going out of tune, comedic failure jingle, cartoon, 4 seconds`

### Caminho C — compositor
Entregar este documento, a maquete e as artes dos bichos. Pedir **stems separados** (coro, brinquedo, percussão, ária) para a batalha adaptativa funcionar.

## 10. Plano de integração no jogo

A maquete aprovada vira a trilha do jogo sem arquivo de áudio, do mesmo jeito que os sons dos bichos. As receitas de `trilha-maquete.html` são a fonte: notas, andamentos, volumes e timbres passam para o código sem mudar o som.

### 10.1 Arquivos

| Arquivo | O que tem |
|---|---|
| `src/audio/musica.ts` (novo) | Só dados, como `sons.ts`: `MusicaId` (`tema`, `aldeia`, `mapa`, `diplomacia`, `batalha`, `tutorial`), `FimId` (`vitoria`, `derrota`), `MotivoId` (os 6 heróis, por `SpeciesId`), `ToqueId` (`acordo`, `traicao`, `obra`), as seções com notas no formato `"D5:1"` e o `VOLUME_MUSICA` |
| `src/audio/instrumentos.ts` (novo) | Os instrumentos da maquete (coro, soprano, kazoo, flauta, piano de brinquedo, glockenspiel, sino, tuba, metal, trombone, pizzicato, cravo, tímpano, rufo, caixa, galinha, ovelha, uivo, bocejo, bonk, prrt) e o leitor de notas |
| `src/audio/audio.ts` | Ganha o tocador de música: um `GainNode` de música separado do de efeitos, loop agendado no relógio do áudio, camadas da batalha e ducking |
| `src/audio/musica.test.ts` (novo) | Toda nota é válida, todo compasso fecha e as seções de loop têm a mesma duração em todas as partes |
| `src/ui/BotaoSom.tsx` | Vira dois controles: 🎵 Música e 🔊 Efeitos, cada um salvo no aparelho |

### 10.2 API nova em `audio`

```ts
audio.musica(id: MusicaId): void          // troca de faixa com fade de ~0,5 s; repetir o mesmo id não reinicia
audio.pararMusica(): void
audio.intensidade(n: 1 | 2 | 3 | 4): void  // camadas da batalha
audio.fimDeLuta(id: FimId): void           // para a batalha no fim do compasso e toca vitória ou derrota
audio.motivo(heroi: SpeciesId): void       // abaixa a música e toca o motivo
audio.toque(id: ToqueId): void
audio.definirMudoMusica(m: boolean) / audio.musicaMuda / audio.aoMudarMudoMusica  // mesmo padrão do mudo atual
```
Ducking: `audio.especie()` e `audio.efeito()` abaixam a música para ~60% por 0,4 s. O mudo de efeitos não cala a música, e o contrário também.

### 10.3 Onde cada faixa toca

| Momento no jogo | Chamada | Onde no código |
|---|---|---|
| Menu inicial | `musica("tema")` | `MenuInicial.tsx` (montagem) |
| Aba Aldeia | `musica("aldeia")` | `Jogo.tsx`, quando `aba === "aldeia"` |
| Aba Mapa | `musica("mapa")` | `Jogo.tsx`, quando `aba === "mapa"` |
| Aba Diplomacia | `musica("diplomacia")` | `Jogo.tsx`, quando `aba === "diplomacia"` |
| Tutorial aberto | `musica("tutorial")` no lugar da aba | `Tutorial.tsx` / `GuiaDoTutorial` |
| Luta começa | `musica("batalha")` + `intensidade(1)` | `LutaNoTabuleiro.tsx` (montagem) |
| Primeiro golpe | `intensidade(2)` | evento `golpe` em `LutaNoTabuleiro.tsx` |
| Algum herói abaixo de metade da vida | `intensidade(3)` | onde `setVidas` muda |
| Um dos lados com 1 herói de pé | `intensidade(4)` | `dePe("jogador")` ou `dePe("inimigo") === 1` |
| Grito do jogador | `motivo(g.heroi)` | junto de `audio.especie(g.heroi)` em `gritar` |
| Fim da luta | `fimDeLuta(venceu ? "vitoria" : "derrota")` | evento `fim`, no lugar de `efeito("vitoria"/"derrota")` |
| Acordo / traição | `toque("acordo")` / `toque("traicao")` | `TelaDiplomacia.tsx`, junto dos efeitos de hoje |
| Obra pronta | `toque("obra")` | `src/canvas/aldeia.ts`, junto de `efeito("obraPronta")` |
| Festa da temporada | `musica("tema")`, só a marcha | `Festa.tsx` |

Regra: a intensidade só sobe durante a luta. "Pular" chama `fimDeLuta` direto.

### 10.4 Pronto quando

- Todas as linhas de §10.3 tocam no jogo, e as faixas soam como a maquete.
- Trocar de aba não corta a música no meio de uma nota: faz fade.
- Música e efeitos têm botões separados, salvos no aparelho.
- Nada toca antes do primeiro toque, e sem Web Audio nada quebra.
- `bun run test` e `bun run build` passam.

## 11. Técnica das faixas gravadas (fase 2)

- **Formato:** `.ogg` (com `.m4a` para o iPhone), 128–160 kbps, até ~1 MB por loop. Baixar só quando a tela abre, nunca no carregamento inicial. Os stems da batalha tocam juntos, cada um no seu `GainNode`.
- **Navegador:** a música só começa depois do primeiro toque, igual aos efeitos (`ligarNoPrimeiroToque`).

## 12. Para Áureo decidir

1. ~~O "tropeço" de ópera para brinquedo vale para o menu?~~ Aprovado na maquete (22/12/2026): fica no menu.
2. Coro de crianças, coro misto ou coro "de bichos" (vozes com efeito)?
3. O coro canta o latim de bicho, ou só "aaah/ooo"?
4. Caminho de produção: maquete, IA ou compositor? Qual orçamento?
5. Cada vila rival ganha tema próprio já no MVP ou só na fase 2?

## 13. Prompt da thread de integração (Projeto no Claude)

Abra uma conversa nova dentro do Projeto WarBaridade, depois de sincronizar o GitHub ou subir este arquivo, `trilha-maquete.html`, `src/audio/audio.ts`, `src/audio/sons.ts`, `src/ui/LutaNoTabuleiro.tsx`, `src/ui/Jogo.tsx`, `src/ui/BotaoSom.tsx` e o `ESTADO-DO-PROJETO.md` atualizado. Cole:

```
Thread 8 — Trilha sonora no jogo.

Leia ESTADO-DO-PROJETO.md e docs/TRILHA-SONORA.md. A trilha "Ópera de Brinquedo" foi APROVADA como está em docs/trilha-maquete.html: o som no jogo tem que ficar igual ao da maquete (mesmas notas, andamentos, timbres e volumes relativos).

Implemente o plano de TRILHA-SONORA.md §10, em passos pequenos, um commit por passo:
1. src/audio/instrumentos.ts + src/audio/musica.ts (só dados, como sons.ts) portados da maquete, com musica.test.ts (notas válidas, compassos fechando, loops com partes do mesmo tamanho).
2. Tocador de música em src/audio/audio.ts: GainNode de música separado, loop agendado no relógio do áudio, fade ao trocar de faixa, camadas da batalha, ducking quando toca som de bicho, mudo de música separado e salvo no aparelho. Sem Web Audio ou antes do primeiro toque: não faz nada e não dá erro. Testes.
3. Ligar nas telas conforme a tabela de §10.3 (menu, abas, tutorial, luta com intensidade 1–4, grito → motivo do herói, fim de luta, diplomacia, obra pronta, festa) e trocar o BotaoSom por dois controles: 🎵 Música e 🔊 Efeitos.

Não mude regras de jogo nem o GameState. Para cada passo: arquivos completos, o que rodar (bun run test, bun run build), roteiro curto para eu testar ouvindo e o bloco PASSAGEM com o commit sugerido.
```

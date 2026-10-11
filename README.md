# Copa 94 — primeira base jogável com os sprites extraídos

Abra **index.html** no navegador. Não precisa instalar Unity, npm ou qualquer engine. JavaScript e Canvas 2D, sem CDN, analytics, rede externa ou upload dos assets.

## Ajuste de ritmo e animação

A versão atual reduz o deslocamento físico dos jogadores e da bola em **42%**, mantendo teclado, carga do chute e relógio em tempo real. Na mesma medição de um segundo de condução, a distância passou de 147,97 para 85,82 unidades.

Corrida e movimento do juiz usam ciclos visuais completos de 12 frames existentes. A cadência é de **14 fps na corrida normal** (valor conferido no visualizador de sprites), caindo até 8 fps quando o jogador anda devagar. Uma tolerância de 85 ms evita alternância de poses na fronteira entre direções; mudanças de rota maiores giram o corpo **uma direção por vez** (50 ms por passo), em vez de saltar 180° de um frame para o outro.

**Direções e espelhamento:** os bancos originais só têm 5 direções (N, NE, E, SE, S). Jogador: poses paradas 0–4 e 3 conjuntos × 5 direções × 12 frames (5–184: trote, corrida, arrancada, escolhidos pela velocidade). Juiz: 1170–1174 e 1175–1354, no mesmo formato. SW, W e NW são desenhados **espelhados** a partir de SE, E e NE, como fazia o jogo original. O mapeamento anterior evitava espelhar e usava, para a tecla A, um bloco de corrida para a direita, o que parecia corrida de costas. O jogador controlado nunca corre de costas: vira para onde você aponta. Defensores da IA ainda recuam de costas perto do portador (até 170 unidades), tocando o ciclo ao contrário.

**Goleiro:** em pé e de prontidão (627–636) olhando para a bola; mergulho completo 870–874 quando encaixa, ou 870/871 → 822/823 quando não segura; encaixe alto 710–712; segurando a bola 727/737; reposição com arremesso (750–755) ou chute (795–798). Sequências de lado são espelhadas para a esquerda.

**Gol:** as placas logo atrás de cada gol ficaram lisas e escuras para a rede (e a bola dentro dela) aparecer; a bola dentro do gol é desenhada na frente da rede. No gol entra o letreiro animado na parte de baixo da tela: GOOOOOOOOOOOOOOOOOOOOOOOOOL (os O vão se esticando até 24, a fonte diminui para caber) e, embaixo, o nome de quem marcou (o último jogador a tocar na bola; gol contra aparece como GOL CONTRA · NOME) com o time menor abaixo; a torcida explode e a arquibancada pula (faixas dos pixels originais da torcida sobem e descem até 3 px durante a comemoração).

**Juiz:** camisa vermelha, calção preto e meia vermelha. Se um dos times jogar de camisa vermelha, o juiz vai de preto; se um time estiver de vermelho e o outro de preto, ele vai de azul bebê. Como o sprite do juiz usa os mesmos tons de preto para camisa, calção e meia, a separação é feita pela altura de cada pixel no corpo (tronco e canela recoloridos; calção e chuteira mantidos).

**Paletas e atlas:** `scripts/prepare_kits.py` gera `assets/kits.js` (atlas de índices em data URI + 62 paletas originais). A troca reproduz `team-0.png`/`team-1.png` pixel a pixel (0 diferenças em 488.465 pixels opacos) e funciona também abrindo o `index.html` direto.

**Sons:** a demo traz 16 efeitos em Creative VOC; analisados por duração, envelope e periodicidade. SFX11 e SFX12 são **apitos** (tonais, ~2,2 kHz; curto e longo) — no ajuste anterior o SFX12 tinha sido tomado por torcida, por engano. Agora: apito curto em faltas, reposições, gol e saída de bola; apito longo no fim de cada tempo; chute forte SFX13, passe SFX0, domínio/desarme SFX1, trave SFX3, cabeceio SFX14, quique SFX10; o carrinho tem um som próprio de deslize na grama (ruído filtrado com tom descendente), porque os dois "toc" curtos da demo (SFX3 e SFX9) soavam como trave. O mapeamento é por medição, não por tabela do jogo. Não existe torcida gravada na demo (CHANT/CROWD/BOO/MISS/FHORN são da versão completa), então a torcida é sintetizada: três camadas de ruído filtrado com ondulação lenta, mais alta quando a bola chega perto de uma meta. Empacotamento: `scripts/prepare_sounds.cjs` → `assets/sounds.js`.

**Passe travado:** o companheiro marcado (anel tracejado claro e seta branca) continua sendo o alvo até a mira se afastar dele mais de ~57°; C passa exatamente para ele.

**Recepção automática:** depois do passe você passa a controlar quem recebe, e ele corre sozinho para o ponto onde consegue interceptar a bola até você dar um comando novo. A direção que você segurava para mirar não conta como comando (antes ele herdava a tecla e fugia da bola). Medição com 300 passes segurando a mira depois do C: 63% → 100% completados.

**Laterais:** os jogadores voltaram a se mexer nas reposições (antes ficavam congelados). Na lateral, os dois companheiros mais próximos vêm curto para receber, os adversários ficam a 60 unidades do cobrador, o arremesso tem força de lateral e mira companheiros a até ~320 unidades. Medição com 150 laterais: posse mantida 35% → 58%.

**Time espalhado:** com a bola, os companheiros do Brasil abrem mais (largura ×1,35, atacantes ×1,5) e se afastam de quem está a menos de 90 unidades (`SPREAD`). Medição: distância média ao companheiro mais próximo 132 → 150; largura ocupada 480 → 589 (de 680).

**Cabeceio:** bola alta pede o cabeceio com salto (agacha, sobe, cabeceia no ar: 185–199); bola mais baixa (até ~26 de altura) vira peixinho, com impulso, voo e queda (235–248), e o jogador avança um pouco no mergulho sem poder ser guiado. A IA agora também cabeceia bolas altas soltas.

**Lateral:** o cobrador espera com a bola atrás da cabeça (a bola faz parte do desenho, então a bola do jogo fica escondida até a cobrança) e, ao soltar, faz o arremesso e se recupera (370–404, 7 frames por direção).

**Comemoração (4,3 s, estilo FIFA 93):** depois do seu gol, o artilheiro continua controlável: WASD/setas corre comemorando (1579–1590), **Espaço** dá mortal (586–591), **C** faz estrela/pirueta (575–580) e **Z** dança (618–626). Os companheiros correm até ele e comemoram (1538–1590); a câmera segue o artilheiro. Quando o gol é da CPU, o artilheiro corre para a bandeirinha e faz uma acrobacia sozinho. Depois de 4,3 s o jogo volta com a saída de bola. Os quadros de comemoração (1511–1684) traziam na âncora horizontal o deslocamento da animação original; ela é recalculada pelo centro dos pés, então o corpo fica em cima da sombra e do anel, e só os pulos mantêm a altura original.

**Campeão:** a demo não tem o CHAMPS.SPR da versão completa (nem troféu). Ao vencer a final do Draft, a festa é montada com frames originais: o time se junta no meio de campo e alterna mortais, estrelas, dança e braços para o alto (470–499, 1570–1578), sob confete (1696–1700) e balões (1685–1695), com a arquibancada pulando, a torcida no máximo e o letreiro CAMPEÃO! com as suas iniciais. São 7 s; depois aparece a tela de resultado.

**Cartão do juiz:** em **toda falta** o juiz caminha até o infrator; se a falta merece cartão, ele faz o gesto no estilo FIFA 93, com os frames 1155–1159 (braço subindo) e o cartão como sprite separado sobreposto na mesma âncora: 1160–1164 amarelo, 1165–1169 vermelho. Ele segura o cartão erguido por 1,25 s e abaixa; a cobrança só acontece depois. O expulso continua visível até o fim do gesto. Antes, o motor usava 1158/1159 como se fossem "amarelo/vermelho" (são poses do braço sem cartão) e desenhava um retângulo.

**Âncoras com sinal:** as âncoras dos sprites são bytes com sinal (255 = −1, 240 = −16). O motor agora as converte; antes, frames como o 339 (fim de um chute) e partes do cartão eram desenhados 256 px fora do lugar.

A posição de jogadores, bola e câmera é interpolada entre os passos de simulação; a arte continua pixelada, sem misturar pixels ou gerar frames novos. As dimensões dos sprites usam uma única escala, sem arredondar largura e altura separadamente a cada frame. A posição de jogadores, bola e câmera é interpolada entre os passos de simulação; a arte continua pixelada, sem misturar pixels ou gerar frames novos. As dimensões dos sprites usam uma única escala, sem arredondar largura e altura separadamente a cada frame.

**Gramado:** um pouco mais escuro (cerca de 9%, filtro multiplicar recortado na área entre as faixas de placas; ajuste em GRASS_TONE no match.js). Arquibancada e placas mantêm as cores.

**Placas:** 12 patrocinadores em estilo 16 bits: Ypióca, Marlboro, Marabraz, Dolly, Sonda, TIM, 2 Irmãos Borracharia, Tabacaria Império, Espeto's, Shopee, Guaravita e Anuncie Aqui. `scripts/prepare_boards.py` converte os logos de `assets/boards/src` em painéis de 160×32 px com paleta de 16 cores, sem pontilhado (`assets/boards/*.png`), e o jogo amplia sem suavizar. As placas giram: a cada 6 s cada painel passa para o próximo patrocinador (ciclo completo em 72 s; cada fase é montada só quando vai aparecer) com uma transição em 4 passos, e painéis vizinhos mostram marcas diferentes. As placas logo atrás dos gols continuam lisas e escuras para a rede aparecer. Os logos antigos do bitmap continuam escondidos (antes de carregar a arte, aparecem painéis lisos). Uso local e privado.

Confira `VALIDACAO-RITMO.json`. Para repetir os testes desta alteração: `node scripts/check_motion.cjs`. O ajuste central fica em `TUNING` no início de `match.js`.

Se preferir servir por HTTP, com Python instalado:

```powershell
python scripts/serve.py
```

Abra `http://127.0.0.1:4185/`. O servidor atende apenas este computador. O arquivo HTML também foi preparado para abertura offline; o teste interativo desta entrega foi feito por HTTP local.

## Modo de jogo

O jogo tem um único modo: o **Draft** (botão JOGAR ou Enter no menu). O amistoso Brasil × Argentina saiu da interface; a partida silenciosa ao fundo do menu é só cenário (sem placar). O motor ainda sabe jogar o amistoso, porque os testes automáticos usam esse caminho.

## Modo Draft 94

No menu, **MODO DRAFT 94** pede primeiro **três iniciais** (só letras; viram o código do seu time no placar e na festa de campeão). Depois saem **3 cartas de formação sorteadas** entre 4-4-2, 4-3-3, 3-5-2, 4-5-1, 5-3-2 e 3-4-3, cada uma com um mini campo do esquema. A escolhida define as 11 cartas do draft (por exemplo, no 3-5-2: GOL, 3 ZAG, 5 MEI, 2 ATA; linha de 5 usa ALD/ALE; ataque de 3 usa PD/CA/PE) e a posição do seu time em campo; a IA trata como atacantes os jogadores da linha de frente da formação. Os adversários jogam no 4-4-2. A **primeira carta** que você abrir traz só craques daquela posição (três entre os cinco melhores — no ataque aparecem Romário, R. Baggio, Maradona, Stoichkov, Batistuta). Cada carta seguinte mostra **três jogadores da posição, com sorteio puxado para os mais fracos** (jogador 90+ tem 8% do peso de uma carta comum, 85–89 30%, 82–84 65%): em 500 drafts simulados escolhendo sempre a melhor carta, a média do time caiu de 86,2 para 84 e os jogadores 88+ de 3,2 para 1,5 por time (contando a carta de craque). A ideia é começar fraco e reforçar o time no mercado; quem já está no time não volta a aparecer. As cartas mostram o sprite original parado em 3/4 com o uniforme da seleção (paleta original da demo; goleiro com uniforme de goleiro).

Com o time pronto, a Copa tem **7 jogos eliminatórios**: eliminatórias 1, 2 e 3, oitavas, quartas, semifinal e final, com adversários sorteados em faixas de média cada vez mais fortes. Os primeiros adversários são mais fracos, mas **pressionam mais**: um segundo jogador da CPU fecha o seu portador pelo lado do gol, o marcador corre até 12% mais e tenta mais desarmes (pressão 1,0 na eliminatória 1, caindo até 0,3 na final). Medição com um meia parado com a bola: a CPU rouba em 2,1 s com pressão máxima contra 2,8 s sem pressão. Empate vai para **prorrogação com gol de ouro** (1 minuto) e, se continuar, **disputa de pênaltis jogável**: 5 cobranças alternadas (encerra antes se não der mais para alcançar) e depois alternadas até alguém errar. Você mira com W/S e bate com espaço; nas cobranças da CPU, segure W/S para escolher o lado do seu goleiro (sem escolha ele adivinha). Placar com quadradinhos verde/vermelho no canto. **Moedas e mercado:** cada gol vale **3 moedas** (ícone de moeda em pixel art). A tela de fim de jogo mostra o ganho (gols × 3) e o saldo antes → depois. Entre os jogos, clicar numa carta do seu time abre o **mercado da posição**: o jogador atual e três cartas com preço pela nota (Romário 96 = 12, nota 94 = 11, 90 = 9, 85 = 7, 80 = 4, 76 = 2); às vezes uma delas é um craque. Carta que você não pode pagar fica em vermelho com "FALTA X" e não é comprada. Comprar substitui o atual (sem reembolso); re-sortear as três cartas custa 1 moeda. As cartas do mercado ficam fixas por fase e posição até você comprar ou re-sortear. Perdeu, está fora; venceu a final, campeão. **Cada run é uma run:** nada é salvo. Abrir o Draft sempre começa uma Copa nova; sair para o menu (ou fechar a página) encerra a run, com time e moedas.

26 seleções com escalações aproximadas e notas nossas (60–99). **Copa de 1994 (15):** Brasil, Argentina, Itália, Alemanha, Holanda, Romênia, Bulgária, Suécia, Colômbia, Espanha, Nigéria, México, EUA, Bélgica e Irlanda. **Copa de 1998 (11):** França (Zidane, Barthez, Desailly, Thuram, Henry), Brasil 98 (Ronaldo, Rivaldo, Roberto Carlos, Cafu), Croácia (Suker, Boban, Prosinecki), Holanda 98 (Bergkamp, Kluivert, Davids, Seedorf), Argentina 98 (Batistuta, Verón, Ortega, Zanetti), Itália 98 (Del Piero, Vieri, Maldini, Nesta), Inglaterra (Shearer, Owen, Beckham, Seaman), Alemanha 98 (Bierhoff, Klinsmann), Dinamarca (Schmeichel e os Laudrup), Chile (Salas, Zamorano) e Paraguai (Chilavert, Gamarra). Uniformes de 98 adaptados das paletas originais: França !A5S (azul-marinho), Croácia !A3Y (vermelho/branco), Inglaterra !A2E (branco/azul), Dinamarca !A3L (vermelho/branco), Chile !A3S, Paraguai !A3W; Brasil, Argentina, Itália, Holanda e Alemanha de 98 usam os mesmos de 94. Quem jogou as duas Copas (Bebeto, Batistuta, Maldini, Bergkamp...) só pode ser escolhido uma vez. As faixas de adversários se ajustam ao número de seleções.

**Mercado sem dicas:** o jogo não sugere trocas. Depois de cada vitória, o hub abre com um modal curto explicando que dá para trocar jogadores clicando numa carta do time, quanto vale cada gol e quanto custa re-sortear (com a opção "não mostrar de novo nesta Copa"); ele nunca indica quem comprar. Depois de cada jogo, o hub mostra só o saldo e o placar; quem quiser reforçar clica numa carta do próprio time e vê as três cartas do mercado daquela posição (com preço e o que pode ou não pagar). A mesma pessoa nunca aparece duas vezes num conjunto de cartas (versões de 94 e 98).

**Contratação:** ao comprar um jogador no mercado (só entre os jogos; a montagem do time não tem animação), entra uma tela própria com fundo preto desfocado: a carta gira e abre, e o jogador comemora no uniforme do seu time por 4,3 s com frames originais (braços para o alto 488–499, estrela 575–580, mortal 586–591, dança 618–626), com CONTRATADO!, nota, seleção, preço e posição. Clique, Enter ou Espaço encerram antes.

## Controles

| Tecla | Com posse | Sem posse |
|---|---|---|
| WASD ou setas | Condução, direção do passe/chute | Movimento relativo à tela |
| C | Passe ao companheiro na direção indicada | Trocar o jogador |
| Espaço | Segurar e soltar para chutar | Carrinho; cabeceio se a bola alta estiver próxima |
| Z | Lançamento por cima; **cruzamento** quando está aberto perto da linha de fundo | Investida e desarme em pé; **um-dois** se apertado logo após o seu passe |
| Shift | Aceleração com gasto de fôlego; **dois toques rápidos = arrancada** (empurra a bola à frente) | Aceleração com gasto de fôlego |
| P / Esc | Pausar (menu: Continuar / Sair para o menu; no Draft, "Abandonar Copa" pede um segundo clique) | Idem |

**Controle em campo:**
- **Chute com efeito:** segurar ←/→ (ou a direção lateral ao chute) na hora de bater faz a bola curvar; mexer a direção nos 0,3 s seguintes aumenta a curva (aftertouch, limitado). A CPU também chuta com um pouco de efeito.
- **Um-dois:** depois de um passe com C, aperte Z enquanto a bola viaja. Quem tocou dispara para o espaço e o companheiro devolve de primeira ("TABELA"); você volta a controlar o primeiro.
- **Cruzamento:** com a bola aberta (longe do meio) e a menos de 240 do gol, Z cruza para a área mirando o companheiro mais central; os atacantes atacam primeira trave, segunda trave e marca do pênalti. A CPU cruza também.
- **Seu goleiro com a bola:** ao segurar a bola, ele passa a ser seu. C rola curto para um companheiro, Z ou espaço chuta longe (mirando com as setas para frente). Ele não sai da área e tem 6 s para repor, senão a reposição é automática.
- **Goleiro saindo no mano a mano:** quando o atacante entra sozinho na área, o goleiro (dos dois lados) fecha o ângulo e tenta abafar; a chance depende das notas ("SAIU BEM!").
- **Proteção:** conduzindo devagar, o corpo cobre um ângulo maior da bola e fica mais difícil desarmar.

**Regras e elenco:**
- **Lei da vantagem:** falta sem cartão, fora da área, em que o time que sofreu fica com a bola por perto: o jogo segue ("VANTAGEM"). Se perder a posse em até 2 s, o juiz volta e marca a falta.
- **Bandeirinhas:** dois assistentes (um em cada lateral, cada um cobrindo meio campo) acompanham a linha do impedimento (penúltimo defensor ou a bola). No impedimento, o do lado da jogada levanta a bandeira (mesmos frames do gesto de cartão do juiz, com o cartão amarelo como bandeira).
- **Cansaço:** cada jogador tem fôlego que cai com a corrida (≈30% numa partida, mais com Shift). Cansado corre até ~11% mais devagar e chuta um pouco mais fraco. No Draft o fôlego passa de um jogo para o outro, com +20% de recuperação entre jogos; a barra aparece nas cartas.
- **Banco e substituições:** ao fechar o time, o Draft sorteia 3 reservas (zagueiro, meia, atacante, notas 76–83). No mercado, a seção "DO BANCO · GRÁTIS" troca titular e reserva. Na partida, a pausa mostra as substituições: escolha quem sai e quem entra (até 3; quem sai não volta).

**Profundidade no Draft:**
- **Atributos:** cada jogador tem VEL, CHU, PAS e DES, calculados da nota + posição + uma variação fixa por nome (o mesmo jogador tem sempre os mesmos números). Aparecem nas cartas da escolha e do mercado. No jogo: VEL muda a velocidade, CHU a força e a precisão do chute, PAS a precisão do passe (nota baixa erra um pouco o ponto) e DES o alcance do desarme (±15%). Os adversários também usam atributos.
- **Química:** 3+ jogadores da mesma seleção dão +1 de nota a eles (5+ dão +2); 8+ da mesma Copa (94 ou 98) dão +1 a esses. Máximo +3 por jogador. O hub mostra a química ativa.
- **Cartões e lesões entre jogos:** vermelho suspende o próximo jogo; dois amarelos em jogos diferentes também. Em falta, o atingido tem 6% de chance de se lesionar (perde fôlego, corre ~6% mais devagar) e fica fora 1 jogo (30% de chance de 2). As cartas mostram SUSPENSO, LESIONADO ou 1 AMARELO, e o hub avisa quem entra no lugar (o reserva da mesma posição, senão qualquer reserva disponível; sem reserva, o titular joga).
- **Tática** (hub): pressão alta (linha 55 mais à frente e um segundo jogador pressiona), normal ou recuado (linha 60 atrás, só pressiona no seu campo); ataque pelas pontas, equilibrado ou pelo meio (largura do time com a bola).
- **Modificador da Copa:** um por run, sorteado no início e mostrado no hub: CHUVA (bola corre mais no chão, com chuva na tela), GOLEIRO ILUMINADO (seu goleiro alcança 15% mais e reage 20% mais rápido), CALOR (fôlego cai 40% mais rápido para todos), ARTILHEIRO (gol vale 4 moedas) ou TORCIDA A FAVOR (seu time corre 3% mais).

Uma carga curta produz um chute rasteiro. Uma carga maior aumenta força e altura. A seta amarela identifica o jogador ativo; a marca pontilhada indica o companheiro sugerido para o passe. Após o passe, você controla o destinatário. Cobranças do Brasil aguardam C/espaço; após oito segundos, há cobrança automática.

## Desarme em pé e goleiros

Sem posse, **Z** faz uma investida curta para alcançar a bola. O contato tem alcance de 30 unidades de campo e precisa estar na frente do pé; o corpo do adversário bloqueia tentativas pelas costas. Há um intervalo de aproximadamente 0,72 s entre tentativas no ritmo atual. Encostar no adversário não tira automaticamente a bola. A IA também usa investidas em pé. Com posse, Z continua lançando.

Espaço continua sendo carrinho. A regra agora avalia contato na bola antes do corpo: um carrinho pela frente que alcance a bola pode ser limpo; uma entrada no corpo antes da bola pode causar falta. A investida em pé não usa essa penalização de carrinho. Não é possível desarmar um goleiro que já esteja segurando a bola.

**Mira e goleiro (ajuste de 11/10):** ao chutar, segure W/S (ou ↑/↓) para mandar a bola ao canto, perto da trave; sem mira, o chute vai para o lado mais longe do goleiro, porém mais perto do meio. Chute forte espalha mais e pode sair ou bater na trave. O goleiro adversário leva 0,24 s para reagir ao chute, mergulha mais devagar (140) e alcança menos (15); o goleiro do Brasil mantém reação rápida (0,08 s), mergulho 175 e alcance 22 (`OWN_KEEPER`). A IA chuta com menos precisão (`SHOOTING`). Medição local (600 chutes, atacante sozinho contra o goleiro, 120–350 unidades da meta): seus chutes passaram de 26% para 46% de gols (49% mirando o canto, 40% sem mirar); a IA contra o seu goleiro ficou em 28%. Antes, mirar não fazia diferença. **Microajuste:** com o goleiro se posicionando como no jogo, ele se deslocava demais para o lado do chutador (até a trave) e o chute para o lado oposto entrava fácil (61% da entrada da área). Agora o goleiro adversário fica mais perto do centro (fator 0,25 da posição do chutador, no máximo 21 unidades do meio), reage em 0,20 s e alcança 16 no mergulho. Medição com o goleiro posicionado antes do chute: entrada da área 61% → 46% (mirando o canto 52%, sem mira 33%); diagonal saindo da lateral 29% → 20% (de ângulo fechado, mirar o canto erra o gol com frequência). O goleiro do Brasil não mudou.

O goleiro se desloca mais devagar e alcança uma região menor. Em chutes adversários que ele alcance, com velocidade acima de 140 unidades de simulação, há **18–35% de chance de falha**, conforme força e distância lateral. Entre as defesas bem-sucedidas, **75–85% dão rebote**. Essa chance não significa uma porcentagem de gols: a bola continua seguindo a física e ainda precisa cruzar a linha dentro da meta.

A decisão é tomada uma vez por chute e por goleiro. Uma falha não recebe novo sorteio a cada frame. Bola lenta, passe para trás e recuperação de uma bola já desviada são tratados como recolhimento normal. O rebote volta para o campo com velocidade moderada e pode ser disputado rapidamente pelos jogadores.

Parâmetros: `DEFENSE` e `keeperRates()` em `match.js`. Testes reproduzíveis: `node scripts/check_defense.cjs`, com relatório em `VALIDACAO-DESARME-GOLEIRO.json`.

## Implementado

- Brasil × Argentina, 11 contra 11, escalações inspiradas em 1994.
- Sprites originais extraídos, com pixels, dimensões, transparência e âncoras preservados. Lado esquerdo espelhado a partir do direito, como no original; nenhum frame redesenhado.
- Gramado e linhas originais de FIELD.PCX; placas de patrocinadores em 16 bits (giratórias) sobre as faixas antigas. Arquibancada recomposta com CROWD.SPR porque o bitmap também contém bandas de recursos/letras fora da superfície de jogo.
- Bola, redes, jogadores, goleiros e juiz provenientes dos arquivos extraídos da demo.
- Uniformes derivados por substituição explícita de paleta: amarelo/azul para o Brasil e branco/celeste/short preto para a Argentina. Não são novos sprites desenhados nem uma reprodução autenticada dos uniformes CBF/AFA de 1994.
- Física em passos fixos de 120 Hz com ritmo reduzido, posições interpoladas, câmera suavizada, aceleração/frenagem, domínio amortecido, passes direcionais com antecipação, lançamentos e cabeceios contextuais.
- IA de circulação, apoio, pressão, retorno defensivo e goleiros; goleiro pode segurar ou espalmar e repor a bola.
- Traves e travessão, gol validado ao cruzar a linha dentro da abertura, rede em movimento, placar e reinício sem contar gols repetidos.
- Juiz acompanhando a jogada, faltas, amarelo, segundo amarelo/vermelho e pênalti por falta na área.
- Laterais, escanteios, tiros de meta, faltas diretas e impedimento simplificado na recepção do passe.
- Dois tempos de dois minutos reais, troca de lados, estatísticas, pausa, revanche, som sintetizado e tela cheia.

## Limites desta versão

Esta é uma **recriação com motor novo**, não emulação nem port do código original de FIFA. O comportamento foi implementado de forma independente e ainda precisa de ajuste pelo uso. As tabelas de sequência/animação e tempos nativos continuam não recuperados: as ações usam uma seleção visual dos frames existentes. As poses de desarme, chute, goleiro e comemoração são aproximadas no mapeamento, não frames inventados.

O impedimento é simplificado: considera posição no lançamento e participa quando recebe a bola. Não implementa todas as situações de interferência, rebotes ou vantagem. A arbitragem não marca falta de mão. Não há campeonatos, gamepad ou controle touch. Jogar em celular exige teclado externo. O desenho da camiseta argentina não ganha novas listras: é uma adaptação cromática da arte original.

O FIFA original não foi executado e não houve comparação lado a lado da física. Portanto, não há alegação de jogabilidade idêntica. Esta base serve para iterarmos os controles e depois trocarmos arte, estádio, times e regras.

## Versão e deploy

A versão aparece na home (abaixo do JOGAR) e no rodapé. Ela vem de `window.COPA94_VERSION` no fim do `index.html`: suba o número a cada deploy (1.0.1 → 1.0.2 para ajustes, 1.1.0 para novidades). Cada push na `main` publica em https://copa-94.vercel.app.

## Arquivos e proveniência

- `match.js`: motor de física, controles, IA, arbitragem, renderização e áudio.
- `boards.js`: placas de patrocinadores em perspectiva, giratórias (arte em `assets/boards`, gerada por `scripts/prepare_boards.py`).
- `assets/team-0.png`, `assets/team-1.png`: 1.861 registros reais de SHAPES por atlas, nas duas paletas de uniforme. Só uma parte é usada nas ações atuais.
- `assets/sprites.js`: coordenadas, dimensões, âncoras, offsets e SHA256 de cada registro original; paletas derivadas explícitas.
- `assets/field.png`: campo e placas preservados, arquibancada recomposta conforme descrito acima.
- `scripts/prepare_assets.py`: reprodução do empacotamento a partir do diretório irmão `fifa-sprites` (requer Pillow).
- `scripts/validate_assets.py`: verifica cada recorte/pixel/alpha/âncora dos dois atlas contra os índices e máscaras extraídos e a paleta declarada; compara os pixels do campo jogável.
- `VALIDACAO-ASSETS.json` e `VALIDACAO-JOGO.md`: evidências e limitações dos testes.

Origem: demo DOS `fifanew.zip`, SHA256 `fd2207324e241a5941ce3c2e1ca3627ab9fdaf891c160dbdc09a9cef0cff1915`. Documentação de referência: [DOS Days](https://www.dosdays.co.uk/topics/Games/game_fifa.php). O relatório completo da extração permanece em `../fifa-sprites/RELATORIO.md`.

Tudo foi mantido local. Os recursos da EA permanecem material proprietário; este pacote não foi publicado nem disponibilizado em hospedagem pública. A extração original e o protótipo anterior foram preservados.

# Validação desta primeira base

## Revisão de desarmes e goleiros

`scripts/check_defense.cjs` passou: Z inicia investida sem carrinho; desarme frontal limpa a bola sem falta; proximidade sem ação não rouba posse; corpo protege a bola em tentativas pelas costas; investida fora de alcance falha; cooldown impede spam; carrinho na bola primeiro é limpo; carrinho no corpo primeiro dá falta; pausa bloqueia ações.

Também foram verificados separadamente falha, rebote e bola segurada. Uma segunda tentativa de defesa no mesmo chute falhado não sorteia outro resultado. O rebote mantém a bola livre e aponta de volta para o campo. A integração pela função normal de física também foi testada: uma falha não é sorteada novamente, um chute central só marca após cruzar a linha e uma defesa pode gerar bola solta para disputa. Em 10.000 amostras do modelo de probabilidade para um chute de velocidade 600 sem deslocamento lateral, saíram 2.468 falhas, 6.045 rebotes e 1.487 bolas seguradas, próximos das probabilidades calculadas. Isso é uma amostragem da função de decisão, não 10.000 partidas nem uma porcentagem garantida de gols.

Os testes de partida completa e de ritmo foram repetidos e passaram. O fator físico permanece em 0,58; os sprites, a escala e as placas foram preservados. O relatório específico é `VALIDACAO-DESARME-GOLEIRO.json`.

No navegador local, a tecla Z sem posse iniciou a investida (contador de tentativas 1, pose em pé, sem falta), e C continuou gerando passe com recepção. Os novos controles e as instruções foram conferidos; nenhum erro/aviso apareceu no console. Captura: `desarme-e-goleiro-verificados.jpg`. Os resultados espaciais de desarme e os percentuais do goleiro foram verificados pelos testes acima, não inferidos da imagem.

## Revisão de ritmo e placas

Os testes do motor foram repetidos após a redução do ritmo e continuaram passando. O teste adicional `scripts/check_motion.cjs` confirmou: condução de 85,82 unidades em um segundo contra 147,97 anteriormente; fator físico 0,58; oito mudanças de frame na condução medida contra dez antes; ciclos de 12 frames; todos os índices usados existem; mudança de direção curta não provoca alternância de poses; interpolação de posição produz os pontos intermediários esperados. Veja `VALIDACAO-RITMO.json`.

Essas medições são de comportamento do motor em um cenário isolado, não uma medição de FPS ou fluidez perceptiva em todos os aparelhos. A revisão mantém entrada/relógio em tempo real e arte nearest-neighbor; apenas o andamento físico usa o fator reduzido.

As placas são uma camada de canvas própria; os PNGs extraídos não foram editados. A verificação visual no navegador local mostra os novos painéis no estádio. A nova captura é `ritmo-e-placas-verificados.jpg`. As associações de animação continuam sendo visuais, sem alegação de tabelas nativas recuperadas.

## Testes automáticos do motor

Executados com Node.js, simulando os eventos de teclado e a API do DOM/Canvas; não substituem teste visual. Rode novamente:

```powershell
node scripts/check_game.cjs
```

Todos passaram: carregamento; 22 jogadores; WASD relativo à tela; domínio; passe com recepção e incremento de passe completo; chute carregado; pausa/continuação; gol único e saída após gol; desvio na trave/travessão; lateral; escanteio; tiro de meta; falta na área/pênalti; amarelo; segundo amarelo/vermelho; impedimento na recepção; carrinho que ganha a bola sem falta; defesa do goleiro; dois tempos até o fim; revanche zerando placar/cartões. Posições dos jogadores e da bola foram verificadas durante toda a simulação, sem NaN ou infinito.

A partida completa é **não assistida**: o jogador humano recebe posse, mas não segue jogando. O placar da simulação não é uma medida de equilíbrio/dificuldade. O ajuste de sensação e equilíbrio ainda depende de experimentar a partida com o usuário.

## Assets

`scripts/validate_assets.py` aprovou **3.722 recortes** (1.861 registros em cada paleta), comparando todos os pixels RGBA, máscara, dimensão, âncora e hash do registro original. A superfície do campo também foi comparada ao PNG de origem, sem alterações nos pixels da área jogável. Confira `VALIDACAO-ASSETS.json`.

## Navegador real

Testado no navegador interno por `http://127.0.0.1:4185/`:

- Carregamento dos atlas/campo e início da partida, sem erro de JavaScript.
- Teclado WASD mantido pressionado e troca de jogador.
- Passe C seguido de domínio: contador de passes 1, completos 1, posse de Bebeto.
- Espaço: contador de chutes 1 e bola livre após a soltura.
- Partida em andamento com evento de falta/reposição e gol da Argentina observado no placar.
- Câmera próxima e ampla, pausa/continuar, dimensões do canvas sem deformação.
- Inspeção visual do campo, redes, juiz, jogador selecionado, HUD e arquibancada recomposta.
- Nenhum aviso/erro registrado no console na verificação.

O screenshot da partida é `partida-verificada.jpg`. A abertura por `file://` foi preparada sem fetch/CDN, mas não validada interativamente nesta execução devido à restrição do navegador de teste. O teste gráfico foi feito em desktop; controles touch não estão implementados.

## O que esta validação não prova

Não confirma sequências nativas de animação, exatidão da física do FIFA, fidelidade DAC em emulador ou equivalência integral de arbitragem. Não autentica os uniformes de 1994. É um motor novo, com regras simplificadas e uniformes adaptados, usando os desenhos realmente recuperados.

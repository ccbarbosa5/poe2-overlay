# Desenho do app (22/12/2026)

**Objetivo:** responder "este item é melhor que o meu?" com um Ctrl+C, para quem não quer configurar nada.

**Não é objetivo:** automatizar o jogo, ler memória, montar builds ou avaliar preço.

## Caminhos avaliados
1. **Electron com o motor do PoB2 embutido (escolhido).** Um instalador só, sem Python ou Node; tela em HTML; atualização pelo GitHub. Custo: arquivo maior.
2. Empacotar o overlay atual (Python + Node). Menos mudança, mas dois runtimes e alertas de antivírus mais comuns.
3. Site. Sem instalação, mas não aparece sobre o jogo.

## Partes
- `app/motor/`: PoB2 sem interface em um processo separado (LuaJIT chamado por koffi). Uma linha JSON por pedido.
- `app/nucleo/`: importação da build, comparação e veredito. Não depende do Electron, então é testável.
- `app/principal.mjs`: janelas, bandeja, área de transferência e configurações.
- `app/telas/`: início e overlay.
- `recursos/pob/`: cópia reduzida do PoB2, gerada por `npm run motor` (fora do Git), sem imagens nem fontes.

## Visual e opções (0.2.0)
- `telas/veredito.js` desenha o veredito no jogo e na prévia das opções: os dois são sempre iguais.
- `nucleo/detalhes.mjs` lista o que pode aparecer e os três níveis. O padrão é o mais simples; só entram status que o item muda.
- `nucleo/guia.mjs` lê a build guia. Ela só gera avisos e nunca entra na conta.
- A relíquia do fundo é um vídeo gerado por `arte/reliquia.js` (three.js). Ele pausa quando a janela perde o foco e não toca se o Windows reduz animações.

## Novidades da 0.3.0

- `app/nucleo/atalho.mjs`: atalho próprio, preso só enquanto o jogo está na frente.
- `app/nucleo/posicao.mjs`: lugar do veredito, guardado em relação à tela.
- `app/telas/arte/`: retratos das classes e pinturas dos itens, próprios do app.
- Build guia em formato de inventário; o motor informa o tipo de cada base (`tipos`).
- Item já equipado é reconhecido pelas linhas; arma se compara com arma, e tirar o escudo é uma opção à parte.
- A página do personagem no poe.ninja é só aberta no navegador; o app não busca dados nela.

## Novidades da 0.4.0
- `app/nucleo/comparar.mjs`: mede cada item da guia, um por vez, no personagem de hoje. O melhor anel escolhe o dedo primeiro. "Depende" é quando falta atributo ou quando um lado perde mais de 1%.
- `app/nucleo/jogo.mjs`: nome do personagem pelo `Client.txt`, casando classe e nível com a build. Sem certeza, fica o nome da ascendência. Nome escrito pela pessoa sempre vale.
- "Equipei este item" (Alt+E ou botão): o motor põe o item na build guardada pelo app (`personagem.xml`). O arquivo do Path of Building da pessoa nunca é alterado; se ele for salvo depois, vale o arquivo. Desfaz com o mesmo atalho.
- Builds de versões antigas da árvore, segundo e terceiro conjunto de armas.

## Regras
- **Qualquer build:** o dano medido é o da habilidade principal do personagem ou a soma dos lacaios, o que for maior. A pessoa pode trocar.
- **Conexão:** a pessoa cola um link/código de build (o app não captura sozinho), ou build salva no PoB2 do PC (acompanha o arquivo).
- **Login da GGG:** só depois de o app ter registro próprio. O login do PoB2 usa a identidade "Path of Building" e não será reaproveitado.
- **Privacidade:** os dados ficam no PC. A internet é usada para baixar o link que a pessoa colou e checar versão nova.
- Sem atalho próprio, o app só lê a área de transferência e não envia teclas. Com atalho próprio, envia um Ctrl+C por aperto, só com o jogo na frente.
- O que o motor não calcula vira aviso, nunca um número inventado.

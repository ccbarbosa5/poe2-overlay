# PoE2 Overlay

Copie um item no Path of Exile 2 com **Ctrl+C** e veja na hora se vale a pena trocar o seu.

- Funciona com qualquer classe, com o jogo em português ou inglês.
- Mostra o que muda no **dano** e na **sobrevivência** do seu personagem.
- Não precisa instalar mais nada.

## Como usar
1. Baixe o instalador em [Releases](https://github.com/ccbarbosa5/poe2-overlay/releases/latest) e abra. Se o Windows mostrar "O Windows protegeu o computador", é porque o app não tem assinatura digital: clique em **Mais informações** e em **Executar assim mesmo**.
2. Conecte seu personagem: abra a página dele no [poe.ninja](https://poe.ninja/poe2/builds) e clique no botão que copia o código do Path of Building. Cole o código no app e clique em **Conectar**.
3. No jogo, em modo **janela sem bordas**, passe o mouse em um item e aperte **Ctrl+C**.

Trocou de equipamento? Clique em **Atualizar personagem** e cole o código novo. Quem usa o Path of Building (PoE2) pode escolher a build salva: o app acompanha o arquivo.

O app procura versões novas sozinho. Em **Ajustes**, o botão **Atualizar agora** aparece quando há uma pronta.

## Limites
- O personagem precisa aparecer no poe.ninja. Se não aparecer, use o Path of Building.
- O app mede uma habilidade principal por vez, ou a soma dos lacaios. Confira em **Ajustes** se a escolhida é a sua.
- O código da build não diz qual é o seu Spectre. Se você usa um, escolha em **Ajustes**.
- Não avalia o preço do item.
- Atributo que o cálculo não conhece vira aviso.

## Privacidade
Seu personagem fica no seu computador. O app lê o que você copia para reconhecer itens, e não envia isso a ninguém. A internet só é usada para abrir um link de build que você colar e para procurar versão nova. Ele não lê a memória do jogo e não envia teclas ou cliques.

## Desenvolvimento
Requer Node 24 e o Path of Building Community (PoE2) instalado, de onde o motor é copiado.

```
npm install
npm run motor
npm test
npm start
npm run dist
```

O cálculo usa o [Path of Building Community (PoE2)](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2). Veja [LICENCAS.md](LICENCAS.md). Este projeto não é afiliado à Grinding Gear Games.

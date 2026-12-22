# PoE2 Overlay

Copie um item no Path of Exile 2 com **Ctrl+C** e veja na hora se vale a pena trocar o seu.

- Funciona com qualquer classe, com o jogo em português ou inglês.
- Mostra o que muda no **dano** e na **sobrevivência** do seu personagem.
- Simples por padrão. Em **Item info** você escolhe o que aparece: vida, resistências, armadura, maior golpe que você aguenta, crítico, regeneração e mais.
- Aceita uma **build guia** (arquivo `.build`, link ou código) e avisa quando um item combina com ela. A aba **Comparar** mede cada item da guia no seu personagem e mostra o que melhorar primeiro.
- Não precisa instalar mais nada. O app abre em inglês; o português fica no seletor de idioma no alto da primeira tela.

## Como usar
1. Baixe o instalador em [Releases](https://github.com/ccbarbosa5/poe2-overlay/releases/latest) e abra. Se o Windows mostrar "O Windows protegeu o computador", é porque o app não tem assinatura digital: clique em **Mais informações** e em **Executar assim mesmo**.
2. Conecte seu personagem. O app mostra o passo a passo de três formas: [poe.ninja](https://poe.ninja/account) (entre com a sua conta do Path of Exile no site, abra **POE 2 Characters**, clique no seu personagem e copie o código), Path of Building 2 ou um link ou código que você já tem.
3. No jogo, em modo **janela sem bordas**, passe o mouse em um item e aperte **Ctrl+C**. Prefere outra tecla? Troque em **Ajustes**.

**Equipou o item que acabou de olhar?** Aperte **Alt+E** no jogo (ou clique em **Equipei este item** no app). Os próximos itens já são comparados com ele, sem salvar o personagem de novo. Apertar outra vez desfaz. O atalho pode ser trocado em **Ajustes**.

**Subiu de nível, mudou passivas ou gemas?** Isso o atalho não pega: clique em **Atualizar equipamento**. Se você colar uma vez o link da página do seu personagem no poe.ninja, esse botão passa a abrir direto nela.

O veredito está atrapalhando a tela? Em **Ajustes**, clique em **Mover** e arraste para onde quiser.

Para usar outro personagem, clique em **Trocar de personagem**. Quem usa o Path of Building (PoE2) pode escolher a build salva: o app acompanha o arquivo.

O app procura versões novas sozinho. Em **Ajustes**, o botão **Atualizar agora** aparece quando há uma pronta.

## Limites
- A lista pública do poe.ninja só mostra personagens de nível alto. Abaixo disso, conecte sua conta no site: o personagem aparece no seu perfil, que começa público e pode ser mudado nas configurações de lá. Se preferir não conectar, use o Path of Building.
- O app mede uma habilidade principal por vez, ou a soma dos lacaios. Confira em **Personagem** se a escolhida é a sua.
- O código da build não diz qual é o seu Spectre. Se você usa um, escolha em **Personagem**.
- A build guia não substitui o personagem: os itens são sempre comparados com o que você usa hoje.
- A aba **Comparar** mede um item por vez, só equipamento: não compara passivas nem gemas. Item único da guia é medido com valores médios.
- Não avalia o preço do item.
- Atributo que o cálculo não conhece vira aviso.

## Privacidade
O nome do personagem vem do registro que o próprio jogo grava (`logs/Client.txt`). O app usa só as linhas de nível para achar o nome, no seu computador, e não guarda mais nada desse arquivo.

Seu personagem fica no seu computador. O app lê o que você copia para reconhecer itens, e não envia isso a ninguém. A internet só é usada para abrir um link de build que você colar e para procurar versão nova. Ele não lê a memória do jogo e não clica em nada. Só se você escolher um atalho próprio, o app envia **um Ctrl+C ao jogo a cada aperto seu**, com o jogo na frente, e deixa de acompanhar a área de transferência. Sem atalho próprio, ele não envia tecla nenhuma. O atalho **Equipei este item** só avisa o app: nada vai para o jogo.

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

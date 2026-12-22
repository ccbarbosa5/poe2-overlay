// Todos os textos do app, em portugues e ingles.
const pt = {
  encaixe: { 'Weapon 1': 'a arma', 'Weapon 2': 'a mão secundária', Helmet: 'o capacete', 'Body Armour': 'o peitoral', Gloves: 'as luvas', Boots: 'as botas', Amulet: 'o amuleto', 'Ring 1': 'o anel 1', 'Ring 2': 'o anel 2', 'Ring 3': 'o anel 3', Belt: 'o cinto', joia: 'uma joia' },
  attr: { Str: 'Força', Dex: 'Destreza', Int: 'Inteligência' }, res: { FireResist: 'Fogo', ColdResist: 'Frio', LightningResist: 'Raio', ChaosResist: 'Caos' },
  troque: x => `Troque ${x}`, livre: 'Pode usar: o encaixe está vazio', naoTroque: x => `Não troque ${x}`, pelaDefesa: x => `Troque ${x}, pela defesa`, peloDano: x => `Troque ${x}, pelo dano`, tantoFaz: 'Tanto faz',
  soDano: 'Só se quiser mais dano', soDefesa: 'Só se quiser mais defesa', corrigir: 'Só se corrigir a resistência', aindaNao: 'Bom, mas você ainda não pode usar',
  falta: (n, a) => `Faltam ${n} de ${a}`, faltaSpirit: 'Falta Spirit', nivel: n => `Só no nível ${n}`, resCai: (r, v) => `Resistência a ${r} cai para ${v}%`,
  incompleto: 'Parte do item ficou fora da conta', oculto: 'Item não identificado: os atributos estão ocultos', semDano: 'Não consegui medir o dano desta build, só a defesa',
  semEncaixe: 'Isto não é um equipamento', semEncaixeSub: 'Copie uma arma, armadura, anel, amuleto, cinto ou joia.', nada: 'Não consegui avaliar', equipado: 'Este já é o seu item',
  dano: 'Dano', defesa: 'Sobrevivência', noLugar: 'No lugar de', calculando: 'Calculando...', vida: 'Vida', es: 'Energy Shield',
  erros: { VAZIO: 'Cole o link ou o código do personagem.', POE1: 'Este código é do Path of Exile 1. Preciso de um do PoE 2.', CODIGO_INVALIDO: 'Isto não parece um código de build completo. Copie de novo.', LINK_DESCONHECIDO: 'Não conheço este link. No poe.ninja, use o botão de copiar o código do Path of Building.',
    SEM_INTERNET: 'Não consegui acessar o site. Confira a internet.', LINK_NAO_EXISTE: 'Este link não existe mais.', SITE_RECUSOU: 'O site recusou o pedido. Tente de novo em um minuto.', SEM_BUILD: 'Conecte seu personagem primeiro.',
    ITEM_DESCONHECIDO: 'Não reconheci este item.', IDIOMA: 'Use o jogo em português ou inglês.', MOTOR: 'O cálculo parou. Tente de novo.', ARQUIVO: 'O arquivo desta build não está mais no lugar.', ATALHO: 'Este atalho já está em uso por outro programa.' },
  ui: { conecte: 'Conecte seu personagem', conecteSub: 'Leva um minuto e só precisa repetir quando você trocar de equipamento.', abrir: 'Abrir o poe.ninja', p1: 'Abra o seu personagem no poe.ninja', p2: 'Clique no botão de copiar, ao lado de "Import code for Path of Building"', p3: 'Cole o código aqui', dica: 'Clique no campo e aperte Ctrl+V',
    outros: 'Outras formas', colarBotao: 'Conectar', pob: 'Build salva no Path of Building deste PC', pobSub: 'Atualiza sozinho quando você salvar no PoB2.', pobNada: 'Nenhuma build do PoB2 encontrada neste PC.', arquivo: 'Escolher arquivo', cancelar: 'Voltar',
    pronto: 'Tudo pronto', prontoSub: 'No jogo, passe o mouse em um item e aperte Ctrl+C.', nivel: 'Nível', dano: 'Dano', aguenta: 'Sobrevivência', trocar: 'Atualizar personagem', testar: 'Ver um exemplo', ajustes: 'Ajustes', habilidade: 'Comparar o dano de', lacaios: 'Todos os lacaios', espectro: 'Seu Spectre', espectroSub: 'Escolha para o dano ficar certo', escolha: 'Escolha',
    ligado: 'Mostrar ao copiar um item', inicio: 'Abrir junto com o Windows', idioma: 'Idioma', tempo: 'Tempo na tela', segundos: 's', cenario: 'Calcular contra', chefe: 'Chefes', mapa: 'Monstros comuns', fechar: 'Fechar esta janela mantém o app ligado, no ícone perto do relógio.', lendo: 'Lendo seu personagem...', antigo: d => `Atualizado há ${d} dias. Trocou de item? Atualize.`, atualizado: 'Atualizado hoje', nova: v => `Versão ${v} pronta. Será instalada quando você sair.`,
    creditos: 'Cálculo feito com o motor do Path of Building Community (PoE2). Este app não é afiliado à Grinding Gear Games.' },
  bandeja: { abrir: 'Abrir', pausar: 'Pausar', retomar: 'Retomar', sair: 'Sair', aviso: 'Continuo ligado aqui', avisoSub: 'Copie um item no jogo com Ctrl+C.' },
};
const en = {
  encaixe: { 'Weapon 1': 'your weapon', 'Weapon 2': 'your off-hand', Helmet: 'your helmet', 'Body Armour': 'your body armour', Gloves: 'your gloves', Boots: 'your boots', Amulet: 'your amulet', 'Ring 1': 'ring 1', 'Ring 2': 'ring 2', 'Ring 3': 'ring 3', Belt: 'your belt', joia: 'a jewel' },
  attr: { Str: 'Strength', Dex: 'Dexterity', Int: 'Intelligence' }, res: { FireResist: 'Fire', ColdResist: 'Cold', LightningResist: 'Lightning', ChaosResist: 'Chaos' },
  troque: x => `Replace ${x}`, livre: 'Use it: this slot is empty', naoTroque: x => `Keep ${x}`, pelaDefesa: x => `Replace ${x} for defence`, peloDano: x => `Replace ${x} for damage`, tantoFaz: 'No real difference',
  soDano: 'Only if you want more damage', soDefesa: 'Only if you want more defence', corrigir: 'Only if you fix your resistances', aindaNao: 'Good, but you can’t use it yet',
  falta: (n, a) => `You need ${n} more ${a}`, faltaSpirit: 'Not enough Spirit', nivel: n => `Requires level ${n}`, resCai: (r, v) => `${r} Resistance drops to ${v}%`,
  incompleto: 'Part of this item was left out', oculto: 'Unidentified: its stats are hidden', semDano: 'I couldn’t measure this build’s damage, only defence',
  semEncaixe: 'This isn’t equipment', semEncaixeSub: 'Copy a weapon, armour, ring, amulet, belt or jewel.', nada: 'I couldn’t check this item', equipado: 'You’re already wearing this',
  dano: 'Damage', defesa: 'Survival', noLugar: 'Instead of', calculando: 'Calculating...', vida: 'Life', es: 'Energy Shield',
  erros: { VAZIO: 'Paste your character link or code.', POE1: 'This code is for Path of Exile 1. I need a PoE 2 one.', CODIGO_INVALIDO: 'This doesn’t look like a complete build code. Copy it again.', LINK_DESCONHECIDO: 'I don’t know this link. On poe.ninja, use the button that copies the Path of Building code.',
    SEM_INTERNET: 'I couldn’t reach the site. Check your connection.', LINK_NAO_EXISTE: 'This link no longer exists.', SITE_RECUSOU: 'The site refused the request. Try again in a minute.', SEM_BUILD: 'Connect your character first.',
    ITEM_DESCONHECIDO: 'I don’t recognise this item.', IDIOMA: 'Use the game in English or Portuguese.', MOTOR: 'The calculation stopped. Try again.', ARQUIVO: 'This build file is no longer there.', ATALHO: 'Another program already uses this shortcut.' },
  ui: { conecte: 'Connect your character', conecteSub: 'It takes a minute. Repeat it only when you change your gear.', abrir: 'Open poe.ninja', p1: 'Open your character on poe.ninja', p2: 'Click the copy button next to "Import code for Path of Building"', p3: 'Paste the code here', dica: 'Click the field and press Ctrl+V',
    outros: 'Other ways', colarBotao: 'Connect', pob: 'Build saved in Path of Building on this PC', pobSub: 'Updates by itself when you save in PoB2.', pobNada: 'No PoB2 builds found on this PC.', arquivo: 'Choose a file', cancelar: 'Back',
    pronto: 'All set', prontoSub: 'In game, hover an item and press Ctrl+C.', nivel: 'Level', dano: 'Damage', aguenta: 'Survival', trocar: 'Update character', testar: 'Show an example', ajustes: 'Settings', habilidade: 'Compare damage of', lacaios: 'All minions', espectro: 'Your Spectre', espectroSub: 'Choose it to get the right damage', escolha: 'Choose',
    ligado: 'Show when I copy an item', inicio: 'Start with Windows', idioma: 'Language', tempo: 'Time on screen', segundos: 's', cenario: 'Calculate against', chefe: 'Bosses', mapa: 'Regular monsters', fechar: 'Closing this window keeps the app running in the icon near the clock.', lendo: 'Reading your character...', antigo: d => `Updated ${d} days ago. New gear? Update it.`, atualizado: 'Updated today', nova: v => `Version ${v} is ready. It installs when you quit.`,
    creditos: 'Calculations use the Path of Building Community (PoE2) engine. This app isn’t affiliated with Grinding Gear Games.' },
  bandeja: { abrir: 'Open', pausar: 'Pause', retomar: 'Resume', sair: 'Quit', aviso: 'I’m still running here', avisoSub: 'Copy an item in game with Ctrl+C.' },
};
export const TEXTOS = { pt, en };
// Versao que atravessa para as telas: frases com valor viram modelo com "{}"
export const paraTela = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'function' ? v('{}', '{}') : typeof v === 'object' ? paraTela(v) : v]));

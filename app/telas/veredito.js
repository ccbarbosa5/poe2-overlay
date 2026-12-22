// Desenha o veredito. Usado no jogo (sobre.html) e na previa das opcoes (inicio.html).
const el = (t, p = {}, ...f) => { const e = Object.assign(document.createElement(t), p); e.append(...f.flat(9).filter(x => x != null && x !== false && x !== '')); return e; };
const ic = (n, c = '') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('class', c); s.setAttribute('width', 18); s.setAttribute('height', 18); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + n); s.append(u); return s; };
const enche = (t, ...v) => v.reduce((s, x) => s.replace('{}', () => x), t);
const tom = v => v > 0 ? 'v' : v < 0 ? 'x' : 'z', lingua = () => document.documentElement.lang;
const dec = (v, n = 1) => Math.abs(v).toLocaleString(lingua(), { maximumFractionDigits: n });
const comSinal = v => (v > 0 ? '+' : v < 0 ? '−' : '') + dec(v), pct = (v, T) => v ? comSinal(v) + '%' : T.igual;
// Pinturas proprias, uma por tipo de item. Sem o tipo, vale a do encaixe.
const PECA = { Sceptre: 'cetro', Staff: 'cajado', Quarterstaff: 'bastao', Wand: 'varinha', Bow: 'arco', Crossbow: 'besta', Spear: 'lanca', Flail: 'mangual', Dagger: 'adaga', 'One Hand Mace': 'maca', 'Two Hand Mace': 'marreta', 'One Hand Axe': 'machado', 'Two Hand Axe': 'machado', 'One Hand Sword': 'espada', 'Two Hand Sword': 'espada', Claw: 'garra', Talisman: 'talisma', Shield: 'escudo', Focus: 'foco', Quiver: 'aljava', Trap: 'armadilha' };
const ENCAIXE = { 'Weapon 1': 'espada', 'Weapon 2': 'escudo', Helmet: 'elmo', 'Body Armour': 'peitoral', Gloves: 'luvas', Boots: 'botas', Amulet: 'amuleto', Belt: 'cinto' };
const figura = (slot, peca) => el('img', { className: 'fig', alt: '', draggable: false, src: `arte/pecas/${PECA[peca] ?? ENCAIXE[slot.replace(/ (Swap|Set).*/, '')] ?? (/^Ring/.test(slot) ? 'anel' : 'joia')}.webp` });
const nomes = r => { const [a, ...b] = String(r.nome ?? '').split(', '); return [a, b.join(', ') || r.base]; };

const DUPLOS = ['vida', 'resist', 'golpes'];
// Se o veredito for mais alto que o espaco, encolhe por inteiro
const cabe = (v, max) => { v.style.zoom = 1; const h = v.offsetHeight; if (h > max) v.style.zoom = Math.max(.5, max / h); return v; };

function veredito(r, T, mostra) {
  const tem = k => mostra.includes(k), det = r.detalhes ?? {}, valeu = r.defesa != null && r.nota != null && r.nota >= 0;
  const [nome, base] = nomes(r), grupos = valeu ? Object.keys(det).filter(tem) : [];
  if (!r.nome) return el('div', { className: 'pn ver espera ' + (r.cor ?? 'neutro') }, el('div', { className: 'den' }, el('div', { className: 'tit', textContent: r.titulo }), r.sub && el('div', { className: 'sub', textContent: r.sub })));
  const lado = (k, n) => { const v = r[k]; if (!tem(k) || v == null) return null; const [a, b] = r.valores[k].map(x => dec(x, x < 100 ? 1 : 0)); return el('div', {}, el('span', { className: 'm', textContent: n }), el('b', { className: tom(v), textContent: pct(v, T) }), tem('valores') && el('small', { textContent: a === b ? a : enche(T.de, a, b) })); };
  const val = (x, f) => (x < 0 ? '−' : '') + dec(x) + (f === 'p' ? '%' : '');
  const cols = valeu ? [lado('dano', T.dano), lado('defesa', T.defesa)].filter(Boolean) : [];
  const outros = valeu && tem('outros') ? (r.outros ?? []).filter(o => o.defesa != null) : [];
  return el('div', { className: `pn ver ${r.cor ?? 'neutro'}${grupos.length > 3 ? ' denso' : ''}` }, el('div', { className: 'den' },
    el('div', { className: 'cab' }, r.slot && el('div', { className: 'slot' }, figura(r.slot, r.peca)), el('div', {}, el('div', { className: 'nome ' + (r.raridade ?? ''), textContent: nome }), base && el('div', { className: 'nome base ' + (r.raridade ?? ''), textContent: base }))),
    el('div', { className: 'fio' }, el('i')), el('div', { className: 'tit', textContent: r.titulo }), r.sub && el('div', { className: 'sub', textContent: r.sub }),
    cols.length > 0 && el('div', { className: 'cols' }, cols),
    grupos.map(g => el('div', { className: 'det' + (DUPLOS.includes(g) && det[g].length > 1 ? ' duplo' : '') }, el('h3', { textContent: T.grupo[g] }), det[g].map(l => el('div', {}, el('span', { textContent: l.nome }), el('span', { className: 'm', textContent: val(l.para, l.f) }), el('b', { className: tom(l.para - l.de), textContent: comSinal(l.para - l.de) }))))),
    outros.length > 0 && el('div', { className: 'det' }, el('h3', { textContent: T.grupo.outros }), outros.map(o => el('div', {}, el('span', { textContent: o.onde.replace(/^(o|a|os|as|um|uma|your) /, '').replace(/^./, c => c.toUpperCase()) }), el('span', {}, el('span', { className: 'm', textContent: T.dano + ' ' }), el('span', { className: tom(o.dano), textContent: pct(o.dano, T) })), el('b', {}, el('span', { className: tom(o.defesa), textContent: pct(o.defesa, T) }))))),
    tem('guia') && r.guia && el('div', { className: 'nota' }, ic('guiaL'), el('span', { textContent: r.guia })),
    tem('avisos') && (r.avisos ?? []).slice(0, 4).map(a => el('div', { className: 'nota' }, ic('alerta'), el('span', { textContent: a }))),
    r.tecla && el('div', { className: 'eq' }, T.ui.equipou.split('{}').flatMap((t, i) => i ? [el('span', { className: 'tecla', textContent: r.tecla }), t] : [t])),
    r.dica && el('div', { className: 'dica', textContent: T.dica })));
}

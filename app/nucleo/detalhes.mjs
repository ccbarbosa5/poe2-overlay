// O que o veredito pode mostrar. O padrao e o mais simples; o resto a pessoa liga nas opcoes.
const N = 'n', P = 'p'; // numero inteiro, porcentagem
const R = k => [k, s => s.stats[k + 'ResistTotal'], P], S = (k, f = N, m = v => v) => [k, s => m(s.stats[k]), f], H = (k, f, m = v => v) => [k, s => s.hab && m(s.hab[k]), f];
export const GRUPOS = {
  vida: [S('Life'), S('EnergyShield'), S('Mana'), S('Spirit')],
  resist: [R('Fire'), R('Cold'), R('Lightning'), R('Chaos')],
  defesas: [S('Armour'), S('Evasion'), S('PhysicalDamageReduction', P), S('EvadeChance', P), S('EffectiveBlockChance', P)],
  golpes: ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos'].map(k => S(k + 'MaximumHitTaken')),
  ofensa: [H('golpe', N), H('vel', 'd'), H('crit', P), H('mult', P, v => (v - 1) * 100)],
  recupera: [S('LifeRegenRecovery', 'd'), S('ManaRegenRecovery', 'd'), S('EnergyShieldRecharge', 'd')],
  atributos: [S('Str'), S('Dex'), S('Int'), S('MovementSpeedMod', P, v => (v - 1) * 100)],
};
export const BASICO = ['dano', 'defesa', 'avisos', 'guia'];
export const OPCOES = [...BASICO, 'valores', ...Object.keys(GRUPOS), 'outros'];
export const NIVEIS = { simples: BASICO, detalhado: [...BASICO, 'valores', 'vida', 'resist'], tudo: OPCOES };
export const nivelDe = l => Object.keys(NIVEIS).find(n => NIVEIS[n].length === l.length && NIVEIS[n].every(x => l.includes(x))) ?? null;

const casas = { n: 0, p: 1, d: 1 };
// So entram as linhas que o item muda
export function detalhar(antes, depois, T) {
  const r = {};
  for (const [g, linhas] of Object.entries(GRUPOS)) {
    if (g === 'ofensa' && antes.hab?.chave !== depois.hab?.chave) continue; // outra habilidade: nao da para comparar
    const l = linhas.map(([k, le, f]) => { const c = 10 ** casas[f], [a, b] = [antes, depois].map(s => Math.round((le(s) ?? 0) * c) / c); return { nome: T.stat[k], de: a, para: b, f }; }).filter(x => x.de !== x.para);
    if (l.length) r[g] = l;
  }
  return r;
}

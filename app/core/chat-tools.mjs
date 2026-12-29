// What the chat may read and measure. Nothing here changes the character, the guide or the game: each change is measured and taken out again.
import { evaluate, isItem } from './evaluate.mjs'; import { missing } from './gems.mjs';
const round = v => typeof v === 'number' ? Math.round(v * 10) / 10 : v, list = v => Array.isArray(v) ? v : [], tell = text => Object.assign(new Error(text), { forModel: text });
const text = (v, max, what) => { if (typeof v !== 'string' || !v.trim() || v.length > max) throw tell(`${what} is missing or too long.`); return v.trim(); };
const change = (now, before) => before > 0 && now != null ? round((now / before - 1) * 100) : null;

// The character in one text. Without the character's name, the account or any file name
export async function characterText({ request, build, scenario }) {
  const [{ items }, { mine }, { nodes }] = [await request('wornItems'), await request('gems', { ids: [] }), await request('tree')], { TotalEHP, ...stats } = build.stats;
  return JSON.stringify({
    class: build.className, ascendancy: build.ascendancy, level: build.level, measured_against: scenario === 'boss' ? 'one boss' : 'map monsters',
    main_skill: build.skills.find(s => s.key === build.mainSkill)?.name ?? build.mainSkill, damage_per_second: round(build.dps), survival_effective_hit_pool: round(TotalEHP),
    stats: Object.fromEntries(Object.entries(stats).filter(([, v]) => v).map(([k, v]) => [k, round(v)])),
    requirements_not_met: list(build.lacking).map(x => ({ for: x.name, needs: x.n, of: x.attr })),
    damage_of_each_skill: build.skills.map(s => ({ name: s.name, dps: round(s.dps) })),
    gems: list(mine).map(g => ({ skill: g.monster ? `${g.name}: ${g.monster}` : g.name, level: g.level, needs_character_level: g.asks || undefined, supports: list(g.supports).map(x => x.name) })),
    equipped: list(items).map(i => ({ slot: i.slot, name: i.name, base: i.base ?? undefined, unique: i.unique || undefined, stats: list(i.lines) })),
    notable_passives: nodes.filter(n => n.own && ['Notable', 'Keystone'].includes(n.type)).map(n => `${n.name}: ${list(n.lines).join('; ')}`),
    passive_points_used: nodes.filter(n => n.own && !/Start$/.test(n.type)).length,
  });
}
const object = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
// d: { request, build(), guide(), recent(), advice(), follow(), runes() }
export function chatTools(d) {
  const measured = r => ({ damage_change_percent: change(r.dps, d.build().dps), survival_change_percent: change(r.ehp ?? r.stats?.TotalEHP, d.build().stats.TotalEHP) });
  return [
    { name: 'measure_stats', description: 'Adds stat lines to the character and measures how much damage and survival change, in percent. Use it to compare stats, to see what a passive is worth (send its lines) or to answer "how much would X give me". Write each line exactly as the game does in English, for example "+80 to maximum Life" or "30% increased Spell Damage". A line may be negative to see what losing it costs, for example "-80 to maximum Life".',
      input_schema: object({ lines: { type: 'array', items: { type: 'string' }, description: 'From 1 to 12 stat lines' }, together: { type: 'boolean', description: 'true: all the lines at once, one result. false: each line by itself' } }),
      async run({ lines, together }) {
        const l = list(lines).slice(0, 12).map(x => text(x, 300, 'A stat line').replace(/\s*\n\s*/g, ' ')); if (!l.length) throw tell('Send at least one stat line.');
        const { results } = await d.request('try', { lines: together ? [l.join('\n')] : l }); return list(results).map((r, i) => ({ stats: together ? l : l[i], ...measured(r) }));
      } },
    { name: 'measure_item', description: 'Puts a whole item on the character, in place of the one in that slot, and measures it. Send the item text as the game copies it, the one the player pasted or one from get_recent_items. Do not make up an item and present it as real: to try an idea, use measure_stats.',
      input_schema: object({ item_text: { type: 'string' } }),
      async run({ item_text }) {
        const t = text(item_text, 20000, 'The item text'); if (!isItem(t)) throw tell('This is not the text of an item. It must have the lines "Item Class:" and "Rarity:", as the game copies it.');
        const r = await evaluate({ request: d.request }, t, 'en', d.guide(), true, null).catch(e => { throw /^ENGINE|^STOPPED/.test(e.message) ? e : tell('The app does not recognise this item.'); });
        return { item: r.name, verdict: r.title, slot: r.where, instead_of: r.current, damage_change_percent: r.damage, survival_change_percent: r.survival, warnings: r.warnings, not_calculated: r.leftOut, other_slots: r.sides?.map(s => ({ slot: s.label, instead_of: s.current, damage_change_percent: s.damage, survival_change_percent: s.survival })) };
      } },
    { name: 'measure_gem', description: 'Measures one more gem. With a skill the character has: adds a support gem to it, in place of another one when "replace" is given. With a skill the character does not have: adds the skill, with the support if there is one. Use the names of the gems in English.',
      input_schema: object({ skill: { type: 'string' }, support: { type: 'string' }, replace: { type: 'string', description: 'The support gem that would come out' } }, ['skill']),
      async run({ skill, support, replace }) {
        const names = [text(skill, 100, 'The skill'), support && text(support, 100, 'The support'), replace && text(replace, 100, 'The support to replace')].map(x => x || ''), { gems } = await d.request('findGems', { names }), [k, s, out] = gems, { mine } = await d.request('gems', { ids: [] });
        for (const [i, g] of [k, s, out].entries()) if (names[i] && !g) throw tell(`There is no gem called "${names[i]}".`);
        if (s && !s.support) throw tell(`${s.name} is not a support gem.`);
        const same = list(mine).filter(m => m.id === k.id), own = same.find(m => out && list(m.supports).some(x => x.id === out.id)) ?? same.sort((a, b) => list(b.supports).length - list(a.supports).length)[0]; // the same skill twice: the one with supports if (own && !s) throw tell(`The character already uses ${k.name}. Say which support to try on it.`);
        if (own) { const has = list(own.supports); if (has.some(x => x.id === s.id)) throw tell(`${k.name} already has ${s.name}.`); if (out && !has.some(x => x.id === out.id)) throw tell(`${k.name} does not have ${out.name}.`); if (!out && has.length >= 5) throw tell(`${k.name} already has 5 supports: ${has.map(x => x.name).join(', ')}. Say which one to replace.`); }
        const r = await d.request('tryGem', own ? { group: own.group, add: s.id, out: out?.id } : { skill: k.id, supports: s ? [s.id] : [] }); if (r.failed) throw tell('The app cannot measure this gem.');
        return { ...measured(r), would_still_need: missing(d.build(), r).map(x => `${x.n} ${x.attr}`) };
      } },
    { name: 'search_passives', description: 'Finds passives of the tree by name or by what they give. Says which ones the character already has. It does not say how far they are.',
      input_schema: object({ query: { type: 'string', description: 'Words in English, for example "minion damage"' } }),
      async run({ query }) {
        const words = text(query, 100, 'The search').toLowerCase().split(/\s+/), { nodes } = await d.request('tree'), all = nodes.filter(n => n.name && !/Start$/.test(n.type) && words.every(w => `${n.name} ${list(n.lines).join(' ')}`.toLowerCase().includes(w)) && (!n.ascendancy || n.ascendancy === d.build().ascendancy)), rank = n => n.type === 'Keystone' ? 0 : n.type === 'Notable' ? 1 : 2;
        return { found: all.length, passives: all.sort((a, b) => rank(a) - rank(b)).slice(0, 20).map(n => ({ name: n.name, type: n.type, gives: list(n.lines), character_has_it: !!n.own })) };
      } },
    { name: 'get_guide', description: 'The build guide the player follows, beside the character: its items, its skills with what is missing now and in the next stage, the next passives to take, or its runes.',
      input_schema: object({ part: { type: 'string', enum: ['items', 'skills', 'passives', 'runes'] } }),
      async run({ part }) {
        const g = d.guide(); if (!g) throw tell('The player has not added a build guide.');
        if (part === 'items') return g.items.map(i => ({ slot: i.place ?? i.slot, name: i.name, unique: i.unique || undefined, stats: list(i.lines) }));
        if (part === 'runes') return list((await d.runes())?.items).map(({ place, name, mine, runes }) => ({ slot: place, name, worn_today: mine, runes }));
        const f = await d.follow(); if (!f || f.old) throw tell('This guide has no skills or passives.');
        if (part === 'passives') { const byId = new Map(f.nodes.map(n => [n.id, n])); return { taken: f.plan.have.length, of: f.plan.goal.length, next_in_order: f.plan.next.slice(0, 20).map(id => byId.get(id)).map(n => ({ name: n.name, type: n.type, gives: list(n.lines) })), not_in_the_guide: f.plan.extra.length }; }
        const stage = s => s && { levels: `${s.from} to ${s.to}`, skills: s.skills.map(k => ({ skill: k.name, unlocks_at_level: k.unlocks ?? undefined, status: k.state, supports_in_order: k.supports.map(x => ({ name: x.name, status: x.state })), not_in_the_guide: k.extra.map(x => x.name) })) };
        return { now: stage(f.stages[f.now]), next: stage(f.stages[f.now + 1]) };
      } },
    { name: 'get_improvements', description: 'The list "what to improve first" that the app already measured: resistances below the cap and the stats that give the most damage and survival, each one measured by itself. Start here for "what should I improve".',
      input_schema: object({}),
      async run() { const a = d.advice(); if (!a?.fix) throw tell('The app is still measuring this list. Measure a few stats yourself, or tell the player to ask again in a minute.'); return a; } },
    { name: 'get_recent_items', description: 'The last items the player copied in the game, with the verdict of the app and the item text for measure_item. Use it when the player says "this item" without pasting one: the first is the newest.',
      input_schema: object({}),
      async run() { return d.recent().map(r => ({ item: r.name, slot: r.where, verdict: r.title, damage_change_percent: r.damage, survival_change_percent: r.survival, equipped_since: !!r.justEquipped, item_text: r.text })); } },
  ];
}

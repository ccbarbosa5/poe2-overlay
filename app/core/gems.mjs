// Which of the guide's missing gems to get first: each one is put on the character by itself, measured, and taken out.
const tenth = v => Math.round(v * 10) / 10, FULL = 5; // a skill takes five support gems
export const gemSteps = skills => skills.flatMap((k, i) => k.state === 'missing' ? [{ key: `${i}`, skill: k.id, supports: k.supports.slice(0, FULL).map(x => x.id) }]
  : k.supports.flatMap((x, n) => x.state === 'have' ? [] : [{ key: `${i}.${n}`, group: k.group, add: x.id, out: x.state === 'lower' ? [x.has] : k.worn >= FULL ? k.extra.map(y => y.id) : [null] }]));
// What the character would still lack to use it
const missing = (build, x) => {
  const before = attrs(build.lacking), spirit = Math.ceil(Math.min(0, build.stats.SpiritUnreserved) - x.stats.SpiritUnreserved), needs = [...attrs(x.lacking).values()].filter(e => e.n > (before.get(e.id)?.n ?? 0)).map(e => ({ n: e.n, attr: e.attr }));
  const worst = Object.values(Object.groupBy(needs, e => e.attr)).map(l => l.reduce((a, b) => b.n > a.n ? b : a)); if (spirit > 0) worst.push({ n: spirit, attr: 'Spirit' }); return worst;
};
const attrs = l => new Map((l ?? []).filter(e => e.supports || e.name).map(e => [e.id, e]));

// Answers { key: { order, damage, survival, instead, needs } }. No order: the change is too small to measure, or it isn't for the better.
export async function gemOrder(request, build, skills, onProgress = () => true) {
  const { dps, stats: s } = build, steps = gemSteps(skills), r = {}, still = new Set();
  for (const [n, p] of steps.entries()) {
    if (onProgress(n, steps.length) === false) return null;
    const first = p.group && steps.filter(x => x.group === p.group && x.out?.[0] === null); // supports that change nothing together are not measured one by one
    if (first?.length > 1 && first[0] === p) { const x = await request('tryGem', { group: p.group, add: first.map(y => y.add) }); if (!x.failed && x.dps === dps && x.stats.TotalEHP === s.TotalEHP) for (const y of first) still.add(y); }
    if (still.has(p)) { r[p.key] = { damage: 0, survival: 0, instead: null, needs: [] }; continue; }
    let best = null;
    for (const out of p.out ?? [null]) {
      const x = await request('tryGem', { group: p.group, add: p.add, out, skill: p.skill, supports: p.supports }); if (x.failed) continue;
      const damage = dps > 0 ? tenth((x.dps / dps - 1) * 100) : 0, survival = s.TotalEHP > 0 ? tenth((x.stats.TotalEHP / s.TotalEHP - 1) * 100) : 0;
      if (!best || damage + survival > best.damage + best.survival) best = { damage, survival, instead: out && p.out.length && !skills.some(k => k.supports.some(y => y.has === out && y.state === 'lower')) ? out : null, needs: missing(build, x) };
    }
    r[p.key] = best ?? { failed: true };
  }
  const good = Object.values(r).filter(x => !x.failed && x.damage + x.survival >= .5).sort((a, b) => !!a.needs.length - !!b.needs.length || b.damage + b.survival - a.damage - a.survival); // what can be used today comes first
  good.forEach((x, i) => { x.order = i + 1; });
  return r;
}

// The order to fill the sockets of one skill: starts with none, and each step adds the support that helps most on top of the ones before it. So whoever has three sockets uses the first three.
// Answers { steps: [{ id, damage, survival, needs }], rest: [ids with no gain that can be measured], swap }. swap: what to change with the sockets in use today.
export async function supportOrder(request, build, skill, onProgress = () => true) {
  const all = [...new Set(skill.supports.map(x => x.id))].slice(0, 8), total = 1 + all.length * (all.length + 1) / 2 + 2; let done = 0, stopped = false, alone = false;
  const measure = async l => { if (onProgress(Math.min(done++, total - 1), total) === false) { stopped = true; return null; } const x = await request('tryGem', { only: true, alone, ...(skill.group ? { group: skill.group, add: l } : { skill: skill.id, supports: l }) }); return x.failed ? null : x; };
  const change = (x, y) => { const p = (a, b) => b > 0 ? tenth((a / b - 1) * 100) : 0, own = p(x.own, y.own); return { damage: alone ? own : p(x.dps, y.dps), survival: p(x.stats.TotalEHP, y.stats.TotalEHP) }; }; // the skill's own damage; for the ones that deal none, the character's
  let now = await measure([]); if (stopped) return null; if (!now) return { failed: true }; alone = now.own > 0;
  const steps = [], unknown = new Set(); let left = all, idle = [], last = false;
  while (left.length && steps.length < FULL) {
    let best = null; const still = [];
    for (const id of left) {
      const x = await measure([...steps.map(s => s.id), id]); if (stopped) return null; if (!x) { unknown.add(id); continue; }
      const c = change(x, now), gain = c.damage + c.survival; if (!c.damage && !c.survival) still.push(id);
      if (gain >= .5 && (!best || gain > best.gain)) best = { id, ...c, gain, x };
    }
    left = left.filter(id => !unknown.has(id));
    if (!best) { if (last || !steps.length || !idle.length) break; left = idle; idle = []; last = true; continue; } // what did nothing gets a second chance beside the chosen ones
    if (!last) { idle.push(...still); left = left.filter(id => !still.includes(id)); }
    const had = steps.flatMap(s => s.needs); steps.push({ id: best.id, damage: best.damage, survival: best.survival, needs: missing(build, best.x).filter(e => !had.some(h => h.attr === e.attr && h.n >= e.n)) }); now = best.x; left = left.filter(id => id !== best.id);
    if (!left.length && idle.length && !last) { left = idle; idle = []; last = true; }
  }
  const r = { steps, rest: all.filter(id => !steps.some(s => s.id === id)), swap: null }, hasOf = id => skill.supports.find(x => x.id === id)?.has, worn = [...skill.supports.map(x => x.has).filter(Boolean), ...skill.extra.map(x => x.id)];
  if (skill.group && worn.length && steps.length) {
    const top = steps.slice(0, worn.length).map(s => s.id), spare = worn.filter(id => !top.some(t => t === id || hasOf(t) === id)), target = [...top, ...spare.slice(0, worn.length - top.length)], put = target.filter(id => !worn.includes(id)), out = worn.filter(id => !target.includes(id));
    if (put.length) { const a = await measure(worn), b = a && await measure(target); if (stopped) return null; if (b) { const c = change(b, a); if (c.damage + c.survival >= .5) r.swap = { put, out, ...c, needs: missing(build, b) }; } }
  }
  return r;
}

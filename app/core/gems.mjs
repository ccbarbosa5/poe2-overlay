// Which of the guide's missing gems to get first: each one is put on the character by itself, measured, and taken out.
const tenth = v => Math.round(v * 10) / 10, FULL = 5; // a skill takes five support gems
export const gemSteps = skills => skills.flatMap((k, i) => k.state === 'missing' ? [{ key: `${i}`, skill: k.id, unlocks: k.unlocks, supports: k.supports.slice(0, FULL).map(x => x.id) }]
  : k.supports.flatMap((x, n) => x.state === 'have' ? [] : [{ key: `${i}.${n}`, group: k.group, add: x.id, unlocks: x.unlocks, out: x.state === 'lower' ? [x.has] : k.worn >= FULL ? k.extra.map(y => y.id) : [null] }]));
// What the character would still lack to use it
export const missing = (build, x) => {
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
      if (!best || damage + survival > best.damage + best.survival) best = { damage, survival, instead: out && p.out.length && !skills.some(k => k.supports.some(y => y.has === out && y.state === 'lower')) ? out : null, needs: [...p.unlocks > build.level ? [{ n: p.unlocks, attr: 'Level' }] : [], ...missing(build, x)] };
    }
    r[p.key] = best ?? { failed: true };
  }
  const good = Object.values(r).filter(x => !x.failed && x.damage + x.survival >= .5).sort((a, b) => !!a.needs.length - !!b.needs.length || b.damage + b.survival - a.damage - a.survival); // what can be used today comes first
  good.forEach((x, i) => { x.order = i + 1; });
  return r;
}

// What a swap changes besides damage and survival: minions, Spirit, charges, projectiles, area... Only what the player would notice.
const count = l => { const m = new Map(); for (const x of l ?? []) m.set(x.name, (m.get(x.name) ?? 0) + (x.count ?? 0)); return m; };
// The minions measured and the spectres can be the same ones: the larger count is the real one
const most = d => { const a = count(d.minions), b = count(d.spectres); for (const [k, n] of b) a.set(k, Math.max(a.get(k) ?? 0, n)); return a; };
const CHARGES = ['PowerChargesMax', 'FrenzyChargesMax', 'EnduranceChargesMax'];

// stops: something the player uses would no longer work. lost and won: the rest
export function effects(before, after, T) {
  const F = T.fx, stops = [], lost = [], won = [], a = before.stats, b = after.stats, both = (n, down, up) => { if (n <= -1) lost.push(down(-n)); else if (n >= 1) won.push(up(n)); };
  // Minions: spectres always, the others when they are what the app measures
  const m0 = most(before), m1 = most(after);
  for (const [name, n] of m0) both(Math.round((m1.get(name) ?? 0) - n), x => F.fewer(x, name), x => F.more(x, name));
  // Spirit: a build stored by an old PoB2 comes without the quest rewards, and then nothing can be said about it
  const free = b.SpiritUnreserved, l = (after.spirit ?? []).filter(x => x.cost > 0);
  if (free < 0 && a.SpiritUnreserved >= 0) { const one = l.filter(x => x.cost >= -free).sort((x, y) => x.cost - y.cost); stops.push(F.spirit(Math.ceil(-free), [...new Set((one.length ? one : l).map(x => x.name))].slice(0, 3))); }
  const pairs = (before.parts ? before.parts.map((s, i) => [s, after.parts?.[i]]) : [[before.skill, after.skill]]).filter(([s, t]) => s && t && s.key === t.key);
  for (const [s, t] of pairs) {
    if (s.manaCost <= a.ManaUnreserved && t.manaCost > b.ManaUnreserved) stops.push(F.mana(t.name)); // can't be used even once
    if (s.lifeCost < a.LifeUnreserved && t.lifeCost >= b.LifeUnreserved && t.lifeCost > 0) stops.push(F.life(t.name));
  }
  for (const k of CHARGES) both((b[k] ?? 0) - (a[k] ?? 0), x => F.chargesDown(x, F[k]), x => F.chargesUp(x, F[k]));
  both((b.EnemyCurseLimit ?? 0) - (a.EnemyCurseLimit ?? 0), F.cursesDown, F.cursesUp);
  for (const [s, t] of pairs) if (t.dps > 0) {
    both((t.projectiles ?? 0) - (s.projectiles ?? 0), F.projectilesDown, F.projectilesUp);
    const area = s.radius > 0 && t.radius > 0 ? Math.round((t.radius / s.radius - 1) * 100) : 0; if (area <= -10) lost.push(F.areaDown(-area)); else if (area >= 10) won.push(F.areaUp(area));
  }
  const speed = Math.round(((b.MovementSpeedMod ?? 1) / (a.MovementSpeedMod || 1) - 1) * 100); if (speed <= -5) lost.push(F.speedDown(-speed)); else if (speed >= 5) won.push(F.speedUp(speed));
  const stun = a.StunThreshold > 0 ? Math.round((b.StunThreshold / a.StunThreshold - 1) * 100) : 0; if (stun <= -25) lost.push(F.stun(-stun));
  return { stops, lost: [...new Set(lost)], won: [...new Set(won)] };
}

// Writes app/core/filter-looks.mjs: how the labels look in each of NeverSink's styles, read from the filters themselves.
// Run it again when NeverSink changes its colors: node scripts/filter-looks.mjs
import fs from 'node:fs'; import { download } from '../app/core/filter.mjs';
const STYLES = ['default', 'aura', 'cobalt', 'darkmode', 'nebula', 'sunprism', 'vaal'];
// Legend entry: [NeverSink's rule, the game's own text color, used when the rule doesn't set one]
const RULES = { top: ['currency s'], high: ['currency a'], good: ['currency b'], medium: ['currency c'], low: ['currency d'], least: ['currency e'], uniqueGood: ['uniques t2'], unique: ['uniques t3'], rareGood: ['ut->rare gear5a'], rareRing: ['ut->rare j2a'], rare: ['ut->rare gear2a', '255 255 119'], extra: ['exotic->exceptional oversockt1s3'], chance: ['chancing chancea'], salvage: ['endgame->salvagable qualityarmorany', '200 200 200'], gem: ['gems->uncut skillgemprogression15'], waystoneTop: ['waystones waystone_t16'], waystone15: ['waystones waystone_t15'], waystoneHigh: ['waystones waystone_t14'], waystone: ['waystones waystone_t10'], tablet: ['fragments->generic b'], trial: ['miscmapitemsextra trialkeysanctum3'], quest: ['questlikeexception questitems'], gold: ['gold stack1'], unknown: ['currency restex'] };
const lines = await Promise.all(STYLES.map(async style => {
  const blocks = (await download(3, fetch, style)).replace(/\r\n/g, '\n').split(/^(?=(?:Show|Hide)\b)/m);
  const looks = Object.entries(RULES).map(([key, [rule, plain]]) => {
    const [type, tier] = rule.split(' '), b = blocks.find(x => x.split('\n')[0].match(/\$type->(\S+) \$tier->(\S+)/)?.slice(1).join(' ') === `${type} ${tier}`); if (!b) throw new Error(`${style}: no rule ${rule}`);
    const color = k => b.match(new RegExp(`^\\s*${k} (\\d+ \\d+ \\d+)`, 'm'))?.[1] ?? null, text = color('SetTextColor') ?? plain; if (!text) throw new Error(`${style}: no text color in ${rule}`);
    return `${key}: ${JSON.stringify([text, color('SetBorderColor'), color('SetBackgroundColor')]).replaceAll('"', "'")}`;
  });
  return `  ${style}: { ${looks.join(', ')} },`;
}));
fs.writeFileSync(new URL('../app/core/filter-looks.mjs', import.meta.url), `// Made by scripts/filter-looks.mjs from NeverSink's filters (MIT License). [text, border, background] of each label\nexport const STYLES = {\n${lines.join('\n')}\n};\n`);

import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path'; import { createHash } from 'node:crypto';
import { createChat, SYSTEM } from '../app/core/chat.mjs'; import { createChatGPT, createSafeStore, readIdentity, errorOf } from '../app/core/chatgpt.mjs'; import { chatTools, characterText } from '../app/core/chat-tools.mjs';
import { Engine } from '../app/core/engine.mjs'; import { BUILDS, RING } from './builds.mjs'; import { fakeOpenAI, idToken, say, uses, JWKS } from './fake-ai.mjs';
const R = path.resolve(import.meta.dirname, '..'), net = globalThis.fetch, m = new Engine({ pob: path.join(R, 'resources/pob'), folder: path.join(R, 'app/engine') }); after(() => { globalThis.fetch = net; m.close(); });
const memory = (v = null) => ({ v, get() { return this.v; }, set(x) { this.v = x; } }), signed = () => ({ access: 'access-0', refresh: 'refresh-0', client: 'oaiapp_1', sub: 'user-1', email: 'player@example.com', id: 'old', host: 'urn:uuid:h', expires: Date.now() + 3e6 });
const account = (site, store = memory(signed()), extra) => { globalThis.fetch = site.fetch; return createChatGPT({ store, open: site.browser(net, extra) }); };
const make = (list, o = {}) => { const site = fakeOpenAI(list), ai = account(site), states = [], chat = createChat({ ai, model: async () => 'gpt-a', snapshot: async () => 'A', tools: [{ name: 'double', description: 'd', input_schema: { type: 'object' }, run: async ({ n }) => { if (n < 0) throw new Error('secret'); return n * 2; } }], onChange: () => states.push(chat.state()), ...o }); return { chat, site, asked: site.asked, states }; };

test('signing in: a new registration, then the same one, with what OpenAI signed checked', async () => {
  const site = fakeOpenAI(), store = memory(), a = account(site, store); await a.login(); const s = site.sent, form = site.calls.find(c => c[1])[1];
  assert.equal(s.client_id, 'dynamic_agent_client'); assert.equal(s.agent_name_hint, 'PoE2 Overlay'); assert.match(s.ext_agent_host_id, /^urn:uuid:/); assert.match(s.redirect_uri, /^http:\/\/127\.0\.0\.1:\d+\/auth\/callback$/); assert.equal(s.resource, 'https://api.openai.com/v1');
  assert.equal(form.client_id, 'oaiapp_1'); assert.equal(createHash('sha256').update(form.code_verifier).digest('base64url'), s.code_challenge); assert.equal(form.redirect_uri, s.redirect_uri); assert.ok(a.on() && !a.busy()); assert.equal(a.email(), 'player@example.com'); assert.equal(store.v.client, 'oaiapp_1');
  assert.deepEqual(await a.models(), [['gpt-a', 'GPT A'], ['gpt-b', 'GPT B']]); assert.equal(site.token, 'Bearer access-1');
  assert.equal(await a.logout(), true); assert.equal(site.calls.at(-1)[1].token, 'refresh-1'); assert.ok(!a.on()); assert.equal(store.v.id, null); await a.login(); assert.equal(site.sent.client_id, 'oaiapp_1'); assert.equal(site.sent.agent_name_hint, undefined); assert.equal(site.sent.ext_agent_host_id, s.ext_agent_host_id); assert.equal(site.sent.login_hint, 'player@example.com');
  site.sub = 'someone-else'; await assert.rejects(a.login(), { code: 'AI_LOGIN' }); assert.equal(store.v.sub, 'user-1'); await a.login(true); assert.equal(site.sent.client_id, 'dynamic_agent_client'); assert.equal(store.v.sub, 'someone-else');
  site.revoke = 400; assert.equal(await a.logout(), false); assert.ok(!a.on());
});
test('signing in that must not work', async () => {
  let site = fakeOpenAI(), store = memory(), a = account(site, store, { error: 'access_denied', code: '' }); await assert.rejects(a.login(), { code: 'AI_CONSENT' }); assert.ok(!a.on() && !site.calls.length);
  a = account(site = fakeOpenAI([], { scope: 'openid' }), store = memory()); await assert.rejects(a.login(), { code: 'AI_CONSENT' }); assert.ok(!a.on()); await assert.rejects(a.login()); assert.equal(site.sent.prompt, 'consent');
  a = account(site = fakeOpenAI(), memory(), { state: 'forged' }); const p = a.login(); await new Promise(r => setTimeout(r, 150)); assert.ok(a.busy() && !site.calls.length); a.cancel(); await assert.rejects(p, { code: 'AI_STOPPED' }); assert.ok(!a.busy());
  const ok = { audience: 'c', nonce: 'n' }, good = { aud: 'c', nonce: 'n' }; assert.equal(readIdentity(idToken(good), JWKS, ok).sub, 'user-1');
  for (const bad of [{ nonce: 'x' }, { aud: 'x' }, { iss: 'https://x' }, { exp: 1 }, { sub: '' }]) assert.throws(() => readIdentity(idToken({ ...good, ...bad }), JWKS, ok), { code: 'AI_LOGIN' });
  const [h, , s] = idToken(good).split('.'); assert.throws(() => readIdentity(`${h}.${idToken({ ...good, sub: 'x' }).split('.')[1]}.${s}`, JWKS, ok)); assert.throws(() => readIdentity(idToken(good), [], ok)); assert.throws(() => readIdentity('x', JWKS, ok));
});
test('the sign-in renews itself once at a time, and ends when OpenAI says so', async () => {
  const store = memory({ ...signed(), expires: 0 }), site = fakeOpenAI(), a = account(site, store); await Promise.all([a.models(), a.models()]); assert.equal(site.n, 1); assert.equal(store.v.refresh, 'refresh-1'); assert.equal(site.calls[0][1].client_id, 'oaiapp_1');
  const b = account(fakeOpenAI([], { refresh: 'invalid_grant' }), memory({ ...signed(), expires: 0 })); await assert.rejects(b.models(), { code: 'AI_LOGIN_AGAIN' }); assert.ok(!b.on()); assert.equal(b.email(), 'player@example.com');
  const c = account(fakeOpenAI([], { refresh: 'server_error' }), memory({ ...signed(), expires: 0 })); await assert.rejects(c.models()); assert.ok(c.on()); // a passing problem doesn't sign anyone out
});
test('a question, a measurement and the answer', async () => {
  const { chat, asked, states } = make([uses(['double', { n: 21 }], ['double', { n: -1 }]), say('It is **42**, né.'), say('Yes.')]);
  assert.equal(await chat.ask('How much?'), true); assert.deepEqual(chat.state().shown.map(x => x.text), ['How much?', 'It is **42**, né.']); assert.ok(states.some(s => s.doing === 'double') && !chat.state().busy);
  const [a, b, c0] = asked; assert.equal(a.store, false); assert.equal(a.stream, true); assert.equal(a.instructions, SYSTEM); assert.equal(a.tools[0].type, 'namespace'); assert.ok(!('run' in a.tools[0].tools[0])); assert.match(a.input[0].content[0].text, /<character_data>\nA/);
  for (const no of ['previous_response_id', 'max_output_tokens', 'temperature', 'metadata', 'user']) assert.ok(!(no in a)); assert.deepEqual(b.input.slice(0, 2), a.input); assert.equal(b.input[2].encrypted_content, 'locked');
  assert.deepEqual(b.input.slice(-2).map(x => [x.call_id, x.output]), [['c0', '42'], ['c1', '{"error":"The app could not measure this."}']]); assert.equal(await chat.ask('Sure?'), true); void c0; const c = asked[2]; assert.deepEqual(c.input.slice(0, b.input.length), b.input); assert.equal(c.input.length, b.input.length + 2); // the character didn't change: not sent again
  chat.clear(); assert.deepEqual(chat.state().shown, []);
});
test('changing the AI in the middle leaves out what the other one was thinking', async () => {
  let id = 'gpt-a'; const { chat, asked } = make([uses(['double', { n: 1 }]), say('2'), say('ok')], { model: async () => id }); await chat.ask('x'); id = 'gpt-b'; await chat.ask('y'); assert.equal(asked[2].model, 'gpt-b'); assert.ok(!asked[2].input.some(x => x.type === 'reasoning')); assert.ok(asked[2].input.some(x => x.type === 'function_call'));
});
test('a failure takes only that question out, and the next one still works', async () => {
  const limit = 'subscription_sharing_usage_limit_exceeded', cases = [[{ status: 403, code: 'subscription_sharing_user_not_eligible' }, 'AI_PLAN'], [{ status: 429, code: limit }, 'AI_LIMIT'], [{ code: limit }, 'AI_LIMIT'], [{ status: 403, body: { detail: 'region' } }, 'AI_DENIED'], [{ status: 400, code: 'x' }, 'AI_REFUSED'], [{ ...say('half'), broken: true }, 'AI_BUSY'], [{ ...say('half'), cut: 'content_filter' }, 'AI_DECLINED'], [{ items: [{ type: 'message', content: [{ type: 'refusal', refusal: 'no' }] }] }, 'AI_DECLINED']];
  const { chat, asked } = make([...cases.map(c => c[0]), say('ok')]); for (const [, code] of cases) { assert.equal(await chat.ask('x'), false); assert.equal(chat.state().error, code); assert.deepEqual(chat.state().shown, []); }
  assert.equal(await chat.ask('again'), true); assert.equal(asked.at(-1).input.length, 2); assert.equal(chat.state().error, null); assert.equal(errorOf(401), 'AI_LOGIN_AGAIN'); assert.equal(errorOf(503), 'AI_BUSY');
  const r = make([{ status: 401 }, { status: 503 }, say('ok')]); assert.equal(await r.chat.ask('x'), true); assert.equal(r.site.n, 1); assert.equal(r.site.token, 'Bearer access-1'); const long = make([{ ...say('long'), cut: 'max_output_tokens' }]); await long.chat.ask('x'); assert.equal(long.chat.state().shown[1].cut, true);
});
test('stopping, starting over in the middle and too many measurements', async () => {
  let { chat } = make(['never']); let p = chat.ask('x'); await new Promise(r => setTimeout(r, 30)); assert.equal(await chat.ask('y'), false); chat.stop(); assert.equal(await p, false); assert.equal(chat.state().error, null); assert.equal(chat.state().busy, false);
  ({ chat } = make(['never', say('new')])); p = chat.ask('x'); await new Promise(r => setTimeout(r, 30)); chat.clear(); await p; assert.deepEqual(chat.state().shown, []); assert.equal(await chat.ask('y'), true); assert.equal(chat.state().shown[1].text, 'new');
  const loop = make(Array.from({ length: 20 }, () => uses(['double', { n: 1 }]))); assert.equal(await loop.chat.ask('x'), false); assert.equal(loop.chat.state().error, 'AI_LONG'); assert.equal(loop.asked.length, 12); assert.match(loop.asked[11].input.at(-1).output, /Answer now/);
});
test('the sign-in is only written to the disk locked', () => {
  let file = null; const flip = s => [...s].reverse().join(''), safe = { isEncryptionAvailable: () => true, encryptString: s => Buffer.from(flip(s)), decryptString: b => flip(b.toString()) }, open = () => createSafeStore({ safe, read: () => file, write: t => { file = t; } });
  open().set({ access: 'secret-token' }); assert.ok(!Buffer.from(file, 'base64').toString().includes('secret-token')); assert.equal(open().get().access, 'secret-token'); file = 'broken'; assert.equal(open().get(), null);
  safe.isEncryptionAvailable = () => false; file = null; const b = open(); b.set({ access: 'x' }); assert.equal(file, null); assert.equal(b.get().access, 'x');
});
test('the measurements run on the real engine and leave the character as it was', async () => {
  const b = await m.request('load', { xml: BUILDS[1].xml }), request = (o, d) => m.request(o, d), t = Object.fromEntries(chatTools({ request, build: () => b, guide: () => null, recent: () => [{ name: 'R', text: RING }], advice: () => null, follow: async () => null, runes: async () => null }).map(x => [x.name, x.run])), no = (p, re) => assert.rejects(p, e => re.test(e.forModel));
  const c = JSON.parse(await characterText({ request, build: b, scenario: 'boss' })); assert.equal(c.level, b.level); assert.ok(c.equipped.length && c.survival_effective_hit_pool > 0);
  const [up, less] = await t.measure_stats({ lines: ['+100 to maximum Life', '-20 to maximum Life'], together: false }); assert.ok(up.survival_change_percent > 0 && less.survival_change_percent < 0); assert.equal((await t.measure_stats({ lines: ['+1 to maximum Life', '+99 to maximum Life'], together: true })).length, 1);
  const i = await t.measure_item({ item_text: (await t.get_recent_items())[0].item_text }); assert.ok(i.verdict && i.slot); await no(t.measure_item({ item_text: 'hi' }), /not the text of an item/); await no(t.measure_stats({ lines: [] }), /at least one/); await no(t.measure_stats({ lines: [5] }), /missing/);
  const p = await t.search_passives({ query: 'maximum life' }); assert.ok(p.found > 5 && p.passives.length <= 20); assert.equal(typeof (await t.measure_gem({ skill: 'fireball', support: '' })).survival_change_percent, 'number'); await no(t.measure_gem({ skill: 'Banana' }), /no gem called/); await no(t.measure_gem({ skill: 'Fireball', support: 'Spark' }), /not a support/); await no(t.get_guide({ part: 'items' }), /not added/); await no(t.get_improvements({}), /still measuring/);
  const v = await m.request('verify'); assert.equal(v.now.dps, b.dps); assert.equal(v.now.stats.TotalEHP, b.stats.TotalEHP);
});

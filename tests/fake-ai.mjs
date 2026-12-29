// OpenAI's site, in place of the real one: nothing in a test goes to the internet or uses anyone's plan. list: one entry for each answer, in order
import { generateKeyPairSync, sign } from 'node:crypto';
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 }), b64 = v => Buffer.from(JSON.stringify(v)).toString('base64url');
export const JWKS = [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }], PLAN = 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct';
export const idToken = o => { const x = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ iss: 'https://auth.openai.com', sub: 'user-1', email: 'player@example.com', exp: Date.now() / 1000 + 3600, ...o })}`; return `${x}.${sign('RSA-SHA256', Buffer.from(x), privateKey).toString('base64url')}`; };
export const say = text => ({ items: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }] }), uses = (...calls) => ({ items: [{ type: 'reasoning', id: 'rs', summary: [], encrypted_content: 'locked' }, ...calls.map(([name, input], i) => ({ type: 'function_call', call_id: 'c' + i, namespace: 'build', name, arguments: JSON.stringify(input) }))] });
const json = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } });
export function fakeOpenAI(list = [], o = {}) {
  const site = { calls: [], asked: [], nonce: null, n: 0, scope: PLAN, sub: 'user-1', refresh: null, revoke: 200, ...o };
  site.fetch = async (url, q = {}) => {
    const u = new URL(url), form = q.method === 'POST' && u.host === 'auth.openai.com' ? Object.fromEntries(new URLSearchParams(q.body)) : null; site.calls.push([u.href, form]); q.signal?.throwIfAborted();
    if (u.pathname.endsWith('/jwks.json')) return json({ keys: JWKS }); if (u.pathname.endsWith('/revoke')) return new Response('', { status: site.revoke });
    if (u.pathname.endsWith('/token')) { if (form.grant_type === 'refresh_token' && site.refresh) return json({ error: site.refresh }, 400); const n = ++site.n; return json({ access_token: 'access-' + n, refresh_token: 'refresh-' + n, id_token: idToken({ aud: form.client_id, nonce: site.nonce, sub: site.sub }), expires_in: 3600, scope: site.scope }); }
    if (u.origin !== 'https://api.openai.com') throw new Error('not in the test: ' + url); site.token = new Headers(q.headers).get('authorization');
    if (u.pathname === '/v1/models') return json({ models: [{ slug: 'gpt-a', display_name: 'GPT A', visibility: 'list' }, { slug: 'x', display_name: 'X', visibility: 'hide' }, { slug: 'gpt-b', display_name: 'GPT B', visibility: 'list' }] });
    const body = JSON.parse(q.body), one = list.shift(); site.asked.push(body); if (one === 'never') return new Promise((_, no) => q.signal.addEventListener('abort', () => no(q.signal.reason)));
    if (!one) return json({ detail: 'nothing left' }, 500); if (one.status) return json(one.body ?? { error: { code: one.code } }, one.status);
    const ev = []; for (const item of one.items ?? []) { for (const c of item.content ?? []) for (const delta of c.text?.match(/[^]{1,12}/g) ?? []) ev.push({ type: 'response.output_text.delta', delta }); ev.push({ type: 'response.output_item.done', item }); }
    if (!one.broken) ev.push(one.code ? { type: 'response.failed', response: { error: { code: one.code } } } : one.cut ? { type: 'response.incomplete', response: { incomplete_details: { reason: one.cut } } } : { type: 'response.completed', response: {} });
    const bytes = Buffer.from(ev.map(e => `event: ${e.type}\r\ndata: ${JSON.stringify(e)}\r\n\r\n`).join('')); return new Response(new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += 37) c.enqueue(bytes.subarray(i, i + 37)); c.close(); } }), { headers: { 'content-type': 'text/event-stream' } }); // cut anywhere, even in the middle of a letter
  };
  // The browser: the player says yes and comes back to the app
  site.browser = (net, extra = {}) => async url => { const p = new URL(url).searchParams; site.nonce = p.get('nonce'); site.sent = Object.fromEntries(p); setTimeout(() => net(p.get('redirect_uri') + '?' + new URLSearchParams({ state: p.get('state'), ...(p.get('client_id') === 'dynamic_agent_client' && { client_id: 'oaiapp_1' }), code: 'the-code', ...extra })).catch(() => {}), 20); };
  return site;
}

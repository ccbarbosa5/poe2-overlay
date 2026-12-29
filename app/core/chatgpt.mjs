// Sign in with ChatGPT: the player's own plan answers, with no key and no bill from the app. https://developers.openai.com/siwc/token-sharing-open-source
import { createServer } from 'node:http'; import { createHash, createPublicKey, randomBytes, randomUUID, verify } from 'node:crypto';
const AUTH = 'https://auth.openai.com', TOKEN = AUTH + '/api/accounts/oauth/token', API = 'https://api.openai.com/v1', PLAN = 'chatgpt.tokens.use.direct', SCOPE = 'openid profile email offline_access resource.invoke ' + PLAN, NEW = 'dynamic_agent_client';
export const USAGE = 'https://chatgpt.com/settings/usage';
export const fail = (code, detail) => Object.assign(new Error(code), { code, detail });
const random = () => randomBytes(32).toString('base64url'), form = o => ({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() });
const net = async (url, o = {}, ms = 30000) => { const late = AbortSignal.timeout(ms); try { return await fetch(url, { ...o, signal: o.signal ? AbortSignal.any([o.signal, late]) : late }); } catch (e) { if (o.signal?.aborted) throw e; throw fail('AI_OFFLINE'); } };
const DEAD = ['invalid_grant', 'invalid_refresh_token', 'token_expired', 'refresh_token_expired', 'refresh_token_invalidated', 'refresh_token_reused'];
const codeOf = b => (typeof b?.error === 'string' ? b.error : b?.error?.code ?? b?.error?.type ?? b?.code) ?? null;

// The identity OpenAI signed: only accepted for this registration and this attempt
export function readIdentity(token, keys, { audience, nonce, now = Date.now() }) {
  try {
    const [h, p, s] = token.split('.'), head = JSON.parse(Buffer.from(h, 'base64url')), c = JSON.parse(Buffer.from(p, 'base64url')), key = keys.find(k => k.kid === head.kid);
    if (head.alg !== 'RS256' || !key || !verify('RSA-SHA256', Buffer.from(`${h}.${p}`), createPublicKey({ key, format: 'jwk' }), Buffer.from(s, 'base64url'))) throw 0;
    if (c.iss !== AUTH || ![c.aud].flat().includes(audience) || !(c.exp * 1000 > now - 60000) || c.nonce !== nonce || typeof c.sub !== 'string' || !c.sub) throw 0; return c;
  } catch { throw fail('AI_LOGIN'); }
}
export function errorOf(status, code) {
  if (code === 'subscription_sharing_usage_limit_exceeded' || status === 429) return 'AI_LIMIT'; if (code === 'subscription_sharing_user_not_eligible') return 'AI_PLAN'; if (code === 'subscription_sharing_invalid_user' || status === 401) return 'AI_LOGIN_AGAIN';
  if (status === 403 || code?.startsWith?.('chatpass_v2_')) return 'AI_DENIED'; return status >= 400 && status < 500 ? 'AI_REFUSED' : 'AI_BUSY';
}
// store: { get, set } of a small object, kept encrypted by whoever calls. page(ok): what the browser shows at the end
export function createChatGPT({ store, open, page = () => 'OK', name = 'PoE2 Overlay', wait = 300000 }) {
  let refreshing = null, attempt = null, list = null;
  const get = () => store.get() ?? {}, put = o => store.set({ ...get(), ...o }), tokens = t => ({ access: t.access_token, refresh: t.refresh_token, expires: Date.now() + (t.expires_in ?? 3600) * 1000 });
  async function callback(state, signal) { // the browser comes back to this computer, and only once
    let done, bad; const back = new Promise((ok, no) => { done = ok; bad = no; }); back.catch(() => {});
    const s = createServer((q, r) => {
      const u = new URL(q.url, 'http://127.0.0.1'), p = Object.fromEntries(u.searchParams), mine = q.method === 'GET' && u.pathname === '/auth/callback' && p.state === state && (!p.iss || p.iss === AUTH);
      const ok = mine && !p.error && !!p.code; r.writeHead(mine ? 200 : 404, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', connection: 'close', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" }); r.end(mine ? page(ok) : ''); if (!mine) return;
      ok ? done(p) : bad(fail(p.error === 'access_denied' ? 'AI_CONSENT' : 'AI_LOGIN', p.error));
    });
    const listen = port => new Promise((ok, no) => { s.once('error', no); s.listen(port, '127.0.0.1', () => { s.off('error', no); ok(); }); }); await listen(1455).catch(() => listen(0)); // another program may be using the usual door
    const stop = () => bad(fail('AI_STOPPED')), t = setTimeout(() => bad(fail('AI_LOGIN')), wait); signal.addEventListener('abort', stop); if (signal.aborted) stop();
    back.catch(() => {}).finally(() => { clearTimeout(t); signal.removeEventListener('abort', stop); s.close(); }); return { uri: `http://127.0.0.1:${s.address().port}/auth/callback`, back };
  }
  async function exchange(o) { const r = await net(TOKEN, form(o)), b = await r.json().catch(() => null); if (!r.ok || !b?.access_token) throw Object.assign(fail(r.status >= 500 ? 'AI_BUSY' : 'AI_LOGIN', codeOf(b)), { status: r.status }); return b; }
  async function access(force = false) {
    const a = get(); if (!a.access) throw fail('AI_LOGIN_AGAIN'); if (!force && a.expires > Date.now() + 300000) return a.access;
    return refreshing ??= (async () => { // one at a time: each renewal replaces the last one
      try { const t = await exchange({ grant_type: 'refresh_token', client_id: a.client, refresh_token: a.refresh, resource: API }); if (get().access !== a.access) throw fail('AI_LOGIN_AGAIN'); put({ ...tokens(t), refresh: t.refresh_token ?? a.refresh }); return t.access_token; }
      catch (e) { if (DEAD.includes(e.detail)) { if (get().access === a.access) put({ access: null, refresh: null }); throw fail('AI_LOGIN_AGAIN', e.detail); } throw e; }
    })().finally(() => { refreshing = null; });
  }
  async function call(path, o = {}, ms) { // a refused token is renewed once; a busy server gets two more tries
    for (let i = 0, renewed = false; ; i++) {
      const token = await access(), r = await net(API + path, { ...o, headers: { ...o.headers, authorization: `Bearer ${token}` } }, ms); if (r.ok) return r;
      const code = codeOf(await r.json().catch(() => null)), again = r.status === 401 && !renewed; if (again) { renewed = true; await access(true); continue; }
      if (r.status >= 500 && i < 2) { await new Promise(f => setTimeout(f, 500 * 2 ** i)); o.signal?.throwIfAborted(); continue; }
      throw Object.assign(fail(errorOf(r.status, code), code), { status: r.status, request: r.headers.get('x-request-id') });
    }
  }
  return {
    on: () => !!get().access, email: () => get().email ?? null, welcomed: () => !!get().welcomed, welcome: () => put({ welcomed: true }), busy: () => !!attempt, cancel: () => attempt?.abort(),
    async login(other = false) {
      attempt?.abort(); const own = attempt = new AbortController();
      try {
        if (!get().host) put({ host: 'urn:uuid:' + randomUUID() });
        const a = get(), known = !other && a.client ? a : null, state = random(), nonce = random(), verifier = random(), { uri, back } = await callback(state, own.signal);
        await open(`${AUTH}/api/accounts/authorize?` + new URLSearchParams({ client_id: known?.client ?? NEW, ...(!known && { agent_name_hint: name }), ext_agent_host_id: a.host, ...(known?.id && { id_token_hint: known.id }), ...(known?.email && { login_hint: known.email }), ...(known?.noPlan && { prompt: 'consent' }), response_type: 'code', redirect_uri: uri, scope: SCOPE, resource: API, state, nonce, code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url') }));
        const p = await back, client = known?.client ?? p.client_id; if (!client || client === NEW || (known && p.client_id && p.client_id !== client)) throw fail('AI_LOGIN', 'client');
        const t = await exchange({ grant_type: 'authorization_code', client_id: client, code: p.code, code_verifier: verifier, redirect_uri: uri, resource: API }), { keys } = await (await net(AUTH + '/.well-known/jwks.json')).json(), who = readIdentity(t.id_token, keys ?? [], { audience: client, nonce });
        own.signal.throwIfAborted(); if (known && who.sub !== known.sub) throw fail('AI_LOGIN', 'another account'); const allowed = (t.scope ?? '').split(' ').includes(PLAN); list = null;
        put({ client, sub: who.sub, email: who.email ?? null, id: t.id_token, noPlan: !allowed, ...(allowed ? tokens(t) : { access: null, refresh: null }) }); if (!allowed) throw fail('AI_CONSENT', 'scope');
      } catch (e) { throw own.signal.aborted ? fail('AI_STOPPED') : e; } finally { own.abort(); if (attempt === own) attempt = null; }
    },
    // Answers false when OpenAI didn't confirm it: the player can still disconnect the app in ChatGPT's settings
    async logout() {
      attempt?.abort(); await refreshing?.catch(() => {}); const a = get(); list = null; put({ access: null, refresh: null, id: null }); if (!a.refresh) return true;
      for (let i = 0; i < 3; i++) { const r = await net(AUTH + '/api/accounts/oauth/revoke', form({ token: a.refresh, token_type_hint: 'refresh_token', client_id: a.client }), 10000).catch(() => null); if (r?.ok) return true; if (r && r.status < 500) return false; await new Promise(f => setTimeout(f, 400 * 2 ** i)); } return false;
    },
    async models() { return list ??= ((await (await call('/models')).json()).models ?? []).filter(m => m.visibility === 'list' && typeof m.slug === 'string').map(m => [m.slug, String(m.display_name ?? m.slug)]); },
    // One answer, as it arrives. Gives back everything the model produced, to send again with the next message
    async respond(body, { signal, onText }) {
      const r = await call('/responses', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, store: false, stream: true }), signal }, 600000), items = [], text = new TextDecoder(); let rest = '', end = null;
      const take = raw => {
        const d = raw.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join('\n'); if (!d || d === '[DONE]') return; const e = JSON.parse(d);
        if (e.type === 'response.output_text.delta') onText(e.delta); else if (e.type === 'response.output_item.done') items.push(e.item); else if (e.type === 'response.completed') end = { items: items.length ? items : e.response?.output ?? [] };
        else if (e.type === 'response.incomplete') end = { items, cut: e.response?.incomplete_details?.reason ?? 'unknown' }; else if (e.type === 'response.failed' || e.type === 'error') { const c = codeOf(e.type === 'error' ? e : e.response); throw fail(errorOf(0, c), c); }
      };
      try { for await (const x of r.body) { rest = (rest + text.decode(x, { stream: true })).replaceAll('\r\n', '\n'); for (let i; (i = rest.indexOf('\n\n')) >= 0;) { take(rest.slice(0, i)); rest = rest.slice(i + 2); } if (end) break; } if (!end && rest.trim()) take(rest); }
      catch (e) { signal?.throwIfAborted(); throw e.code?.startsWith?.('AI_') ? e : fail('AI_BUSY', 'stream'); }
      if (!end) throw fail('AI_BUSY', 'ended early'); return end;
    },
  };
}
// A small object locked by Windows to the user's account. Without that protection it is only kept until the app closes
export function createSafeStore({ safe, read, write }) {
  let v; const can = () => { try { return safe.isEncryptionAvailable(); } catch { return false; } };
  return { get() { if (v === undefined) try { const t = read(); v = t && can() ? JSON.parse(safe.decryptString(Buffer.from(t, 'base64'))) : null; } catch { v = null; } return v; }, set(x) { v = x; if (can()) write(safe.encryptString(JSON.stringify(x)).toString('base64')); } };
}

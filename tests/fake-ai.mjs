// Answers in place of the AI's site: nothing in a test goes to the internet or costs anything. list: one entry for each request, in order
export const reply = (content, stop_reason = 'end_turn') => ({ content, stop_reason });
export const answers = (list, calls = []) => async (url, o = {}) => {
  const h = new Headers(o.headers), one = list.shift(); calls.push({ url: String(url), beta: h.get('anthropic-beta') ?? '', key: `${h.get('authorization')} ${h.get('x-api-key')}`, body: o.body && JSON.parse(o.body) });
  if (one === 'never') return new Promise((_, fail) => o.signal?.addEventListener('abort', () => fail(new DOMException('stopped', 'AbortError'))));
  const json = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json', 'x-should-retry': 'false' } });
  if (!one) return json({ type: 'error', error: { type: 'api_error', message: 'nothing left' } }, 500); if (one.status) return json({ type: 'error', error: { type: one.type, message: 'no' } }, one.status); if (one.json) return json(one.json);
  const usage = { input_tokens: 1000, output_tokens: 1, cache_creation_input_tokens: 500, cache_read_input_tokens: 0 }, ev = [['message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], stop_reason: null, stop_sequence: null, usage } }]];
  one.content.forEach((b, index) => {
    const { text, input, signature, ...rest } = b; ev.push(['content_block_start', { index, content_block: b.type === 'text' ? { type: 'text', text: '' } : b.type === 'tool_use' ? { ...rest, input: {} } : { type: 'thinking', thinking: '', signature: '' } }]);
    if (b.type === 'text') for (const x of text.match(/[^]{1,12}/g) ?? []) ev.push(['content_block_delta', { index, delta: { type: 'text_delta', text: x } }]); else ev.push(['content_block_delta', { index, delta: b.type === 'tool_use' ? { type: 'input_json_delta', partial_json: JSON.stringify(input) } : { type: 'signature_delta', signature } }]);
    ev.push(['content_block_stop', { index }]);
  });
  ev.push(['message_delta', { delta: { stop_reason: one.stop_reason, stop_sequence: null }, usage: { output_tokens: 200 } }], ['message_stop', {}]);
  return new Response(ev.map(([type, d]) => `event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
};

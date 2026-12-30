import { DefaultAzureCredential } from '@azure/identity';

const endpoint = (process.env.AZURE_FOUNDRY_ENDPOINT || '').trim().replace(/\/+$/, '');
const apiKey = (process.env.AZURE_FOUNDRY_API_KEY || '').trim();
export const CHAT_MODEL = process.env.AZURE_CHAT_DEPLOYMENT || 'gpt-5.4-mini';
/** Who draws for the storybook, best first; a deployment that is missing or slow hands over to the next. */
export const DRAW_MODELS = [...new Set([...(process.env.AZURE_DRAW_DEPLOYMENTS || 'claude-haiku-5-5,gpt-6-luna').split(',').map((m) => m.trim()).filter(Boolean), CHAT_MODEL])];
export const TRANSCRIBE_MODEL = process.env.AZURE_TRANSCRIBE_DEPLOYMENT || 'mai-transcribe-2-streaming';

export const configured = () => Boolean(endpoint);
export const realtimeUrl = () => endpoint.replace(/^https/, 'wss') + '/mai/v1/realtime?intent=transcription';

let credential;
let cached;
export async function authHeaders() {
  if (!endpoint) throw Object.assign(new Error('Azure is not configured'), { status: 503 });
  if (apiKey) return { 'api-key': apiKey };
  // The Azure CLI credential spawns `az` on every call, which costs seconds, so keep the token here.
  if (!cached || cached.expires < Date.now()) {
    credential ??= new DefaultAzureCredential();
    const pending = credential.getToken('https://cognitiveservices.azure.com/.default');
    cached = { pending, expires: Date.now() + 60_000 };
    pending.then((t) => (cached.expires = t.expiresOnTimestamp - 300_000), () => (cached = undefined));
  }
  return { Authorization: `Bearer ${(await cached.pending).token}` };
}

async function post(url, headers, body, signal) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { ...(await authHeaders()), ...headers },
    body,
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(60_000)]) : AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    console.error('Azure', res.status, (await res.text()).slice(0, 400));
    throw Object.assign(new Error(`Azure returned ${res.status}`), { status: 502, azure: res.status });
  }
  return res;
}

const chatBody = (messages, extra) => JSON.stringify({ model: CHAT_MODEL, messages, reasoning_effort: 'none', ...extra });
const chatUrl = () => `${endpoint}/openai/v1/chat/completions`;
const JSON_TYPE = { 'content-type': 'application/json' };

export async function chatJson(messages, name, schema, signal) {
  const res = await post(chatUrl(), JSON_TYPE, chatBody(messages, {
    max_completion_tokens: 900,
    response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
  }), signal);
  return JSON.parse((await res.json()).choices[0].message.content);
}

async function* events(res) {
  const decoder = new TextDecoder();
  let buf = '';
  for await (const chunk of res.body) {
    buf += decoder.decode(chunk, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop();
    for (const line of lines) if (line.startsWith('data:') && !line.includes('[DONE]')) yield JSON.parse(line.slice(5));
  }
}

export async function* chatStream(messages, signal, maxTokens = 900, model = CHAT_MODEL) {
  const res = await post(chatUrl(), JSON_TYPE, chatBody(messages, { model, stream: true, max_completion_tokens: maxTokens }), signal);
  for await (const e of events(res)) {
    const text = e.choices?.[0]?.delta?.content;
    if (text) yield text;
  }
}

/** Claude deployments speak Anthropic's own protocol. */
async function* claudeStream(system, user, signal, maxTokens, model) {
  const res = await post(`${endpoint}/anthropic/v1/messages`, { ...JSON_TYPE, 'anthropic-version': '2023-06-01', ...(apiKey && { 'x-api-key': apiKey }) }, JSON.stringify({
    model,
    max_tokens: maxTokens,
    stream: true,
    // Without any thinking heads come off the bodies; more than this only adds seconds.
    output_config: { effort: 'low' },
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: user }],
  }), signal);
  for await (const e of events(res)) {
    if (e.type === 'error') throw new Error(e.error?.message || 'Claude stopped');
    if (e.delta?.text) yield e.delta.text;
  }
}

export const drawStream = (model, system, user, signal, maxTokens) => (/^claude/i.test(model)
  ? claudeStream(system, user, signal, maxTokens, model)
  : chatStream([{ role: 'system', content: system }, { role: 'user', content: user }], signal, maxTokens, model));

const VOICES = new Set(['zh-CN-XiaoxiaoNeural', 'zh-CN-YunxiNeural', 'zh-CN-YunjianNeural', 'zh-CN-XiaoyiNeural', 'zh-CN-YunyangNeural']);
const esc = (s) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Returns 16 kHz mono PCM16. */
export async function synthesize(text, voice) {
  if (!text.trim() || text.length > 500) throw Object.assign(new Error('Text must be 1-500 characters'), { status: 400 });
  const name = VOICES.has(voice) ? voice : 'zh-CN-XiaoxiaoNeural';
  const res = await post(`${endpoint}/tts/cognitiveservices/v1`, {
    'Content-Type': 'application/ssml+xml',
    'X-Microsoft-OutputFormat': 'raw-16khz-16bit-mono-pcm',
    'User-Agent': 'voice-first-showcase',
  }, `<speak version='1.0' xml:lang='zh-CN'><voice name='${name}'>${esc(text)}</voice></speak>`);
  return Buffer.from(await res.arrayBuffer());
}

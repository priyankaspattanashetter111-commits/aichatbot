import { createHash } from 'node:crypto';
import {
  config,
  GROQ_DEFAULT_BASE_URL,
  GROQ_DEFAULT_MODEL,
  OPENAI_DEFAULT_BASE_URL,
  OPENAI_DEFAULT_MODEL
} from '../config/env.js';

const cache = new Map();

export class ProviderError extends Error {
  constructor(message, statusCode = 503) {
    super(message);
    this.name = 'ProviderError';
    this.statusCode = statusCode;
  }
}

export function resolveProvider(cfg = config) {
  const name = (cfg.aiProvider || 'groq').trim().toLowerCase();
  if (name === 'openai') {
    return {
      name: 'openai',
      baseUrl: (cfg.openaiBaseUrl || OPENAI_DEFAULT_BASE_URL).replace(/\/+$/, ''),
      apiKey: cfg.openaiApiKey || (cfg.aiProvider === 'openai' ? cfg.apiKey : '') || '',
      model: cfg.openaiModel || (cfg.aiProvider === 'openai' ? cfg.model : '') || OPENAI_DEFAULT_MODEL
    };
  }
  if (name === 'groq') {
    return {
      name: 'groq',
      baseUrl: (cfg.groqBaseUrl || GROQ_DEFAULT_BASE_URL).replace(/\/+$/, ''),
      apiKey: cfg.groqApiKey || (cfg.aiProvider !== 'openai' ? cfg.apiKey : '') || '',
      model: cfg.groqModel || (cfg.aiProvider !== 'openai' ? cfg.model : '') || GROQ_DEFAULT_MODEL
    };
  }
  throw new ProviderError(`Unsupported AI provider "${name}".`, 500);
}

function classifyProviderFailure(providerName, model, status, body) {
  const errObj = body?.error && typeof body.error === 'object' ? body.error : {};
  const code = String(errObj.code || errObj.type || '').toLowerCase();
  const rawMessage = String(errObj.message || '').toLowerCase();
  const label = providerName === 'openai' ? 'OpenAI' : 'Groq';

  let clientMessage;
  let statusCode = 503;

  if (status === 401 || status === 403 || code.includes('invalid_api_key') || code.includes('authentication')) {
    clientMessage = `${label} API authentication failed. Please check the configured API key.`;
    statusCode = 502;
  } else if (
    status === 402 ||
    code.includes('insufficient_quota') ||
    code.includes('credit_balance') ||
    code.includes('billing') ||
    rawMessage.includes('insufficient_quota') ||
    rawMessage.includes('credit balance') ||
    rawMessage.includes('billing')
  ) {
    clientMessage = `The ${label} quota or billing limit has been reached. Please check your provider account.`;
    statusCode = 503;
  } else if (status === 429 || code.includes('rate_limit')) {
    clientMessage = `The ${label} rate limit was exceeded. Please try again in a moment.`;
    statusCode = 429;
  } else if (
    status === 404 ||
    code.includes('model_not_found') ||
    code.includes('model_decommissioned') ||
    code.includes('unsupported_model') ||
    (status === 400 && (code.includes('model') || rawMessage.includes('model')))
  ) {
    clientMessage = `The configured ${label} model is unavailable or unsupported.`;
    statusCode = 502;
  } else if (status === 400 || status === 422) {
    clientMessage = `The ${label} request could not be processed. Please adjust your message and retry.`;
    statusCode = 400;
  } else if (status >= 500) {
    clientMessage = `${label} is temporarily unavailable. Please retry.`;
    statusCode = 503;
  } else {
    clientMessage = `${label} could not complete this request. Please retry.`;
    statusCode = 502;
  }

  console.error('[ai]', JSON.stringify({
    provider: providerName,
    model,
    status,
    code: code || null,
    message: clientMessage
  }));

  return new ProviderError(clientMessage, statusCode);
}

export function summarize(chats, users) {
  const messages = chats.flatMap(c => c.messages).filter(m => m.role === 'assistant');
  const rated = messages.filter(m => m.feedback);
  return {
    users: users.length,
    conversations: chats.length,
    responses: messages.length,
    avgLatencyMs: Math.round(messages.reduce((s, m) => s + (m.latencyMs || 0), 0) / (messages.length || 1)),
    positiveRate: rated.length ? Math.round(rated.filter(m => m.feedback === 1).length / rated.length * 100) : null,
    cacheHits: messages.filter(m => m.cached).length,
    categories: ['casual', 'professional', 'creative'].map(name => ({
      name,
      count: chats.filter(c => c.category === name).length
    }))
  };
}

export async function analytics(chats, users) {
  const base = summarize(chats, users);
  if (!config.analytics) return { ...base, engine: 'Express (local aggregation)' };
  try {
    const r = await fetch(config.analytics + '/aggregate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Service-Token': config.internalToken },
      body: JSON.stringify({
        users: users.length,
        chats: chats.map(c => ({
          category: c.category,
          messages: c.messages.map(m => ({
            role: m.role,
            latencyMs: m.latencyMs || 0,
            feedback: m.feedback || 0,
            cached: !!m.cached
          }))
        }))
      }),
      signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) throw new Error();
    return { ...await r.json(), engine: 'Spring Boot' };
  } catch {
    return { ...base, engine: 'Express fallback (Spring Boot unavailable)' };
  }
}

export async function generate(messages, preferences, category) {
  let instructions = `You are ${preferences.botName}, a helpful assistant. Use a ${category} tone. Respond in ${preferences.language}. Be accurate, clear, and honest about uncertainty. Do not claim to have performed actions outside this chat.`;
  let nlp = 'local';
  if (config.nlp) {
    const r = await fetch(config.nlp + '/prepare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Service-Token': config.internalToken },
      body: JSON.stringify({ botName: preferences.botName, language: preferences.language, category }),
      signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) throw new ProviderError('Language service is unavailable. Please retry.', 503);
    instructions = (await r.json()).instructions;
    nlp = 'Flask';
  }

  // Include full bounded context, owner scope and preferences; never share another user's cached conversation.
  const input = messages.slice(-24).map(({ role, content }) => ({ role, content }));
  const active = config.aiMode === 'demo' ? { name: 'demo', model: 'demo', baseUrl: '', apiKey: '' } : resolveProvider(config);
  const key = createHash('sha256').update(JSON.stringify({
    instructions,
    input,
    scope: preferences.scope,
    provider: active.name,
    model: active.model,
    mode: config.aiMode
  })).digest('hex');
  const found = cache.get(key);
  if (found && found.until > Date.now()) return { ...found.value, cached: true };

  let text, provider;
  if (config.aiMode === 'demo') {
    const prompt = input.at(-1).content;
    text = `This is a demo response from ${preferences.botName}; no AI provider was called.\n\nYour request: “${prompt}”\n\nHere is a useful way to get started:\n\n1. Define the outcome and who it is for.\n2. Break the work into small, testable steps.\n3. Build the first version, check the result, and refine it.\n\nConnect a Groq or OpenAI API key and set AI_MODE=live for contextual AI answers in ${preferences.language}.`;
    provider = 'demo';
  } else {
    if (!active.apiKey) {
      const envName = active.name === 'openai' ? 'OPENAI_API_KEY' : 'GROQ_API_KEY';
      throw new ProviderError(`${active.name === 'openai' ? 'OpenAI' : 'Groq'} is not configured (${envName} is missing).`, 503);
    }

    const endpoint = `${active.baseUrl}/chat/completions`;
    let r;
    try {
      r = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${active.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: active.model,
          messages: [{ role: 'system', content: instructions }, ...input],
          max_tokens: 1800
        }),
        signal: AbortSignal.timeout(45000)
      });
    } catch (err) {
      const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
      const label = active.name === 'openai' ? 'OpenAI' : 'Groq';
      const msg = isTimeout
        ? `The ${label} request timed out. Please retry.`
        : `${label} could not be reached. Please check network connectivity and retry.`;
      console.error('[ai]', JSON.stringify({
        provider: active.name,
        model: active.model,
        status: null,
        code: isTimeout ? 'timeout' : 'network_error',
        message: msg
      }));
      throw new ProviderError(msg, isTimeout ? 504 : 503);
    }

    if (!r.ok) {
      const errBody = await r.json().catch(() => null);
      throw classifyProviderFailure(active.name, active.model, r.status, errBody);
    }

    const body = await r.json().catch(() => null);
    const content = body?.choices?.[0]?.message?.content;
    text = typeof content === 'string'
      ? content.trim()
      : Array.isArray(content)
        ? content.map(part => part?.text || '').join('\n').trim()
        : '';
    if (!text) {
      console.error('[ai]', JSON.stringify({
        provider: active.name,
        model: active.model,
        status: r.status,
        code: 'empty_output',
        message: 'Provider returned an empty completion.'
      }));
      throw new ProviderError('The AI returned no text. Please try another message.', 502);
    }
    provider = active.model;
  }

  const value = { text, provider, nlp, cached: false };
  if (cache.size >= 500) cache.delete(cache.keys().next().value);
  cache.set(key, { value, until: Date.now() + 300000 });
  return value;
}

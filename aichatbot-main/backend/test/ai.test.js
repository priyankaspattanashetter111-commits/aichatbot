import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, resolveProvider } from '../src/services/ai.js';
import {
  buildConfig,
  validateConfig,
  config,
  GROQ_DEFAULT_BASE_URL,
  GROQ_DEFAULT_MODEL
} from '../src/config/env.js';

test('environment validation supports Groq default, OpenAI optional, and demo mode', () => {
  // Default live + groq requires GROQ_API_KEY and does NOT require OPENAI_API_KEY
  const groqMissing = buildConfig({});
  assert.equal(groqMissing.aiMode, 'live');
  assert.equal(groqMissing.aiProvider, 'groq');
  assert.equal(groqMissing.groqBaseUrl, GROQ_DEFAULT_BASE_URL);
  assert.equal(groqMissing.groqModel, GROQ_DEFAULT_MODEL);
  assert.throws(() => validateConfig(groqMissing, {}), /requires GROQ_API_KEY/);

  const groqReady = buildConfig({ GROQ_API_KEY: 'gsk-test-only' });
  assert.doesNotThrow(() => validateConfig(groqReady, { GROQ_API_KEY: 'gsk-test-only' }));

  // OpenAI selected requires OPENAI_API_KEY
  const openaiMissing = buildConfig({ AI_MODE: 'live', AI_PROVIDER: 'openai' });
  assert.throws(() => validateConfig(openaiMissing, {}), /requires OPENAI_API_KEY/);

  const openaiReady = buildConfig({ AI_MODE: 'live', AI_PROVIDER: 'openai', OPENAI_API_KEY: 'sk-test-only' });
  assert.doesNotThrow(() => validateConfig(openaiReady, {}));

  // Demo mode requires neither API key
  const demoCfg = buildConfig({ AI_MODE: 'demo' });
  assert.doesNotThrow(() => validateConfig(demoCfg, {}));
});

test('Groq Chat Completions contract, owner-scoped cache, OpenAI fallback, and error diagnostics', async () => {
  const originalFetch = globalThis.fetch;
  const snapshot = {
    aiMode: config.aiMode,
    aiProvider: config.aiProvider,
    groqApiKey: config.groqApiKey,
    groqModel: config.groqModel,
    groqBaseUrl: config.groqBaseUrl,
    openaiApiKey: config.openaiApiKey,
    openaiModel: config.openaiModel,
    openaiBaseUrl: config.openaiBaseUrl,
    apiKey: config.apiKey,
    model: config.model,
    nlp: config.nlp
  };

  let count = 0;
  config.aiMode = 'live';
  config.aiProvider = 'groq';
  config.groqApiKey = 'gsk-test-not-a-real-key';
  config.groqModel = 'openai/gpt-oss-120b';
  config.groqBaseUrl = 'https://api.groq.com/openai/v1';
  config.nlp = '';

  globalThis.fetch = async (url, options) => {
    count++;
    assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer gsk-test-not-a-real-key');
    const body = JSON.parse(options.body);
    assert.equal(body.model, 'openai/gpt-oss-120b');
    assert.equal(body.messages[0].role, 'system');
    assert.equal(body.messages[1].role, 'user');
    assert.equal(body.messages[1].content, 'contract-test');
    assert.equal(body.messages[2].role, 'assistant');
    assert.equal(body.messages[3].content, 'follow-up');
    return new Response(
      JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'A verified Groq answer.' } }] }),
      { status: 200 }
    );
  };

  try {
    const history = [
      { role: 'user', content: 'contract-test' },
      { role: 'assistant', content: 'prior-reply' },
      { role: 'user', content: 'follow-up' }
    ];
    const preferences = { botName: 'Aura', language: 'English', scope: 'owner-a' };
    const first = await generate(history, preferences, 'casual');
    assert.equal(first.text, 'A verified Groq answer.');
    assert.equal(first.provider, 'openai/gpt-oss-120b');
    assert.equal(first.cached, false);

    // Owner-scoped cache hit
    const cached = await generate(history, preferences, 'casual');
    assert.equal(cached.cached, true);
    assert.equal(count, 1);

    // Different owner never hits owner-a cache
    await generate(history, { ...preferences, scope: 'owner-b' }, 'casual');
    assert.equal(count, 2);

    // Custom GROQ_MODEL override is honored
    config.groqModel = 'llama-3.3-70b-versatile';
    assert.equal(resolveProvider(config).model, 'llama-3.3-70b-versatile');
    globalThis.fetch = async (_url, options) => {
      const b = JSON.parse(options.body);
      assert.equal(b.model, 'llama-3.3-70b-versatile');
      return new Response(JSON.stringify({ choices: [{ message: { content: 'Custom model answer' } }] }), { status: 200 });
    };
    const customModelRes = await generate([{ role: 'user', content: 'model-check' }], preferences, 'casual');
    assert.equal(customModelRes.provider, 'llama-3.3-70b-versatile');

    // Optional OpenAI fallback works
    config.aiProvider = 'openai';
    config.openaiApiKey = 'sk-test-not-a-real-key';
    config.openaiModel = 'gpt-4.1-mini';
    globalThis.fetch = async (url, options) => {
      assert.equal(url, 'https://api.openai.com/v1/chat/completions');
      assert.equal(JSON.parse(options.body).model, 'gpt-4.1-mini');
      return new Response(JSON.stringify({ choices: [{ message: { content: 'OpenAI fallback ok' } }] }), { status: 200 });
    };
    const openaiRes = await generate([{ role: 'user', content: 'openai-check' }], preferences, 'casual');
    assert.equal(openaiRes.text, 'OpenAI fallback ok');

    // Diagnostic error handling on Groq failures (never falls back to demo)
    config.aiProvider = 'groq';
    config.groqModel = 'openai/gpt-oss-120b';

    globalThis.fetch = async () => new Response(JSON.stringify({ error: { code: 'invalid_api_key' } }), { status: 401 });
    await assert.rejects(generate([{ role: 'user', content: 'err-401' }], preferences, 'casual'), /authentication failed/);

    globalThis.fetch = async () => new Response(JSON.stringify({ error: { code: 'insufficient_quota' } }), { status: 429 });
    await assert.rejects(generate([{ role: 'user', content: 'err-quota' }], preferences, 'casual'), /quota or billing/);

    globalThis.fetch = async () => new Response(JSON.stringify({ error: { code: 'rate_limit_exceeded' } }), { status: 429 });
    await assert.rejects(generate([{ role: 'user', content: 'err-rate' }], preferences, 'casual'), /rate limit/);

    globalThis.fetch = async () => new Response(JSON.stringify({ error: { code: 'model_not_found' } }), { status: 404 });
    await assert.rejects(generate([{ role: 'user', content: 'err-model' }], preferences, 'casual'), /model is unavailable/);

    globalThis.fetch = async () => new Response(JSON.stringify({ error: { message: 'bad payload' } }), { status: 400 });
    await assert.rejects(generate([{ role: 'user', content: 'err-400' }], preferences, 'casual'), /could not be processed/);

    globalThis.fetch = async () => new Response('{}', { status: 503 });
    await assert.rejects(generate([{ role: 'user', content: 'err-503' }], preferences, 'casual'), /temporarily unavailable/);

    globalThis.fetch = async () => {
      const err = new Error('Timed out');
      err.name = 'TimeoutError';
      throw err;
    };
    await assert.rejects(generate([{ role: 'user', content: 'err-timeout' }], preferences, 'casual'), /timed out/);
  } finally {
    globalThis.fetch = originalFetch;
    Object.assign(config, snapshot);
  }
});

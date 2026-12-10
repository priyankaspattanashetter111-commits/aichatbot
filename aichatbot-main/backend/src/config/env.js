import dotenv from 'dotenv';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

dotenv.config({ path: path.resolve(import.meta.dirname, '../../.env'), quiet: true });
dotenv.config({ path: path.resolve(import.meta.dirname, '../../../.env'), quiet: true });

export const GROQ_DEFAULT_BASE_URL = 'https://api.groq.com/openai/v1';
export const GROQ_DEFAULT_MODEL = 'openai/gpt-oss-120b';
export const OPENAI_DEFAULT_BASE_URL = 'https://api.openai.com/v1';
export const OPENAI_DEFAULT_MODEL = 'gpt-4.1-mini';

export function buildConfig(env = process.env) {
  const rawTrustProxy = env.TRUST_PROXY;
  const trustProxy = rawTrustProxy === undefined
    ? 1
    : (/^\d+$/.test(rawTrustProxy) ? Number(rawTrustProxy) : rawTrustProxy);
  const aiMode = (env.AI_MODE || 'live').trim().toLowerCase();
  const aiProvider = (env.AI_PROVIDER || 'groq').trim().toLowerCase();
  const groqApiKey = (env.GROQ_API_KEY || '').trim();
  const groqModel = (env.GROQ_MODEL || GROQ_DEFAULT_MODEL).trim();
  const groqBaseUrl = (env.GROQ_BASE_URL || GROQ_DEFAULT_BASE_URL).trim().replace(/\/+$/, '');
  const openaiApiKey = (env.OPENAI_API_KEY || '').trim();
  const openaiModel = (env.OPENAI_MODEL || OPENAI_DEFAULT_MODEL).trim();
  const openaiBaseUrl = (env.OPENAI_BASE_URL || OPENAI_DEFAULT_BASE_URL).trim().replace(/\/+$/, '');

  return {
    port: Number(env.API_PORT || env.PORT || 4000),
    origin: (env.FRONTEND_URL || env.CLIENT_ORIGIN || env.RENDER_EXTERNAL_URL || 'http://localhost:3000').replace(/\/+$/, ''),
    trustProxy,
    production: env.NODE_ENV === 'production',
    secret: env.JWT_SECRET || randomBytes(48).toString('hex'),
    storage: (env.STORAGE || 'file').trim().toLowerCase(),
    mongo: env.MONGODB_URI || 'mongodb://localhost:27017/aura',
    aiMode,
    aiProvider,
    groqApiKey,
    groqModel,
    groqBaseUrl,
    openaiApiKey,
    openaiModel,
    openaiBaseUrl,
    apiKey: aiProvider === 'openai' ? openaiApiKey : groqApiKey,
    model: aiProvider === 'openai' ? openaiModel : groqModel,
    nlp: env.NLP_URL,
    analytics: env.ANALYTICS_URL,
    internalToken: env.INTERNAL_SERVICE_TOKEN,
    admin: (env.ADMIN_EMAIL || '').toLowerCase()
  };
}

export function validateConfig(cfg, env = process.env) {
  if (cfg.production && (!env.JWT_SECRET || env.JWT_SECRET.length < 32 || cfg.storage !== 'mongo')) {
    throw new Error('Production requires JWT_SECRET (32+ characters) and STORAGE=mongo.');
  }
  if (!['live', 'demo'].includes(cfg.aiMode)) {
    throw new Error('AI_MODE must be "live" or "demo".');
  }
  if (cfg.aiMode === 'live') {
    if (!['groq', 'openai'].includes(cfg.aiProvider)) {
      throw new Error('AI_PROVIDER must be "groq" or "openai".');
    }
    if (cfg.aiProvider === 'groq' && !cfg.groqApiKey) {
      throw new Error('AI_MODE=live with AI_PROVIDER=groq requires GROQ_API_KEY.');
    }
    if (cfg.aiProvider === 'openai' && !cfg.openaiApiKey) {
      throw new Error('AI_MODE=live with AI_PROVIDER=openai requires OPENAI_API_KEY.');
    }
  }
  if ((cfg.nlp || cfg.analytics) && !cfg.internalToken) {
    throw new Error('Internal services require INTERNAL_SERVICE_TOKEN.');
  }
}

export const config = buildConfig(process.env);
if (!process.env.NODE_TEST_CONTEXT) {
  validateConfig(config, process.env);
}

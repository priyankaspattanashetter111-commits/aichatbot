import 'dotenv/config';
import { randomBytes } from 'node:crypto';
export const config = {
  port: Number(process.env.PORT || 4000), origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  production: process.env.NODE_ENV === 'production', secret: process.env.JWT_SECRET || randomBytes(48).toString('hex'),
  storage: process.env.STORAGE || 'file', mongo: process.env.MONGODB_URI || 'mongodb://localhost:27017/aura',
  aiMode: process.env.AI_MODE || 'demo', apiKey: process.env.OPENAI_API_KEY,
  model: process.env.OPENAI_MODEL || 'gpt-4.1-mini', nlp: process.env.NLP_URL,
  analytics: process.env.ANALYTICS_URL, internalToken: process.env.INTERNAL_SERVICE_TOKEN,
  admin: (process.env.ADMIN_EMAIL || '').toLowerCase()
};
if (config.production && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || config.storage !== 'mongo')) {
  throw new Error('Production requires JWT_SECRET (32+ characters) and STORAGE=mongo.');
}
if (config.aiMode === 'live' && !config.apiKey) throw new Error('AI_MODE=live requires OPENAI_API_KEY.');
if ((config.nlp || config.analytics) && !config.internalToken) throw new Error('Internal services require INTERNAL_SERVICE_TOKEN.');
